/**
 * Netlify Function: the VESTI AI API (/api/ai/* and /health) on Netlify.
 * Set ANTHROPIC_API_KEY (and optionally VESTI_MODEL) in the Netlify site's environment variables.
 */
import { app } from '../../server/app';

export default (req: Request) => app.fetch(req);

export const config = { path: ['/api/*', '/health'] };
