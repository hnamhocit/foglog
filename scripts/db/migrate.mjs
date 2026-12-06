import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database } from 'bun:sqlite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dbPath = process.env.FOGLOG_DB_PATH || path.join(root, 'database/foglog.sqlite');
const migrations = [
  { version: 1, file: '0001_initial.sql' },
  { version: 2, file: '0002_knowledge_entities.sql' },
];
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath, { create: true });
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = DELETE;');
const version = db.query('PRAGMA user_version').get().user_version;
if (version > migrations.length) throw new Error(`Database schema ${version} is newer than this application supports (${migrations.length}).`);
for (const migration of migrations.filter((entry) => entry.version > version)) {
  const apply = db.transaction(() => {
    db.exec(fs.readFileSync(path.join(root, 'database/migrations', migration.file), 'utf8'));
    db.query('INSERT INTO schema_migrations(version, name) VALUES (?, ?) ON CONFLICT(version) DO NOTHING').run(migration.version, migration.file);
  });
  apply();
}
const recordMigration = db.query('INSERT INTO schema_migrations(version, name) VALUES (?, ?) ON CONFLICT(version) DO NOTHING');
for (const migration of migrations) if (migration.version <= db.query('PRAGMA user_version').get().user_version) recordMigration.run(migration.version, migration.file);
const failed = db.query('PRAGMA foreign_key_check').all();
if (failed.length) throw new Error(`Foreign key violations after migration: ${JSON.stringify(failed.slice(0, 10))}`);
console.log(`SQLite schema ready: v${db.query('PRAGMA user_version').get().user_version} (${path.relative(root, dbPath)})`);
db.close();
