import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database } from 'bun:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dbPath = process.env.FOGLOG_DB_PATH || path.join(root, 'database/foglog.sqlite');
const outputDir = process.env.FOGLOG_STATIC_OUTPUT_DIR || path.join(root, 'src/data/generated');
const repoDir = process.env.FOGLOG_REPOSITORY_DIR || path.join(root, 'src/data/repositories');
const db = new Database(dbPath, { readonly: true });
db.exec('PRAGMA foreign_keys = ON;');
const version = db.query('PRAGMA user_version').get().user_version;
if (version !== 2) throw new Error(`Expected SQLite schema v2; found v${version}. Run bun run db:migrate first.`);
const rows = (table) => db.query(`SELECT payload_json FROM ${table} ORDER BY display_order`).all().map(({ payload_json }) => JSON.parse(payload_json));
const documents = db.query('SELECT name, payload_json FROM content_documents ORDER BY name').all();
const doc = new Map(documents.map(({ name, payload_json }) => [name, JSON.parse(payload_json)]));
const allCharacters = db.query('SELECT role, payload_json FROM characters ORDER BY display_order').all();
const allBuilds = db.query('SELECT role, payload_json FROM builds ORDER BY display_order').all();
const output = new Map();
const add = (name, value) => output.set(name, value);
add('killers', allCharacters.filter((row) => row.role === 'killer').map((row) => JSON.parse(row.payload_json)));
const survivorMeta = doc.get('survivors-meta') || {};
add('survivors', { ...survivorMeta, records: allCharacters.filter((row) => row.role === 'survivor').map((row) => JSON.parse(row.payload_json)) });
add('perks', rows('perks'));
add('addons', rows('addons'));
add('powers', rows('powers'));
add('builds', allBuilds.filter((row) => row.role === 'killer').map((row) => JSON.parse(row.payload_json)));
add('survivor-builds', { ...(doc.get('survivor-builds-meta') || {}), records: allBuilds.filter((row) => row.role === 'survivor').map((row) => JSON.parse(row.payload_json)) });
add('chapters', rows('chapters'));
add('guides', db.query("SELECT payload_json FROM articles WHERE article_type = 'guide' ORDER BY display_order").all().map((row) => JSON.parse(row.payload_json)));
add('lore', db.query("SELECT payload_json FROM articles WHERE article_type = 'lore' ORDER BY display_order").all().map((row) => JSON.parse(row.payload_json)));
add('references', rows('source_references'));
add('media-assets', rows('media_assets'));
for (const [name, type] of [['items', 'item'], ['offerings', 'offering'], ['status-effects', 'status-effect']]) {
  add(name, db.query('SELECT payload_json FROM knowledge_entries WHERE entry_type = ? ORDER BY display_order').all(type).map((row) => JSON.parse(row.payload_json)));
}
add('item-interactions', db.query('SELECT item_id AS id, effect FROM item_interactions ORDER BY position').all());
const tierList = db.query('SELECT id, title, version, payload_json FROM tier_lists ORDER BY rowid LIMIT 1').get();
if (tierList) {
  const meta = JSON.parse(tierList.payload_json);
  const placements = db.query('SELECT payload_json FROM tier_list_entries WHERE tier_list_id = ? ORDER BY position').all(tierList.id).map((row) => JSON.parse(row.payload_json));
  add('killer-tier-rankings', { ...meta, placements });
}
for (const [name, value] of doc) {
  if (name === 'survivors-meta' || name === 'survivor-builds-meta') continue;
  add(name, value);
}
add('runtime-assets', []);
add('search-index', { groups: [] });
add('local-dbd-asset-index', {});
add('local-dbd-asset-report', {});

if (!output.has('item-interactions')) throw new Error('Database is missing the item-interactions dataset.');
const expected = new Map([['killers', Array.isArray(output.get('killers'))], ['perks', Array.isArray(output.get('perks'))], ['addons', Array.isArray(output.get('addons'))], ['references', Array.isArray(output.get('references'))], ['media-assets', Array.isArray(output.get('media-assets'))]]);
for (const [name, valid] of expected) if (!valid) throw new Error(`Generated ${name} must be an array.`);
if (!Array.isArray(output.get('survivors')?.records) || !Array.isArray(output.get('survivor-builds')?.records)) throw new Error('Generated Survivor documents have invalid wrappers.');
const validateRecords = (name, records, { requireId = true, requireSlug = false } = {}) => {
  const ids = new Set();
  const slugs = new Set();
  for (const row of records) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`${name}: expected record objects.`);
    if (requireId && (typeof row.id !== 'string' || !row.id)) throw new Error(`${name}: a record is missing its stable ID.`);
    if (row.id && ids.has(row.id)) throw new Error(`${name}: duplicate ID ${row.id}.`);
    if (row.id) ids.add(row.id);
    if (requireSlug && (typeof row.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug))) throw new Error(`${name}: a record has an invalid or missing URL-safe slug.`);
    if (row.slug && slugs.has(row.slug)) throw new Error(`${name}: duplicate slug ${row.slug}.`);
    if (row.slug) slugs.add(row.slug);
  }
};
for (const name of ['killers', 'perks', 'addons', 'builds', 'items', 'offerings', 'status-effects']) validateRecords(name, output.get(name), { requireSlug: true });
for (const name of ['powers', 'chapters', 'references', 'media-assets', 'item-interactions']) validateRecords(name, output.get(name));
validateRecords('survivors', output.get('survivors').records, { requireSlug: true });
validateRecords('survivor-builds', output.get('survivor-builds').records, { requireSlug: true });
for (const [name, value] of output) JSON.parse(JSON.stringify(value));

fs.mkdirSync(outputDir, { recursive: true });
const allowedGenerated = new Set([...output.keys()].map((name) => `${name}.json`).concat('content-version.json'));
for (const filename of fs.readdirSync(outputDir)) if (filename.endsWith('.json') && !allowedGenerated.has(filename)) fs.rmSync(path.join(outputDir, filename), { force: true });
const digest = crypto.createHash('sha256');
let generatedBytes = 0;
for (const [name, value] of [...output].sort(([a], [b]) => a.localeCompare(b))) {
  const json = JSON.stringify(value);
  JSON.parse(json);
  const filename = `${name}.json`;
  const outputPath = path.join(outputDir, filename);
  const externallyGenerated = name === 'local-dbd-asset-index' || name === 'local-dbd-asset-report';
  if (!externallyGenerated || !fs.existsSync(outputPath)) fs.writeFileSync(outputPath, `${json}\n`);
  if (externallyGenerated) continue;
  generatedBytes += Buffer.byteLength(json);
  digest.update(filename).update('\0').update(json).update('\0');
}
const contentHash = digest.digest('hex');
const manifest = { schemaVersion: version, contentVersion: contentHash, generatedFrom: `sqlite-schema-${version}` };
fs.writeFileSync(path.join(outputDir, 'content-version.json'), `${JSON.stringify(manifest)}\n`);
generatedBytes += Buffer.byteLength(JSON.stringify(manifest));

const repositoryNames = [...output.keys()];
fs.mkdirSync(repoDir, { recursive: true });
const allowedRepositories = new Set(repositoryNames.flatMap((name) => [`${name}.js`, `${name}.d.ts`]).concat(['index.js', 'index.d.ts']));
for (const filename of fs.readdirSync(repoDir)) if ((filename.endsWith('.js') || filename.endsWith('.d.ts')) && !allowedRepositories.has(filename)) fs.rmSync(path.join(repoDir, filename), { force: true });
const arrayDatasets = new Set(['killers', 'perks', 'addons', 'powers', 'builds', 'chapters', 'guides', 'lore', 'references', 'media-assets', 'items', 'offerings', 'status-effects', 'item-interactions', 'addon-catalogs', 'archetypes', 'missing-artwork-manifest', 'survivor-playstyles', 'updates', 'runtime-assets', 'academy-lessons', 'gameplay-glossary']);
const functionDeclarations = {
  killers: 'export declare function getKillers(): DataRecord[];\nexport declare function getKillerBySlug(slug: string): DataRecord | undefined;\nexport declare function getKillerById(id: string): DataRecord | undefined;',
  survivors: 'export declare function getSurvivors(): DataRecord[];\nexport declare function getSurvivorBySlug(slug: string): DataRecord | undefined;\nexport declare function getSurvivorById(id: string): DataRecord | undefined;',
  perks: 'export declare function getPerks(): DataRecord[];\nexport declare function getPerkBySlug(slug: string): DataRecord | undefined;\nexport declare function getPerksByCharacter(characterId: string): DataRecord[];',
  addons: 'export declare function getAddons(): DataRecord[];\nexport declare function getAddonBySlug(slug: string): DataRecord | undefined;\nexport declare function getAddonsByKiller(killerId: string): DataRecord[];',
  'killer-tier-rankings': 'export declare function getTierList(id?: string): DataRecord | undefined;\nexport declare function getTierEntries(tier: string): DataRecord[];',
  'search-index': 'export declare function searchContent(query: string, limit?: number): DataRecord[];',
};
for (const name of repositoryNames) {
  const exportName = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
  const functions = {
    killers: `export const getKillers = () => data;\nconst bySlug = new Map(data.map((row) => [row.slug, row]));\nexport const getKillerBySlug = (slug) => bySlug.get(slug);\nexport const getKillerById = (id) => data.find((row) => row.id === id);`,
    survivors: `export const getSurvivors = () => data.records;\nconst bySlug = new Map(data.records.map((row) => [row.slug, row]));\nexport const getSurvivorBySlug = (slug) => bySlug.get(slug);\nexport const getSurvivorById = (id) => data.records.find((row) => row.id === id);`,
    perks: `export const getPerks = () => data;\nconst bySlug = new Map(data.map((row) => [row.slug, row]));\nexport const getPerkBySlug = (slug) => bySlug.get(slug);\nexport const getPerksByCharacter = (characterId) => data.filter((row) => (row.ownerCharacterId || row.killerId || row.survivorId) === characterId);`,
    addons: `export const getAddons = () => data;\nconst bySlug = new Map(data.map((row) => [row.slug, row]));\nexport const getAddonBySlug = (slug) => bySlug.get(slug);\nexport const getAddonsByKiller = (killerId) => data.filter((row) => row.killerId === killerId);`,
    'killer-tier-rankings': `export const getTierList = (id = data.id) => id === data.id ? data : undefined;\nexport const getTierEntries = (tier) => data.placements.filter((row) => row.tier === tier);`,
    'search-index': `const normalized = data.groups.flatMap((group) => group.items.map((item) => ({ item, text: item.normalizedSearch || normalize(item.search || item.label || ''), title: item.normalizedTitle || normalize(item.label || ''), group: group.title })));\nfunction score(query, item) { if (item.title === query) return 0; if (item.title.startsWith(query)) return 1; if (item.text.includes(query)) return 2; let cursor = 0; let gaps = 0; for (const char of query.replaceAll(' ', '')) { const next = item.text.indexOf(char, cursor); if (next < 0) return null; gaps += next - cursor; cursor = next + 1; } return 3 + gaps; }\nexport const searchContent = (query, limit = 20) => { const q = normalize(query); if (!q || limit < 1) return []; const best = []; for (const row of normalized) { const value = score(q, row); if (value === null) continue; const result = { ...row, score: value }; let low = 0; let high = best.length; while (low < high) { const mid = (low + high) >> 1; if (result.score < best[mid].score || (result.score === best[mid].score && result.item.label.localeCompare(best[mid].item.label) < 0)) high = mid; else low = mid + 1; } if (low < limit) { best.splice(low, 0, result); if (best.length > limit) best.pop(); } } return best.map(({ item }) => item); };`,
  }[name] || `export const get${exportName[0].toUpperCase()}${exportName.slice(1)} = () => data;`;
  const normalizeImport = name === 'search-index' ? `import { normalizeSearch as normalize } from '../../lib/search-normalize.js';\n` : '';
  const source = `${normalizeImport}import data from '../generated/${name}.json';\n\n/** @type {typeof data} */\nexport const ${exportName} = data;\n${functions}\nexport default data;\n`;
  fs.writeFileSync(path.join(repoDir, `${name}.js`), source);
  const dataType = arrayDatasets.has(name)
    ? 'DataRecord[]'
    : name === 'survivors' || name === 'survivor-builds'
      ? '{ records: DataRecord[]; [key: string]: any }'
      : name === 'killer-tier-rankings'
        ? 'DataRecord & { placements: DataRecord[] }'
        : name === 'search-index'
          ? '{ groups: Array<{ title: string; items: DataRecord[] }> }'
          : 'Record<string, any>';
  const declaration = `type DataRecord = { id?: string; slug?: string; name?: string; killerId?: string; ownerCharacterId?: string; [key: string]: any };\ndeclare const data: ${dataType};\nexport default data;\nexport const ${exportName}: typeof data;\n${functionDeclarations[name] || `export declare function get${exportName[0].toUpperCase()}${exportName.slice(1)}(): typeof data;`}\n`;
  fs.writeFileSync(path.join(repoDir, `${name}.d.ts`), declaration);
}
const reexports = repositoryNames.flatMap((name) => {
  const exportName = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
  return [`export { default as ${exportName} } from './${name}.js';`, `export * from './${name}.js';`];
}).join('\n');
fs.writeFileSync(path.join(repoDir, 'index.js'), `${reexports}\n`);
fs.writeFileSync(path.join(repoDir, 'index.d.ts'), `${reexports}\n`);
db.close();
console.log(`Generated ${output.size} split datasets (${generatedBytes.toLocaleString()} bytes raw), ${repositoryNames.length} typed data access modules; content version ${contentHash.slice(0, 16)}.`);
