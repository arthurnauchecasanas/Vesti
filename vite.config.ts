import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Website build only: installable app (manifest, icons) + offline service worker. */
const webApp = (): Plugin => ({
  name: 'vesti-web-app',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'icon', href: '/icon-192.png', type: 'image/png' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'VESTI' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'description', content: 'VESTI — ton dressing, ton style, des possibilités infinies.' }, injectTo: 'head' },
  ],
});

// `--mode artifact` inlines everything into one HTML file (Claude artifact preview).
// Default mode builds the website into dist/ (served by server/index.ts or any static host).
export default defineConfig(({ mode }) => {
  const single = mode === 'artifact' || mode === 'test';
  return {
    plugins: [react(), ...(single ? [viteSingleFile()] : [webApp()])],
    publicDir: single ? false : 'public',
    build: { outDir: mode === 'artifact' ? 'dist-artifact' : mode === 'test' ? 'dist-test' : 'dist' },
  };
});
