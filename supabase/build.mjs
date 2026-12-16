/**
 * Bundles supabase/src/<name>.ts into supabase/functions/<name>/index.ts: one self-contained file per function,
 * which can be deployed with the Supabase CLI or MCP, or pasted as is in the dashboard editor.
 *   npm run build:functions
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const versions = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8')).packages;
/** Packages stay external, pinned to the versions used (and type-checked) here. */
const npmImports = {
  name: 'npm-imports',
  setup: (b) => b.onResolve({ filter: /^@(anthropic-ai|supabase)\// }, ({ path }) => ({ path: `npm:${path}@${versions[`node_modules/${path}`].version}`, external: true })),
};

for (const name of ['ai', 'delete-account']) {
  await build({
    entryPoints: [`supabase/src/${name}.ts`], outfile: `supabase/functions/${name}/index.ts`,
    bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', charset: 'utf8', plugins: [npmImports],
    banner: { js: `// @ts-nocheck\n// Fichier généré par "npm run build:functions" depuis supabase/src/${name}.ts : ne pas modifier à la main.` },
  });
}
