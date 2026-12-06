import { normalizeSearch as normalize } from '../../lib/search-normalize.js';
import data from '../generated/search-index.json';

/** @type {typeof data} */
export const searchIndex = data;
const normalized = data.groups.flatMap((group) => group.items.map((item) => ({ item, text: item.normalizedSearch || normalize(item.search || item.label || ''), title: item.normalizedTitle || normalize(item.label || ''), group: group.title })));
function score(query, item) { if (item.title === query) return 0; if (item.title.startsWith(query)) return 1; if (item.text.includes(query)) return 2; let cursor = 0; let gaps = 0; for (const char of query.replaceAll(' ', '')) { const next = item.text.indexOf(char, cursor); if (next < 0) return null; gaps += next - cursor; cursor = next + 1; } return 3 + gaps; }
export const searchContent = (query, limit = 20) => { const q = normalize(query); if (!q || limit < 1) return []; const best = []; for (const row of normalized) { const value = score(q, row); if (value === null) continue; const result = { ...row, score: value }; let low = 0; let high = best.length; while (low < high) { const mid = (low + high) >> 1; if (result.score < best[mid].score || (result.score === best[mid].score && result.item.label.localeCompare(best[mid].item.label) < 0)) high = mid; else low = mid + 1; } if (low < limit) { best.splice(low, 0, result); if (best.length > limit) best.pop(); } } return best.map(({ item }) => item); };
export default data;
