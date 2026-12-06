const TIERS = ['S', 'A', 'B', 'C', 'D'];
export const TIER_BOARD_STORAGE_KEY = 'foglog-tier-boards';
const rankMap = (placements) => Object.fromEntries(placements.map((item) => [item.killerId, item.tier]));
const validRanks = (value, killers) => value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).filter(([id, tier]) => killers.some((killer) => killer.id === id) && TIERS.includes(tier)))
  : {};

export function defaultTierBoards(ranking) {
  return {
    meta: rankMap(ranking.placements),
    lore: {},
    metaOrder: ranking.placements.map((item) => item.killerId),
    loreOrder: [],
  };
}

export function loadTierBoards(serialized, killers, ranking) {
  const defaults = defaultTierBoards(ranking);
  let stored;
  try { stored = JSON.parse(serialized || 'null'); } catch { return defaults; }
  if (!stored) return defaults;
  if (stored.schemaVersion === 2) return {
    meta: validRanks(stored.meta, killers),
    lore: validRanks(stored.lore, killers),
    metaOrder: Array.isArray(stored.metaOrder) ? stored.metaOrder : defaults.metaOrder,
    loreOrder: Array.isArray(stored.loreOrder) ? stored.loreOrder : [],
  };
  // Earlier saves stored only custom placements; merge them over the official default.
  const meta = Object.hasOwn(stored, 'meta') ? { ...(Object.keys(stored.meta || {}).length ? defaults.meta : {}), ...validRanks(stored.meta, killers) } : defaults.meta;
  return { ...defaults, meta, lore: validRanks(stored.lore, killers), loreOrder: [] };
}

export function serializeTierBoards(boards) {
  return JSON.stringify({ schemaVersion: 2, meta: boards.meta, lore: boards.lore, metaOrder: boards.metaOrder, loreOrder: boards.loreOrder });
}
