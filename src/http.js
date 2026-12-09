// Tiny fetch helper with timeout, retry and an in-memory + /tmp cache.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const DIR = process.env.CACHE_DIR || '/tmp/suze-europa';
const mem = new Map();
const UA = 'Mozilla/5.0 (compatible; suze-europa/1.0)';

export async function getJson(url, { ttl = 0, tries = 3, timeout = 20000 } = {}) {
  const key = createHash('sha1').update(url).digest('hex');
  const now = Date.now();
  const hit = mem.get(key);
  if (hit && now - hit.at < ttl) return hit.data;
  if (ttl > 0) {
    try {
      const f = JSON.parse(await readFile(`${DIR}/${key}.json`, 'utf8'));
      if (now - f.at < ttl) { mem.set(key, f); return f.data; }
    } catch {}
  }
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(timeout) });
      if (res.status === 404) { const e = new Error(`404 ${url}`); e.status = 404; throw e; }
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      const data = await res.json();
      const rec = { at: now, data };
      mem.set(key, rec);
      if (ttl > 0) { try { await mkdir(DIR, { recursive: true }); await writeFile(`${DIR}/${key}.json`, JSON.stringify(rec)); } catch {} }
      return data;
    } catch (e) { err = e; if (e.status === 404) break; await new Promise((r) => setTimeout(r, 300 * (i + 1))); }
  }
  throw err;
}

export async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}
