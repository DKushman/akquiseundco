// @ts-check
import process from 'node:process';
import { readdirSync, utimesSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'astro/config';

/**
 * Dev-Server (auch die CMS-Vorschau): kommen Seiten-Dateien dazu oder fallen weg, die dynamischen Routen
 * „anfassen“ – astro dev liest getStaticPaths sonst erst nach einem Neustart neu ein (neue Seite = 404).
 */
const seitenWatch = {
  name: 'seiten-watch',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    const dir = resolve('src/content/seiten');
    const pages = resolve('src/pages');
    const routes = () => readdirSync(pages, { recursive: true }).map(String).filter((f) => /(^|[\\/])\[[^\\/]*\]\.astro$/.test(f)).map((f) => join(pages, f));
    const touch = (/** @type {string} */ f) => {
      if (!f.startsWith(dir) || !f.endsWith('.json')) return;
      const now = new Date();
      for (const r of routes()) { try { utimesSync(r, now, now); } catch {} }
    };
    server.watcher.add(dir);
    server.watcher.on('add', touch);
    server.watcher.on('unlink', touch);
  },
};

const isGitHubPages = process.env.GITHUB_PAGES === 'true';
// CMS: Live-Vorschau läuft als `astro dev` unter /__preview/, Veröffentlichen baut in ASTRO_OUT_DIR
const isCmsPreview = process.env.CMS_PREVIEW === '1';
const [ghOwner, ghRepo] = process.env.GITHUB_REPOSITORY?.split('/') ?? [];

export default defineConfig({
  site: isGitHubPages && ghOwner
    ? `https://${ghOwner}.github.io`
    : 'https://akquiseundco.de',
  base: isCmsPreview ? '/__preview/' : isGitHubPages && ghRepo ? `/${ghRepo}/` : undefined,
  outDir: process.env.ASTRO_OUT_DIR || './dist',
  devToolbar: { enabled: !isCmsPreview },
  // Vorschau ohne HMR-Websocket: das CMS lädt die Seite nach jeder Änderung selbst neu
  vite: { plugins: [seitenWatch], ...(isCmsPreview ? { server: { hmr: false } } : {}) },
  trailingSlash: 'always',
  compressHTML: true,
  build: {
    // CSS ist klein: direkt ins HTML, kein render-blockierender Request
    inlineStylesheets: 'always',
    format: 'directory',
  },
  image: {
    responsiveStyles: false,
  },
});
