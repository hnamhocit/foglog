import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = JSON.parse(fs.readFileSync(path.join(root, 'src/data/generated/media-assets.json'), 'utf8'));
const uniqueUrls = new Map();
for (const asset of assets) {
  if (!asset.remoteUrl) continue;
  const ids = uniqueUrls.get(asset.remoteUrl) || [];
  ids.push(asset.id);
  uniqueUrls.set(asset.remoteUrl, ids);
}

const entries = [...uniqueUrls.entries()];
const limitArg = process.argv.find((arg) => arg.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : Infinity;
const pending = entries.slice(0, Number.isFinite(limit) ? Math.max(0, limit) : undefined);
const concurrency = 8;
let cursor = 0;
const results = [];

async function check(url, ids) {
  try {
    let response = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(10000) });
    if ([403, 405, 501].includes(response.status)) {
      response = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-0' }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
      await response.body?.cancel();
    }
    return { url, ids, status: response.status, ok: response.ok };
  } catch (error) {
    return { url, ids, status: 'NETWORK ERROR', ok: false, error: error.message };
  }
}

await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, async () => {
  while (cursor < pending.length) {
    const [url, ids] = pending[cursor++];
    results.push(await check(url, ids));
  }
}));

results.sort((a, b) => Number(a.ok) - Number(b.ok) || String(a.status).localeCompare(String(b.status)) || a.url.localeCompare(b.url));
const failed = results.filter((result) => !result.ok);
const networkErrors = failed.filter((result) => result.status === 'NETWORK ERROR');
const httpErrors = failed.filter((result) => result.status !== 'NETWORK ERROR');
const localAssets = assets.filter((asset) => asset.localPath).length;
console.log(`FOGLOG media URL check · ${results.length}/${entries.length} unique remote URLs checked (${assets.length} asset records; ${localAssets} local).`);
console.log(`${results.length - failed.length} reachable · ${httpErrors.length} HTTP errors · ${networkErrors.length} unverified network errors.`);
for (const result of httpErrors) console.error(`- HTTP ${result.status} ${result.ids.join(', ')} ${result.url}`);
if (networkErrors.length) {
  const groups = new Map();
  for (const result of networkErrors) {
    const host = new URL(result.url).hostname;
    const group = groups.get(host) || { count: 0, examples: [] };
    group.count += 1;
    if (group.examples.length < 3) group.examples.push(result.url);
    groups.set(host, group);
  }
  console.error('Network errors do not confirm that an asset URL is broken. Outbound access may be unavailable; these URLs remain unverified.');
  for (const [host, group] of groups) console.error(`- ${host}: ${group.count} unverified URL(s); examples: ${group.examples.join(', ')}`);
}
if (pending.length < entries.length) console.log(`Limited run: ${pending.length} of ${entries.length} URLs. Use without --limit to check all.`);
if (httpErrors.length) process.exitCode = 1;
else if (networkErrors.length) process.exitCode = 2;
