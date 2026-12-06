CREATE TABLE IF NOT EXISTS knowledge_entries (
  id TEXT PRIMARY KEY,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('item', 'offering', 'status-effect')),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  UNIQUE (entry_type, slug)
);
CREATE INDEX IF NOT EXISTS knowledge_entries_type_order_idx ON knowledge_entries(entry_type, display_order);
CREATE TABLE IF NOT EXISTS item_interactions (
  item_id TEXT PRIMARY KEY REFERENCES knowledge_entries(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  position INTEGER NOT NULL UNIQUE CHECK (position >= 0),
  effect TEXT NOT NULL CHECK (length(trim(effect)) > 0)
);
PRAGMA user_version = 2;
