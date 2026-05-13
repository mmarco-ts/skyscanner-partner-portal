import { useEffect, useRef, useState } from 'react';
import { LiveboardEmbed } from '@thoughtspot/visual-embed-sdk';
import Header from '../components/Header';
import '../lib/thoughtspot';


async function exportLiveboardPDF(): Promise<void> {
  const response = await fetch('/api/export-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    const json = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(json.error ?? response.statusText);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'liveboard.pdf';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function Dashboard() {
  const embedRef = useRef<HTMLDivElement>(null);
  const embedInstanceRef = useRef<LiveboardEmbed | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownloadPDF = async () => {
    setDownloading(true);
    setError(null);
    try {
      await exportLiveboardPDF();
    } catch (err) {
      console.error('PDF export failed:', err);
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (embedRef.current && !embedInstanceRef.current) {
      const embed = new LiveboardEmbed(embedRef.current, {
        frameParams: {
          width: '100%',
          height: '100%',
        },
        liveboardId: '0e90c7e6-98dd-40cc-93dd-02af1c633ae2',
        hideLiveboardHeader: false,
        showLiveboardTitle: true,
        showLiveboardDescription: true,
        isLiveboardStylingAndGroupingEnabled: true,
        customizations: {
          style: {
            customCSS: {
              variables: {
                '--ts-var-root-background': 'transparent',
                '--ts-var-viz-background': '#ffffff',
                '--ts-var-root-font-family': "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              },
              rules_UNSTABLE: {
                '.footer-module__footerLogo': { display: 'none !important' },
                '.footer-module__footer': { display: 'none !important' },
                "[class*='footer-module']": { display: 'none !important' },
                '.chip-base-module__chip.chip-base-module__filter.chip-base-module__trigger.chip-base-module__default:hover': {
                  backgroundColor: '#1B3A52 !important',
                  borderColor: '#1B3A52 !important',
                  color: '#ffffff !important',
                  boxShadow: '0 2px 8px rgba(27, 58, 82, 0.3) !important',
                },
                '.chip-base-module__chip.chip-base-module__filter.chip-base-module__trigger.chip-base-module__default:hover .chip-base-module__chipText': {
                  color: '#ffffff !important',
                },
                '.chip-base-module__chip.chip-base-module__filter:hover': {
                  backgroundColor: '#1B3A52 !important',
                  borderColor: '#1B3A52 !important',
                  color: '#ffffff !important',
                },
                'body': { backgroundColor: 'transparent !important' },
                '.pinboard-background': { backgroundColor: 'transparent !important' },
                '.ReactGridLayout': { backgroundColor: 'transparent !important' },
                '.pinboard-content-module__pinboardContent': { backgroundColor: 'transparent !important' },
                '.pinboard-module__pinboard': { backgroundColor: 'transparent !important' },
                '.pinboard-page': { backgroundColor: 'transparent !important' },
                '.embed-module__embedContainer': { backgroundColor: 'transparent !important' },
                '.answer-module__answer': {
                  border: 'none !important',
                  boxShadow: '0 12px 24px -4px rgba(0, 0, 0, 0.16), 0 4px 8px -2px rgba(0, 0, 0, 0.08) !important',
                  borderRadius: '12px !important',
                  overflow: 'hidden !important',
                },
                '.viz-card-module__vizCard': {
                  border: 'none !important',
                  boxShadow: '0 12px 24px -4px rgba(0, 0, 0, 0.16), 0 4px 8px -2px rgba(0, 0, 0, 0.08) !important',
                  borderRadius: '12px !important',
                  overflow: 'hidden !important',
                },
                '.react-grid-item': { border: 'none !important' },
                '[class*="answer-title-module__titleText"], [class*="answer-title-module__descriptionText"], [class*="answer-title-module__descriptionTextOneLine"]': {
                  'white-space': 'normal !important',
                  'overflow': 'visible !important',
                  'text-overflow': 'clip !important',
                  '-webkit-line-clamp': 'unset !important',
                  'line-clamp': 'unset !important',
                  'height': 'auto !important',
                  'max-height': 'none !important',
                },
              },
            },
          },
        },
      });

      embedInstanceRef.current = embed;
      embed.render();
    }

    return () => {
      embedInstanceRef.current = null;
    };
  }, []);

  return (
    <>
      <Header title="Liveboard" />
      <main className="main-content">
        <div className="page-container">
          <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 className="page-title">Liveboard</h2>
            <button
              onClick={handleDownloadPDF}
              disabled={downloading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                background: downloading ? '#94a3b8' : 'var(--sky-blue)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: downloading ? 'not-allowed' : 'pointer',
              }}
            >
              {downloading ? 'Exporting…' : '↓ Download PDF'}
            </button>
            {error && (
              <span style={{ fontSize: '12px', color: '#ef4444', marginLeft: '8px' }}>
                {error}
              </span>
            )}
          </div>
          <div className="embed-container" ref={embedRef} />
        </div>
      </main>
    </>
  );
}
