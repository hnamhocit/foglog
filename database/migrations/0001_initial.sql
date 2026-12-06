CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  role TEXT NOT NULL CHECK (role IN ('killer', 'survivor')),
  name TEXT NOT NULL,
  origin TEXT CHECK (origin IS NULL OR origin IN ('original', 'licensed')),
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE INDEX IF NOT EXISTS characters_role_order_idx ON characters(role, display_order);
CREATE TABLE IF NOT EXISTS character_perks (
  character_id TEXT NOT NULL REFERENCES characters(id) ON UPDATE CASCADE ON DELETE CASCADE,
  perk_id TEXT NOT NULL REFERENCES perks(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (character_id, perk_id),
  UNIQUE (character_id, position)
);

CREATE TABLE IF NOT EXISTS perks (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  role TEXT NOT NULL CHECK (role IN ('killer', 'survivor')),
  owner_character_id TEXT REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE INDEX IF NOT EXISTS perks_owner_order_idx ON perks(owner_character_id, display_order);
CREATE INDEX IF NOT EXISTS perks_role_order_idx ON perks(role, display_order);

CREATE TABLE IF NOT EXISTS addons (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  killer_id TEXT NOT NULL REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE INDEX IF NOT EXISTS addons_killer_order_idx ON addons(killer_id, display_order);

CREATE TABLE IF NOT EXISTS powers (
  id TEXT PRIMARY KEY,
  killer_id TEXT NOT NULL UNIQUE REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);

CREATE TABLE IF NOT EXISTS builds (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  role TEXT NOT NULL CHECK (role IN ('killer', 'survivor')),
  character_id TEXT REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE INDEX IF NOT EXISTS builds_role_order_idx ON builds(role, display_order);
CREATE INDEX IF NOT EXISTS builds_character_order_idx ON builds(character_id, display_order);

CREATE TABLE IF NOT EXISTS build_perks (
  build_id TEXT NOT NULL REFERENCES builds(id) ON UPDATE CASCADE ON DELETE CASCADE,
  perk_id TEXT NOT NULL REFERENCES perks(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (build_id, position),
  UNIQUE (build_id, perk_id)
);
CREATE TABLE IF NOT EXISTS build_addons (
  build_id TEXT NOT NULL REFERENCES builds(id) ON UPDATE CASCADE ON DELETE CASCADE,
  addon_id TEXT NOT NULL REFERENCES addons(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (build_id, position),
  UNIQUE (build_id, addon_id)
);

CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug GLOB '[a-z0-9]*' AND slug NOT GLOB '*[^a-z0-9-]*'),
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE TABLE IF NOT EXISTS chapter_killers (
  chapter_id TEXT NOT NULL REFERENCES chapters(id) ON UPDATE CASCADE ON DELETE CASCADE,
  killer_id TEXT NOT NULL REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (chapter_id, killer_id),
  UNIQUE (chapter_id, position)
);

CREATE TABLE IF NOT EXISTS articles (
  article_type TEXT NOT NULL CHECK (article_type IN ('guide', 'lore')),
  character_id TEXT NOT NULL REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  PRIMARY KEY (article_type, character_id)
);

CREATE TABLE IF NOT EXISTS source_references (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL CHECK (url GLOB 'https://*'),
  title TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE INDEX IF NOT EXISTS source_references_order_idx ON source_references(display_order);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  entity_id TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  local_path TEXT,
  remote_url TEXT,
  render_allowed INTEGER NOT NULL CHECK (render_allowed IN (0, 1)),
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE INDEX IF NOT EXISTS media_assets_entity_idx ON media_assets(entity_id, asset_type);

CREATE TABLE IF NOT EXISTS tier_lists (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);
CREATE TABLE IF NOT EXISTS tier_list_entries (
  tier_list_id TEXT NOT NULL REFERENCES tier_lists(id) ON UPDATE CASCADE ON DELETE CASCADE,
  killer_id TEXT NOT NULL REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  tier TEXT NOT NULL CHECK (tier IN ('S', 'A', 'B', 'C', 'D')),
  source_tier TEXT NOT NULL CHECK (source_tier IN ('S', 'A+', 'A', 'A-', 'B', 'C', 'D')),
  rationale TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  PRIMARY KEY (tier_list_id, killer_id),
  UNIQUE (tier_list_id, position)
);
CREATE INDEX IF NOT EXISTS tier_entries_display_idx ON tier_list_entries(tier_list_id, tier, position);

CREATE TABLE IF NOT EXISTS content_documents (
  name TEXT PRIMARY KEY CHECK (name GLOB '[a-z0-9]*' AND name NOT GLOB '*[^a-z0-9-]*'),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json))
);

CREATE TABLE IF NOT EXISTS addon_catalog_entries (
  killer_id TEXT NOT NULL REFERENCES characters(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  addon_id TEXT NOT NULL REFERENCES addons(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (killer_id, addon_id),
  UNIQUE (killer_id, position)
);

PRAGMA user_version = 1;
