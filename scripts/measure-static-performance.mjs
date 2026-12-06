import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { normalizeSearch } from '../src/lib/search-normalize.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(root, `src/data/generated/${name}.json`), 'utf8'));
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('Production output is missing. Run bun run build first.');
const bytes = (file) => fs.readFileSync(file);
const gzipBytes = (file) => gzipSync(bytes(file)).byteLength;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : [file];
});
const files = walk(dist);
const js = files.filter((file) => file.startsWith(path.join(dist, '_astro')) && file.endsWith('.js'));
const css = files.filter((file) => file.startsWith(path.join(dist, '_astro')) && file.endsWith('.css'));
const htmlRoutes = files.filter((file) => file.endsWith('.html'));
const homePath = path.join(dist, 'index.html');
const homeHtml = bytes(homePath).toString('utf8');
const jsNames = [...new Set([...homeHtml.matchAll(/\/_astro\/([^"?]+\.js)/g)].map((match) => match[1]))];
const cssNames = [...new Set([...homeHtml.matchAll(/\/_astro\/([^"?]+\.css)/g)].map((match) => match[1]))];
const homeJs = jsNames.map((name) => path.join(dist, '_astro', name)).filter(fs.existsSync);
const homeCss = cssNames.map((name) => path.join(dist, '_astro', name)).filter(fs.existsSync);
const routeFiles = Object.fromEntries([
  ['home', 'index.html'], ['killers', 'killers/index.html'], ['survivors', 'survivors/index.html'],
  ['perks', 'perks/index.html'], ['addons', 'addons/index.html'], ['builds', 'builds/index.html'],
  ['killerDetail', 'killers/the-trapper/index.html'],
].map(([name, relative]) => {
  const file = path.join(dist, relative);
  return [name, fs.existsSync(file) ? { rawBytes: fs.statSync(file).size, gzipBytes: gzipBytes(file) } : null];
}));

const index = readJson('search-index').groups;
function score(needle, haystack, title) {
  if (!needle) return 0;
  if (title === needle) return 0;
  if (title.startsWith(needle)) return 1;
  if (haystack.includes(needle)) return 2;
  let cursor = 0;
  let gaps = 0;
  for (const char of needle.replaceAll(' ', '')) {
    const next = haystack.indexOf(char, cursor);
    if (next < 0) return null;
    gaps += next - cursor;
    cursor = next + 1;
  }
  return 3 + gaps;
}
function search(query) {
  const term = normalizeSearch(query);
  return index.flatMap((group) => {
    const best = [];
    for (const item of group.items) {
      const itemScore = score(term, item.normalizedSearch, item.normalizedTitle);
      if (itemScore === null) continue;
      const record = { item, score: itemScore };
      const at = best.findIndex((entry) => entry.score > record.score);
      if (at < 0) best.push(record); else best.splice(at, 0, record);
      if (best.length > group.limit) best.pop();
    }
    return best;
  });
}
function sample(fn, runs = 100) {
  for (let i = 0; i < 10; i++) fn();
  const values = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    values.push(performance.now() - start);
  }
  values.sort((a, b) => a - b);
  return { medianMs: Number(values[Math.floor(values.length * 0.5)].toFixed(3)), p95Ms: Number(values[Math.floor(values.length * 0.95)].toFixed(3)), runs };
}
const queries = ['trapper', 'shadow', 'survivor', 'macmillan', 'máy phát', 'looping'];
const searchTiming = sample(() => queries.forEach(search), 100);
const perks = readJson('perks');
const perkText = new Map(perks.map((perk) => [perk.id, normalizeSearch(`${perk.name} ${(perk.aliases || []).join(' ')} ${(perk.historicalNames || []).join(' ')} ${perk.localizedName || ''} ${perk.summary || ''} ${perk.sourceKiller || ''} ${perk.sourceSurvivor || ''}`)]));
const perkFilteringTiming = sample(() => {
  const term = normalizeSearch('chase');
  perks.filter((perk) => perkText.get(perk.id).includes(term) && (perk.categories || []).includes('chase') && (perk.role === 'survivor' || !perk.role));
}, 200);
const homeArtifact = {
  htmlRawBytes: Buffer.byteLength(homeHtml),
  htmlGzipBytes: gzipSync(homeHtml).byteLength,
  referencedJsFiles: homeJs.length,
  referencedJsRawBytes: homeJs.reduce((sum, file) => sum + fs.statSync(file).size, 0),
  referencedJsGzipBytes: homeJs.reduce((sum, file) => sum + gzipBytes(file), 0),
  referencedCssFiles: homeCss.length,
  referencedCssRawBytes: homeCss.reduce((sum, file) => sum + fs.statSync(file).size, 0),
  referencedCssGzipBytes: homeCss.reduce((sum, file) => sum + gzipBytes(file), 0),
};
const omittedArtifacts = new Set(['runtime-assets.json', 'search-index.json', 'local-dbd-asset-index.json', 'local-dbd-asset-report.json', 'content-version.json']);
const canonicalGenerated = walk(path.join(root, 'src/data/generated')).filter((file) => file.endsWith('.json') && !omittedArtifacts.has(path.basename(file)));
const canonicalBytes = canonicalGenerated.reduce((sum, file) => sum + fs.statSync(file).size, 0);
const output = {
  note: 'Local artifact and Node microbenchmark measurements. Gzip sums are per-file artifact estimates; they do not represent browser requests, network timing, or Core Web Vitals.',
  production: { staticHtmlRoutes: htmlRoutes.length, javascriptFiles: js.length, javascriptRawBytes: js.reduce((sum, file) => sum + fs.statSync(file).size, 0), javascriptGzipBytes: js.reduce((sum, file) => sum + gzipBytes(file), 0), cssFiles: css.length, cssRawBytes: css.reduce((sum, file) => sum + fs.statSync(file).size, 0), cssGzipBytes: css.reduce((sum, file) => sum + gzipBytes(file), 0) },
  homepageReferencedPayload: homeArtifact,
  routeHtml: routeFiles,
  generatedContent: { canonicalDatasets: canonicalGenerated.length, canonicalRawBytes: canonicalBytes, runtimeAssetsBytes: fs.statSync(path.join(root, 'src/data/generated/runtime-assets.json')).size, searchIndexBytes: fs.statSync(path.join(root, 'src/data/generated/search-index.json')).size },
  searchBenchmark: { records: index.reduce((sum, group) => sum + group.items.length, 0), queries: queries.length, ...searchTiming },
  perkFilterBenchmark: { records: perks.length, ...perkFilteringTiming },
};
console.log(JSON.stringify(output, null, 2));
