import { normalizeSearch } from './search-normalize.js';

export function filterGlossary(entries, query = '', category = 'all') {
  const needle = normalizeSearch(query);
  return entries.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!needle) return true;
    const searchable = normalizeSearch([
      entry.term,
      entry.localizedTerm,
      entry.definition,
      entry.example,
      entry.commonMistake,
      ...(entry.aliases || []),
    ].filter(Boolean).join(' '));
    return searchable.includes(needle);
  });
}

export function classifyPracticeSkillCheck(angle) {
  const position = ((Number(angle) % 360) + 360) % 360;
  if (position >= 280 && position <= 296) return 'great';
  if (position >= 245 && position <= 319) return 'good';
  return 'miss';
}
