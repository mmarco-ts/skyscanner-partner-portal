import { useEffect, useRef } from 'react';
import { SpotterEmbed } from '@thoughtspot/visual-embed-sdk';
import Header from '../components/Header';
import '../lib/thoughtspot';

export default function Spotter() {
  const embedRef = useRef<HTMLDivElement>(null);
  const embedInstanceRef = useRef<SpotterEmbed | null>(null);

  useEffect(() => {
    if (embedRef.current && !embedInstanceRef.current) {
      const embed = new SpotterEmbed(embedRef.current, {
        frameParams: {
          width: '100%',
          height: '100%',
        },
        worksheetId: '1f0ef3ac-1b7e-4b34-ab76-798fd3de9fb7',
        updatedSpotterChatPrompt: true,
        customizations: {
          style: {
            customCSS: {
              rules_UNSTABLE: {
                '.footer-module__footerLogo': { display: 'none !important' },
                '.footer-module__footer': { display: 'none !important' },
                "[class*='footer-module']": { display: 'none !important' },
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
      <Header
        title="AI Analytics"
        subtitle="Natural language insights powered by ThoughtSpot Spotter"
      />
      <main className="main-content">
        <div className="page-container">
          <div className="page-header">
            <h2 className="page-title">AI-Powered Patient Insights</h2>
            <p className="page-subtitle">
              Ask questions in natural language and get instant answers from your patient access data
            </p>
          </div>
          <div className="embed-container" ref={embedRef}>
            <div className="embed-loading">
              <div className="embed-loading-spinner"></div>
              <span>Loading AI Analytics...</span>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
