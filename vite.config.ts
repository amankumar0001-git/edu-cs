import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { catalogPlugin } from './src/curriculum/catalogPlugin';

// Routes exposed in the sitemap (public pages only — the /app shell is noindex).
const SITEMAP_ROUTES: [path: string, changefreq: string, priority: string][] = [
  ['/', 'weekly', '1.0'],
  ['/about', 'monthly', '0.7'],
  ['/help', 'monthly', '0.6'],
  ['/contact', 'yearly', '0.4'],
  ['/privacy', 'yearly', '0.3'],
  ['/terms', 'yearly', '0.3'],
];

const buildRobots = (siteUrl: string): string =>
  `User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /auth/callback\n\nSitemap: ${siteUrl}/sitemap.xml\n`;

const buildSitemap = (siteUrl: string): string =>
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  SITEMAP_ROUTES.map(
    ([p, cf, pr]) => `  <url><loc>${siteUrl}${p}</loc><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`,
  ).join('\n') +
  '\n</urlset>\n';

/**
 * Generates the deploy-time public assets that depend on the target host / build:
 * - injects VITE_PUBLIC_SITE_URL into index.html's OG/canonical tags,
 * - emits robots.txt + sitemap.xml with the real site URL,
 * - emits /service-worker.js from src/pwa/service-worker.js with a per-build
 *   CACHE_NAME so each deploy activates a fresh cache (keeping the /api bypass).
 * Serves the same three files in dev so they're testable without a build.
 */
function latticeAssets(siteUrl: string, cacheVersion: string): Plugin {
  const swSource = (): string =>
    fs
      .readFileSync(path.resolve(__dirname, 'src/pwa/service-worker.js'), 'utf-8')
      .replaceAll('__CACHE_VERSION__', cacheVersion);

  return {
    name: 'lattice-assets',
    transformIndexHtml(html) {
      return html.replaceAll('__PUBLIC_SITE_URL__', siteUrl);
    },
    generateBundle(_, bundle) {
      // Include lazy lesson routes and the offline catalog, even on a first visit.
      const assets = Object.keys(bundle)
        .filter((name) => /^assets\/.*\.(js|css|woff2)$/.test(name))
        .map((name) => JSON.stringify('/' + name) + ',')
        .join('\n');
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobots(siteUrl) });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: buildSitemap(siteUrl) });
      this.emitFile({ type: 'asset', fileName: 'service-worker.js',
        source: swSource().replace('/*__PRECACHE_ASSETS__*/', () => assets) });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/robots.txt') {
          res.setHeader('Content-Type', 'text/plain');
          res.end(buildRobots(siteUrl));
          return;
        }
        if (req.url === '/sitemap.xml') {
          res.setHeader('Content-Type', 'application/xml');
          res.end(buildSitemap(siteUrl));
          return;
        }
        if (req.url === '/service-worker.js') {
          res.setHeader('Content-Type', 'text/javascript');
          res.setHeader('Cache-Control', 'no-store');
          res.end(swSource());
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  // Public origin for OG/canonical/sitemap. Set VITE_PUBLIC_SITE_URL to the real
  // domain at build/deploy; defaults to the local dev origin.
  const siteUrl = (env.VITE_PUBLIC_SITE_URL || 'http://localhost:3002').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(siteUrl) || new URL(siteUrl).origin !== siteUrl) {
    throw new Error('VITE_PUBLIC_SITE_URL must be a plain HTTP or HTTPS origin.');
  }
  // Per-build cache-buster for the service worker. CI/deploy can pin it to the git
  // SHA via VITE_BUILD_ID for reproducibility; otherwise a build timestamp.
  const cacheVersion = (env.VITE_BUILD_ID || Date.now().toString(36)).replace(/[^\w.-]/g, '_');

  return {
    plugins: [react(), tailwindcss(), catalogPlugin(), latticeAssets(siteUrl, cacheVersion)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    preview: { port: 3002, strictPort: true },
    server: {
      port: 3002,
      strictPort: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      proxy: {
        '/api': {
          // Backend runs on 8010 (8000 is taken by another project on this machine).
          target: 'http://127.0.0.1:8010',
          changeOrigin: false,
          proxyTimeout: 45000,
        },
      },
    },
  };
});
