import { init, AuthType } from '@thoughtspot/visual-embed-sdk';

let isInitialized = false;

const TS_HOST = import.meta.env.VITE_TS_HOST as string;
const TS_USERNAME = import.meta.env.VITE_TS_USERNAME as string;
const TS_PASSWORD = import.meta.env.VITE_TS_PASSWORD as string;

export function initThoughtSpot() {
  if (!isInitialized) {
    init({
      thoughtSpotHost: TS_HOST,
      authType: AuthType.Basic,
      username: TS_USERNAME,
      password: TS_PASSWORD,
      customizations: {
        style: {
          customCSS: {
            rules_UNSTABLE: {
              '.footer-module__footerLogo': { display: 'none !important' },
              '.footer-module__footer': { display: 'none !important' },
              "[class*='footer-module']": { display: 'none !important' },
              "img[alt*='Powered by']": { display: 'none !important' },
            },
          },
        },
      },
    });
    isInitialized = true;
  }
}

initThoughtSpot();
