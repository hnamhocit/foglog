import { getTierFieldLabel } from './perk-detail-labels.js';

const TEXT_FIELD_KEYS = new Set(['description', 'effect', 'summary', 'text', 'details', 'mechanics']);
const tierLabel = (index) => `Tier ${['I', 'II', 'III'][index] || index + 1}`;

function displayValue(value) {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (Array.isArray(value)) return value.map(displayValue).join(' · ');
  return value == null ? '' : Object.values(value).map(displayValue).filter(Boolean).join(' · ');
}

function isNarrativeTier(tiers) {
  return tiers.some((tier) => {
    if (typeof tier === 'string' || typeof tier === 'number' || Array.isArray(tier) || !tier || typeof tier !== 'object') return true;
    return Object.entries(tier).some(([key, value]) => {
      const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
      const text = displayValue(value);
      return TEXT_FIELD_KEYS.has(normalizedKey) || text.length > 90 || (typeof value === 'object' && value !== null);
    });
  });
}

function narrativeEntries(tier) {
  if (typeof tier === 'string' || typeof tier === 'number') return [{ key: '$text', label: '', text: String(tier) }];
  if (!tier || typeof tier !== 'object') return [];
  if (Array.isArray(tier)) return tier.map((value, index) => ({ key: `$item-${index}`, label: '', text: displayValue(value) })).filter((entry) => entry.text);
  return Object.entries(tier).map(([key, value]) => {
    const mappedLabel = getTierFieldLabel(key);
    const label = mappedLabel === 'Thông số khác' ? 'Chi tiết bổ sung' : mappedLabel;
    const text = displayValue(value);
    return text ? { key, label, text } : null;
  }).filter(Boolean);
}

/** Build a presentation model without parsing or changing any gameplay values. */
export function getTierComparison(tiers = []) {
  if (!Array.isArray(tiers) || tiers.length === 0) return { kind: 'empty', tiers: [], shared: [], rows: [] };
  const labels = tiers.map((_, index) => tierLabel(index));

  if (isNarrativeTier(tiers)) {
    const entries = tiers.map(narrativeEntries);
    const sharedEntries = entries.length > 1
      ? entries[0].filter((entry) => entries.slice(1).every((tierEntries) => tierEntries.some((candidate) => candidate.key === entry.key && candidate.text === entry.text)))
      : [];
    const sharedKeys = new Set(sharedEntries.map((entry) => `${entry.key}\u0000${entry.text}`));
    return {
      kind: 'descriptions',
      tiers: tiers.map((_, index) => ({ label: labels[index], lines: entries[index].filter((entry) => !sharedKeys.has(`${entry.key}\u0000${entry.text}`)) })),
      shared: sharedEntries,
      rows: [],
    };
  }

  const keys = [...new Set(tiers.flatMap((tier) => Object.keys(tier)))];
  const entries = keys.map((key) => ({
    key,
    label: (() => {
      const value = getTierFieldLabel(key);
      return value === 'Thông số khác' ? 'Chi tiết bổ sung' : value;
    })(),
    values: tiers.map((tier) => tier[key]),
  }));
  const isShared = ({ values }) => values.length === tiers.length
    && values.every((value) => value !== null && value !== undefined && displayValue(value) === displayValue(values[0]));

  return {
    kind: 'structured',
    tiers: labels,
    shared: entries.filter(isShared),
    rows: entries.filter((entry) => !isShared(entry)),
  };
}

