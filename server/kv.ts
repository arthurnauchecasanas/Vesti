/**
 * Tiny key-value store for accounts.
 * - On Netlify: Netlify Blobs (built in, nothing to configure).
 * - Elsewhere (Node server, local dev): JSON files under VESTI_DATA_DIR (default ./data).
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

const onNetlify = () => typeof (globalThis as { Netlify?: unknown }).Netlify !== 'undefined' || !!process.env.NETLIFY_BLOBS_CONTEXT;

async function netlifyKV(): Promise<KV> {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name: 'vesty-accounts', consistency: 'strong' });
  return {
    get: (k) => store.get(k, { type: 'text' }),
    set: async (k, v) => { await store.set(k, v); },
    delete: (k) => store.delete(k),
  };
}

function fileKV(root: string): KV {
  // Keys only ever contain [a-z0-9:_-/]; encode anything else so a key can never escape the folder.
  const path = (k: string) => join(root, ...k.split('/').map((p) => encodeURIComponent(p).replace(/\./g, '%2E')));
  return {
    async get(k) { try { return await readFile(path(k), 'utf8'); } catch { return null; } },
    async set(k, v) { const p = path(k); await mkdir(dirname(p), { recursive: true }); await writeFile(p, v); },
    async delete(k) { await rm(path(k), { force: true }); },
  };
}

let kv: Promise<KV> | null = null;
export function getKV(): Promise<KV> {
  kv ??= onNetlify() ? netlifyKV() : Promise.resolve(fileKV(process.env.VESTI_DATA_DIR ?? './data'));
  return kv;
}
