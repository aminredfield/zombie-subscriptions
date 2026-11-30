import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

/**
 * Injects the Content-Security-Policy meta tag into index.html
 * in production builds only. The dev server WebSocket needs
 * connect-src to work, so we skip this during development.
 */
function cspPlugin(): Plugin {
  const CSP =
    "default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self'";

  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '</head>',
        `  <meta http-equiv="Content-Security-Policy" content="${CSP}">\n  </head>`,
      );
    },
  };
}

export default defineConfig({
  base: '/zombie-subscriptions/',
  plugins: [preact(), cspPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
