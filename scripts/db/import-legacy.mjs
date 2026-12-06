import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database } from 'bun:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const inputDir = process.env.FOGLOG_IMPORT_DIR || path.join(root, 'database/legacy-snapshot');
const dbPath = process.env.FOGLOG_DB_PATH || path.join(root, 'database/foglog.sqlite');
const db = new Database(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
const read = (name) => JSON.parse(fs.readFileSync(path.join(inputDir, `${name}.json`), 'utf8'));
const fileNames = fs.readdirSync(inputDir).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5));
const derived = new Set(['runtime-assets', 'search-index', 'local-dbd-asset-index', 'local-dbd-asset-report']);
const importedNames = fileNames.filter((name) => !derived.has(name));
const seen = new Map();
const report = { sourceFiles: importedNames.length, records: {}, documents: 0, skippedExisting: 0 };
const duplicate = (collection, rows, key = 'id') => {
  const values = new Set();
  for (const row of rows) {
    if (!row?.[key]) throw new Error(`${collection}: a record is missing required ${key}`);
    if (values.has(row[key])) throw new Error(`${collection}: duplicate ${key} ${row[key]}`);
    values.add(row[key]);
  }
  seen.set(collection, values.size);
};
const insertDoc = db.query('INSERT INTO content_documents(name, payload_json) VALUES (?, ?) ON CONFLICT(name) DO NOTHING');
const insertRows = db.query('INSERT INTO characters(id, slug, role, name, origin, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertPerk = db.query('INSERT INTO perks(id, slug, role, owner_character_id, name, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertCharacterPerk = db.query('INSERT INTO character_perks(character_id, perk_id, position) VALUES (?, ?, ?) ON CONFLICT(character_id, perk_id) DO NOTHING');
const insertAddon = db.query('INSERT INTO addons(id, slug, killer_id, name, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertPower = db.query('INSERT INTO powers(id, killer_id, display_order, payload_json) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertBuild = db.query('INSERT INTO builds(id, slug, role, character_id, name, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertBuildPerk = db.query('INSERT INTO build_perks(build_id, perk_id, position) VALUES (?, ?, ?) ON CONFLICT(build_id, position) DO NOTHING');
const insertBuildAddon = db.query('INSERT INTO build_addons(build_id, addon_id, position) VALUES (?, ?, ?) ON CONFLICT(build_id, position) DO NOTHING');
const insertChapter = db.query('INSERT INTO chapters(id, slug, name, display_order, payload_json) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertChapterKiller = db.query('INSERT INTO chapter_killers(chapter_id, killer_id, position) VALUES (?, ?, ?) ON CONFLICT(chapter_id, killer_id) DO NOTHING');
const insertArticle = db.query('INSERT INTO articles(article_type, character_id, display_order, payload_json) VALUES (?, ?, ?, ?) ON CONFLICT(article_type, character_id) DO NOTHING');
const insertReference = db.query('INSERT INTO source_references(id, url, title, display_order, payload_json) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertAsset = db.query('INSERT INTO media_assets(id, entity_id, asset_type, local_path, remote_url, render_allowed, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertTierList = db.query('INSERT INTO tier_lists(id, title, version, payload_json) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertTierEntry = db.query('INSERT INTO tier_list_entries(tier_list_id, killer_id, tier, source_tier, rationale, position, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(tier_list_id, killer_id) DO NOTHING');
const insertCatalog = db.query('INSERT INTO addon_catalog_entries(killer_id, addon_id, position) VALUES (?, ?, ?) ON CONFLICT(killer_id, addon_id) DO NOTHING');
const insertKnowledge = db.query('INSERT INTO knowledge_entries(id, entry_type, slug, name, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING');
const insertItemInteraction = db.query('INSERT INTO item_interactions(item_id, position, effect) VALUES (?, ?, ?) ON CONFLICT(item_id) DO NOTHING');

const tx = db.transaction(() => {
  const killers = read('killers');
  const survivorDocument = read('survivors');
  const survivors = survivorDocument.records;
  duplicate('killers', killers); duplicate('survivors', survivors);
  [...killers, ...survivors].forEach((row, index) => {
    if (!row.slug || !row.name) throw new Error(`${row.id}: missing slug or name`);
    insertRows.run(row.id, row.slug, row.role || (row.id.startsWith('killer.') ? 'killer' : 'survivor'), row.name, row.origin || null, index, JSON.stringify(row));
  });
  report.records.characters = killers.length + survivors.length;
  insertDoc.run('survivors-meta', JSON.stringify({ supportedVersion: survivorDocument.supportedVersion, verifiedAt: survivorDocument.verifiedAt, sourceIds: survivorDocument.sourceIds }));

  const perks = read('perks'); duplicate('perks', perks);
  perks.forEach((row, index) => insertPerk.run(row.id, row.slug, row.role || 'killer', row.ownerCharacterId || row.killerId || row.survivorId || null, row.name, index, JSON.stringify(row)));
  [...killers, ...survivors].forEach((character) => (character.uniquePerkIds || []).forEach((perkId, position) => insertCharacterPerk.run(character.id, perkId, position)));
  report.records.perks = perks.length;
  const addons = read('addons'); duplicate('addons', addons);
  addons.forEach((row, index) => insertAddon.run(row.id, row.slug, row.killerId, row.name, index, JSON.stringify(row)));
  report.records.addons = addons.length;
  const powers = read('powers'); duplicate('powers', powers);
  powers.forEach((row, index) => insertPower.run(row.id, row.killerId, index, JSON.stringify(row)));
  report.records.powers = powers.length;

  const killerBuilds = read('builds');
  const survivorBuildDocument = read('survivor-builds');
  const survivorBuilds = survivorBuildDocument.records;
  const builds = [...killerBuilds, ...survivorBuilds]; duplicate('builds', builds);
  builds.forEach((row, index) => {
    const role = row.role || (row.id.startsWith('survivor-build.') ? 'survivor' : 'killer');
    const characterId = row.killerId || row.displaySurvivorId || null;
    insertBuild.run(row.id, row.slug, role, characterId, row.name, index, JSON.stringify(row));
    (row.perkIds || []).forEach((id, position) => insertBuildPerk.run(row.id, id, position));
    (row.addonIds || []).forEach((id, position) => insertBuildAddon.run(row.id, id, position));
  });
  report.records.builds = builds.length;
  insertDoc.run('survivor-builds-meta', JSON.stringify({ supportedVersion: survivorBuildDocument.supportedVersion, verifiedAt: survivorBuildDocument.verifiedAt }));

  const chapters = read('chapters'); duplicate('chapters', chapters);
  chapters.forEach((row, index) => {
    insertChapter.run(row.id, row.slug || row.id.replace(/^chapter\./, ''), row.name, index, JSON.stringify(row));
    (row.killerIds || []).forEach((id, position) => insertChapterKiller.run(row.id, id, position));
  });
  report.records.chapters = chapters.length;
  for (const [name, rows] of [['guides', read('guides')], ['lore', read('lore')]]) {
    duplicate(name, rows, 'killerId');
    rows.forEach((row, index) => insertArticle.run(name === 'guides' ? 'guide' : 'lore', row.killerId, index, JSON.stringify(row)));
    report.records[name] = rows.length;
  }
  const references = read('references'); duplicate('references', references);
  references.forEach((row, index) => insertReference.run(row.id, row.url, row.title, index, JSON.stringify(row)));
  report.records.references = references.length;
  const assets = read('media-assets'); duplicate('media-assets', assets);
  assets.forEach((row, index) => insertAsset.run(row.id, row.entityId, row.type, row.localPath || null, row.remoteUrl || null, row.availabilityStatus === 'local-source-missing' ? 0 : 1, index, JSON.stringify(row)));
  report.records.mediaAssets = assets.length;

  const ranking = read('killer-tier-rankings');
  const { placements = [], ...metadata } = ranking;
  insertTierList.run(ranking.id, ranking.title, ranking.version, JSON.stringify(metadata));
  duplicate('killer-tier-rankings.placements', placements, 'killerId');
  placements.forEach((row, index) => insertTierEntry.run(ranking.id, row.killerId, row.tier, row.sourceTier, row.rationale, index, JSON.stringify(row)));
  report.records.tierEntries = placements.length;
  for (const catalog of read('addon-catalogs')) {
    (catalog.addonIds || []).forEach((id, position) => insertCatalog.run(catalog.killerId, id, position));
  }
  for (const [name, type] of [['items', 'item'], ['offerings', 'offering'], ['status-effects', 'status-effect']]) {
    const entries = read(name); duplicate(name, entries);
    entries.forEach((row, index) => insertKnowledge.run(row.id, type, row.slug, row.name, index, JSON.stringify(row)));
    report.records[name] = entries.length;
  }
  const interactions = read('item-interactions'); duplicate('item-interactions', interactions);
  interactions.forEach((row, index) => insertItemInteraction.run(row.id, index, row.effect));
  report.records.itemInteractions = interactions.length;
  db.query("DELETE FROM content_documents WHERE name IN ('items', 'offerings', 'status-effects', 'item-interactions')").run();

  const structured = new Set(['killers', 'survivors', 'perks', 'addons', 'powers', 'builds', 'survivor-builds', 'guides', 'lore', 'chapters', 'references', 'media-assets', 'killer-tier-rankings', 'items', 'offerings', 'status-effects', 'item-interactions']);
  for (const name of importedNames) {
    if (structured.has(name)) continue;
    const payload = read(name);
    insertDoc.run(name, JSON.stringify(payload));
    if (db.query('SELECT changes() AS count').get().count) report.documents++;
    else report.skippedExisting++;
  }
  const buildMeta = db.query("SELECT COUNT(*) AS count FROM content_documents WHERE name IN ('survivors-meta', 'survivor-builds-meta')").get().count;
  report.documents += buildMeta;
});

try {
  tx();
  const foreignKeys = db.query('PRAGMA foreign_key_check').all();
  if (foreignKeys.length) throw new Error(`Import produced ${foreignKeys.length} foreign key violations: ${JSON.stringify(foreignKeys.slice(0, 8))}`);
  console.log(`Imported legacy JSON into SQLite: ${JSON.stringify(report)}`);
} catch (error) {
  console.error(`Legacy import rolled back: ${error.message}`);
  throw error;
} finally {
  db.close();
}
