import express from 'express';
import cors from 'cors';
import puppeteer from 'puppeteer';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';

const app = express();
app.use(express.json());
app.use(cors({ origin: '*' }));

import 'dotenv/config';

const TS_HOST = process.env.VITE_TS_HOST || 'https://se-thoughtspot-cloud.thoughtspot.cloud';
const TS_USERNAME = process.env.VITE_TS_USERNAME;
const TS_PASSWORD = process.env.VITE_TS_PASSWORD;
const EMBED_PAGE = 'http://localhost:5173/dashboard';

const INJECT_CSS = `
  /* Unwrap truncated viz titles */
  [class*="answer-title-module__titleText"],
  [class*="answer-title-module__descriptionText"],
  [class*="answer-title-module__descriptionTextOneLine"] {
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    -webkit-line-clamp: unset !important;
    line-clamp: unset !important;
    height: auto !important;
    max-height: none !important;
    word-break: normal !important;
    overflow-wrap: normal !important;
  }

  /* Prevent KPI hero values from being truncated with ellipsis */
  [class*="kpi-module__hero"] {
    overflow: visible !important;
    text-overflow: clip !important;
    white-space: nowrap !important;
    max-width: none !important;
    width: auto !important;
  }

  /* Ensure tile title containers don't clip their children */
  [class*="answer-title-module"],
  [class*="viz-title"],
  [class*="vizTitle"],
  [class*="tile-title"] {
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
  }
`;

async function stampWatermark(pdfBytes, text, opacity) {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  for (const page of pdfDoc.getPages()) {
    const { width, height } = page.getSize();
    const fontSize = 52;
    page.drawText(text, {
      x: (width - font.widthOfTextAtSize(text, fontSize)) / 2,
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.4, 0.4, 0.4),
      opacity,
      rotate: degrees(45),
    });
  }
  return Buffer.from(await pdfDoc.save());
}

app.post('/api/export-pdf', async (req, res) => {
  const { watermark = '', watermarkOpacity = 0.12 } = req.body;
  console.log('Starting PDF export via embed page...');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  try {
    const page = await browser.newPage();
    // Wide viewport so KPI tiles have the same horizontal space as in the browser
    await page.setViewport({ width: 1920, height: 1080 });

    // Step 1: Pre-authenticate — visit TS domain, login via REST API to set session cookie
    console.log('Pre-authenticating against ThoughtSpot...');
    await page.goto(TS_HOST, { waitUntil: 'domcontentloaded', timeout: 30000 });

    const loginOk = await page.evaluate(async (host, user, pass) => {
      const res = await fetch(`${host}/api/rest/2.0/auth/session/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, password: pass }),
        credentials: 'include',
      });
      return res.ok;
    }, TS_HOST, TS_USERNAME, TS_PASSWORD);

    if (!loginOk) throw new Error('ThoughtSpot login failed inside browser context');
    console.log('Authenticated. Loading embed page...');

    // Inject CSS before the embed page loads so the sidebar is hidden when the SDK
    // initialises and measures the container — tiles will lay out at full width from the start
    await page.evaluateOnNewDocument(() => {
      const s = document.createElement('style');
      s.id = '__pdf-init-css';
      s.textContent = `
        .sidebar, .header, .page-header { display: none !important; }
        .main-wrapper { margin-left: 0 !important; padding-left: 0 !important; }
        .main-content, .page-container, .embed-container { overflow: visible !important; }
      `;
      const inject = () => document.head && document.head.appendChild(s);
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inject);
      } else {
        inject();
      }
    });

    // Step 2: Navigate to embed page — TS session cookie is now set
    await page.goto(EMBED_PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Step 3: Wait for iframe + TS frame
    console.log('Waiting for TS iframe...');
    await page.waitForSelector('iframe', { timeout: 30000 });

    console.log('Waiting for TS frame to attach...');
    const tsFrame = await page.waitForFrame(
      frame => frame.url().includes(TS_HOST),
      { timeout: 60000 }
    );
    console.log('TS frame found:', tsFrame.url().slice(0, 80));

    // Step 4: Wait for tile containers
    console.log('Waiting for viz tiles...');
    await tsFrame.waitForSelector(
      '[class*="answer-module"], [class*="viz-card-module"], [class*="pinboard-viz"], [class*="react-grid-item"]',
      { timeout: 90000 }
    );

    // Step 5: Wait for at least one chart tile to have canvas/SVG (charts rendered),
    // then give a fixed buffer for all remaining tiles (KPI tiles are HTML, not canvas)
    console.log('Waiting for chart content to render...');
    await tsFrame.waitForFunction(() => {
      const tiles = Array.from(document.querySelectorAll('[class*="react-grid-item"]'));
      return tiles.some(t => t.querySelector('canvas, svg'));
    }, { timeout: 120000, polling: 2000 });

    // Allow time for all tiles (including KPI HTML tiles) to fully paint
    await new Promise(r => setTimeout(r, 12000));

    // Step 6: Measure the natural grid height BEFORE touching the iframe
    const naturalHeight = await tsFrame.evaluate(() => {
      // React Grid Layout items are transform-positioned; read their computed transforms
      const items = Array.from(document.querySelectorAll('[class*="react-grid-item"]'));
      if (items.length > 0) {
        let maxBottom = 0;
        items.forEach(el => {
          const r = el.getBoundingClientRect();
          // getBoundingClientRect is relative to viewport; add pageYOffset for doc-absolute
          const bottom = r.top + window.scrollY + r.height;
          if (bottom > maxBottom) maxBottom = bottom;
        });
        if (maxBottom > 100) return maxBottom + 80;
      }
      return document.documentElement.scrollHeight;
    });
    console.log(`Natural grid height: ${naturalHeight}px`);

    // Step 7: Now expand the iframe to that exact height so everything is captured
    await page.evaluate((h) => {
      const iframe = document.querySelector('iframe');
      if (iframe) { iframe.style.height = h + 'px'; iframe.style.minHeight = h + 'px'; }
      ['.embed-container', '.main-content', '.main-wrapper', '.page-container'].forEach(sel => {
        const el = document.querySelector(sel);
        if (el) { el.style.height = 'auto'; el.style.overflow = 'visible'; }
      });
    }, naturalHeight);

    // Wait for any newly-visible tiles to finish rendering
    await new Promise(r => setTimeout(r, 4000));
    console.log('Content ready.');

    // Step 8: Reinforce chrome hiding (addInitScript already did it, this is belt-and-suspenders)
    await page.evaluate(() => {
      ['.sidebar', '.header', '.page-header'].forEach(sel => {
        const el = document.querySelector(sel);
        if (el) el.style.display = 'none';
      });
      const main = document.querySelector('.main-wrapper');
      if (main) { main.style.marginLeft = '0'; main.style.paddingLeft = '0'; }
      ['.embed-container', '.main-content', '.main-wrapper', '.page-container'].forEach(sel => {
        const el = document.querySelector(sel);
        if (el) { el.style.height = 'auto'; el.style.overflow = 'visible'; }
      });
    });

    // Step 9: Inject title-wrap CSS into the TS frame
    await tsFrame.addStyleTag({ content: INJECT_CSS });

    // Step 11: Generate PDF as a single page exactly as tall as the content
    console.log(`Generating single-page PDF at 1920 × ${Math.ceil(naturalHeight)}px...`);
    const pdfBytes = await page.pdf({
      width: '1920px',
      height: `${Math.ceil(naturalHeight)}px`,
      printBackground: true,
      margin: { top: '8px', right: '8px', bottom: '8px', left: '8px' },
    });

    let finalPdf = Buffer.from(pdfBytes);
    if (watermark) {
      console.log(`Stamping watermark: "${watermark}"`);
      finalPdf = await stampWatermark(finalPdf, watermark, watermarkOpacity);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="liveboard.pdf"');
    res.send(finalPdf);
    console.log('Done.');

  } catch (err) {
    console.error('Export failed:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    await browser.close();
  }
});

app.listen(3001, () => console.log('PDF server on http://localhost:3001'));
