import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

/** Website build only: installable app (manifest, icons) + offline service worker. */
const webApp = (): Plugin => ({
  name: 'vesti-web-app',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'icon', href: '/icon-192.png', type: 'image/png' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'VESTY' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'description', content: 'VESTY — ton dressing, ton style, des possibilités infinies.' }, injectTo: 'head' },
  ],
});

/** Single-file builds only: public/onboarding photos become data: URIs (no public/ folder there). */
const inlinePublicPhotos = (): Plugin => ({
  name: 'vesti-inline-public-photos',
  enforce: 'pre',
  transform(code, id) {
    if (!/\.[jt]sx?$/.test(id) || !code.includes('/onboarding/')) return null;
    return code.replace(/(['"`])\/onboarding\/([\w.-]+\.webp)\1/g, (_m, q: string, file: string) =>
      q + 'data:image/webp;base64,' + readFileSync(new URL(`./public/onboarding/${file}`, import.meta.url)).toString('base64') + q);
  },
});

// `--mode artifact` inlines everything into one HTML file (Claude artifact preview).
// Default mode builds the website into dist/ (served by server/index.ts or any static host).
export default defineConfig(({ mode }) => {
  const single = mode === 'artifact' || mode === 'test';
  return {
    plugins: [react(), ...(single ? [inlinePublicPhotos(), viteSingleFile()] : [webApp()])],
    publicDir: single ? false : 'public',
    build: { outDir: mode === 'artifact' ? 'dist-artifact' : mode === 'test' ? 'dist-test' : 'dist' },
  };
});
