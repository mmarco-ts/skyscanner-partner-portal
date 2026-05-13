# ThoughtSpot Embedded Partner Portal

A reference implementation showing how to embed a ThoughtSpot Liveboard inside a branded partner portal — including a **custom PDF export** that preserves full chart rendering and unwrapped tile titles.

Built as a demo for Skyscanner, using ThoughtSpot Visual Embed SDK v1.37.

---

## What's inside

| Layer | Tech |
|---|---|
| Frontend | React + Vite + TypeScript |
| Embed | ThoughtSpot Visual Embed SDK (`LiveboardEmbed`) |
| PDF export | Express + Puppeteer + pdf-lib |
| Auth | ThoughtSpot Basic auth (swap for SAML/OIDC/trusted auth in prod) |

---

## Quick start

```bash
# 1. Clone and install
npm install

# 2. Copy env file and fill in your ThoughtSpot credentials + liveboard ID
cp .env.example .env

# 3. Run frontend + PDF server together
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

---

## Environment variables (`.env`)

```
VITE_TS_HOST=https://your-instance.thoughtspot.cloud
VITE_TS_USERNAME=your-email@company.com
VITE_TS_PASSWORD=your-password
VITE_TS_LIVEBOARD_ID=your-liveboard-guid
```

---

## The PDF export — how it works & why

### The problem

ThoughtSpot's built-in PDF export (and the REST API `/report/liveboard` endpoint) renders charts server-side. Any CSS customisations injected via the Embed SDK's `customizations.style.customCSS` — like unwrapping truncated tile titles — **only exist in the browser**. The server never sees them, so the native PDF always shows clipped titles.

### The workaround

Instead of asking ThoughtSpot's server to render the PDF, we run a headless Chromium instance (Puppeteer) that **visits our own embed page**, authenticates against ThoughtSpot, and lets the embed SDK render the liveboard exactly as the user sees it — CSS overrides and all. Then we print that page to PDF.

```
Browser (user clicks Download PDF)
  → POST /api/export-pdf
    → Puppeteer launches headless Chrome
      → visits ThoughtSpot to set session cookie
      → navigates to localhost:5173/dashboard (our embed page)
      → waits for all viz tiles + chart canvas to render
      → measures real grid height (no page breaks = no tiles cut mid-chart)
      → injects title-unwrap CSS directly into the TS iframe
      → page.pdf() → single tall page sized to content
      → pdf-lib stamps optional watermark
    → streams PDF bytes back to browser
  → browser auto-downloads liveboard.pdf
```

### Key CSS fix — tile title truncation

ThoughtSpot's default embed truncates viz tile titles to one line. The SDK lets you override this via `rules_UNSTABLE`:

```js
'[class*="answer-title-module__titleText"]': {
  'white-space': 'normal !important',
  '-webkit-line-clamp': 'unset !important',
  'height': 'auto !important',
}
```

This works in the browser embed. For the PDF we re-inject the same CSS directly into the cross-origin iframe via Puppeteer CDP (`tsFrame.addStyleTag()`), since the SDK's injection isn't available server-side.

### Trade-offs

| | Native TS PDF | This approach |
|---|---|---|
| CSS customisations applied | No | **Yes** |
| Pixel-perfect match to browser | Yes | Close — minor font/render delta |
| Speed | Fast (~3s) | Slower (~30–45s, Puppeteer startup + render wait) |
| Watermark support | No | **Yes** |
| Page breaks | Fixed layout | **No breaks** — single page sized to content |

> This is not pixel-perfect, but it leverages the **flexibility of ThoughtSpot Embedded** to produce a branded, customised PDF that matches what the user actually sees — something the native export can't do.

---

## Project structure

```
├── src/
│   ├── lib/thoughtspot.ts     # SDK init (reads from .env)
│   ├── pages/Dashboard.tsx    # Liveboard embed + Download PDF button
│   ├── components/            # Header, Sidebar, Layout
│   └── styles/globals.css
├── server/
│   └── index.mjs              # Express PDF export endpoint
├── .env.example               # Copy to .env and fill in credentials
└── vite.config.ts             # Dev server + /api proxy to Express
```

---

## Changing the liveboard

Update `VITE_TS_LIVEBOARD_ID` in `.env` and the `liveboardId` prop in `src/pages/Dashboard.tsx`.
