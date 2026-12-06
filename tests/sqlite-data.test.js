import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Database } from 'bun:sqlite';
import { getKillerBySlug, getKillers } from '../src/data/repositories/killers.js';
import { getPerksByCharacter } from '../src/data/repositories/perks.js';
import { getAddonsByKiller } from '../src/data/repositories/addons.js';
import { getTierList } from '../src/data/repositories/killer-tier-rankings.js';
import { searchContent } from '../src/data/repositories/search-index.js';
import { defaultTierBoards, loadTierBoards, serializeTierBoards, TIER_BOARD_STORAGE_KEY } from '../src/lib/tier-board-state.js';

const root = path.resolve(import.meta.dir, '..');
const snapshotDir = path.join(root, 'database/legacy-snapshot');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'foglog-sqlite-test-'));
const tempDb = path.join(tempDir, 'test.sqlite');
const generatedDir = path.join(tempDir, 'generated');
const repositoriesDir = path.join(tempDir, 'repositories');
const env = { ...process.env, FOGLOG_DB_PATH: tempDb, FOGLOG_IMPORT_DIR: snapshotDir, FOGLOG_STATIC_OUTPUT_DIR: generatedDir, FOGLOG_REPOSITORY_DIR: repositoriesDir };
const run = (script) => {
  const result = spawnSync('bun', [script], { cwd: root, env, encoding: 'utf8' });
  assert.equal(result.status, 0, `${script} failed:\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
};

beforeAll(() => {
  run('scripts/db/migrate.mjs');
  run('scripts/db/import-legacy.mjs');
  run('scripts/db/generate-static-data.mjs');
});
afterAll(() => fs.rmSync(tempDir, { recursive: true, force: true }));

describe('SQLite-first content pipeline', () => {
  test('clean import preserves every legacy source dataset byte-structure', () => {
    const files = fs.readdirSync(snapshotDir).filter((file) => file.endsWith('.json'));
    expect(files.length).toBe(29);
    for (const file of files) {
      assert.deepEqual(
        JSON.parse(fs.readFileSync(path.join(generatedDir, file), 'utf8')),
        JSON.parse(fs.readFileSync(path.join(snapshotDir, file), 'utf8')),
        `${file} changed during SQLite migration`,
      );
    }
  });

  test('migration is safe to rerun and preserves relational integrity', () => {
    run('scripts/db/import-legacy.mjs');
    const db = new Database(tempDb, { readonly: true });
    expect(db.query('PRAGMA foreign_key_check').all()).toEqual([]);
    expect(db.query('SELECT version FROM schema_migrations ORDER BY version').all().map((row) => row.version)).toEqual([1, 2]);
    expect(db.query('SELECT COUNT(*) AS n FROM characters').get().n).toBe(100);
    expect(db.query('SELECT COUNT(*) AS n FROM perks').get().n).toBe(330);
    expect(db.query('SELECT COUNT(*) AS n FROM addons').get().n).toBe(900);
    expect(db.query('SELECT COUNT(*) AS n FROM tier_list_entries').get().n).toBe(45);
    expect(db.query('SELECT COUNT(*) AS n FROM item_interactions').get().n).toBe(6);
    expect(db.query('SELECT COUNT(*) AS n FROM build_perks').get().n).toBe(192);
    db.close();
  });

  test('SQLite rejects duplicate IDs and URL-safe slugs', () => {
    const db = new Database(tempDb);
    const insert = db.query('INSERT INTO characters(id, slug, role, name, display_order, payload_json) VALUES (?, ?, ?, ?, ?, ?)');
    expect(() => insert.run('killer.trapper', 'other-slug', 'killer', 'duplicate id', 999, '{}')).toThrow();
    expect(() => insert.run('killer.test', 'the-trapper', 'killer', 'duplicate slug', 999, '{}')).toThrow();
    db.close();
  });

  test('local media references resolve and generated JSON parses', () => {
    const db = new Database(tempDb, { readonly: true });
    const assets = db.query('SELECT local_path FROM media_assets WHERE local_path IS NOT NULL').all();
    expect(assets.length).toBeGreaterThan(0);
    for (const { local_path } of assets) expect(fs.existsSync(path.join(root, local_path))).toBe(true);
    db.close();
    for (const file of fs.readdirSync(generatedDir).filter((name) => name.endsWith('.json'))) {
      expect(() => JSON.parse(fs.readFileSync(path.join(generatedDir, file), 'utf8'))).not.toThrow();
    }
  });

  test('typed accessors, filters, search and official tier defaults return expected data', () => {
    expect(getKillers()).toHaveLength(45);
    expect(getKillerBySlug('the-trapper')?.id).toBe('killer.trapper');
    expect(getPerksByCharacter('killer.trapper')).toHaveLength(3);
    expect(getAddonsByKiller('killer.trapper')).toHaveLength(20);
    expect(getTierList().placements).toHaveLength(45);
    expect(searchContent('trapper', 5).length).toBeGreaterThan(0);
    expect(searchContent('trapper', 5).length).toBeLessThanOrEqual(5);
  });

  test('tier defaults, custom board storage and legacy saves retain their behavior', () => {
    const killers = getKillers();
    const ranking = getTierList();
    const initial = defaultTierBoards(ranking);
    expect(Object.keys(initial.meta)).toHaveLength(45);
    expect(initial.meta['killer.trapper']).toBeTruthy();
    expect(initial.lore).toEqual({});
    expect(TIER_BOARD_STORAGE_KEY).toBe('foglog-tier-boards');

    const custom = { ...initial, meta: { 'killer.trapper': 'S' }, lore: { 'killer.trapper': 'A' }, metaOrder: ['killer.trapper'], loreOrder: ['killer.trapper'] };
    const restored = loadTierBoards(serializeTierBoards(custom), killers, ranking);
    expect(restored).toEqual(custom);

    const legacy = loadTierBoards(JSON.stringify({ meta: { 'killer.trapper': 'D', 'killer.not-real': 'S' }, lore: {} }), killers, ranking);
    expect(legacy.meta['killer.trapper']).toBe('D');
    expect(legacy.meta['killer.not-real']).toBeUndefined();
    expect(Object.keys(legacy.meta)).toHaveLength(45);
    expect(loadTierBoards('{bad json', killers, ranking)).toEqual(initial);
  });
});
