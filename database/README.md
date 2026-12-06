# SQLite content workflow

`database/foglog.sqlite` is the canonical content database. It is a build input and is not copied into the public site. Migrations are ordered SQL files in `database/migrations/`; the SQLite `user_version` tracks the applied schema.

The database uses relational tables for characters, perks and owners, add-ons, powers, builds and their ordered perk/add-on relations, chapters and Killer membership, guides/lore, source references, media records, official tier-list entries, and Knowledge entries. Rich descriptive fields remain as validated JSON in each row's `payload_json`; asset files remain paths, never BLOBs. Small shared settings and asset-workflow documents are in `content_documents`.

Use a SQLite editor such as DB Browser for SQLite to edit `payload_json`. When changing an indexed field such as a character slug/name, perk owner, Killer Add-on owner, or build owner, update its corresponding relational column in the same transaction. Add/remove ordered relationships in the matching junction table. `bun run db:validate` checks constraints, foreign keys, JSON, local asset paths, and the explicitly pending content counts before generation.

The initial source JSON is retained under `database/legacy-snapshot/` for audit and reproducibility. `bun run db:import` is an idempotent, non-destructive seed import: existing IDs and documents are left intact, so run it only to seed a fresh database from that snapshot. Edit the SQLite database for ongoing content changes.

## Local edit and publish flow

```sh
bun run db:validate
bun run data:generate
bun run dev
bun run qa
bun run build
```

`bun run db:migrate` applies pending schema migrations. `bun run data:generate` writes compact split datasets under ignored `src/data/generated/`, validates JSON shape, writes a content hash, and refreshes the data-access modules. Development and production builds regenerate data automatically. The static host receives only Astro output; it needs no SQLite runtime or server.

Generated data files can be deleted at any time; the next `bun run data:generate` recreates them from SQLite. Local user preferences and tier-board edits remain in browser storage and are not imported into this database.
