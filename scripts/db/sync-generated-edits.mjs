import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database } from 'bun:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dataDir = path.join(root, 'src/data/generated');
const dbPath = process.env.FOGLOG_DB_PATH || path.join(root, 'database/foglog.sqlite');
const db = new Database(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
const read = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, `${name}.json`), 'utf8'));
const updateCharacter = db.query('UPDATE characters SET slug = ?, name = ?, origin = ?, payload_json = ? WHERE id = ?');
const updatePerk = db.query('UPDATE perks SET slug = ?, role = ?, owner_character_id = ?, name = ?, payload_json = ? WHERE id = ?');
const updateAddon = db.query('UPDATE addons SET slug = ?, killer_id = ?, name = ?, payload_json = ? WHERE id = ?');
const updatePower = db.query('UPDATE powers SET killer_id = ?, payload_json = ? WHERE id = ?');
const updateBuild = db.query('UPDATE builds SET slug = ?, role = ?, character_id = ?, name = ?, payload_json = ? WHERE id = ?');
const updateChapter = db.query('UPDATE chapters SET slug = ?, name = ?, payload_json = ? WHERE id = ?');
const updateArticle = db.query('UPDATE articles SET payload_json = ? WHERE article_type = ? AND character_id = ?');
const updateReference = db.query('UPDATE source_references SET url = ?, title = ?, payload_json = ? WHERE id = ?');
const updateAsset = db.query('UPDATE media_assets SET entity_id = ?, asset_type = ?, local_path = ?, remote_url = ?, render_allowed = ?, display_order = ?, payload_json = ? WHERE id = ?');
const insertAsset = db.query('INSERT INTO media_assets(id, entity_id, asset_type, local_path, remote_url, render_allowed, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
const updateKnowledge = db.query('UPDATE knowledge_entries SET slug = ?, name = ?, payload_json = ? WHERE id = ? AND entry_type = ?');
const updateInteraction = db.query('UPDATE item_interactions SET effect = ? WHERE item_id = ?');
const putDocument = db.query('INSERT INTO content_documents(name, payload_json) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET payload_json = excluded.payload_json');
const tx = db.transaction(() => {
  let updated = 0;
  for (const collection of ['killers', 'survivors']) {
    const value = read(collection);
    const records = collection === 'survivors' ? value.records : value;
    records.forEach((row) => { updated += updateCharacter.run(row.slug, row.name, row.origin || null, JSON.stringify(row), row.id).changes; });
    if (collection === 'survivors') putDocument.run('survivors-meta', JSON.stringify({ supportedVersion: value.supportedVersion, verifiedAt: value.verifiedAt, sourceIds: value.sourceIds }));
  }
  for (const row of read('perks')) updated += updatePerk.run(row.slug, row.role || 'killer', row.ownerCharacterId || row.killerId || row.survivorId || null, row.name, JSON.stringify(row), row.id).changes;
  for (const row of read('addons')) updated += updateAddon.run(row.slug, row.killerId, row.name, JSON.stringify(row), row.id).changes;
  for (const row of read('powers')) updated += updatePower.run(row.killerId, JSON.stringify(row), row.id).changes;
  for (const [collection, role] of [['builds', 'killer'], ['survivor-builds', 'survivor']]) {
    const value = read(collection);
    const records = collection === 'survivor-builds' ? value.records : value;
    records.forEach((row) => { updated += updateBuild.run(row.slug, row.role || role, row.killerId || row.displaySurvivorId || null, row.name, JSON.stringify(row), row.id).changes; });
    if (collection === 'survivor-builds') putDocument.run('survivor-builds-meta', JSON.stringify({ supportedVersion: value.supportedVersion, verifiedAt: value.verifiedAt }));
  }
  for (const row of read('chapters')) updated += updateChapter.run(row.slug || row.id.replace(/^chapter\./, ''), row.name, JSON.stringify(row), row.id).changes;
  for (const [collection, type] of [['guides', 'guide'], ['lore', 'lore']]) for (const row of read(collection)) updated += updateArticle.run(JSON.stringify(row), type, row.killerId).changes;
  for (const row of read('references')) updated += updateReference.run(row.url, row.title, JSON.stringify(row), row.id).changes;
  for (const [collection, type] of [['items', 'item'], ['offerings', 'offering'], ['status-effects', 'status-effect']]) {
    for (const row of read(collection)) updated += updateKnowledge.run(row.slug, row.name, JSON.stringify(row), row.id, type).changes;
  }
  for (const row of read('item-interactions')) updated += updateInteraction.run(row.effect, row.id).changes;
  const assets = read('media-assets');
  const ids = new Set();
  assets.forEach((asset, position) => {
    if (!asset.id || !asset.entityId || !asset.type || ids.has(asset.id)) throw new Error(`Invalid or duplicate media asset ID: ${asset.id || '(missing)'}`);
    ids.add(asset.id);
    const values = [asset.entityId, asset.type, asset.localPath || null, asset.remoteUrl || null, asset.availabilityStatus === 'local-source-missing' ? 0 : 1, position, JSON.stringify(asset)];
    if (db.query('SELECT 1 AS found FROM media_assets WHERE id = ?').get(asset.id)) updated += updateAsset.run(...values, asset.id).changes;
    else { insertAsset.run(asset.id, ...values); updated++; }
  });
  const nonDocuments = new Set(['killers', 'survivors', 'perks', 'addons', 'powers', 'builds', 'survivor-builds', 'chapters', 'guides', 'lore', 'references', 'media-assets', 'killer-tier-rankings', 'items', 'offerings', 'status-effects', 'item-interactions', 'runtime-assets', 'search-index', 'local-dbd-asset-index', 'local-dbd-asset-report', 'content-version']);
  for (const file of fs.readdirSync(dataDir).filter((name) => name.endsWith('.json'))) {
    const name = file.slice(0, -5);
    if (!nonDocuments.has(name) && db.query('SELECT 1 AS found FROM content_documents WHERE name = ?').get(name)) {
      putDocument.run(name, fs.readFileSync(path.join(dataDir, file), 'utf8').trim());
    }
  }
  return { updatedRows: updated, mediaAssets: assets.length };
});
try {
  const report = tx();
  const violations = db.query('PRAGMA foreign_key_check').all();
  if (violations.length) throw new Error(`Generated edit sync violates SQLite foreign keys: ${JSON.stringify(violations.slice(0, 8))}`);
  console.log(`Saved build-time asset pipeline edits into SQLite: ${JSON.stringify(report)}.`);
} finally {
  db.close();
}
