// @ts-check
import process from 'node:process';
import { defineConfig } from 'astro/config';

const isGitHubPages = process.env.GITHUB_PAGES === 'true';
const [ghOwner, ghRepo] = process.env.GITHUB_REPOSITORY?.split('/') ?? [];

export default defineConfig({
  site: isGitHubPages && ghOwner
    ? `https://${ghOwner}.github.io`
    : 'https://akquiseundco.de',
  base: isGitHubPages && ghRepo ? `/${ghRepo}/` : undefined,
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
