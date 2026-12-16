/**
 * VESTY Node server: serves the website (dist/) and the AI routes from one place.
 *   npm run build && ANTHROPIC_API_KEY=sk-ant-... npm start      (port 8787 or $PORT)
 */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { app, HAS_KEY } from './app';

// The website itself (npm run build → dist/). Unknown paths fall back to index.html.
const DIST = process.env.VESTI_DIST ?? './dist';
app.use('/*', serveStatic({ root: DIST }));
app.get('*', serveStatic({ path: `${DIST}/index.html` }));

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port });
console.log(`VESTY on http://localhost:${port} (IA ${HAS_KEY ? 'active' : 'désactivée : ANTHROPIC_API_KEY manquante'})`);
