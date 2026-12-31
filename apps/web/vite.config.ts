import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Injects strict browser-enforced Content-Security-Policy on production builds
 * so GitHub Pages output mathematically blocks all outbound network requests
 * (`connect-src 'none'`). Dev mode omits `connect-src 'none'` only so Vite HMR
 * websockets continue working locally.
 */
function strictCspPlugin(): Plugin {
  return {
    name: 'inject-strict-csp-on-build',
    apply: 'build',
    transformIndexHtml(html) {
      const cspMeta =
        '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'none\'; img-src \'self\' data:; style-src \'self\' \'unsafe-inline\'; script-src \'self\'; font-src \'self\';" />';
      return html.replace('<!-- CSP_PLACEHOLDER -->', cspMeta);
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: '../../public',
  plugins: [react(), strictCspPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
