import { useEffect, useRef } from 'react';
import { LiveboardEmbed } from '@thoughtspot/visual-embed-sdk';
import Header from '../components/Header';
import '../lib/thoughtspot'; // Ensure SDK is initialized

export default function TIVCatchmentAnalysis() {
  const embedRef = useRef<HTMLDivElement>(null);
  const embedInstanceRef = useRef<LiveboardEmbed | null>(null);

  useEffect(() => {
    if (embedRef.current && !embedInstanceRef.current) {
      const embed = new LiveboardEmbed(embedRef.current, {
        frameParams: {
          width: '100%',
          height: '100%',
        },
        liveboardId: '9dd48107-a2c7-4877-a9fd-035d9094fdc3',
        hideLiveboardHeader: false,
        showLiveboardTitle: true,
        showLiveboardDescription: true,
        isLiveboardStylingAndGroupingEnabled: true,
        customizations: {
          style: {
            customCSS: {
              variables: {
                "--ts-var-root-background": "transparent",
                "--ts-var-viz-background": "#ffffff",
              },
              rules_UNSTABLE: {
                // Hide Powered by ThoughtSpot footer
                ".footer-module__footerLogo": {
                  display: "none !important"
                },
                ".footer-module__footer": {
                  display: "none !important"
                },
                "[class*='footer-module']": {
                  display: "none !important"
                },
                // Transparent Liveboard background
                "body": {
                  backgroundColor: "transparent !important"
                },
                ".pinboard-background": {
                  backgroundColor: "transparent !important"
                },
                ".ReactGridLayout": {
                  backgroundColor: "transparent !important"
                },
                ".pinboard-content-module__pinboardContent": {
                  backgroundColor: "transparent !important"
                },
                ".pinboard-module__pinboard": {
                  backgroundColor: "transparent !important"
                },
                ".pinboard-page": {
                  backgroundColor: "transparent !important"
                },
                ".embed-module__embedContainer": {
                  backgroundColor: "transparent !important"
                },
                // Viz card styling - shadows and rounded corners, NO background override
                ".answer-module__answer": {
                  border: "none !important",
                  boxShadow: "0 12px 24px -4px rgba(0, 0, 0, 0.16), 0 4px 8px -2px rgba(0, 0, 0, 0.08) !important",
                  borderRadius: "12px !important",
                  overflow: "hidden !important"
                },
                ".viz-card-module__vizCard": {
                  border: "none !important",
                  boxShadow: "0 12px 24px -4px rgba(0, 0, 0, 0.16), 0 4px 8px -2px rgba(0, 0, 0, 0.08) !important",
                  borderRadius: "12px !important",
                  overflow: "hidden !important"
                },
                ".react-grid-item": {
                  border: "none !important"
                }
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
        title="TIV Catchment Analysis" 
        subtitle="Geographic catchment area insights"
      />
      <main className="main-content">
        <div className="page-container">
          <div className="page-header">
            <h2 className="page-title">TIV Catchment Analysis</h2>
            <p className="page-subtitle">
              Explore catchment area performance and geographic distribution
            </p>
          </div>
          <div className="embed-container" ref={embedRef} />
        </div>
      </main>
    </>
  );
}
