import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database } from 'bun:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dbPath = process.env.FOGLOG_DB_PATH || path.join(root, 'database/foglog.sqlite');
const db = new Database(dbPath, { readonly: true });
db.exec('PRAGMA foreign_keys = ON;');
const errors = [];
const warnings = [];
const count = (table) => db.query(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
const fk = db.query('PRAGMA foreign_key_check').all();
if (fk.length) errors.push(`${fk.length} foreign-key violations: ${JSON.stringify(fk.slice(0, 8))}`);
const schemaVersion = db.query('PRAGMA user_version').get().user_version;
if (schemaVersion !== 2) errors.push(`Expected schema v2, received v${schemaVersion}`);
for (const [table, column] of [['characters', 'payload_json'], ['perks', 'payload_json'], ['addons', 'payload_json'], ['powers', 'payload_json'], ['builds', 'payload_json'], ['chapters', 'payload_json'], ['articles', 'payload_json'], ['source_references', 'payload_json'], ['media_assets', 'payload_json'], ['content_documents', 'payload_json']]) {
  const invalid = db.query(`SELECT COUNT(*) AS count FROM ${table} WHERE json_valid(${column}) = 0`).get().count;
  if (invalid) errors.push(`${table}: ${invalid} invalid JSON rows`);
}
const missingIds = db.query('SELECT COUNT(*) AS count FROM characters WHERE id = "" OR slug = "" OR name = ""').get().count;
if (missingIds) errors.push(`Characters missing ID, slug or name: ${missingIds}`);
const badLocalPaths = [];
for (const row of db.query('SELECT id, local_path FROM media_assets WHERE local_path IS NOT NULL').all()) {
  const target = path.resolve(root, row.local_path);
  if (!target.startsWith(`${root}${path.sep}`) || !fs.existsSync(target)) badLocalPaths.push(row.id);
}
if (badLocalPaths.length) errors.push(`Media records with invalid local asset paths (${badLocalPaths.length}): ${badLocalPaths.slice(0, 12).join(', ')}`);
const badRemoteUrls = [];
for (const row of db.query('SELECT id, payload_json FROM media_assets').all()) {
  const asset = JSON.parse(row.payload_json);
  for (const value of [asset.remoteUrl, asset.sourceUrl]) {
    if (value && (!/^https:\/\//.test(value) || !URL.canParse(value))) badRemoteUrls.push(row.id);
  }
}
if (badRemoteUrls.length) errors.push(`Media records with invalid remote URL format: ${[...new Set(badRemoteUrls)].slice(0, 12).join(', ')}`);
const incomplete = {
  completeKillerProfiles: db.query("SELECT COUNT(*) AS count FROM characters WHERE role = 'killer' AND json_extract(payload_json, '$.contentStatus') = 'complete'").get().count,
  survivorPerksPending: db.query("SELECT COUNT(*) AS count FROM perks WHERE role = 'survivor' AND json_extract(payload_json, '$.detailsStatus') = 'mechanics-pending'").get().count,
};
if (incomplete.survivorPerksPending) warnings.push(`${incomplete.survivorPerksPending} Survivor Perk records remain explicitly mechanics-pending.`);
const counts = Object.fromEntries(['characters', 'perks', 'addons', 'powers', 'builds', 'chapters', 'articles', 'source_references', 'media_assets', 'tier_list_entries'].map((table) => [table, count(table)]));
if (!counts.characters || !counts.perks || !counts.media_assets) errors.push('SQLite content is empty or incomplete. Seed from database/legacy-snapshot with bun run db:import, or restore the edited content database.');
const mirrorChecks = [
  ['characters', "id != json_extract(payload_json, '$.id') OR slug != json_extract(payload_json, '$.slug') OR name != json_extract(payload_json, '$.name')"],
  ['perks', "id != json_extract(payload_json, '$.id') OR slug != json_extract(payload_json, '$.slug') OR name != json_extract(payload_json, '$.name')"],
  ['addons', "id != json_extract(payload_json, '$.id') OR slug != json_extract(payload_json, '$.slug') OR name != json_extract(payload_json, '$.name') OR killer_id != json_extract(payload_json, '$.killerId')"],
  ['builds', "id != json_extract(payload_json, '$.id') OR slug != json_extract(payload_json, '$.slug') OR name != json_extract(payload_json, '$.name')"],
  ['source_references', "id != json_extract(payload_json, '$.id') OR url != json_extract(payload_json, '$.url') OR title != json_extract(payload_json, '$.title')"],
  ['media_assets', "id != json_extract(payload_json, '$.id') OR entity_id != json_extract(payload_json, '$.entityId') OR asset_type != json_extract(payload_json, '$.type')"],
];
for (const [table, condition] of mirrorChecks) {
  const mismatched = db.query(`SELECT COUNT(*) AS count FROM ${table} WHERE ${condition}`).get().count;
  if (mismatched) errors.push(`${table}: ${mismatched} payload/index field mismatches`);
}
const wrongPerkOwners = db.query("SELECT COUNT(*) AS count FROM perks WHERE owner_character_id IS NOT coalesce(json_extract(payload_json, '$.ownerCharacterId'), json_extract(payload_json, '$.killerId'), json_extract(payload_json, '$.survivorId'))").get().count;
if (wrongPerkOwners) errors.push(`Perks with inconsistent owner relationships: ${wrongPerkOwners}`);
const badBuildRelationships = db.query(`SELECT COUNT(*) AS count FROM builds b WHERE
  (SELECT COUNT(*) FROM build_perks bp WHERE bp.build_id = b.id) != coalesce(json_array_length(b.payload_json, '$.perkIds'), 0)
  OR (SELECT COUNT(*) FROM build_addons ba WHERE ba.build_id = b.id) != coalesce(json_array_length(b.payload_json, '$.addonIds'), 0)`).get().count;
if (badBuildRelationships) errors.push(`Builds with incomplete perk/add-on junction rows: ${badBuildRelationships}`);
const badChapterRelationships = db.query(`SELECT COUNT(*) AS count FROM chapters c WHERE
  (SELECT COUNT(*) FROM chapter_killers ck WHERE ck.chapter_id = c.id) != coalesce(json_array_length(c.payload_json, '$.killerIds'), 0)`).get().count;
if (badChapterRelationships) errors.push(`Chapters with incomplete Killer junction rows: ${badChapterRelationships}`);
console.log(JSON.stringify({ schemaVersion, counts, incomplete, warnings, errors }, null, 2));
db.close();
if (errors.length) process.exitCode = 1;
