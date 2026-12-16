/**
 * VESTY Node server: serves the website (dist/), nothing else. Accounts, data and AI live on Supabase.
 * Optional: any static host does the same job.
 *   npm run build && npm start      (port 8787 or $PORT)
 */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

const app = new Hono();
app.get('/health', (c) => c.json({ ok: true }));

// Unknown paths fall back to index.html.
const DIST = process.env.VESTI_DIST ?? './dist';
app.use('/*', serveStatic({ root: DIST }));
app.get('*', serveStatic({ path: `${DIST}/index.html` }));

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port });
console.log(`VESTY on http://localhost:${port}`);
