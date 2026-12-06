import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconTypes } from '../src/lib/asset-policy.js';
import { normalizeSearch } from '../src/lib/search-normalize.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, `src/data/generated/${name}.json`), 'utf8'));
const killers = read('killers');
const powers = read('powers');
const perks = read('perks');
const addons = read('addons');
const builds = read('builds');
const lore = read('lore');
const updates = read('updates');
const academyLessons = read('academy-lessons');
const glossary = read('gameplay-glossary');
const runtimeAssets = read('runtime-assets');
const outputPath = path.join(root, 'src/data/generated/search-index.json');

const killerById = new Map(killers.map((killer) => [killer.id, killer]));
const runtimeAssetById = new Map(runtimeAssets
  .filter((asset) => asset.availabilityStatus !== 'local-source-missing')
  .map((asset) => [asset.id, asset]));
const iconByEntityId = new Map();
const localDbdByEntityId = new Map();
for (const asset of runtimeAssets) {
  if (iconTypes.has(asset.type) && asset.renderAllowed && !iconByEntityId.has(asset.entityId)) iconByEntityId.set(asset.entityId, asset);
  if (asset.sourceType === 'user-provided-local' && asset.renderAllowed && !localDbdByEntityId.has(asset.entityId)) localDbdByEntityId.set(asset.entityId, asset);
}

function imageUrlFor({ entityId, assetId }) {
  const registeredAsset = (entityId && localDbdByEntityId.get(entityId))
    || (assetId && runtimeAssetById.get(assetId))
    || (entityId && iconByEntityId.get(entityId));
  const isGameplayIcon = iconTypes.has(registeredAsset?.type);
  const asset = isGameplayIcon && !registeredAsset.renderAllowed ? undefined : registeredAsset;
  if (!asset) return null;

  const responsivePrefix = asset.responsivePrefix?.replace(/^public\/?/, '').replace(/^\//, '');
  if (responsivePrefix && asset.width > 64) return `/${responsivePrefix}-64.webp`;
  if (asset.localPath) return `/${asset.localPath.replace(/^public\/?/, '').replace(/^\//, '')}`;
  return asset.remoteUrl || null;
}

function makeGroup(title, limit, items, moreHref) {
  return {
    title,
    limit,
    moreHref,
    items: items.map((item) => ({
      ...(item.id ? { id: item.id } : {}),
      label: item.label,
      description: item.description,
      href: item.href,
      assetUrl: imageUrlFor(item),
      alt: item.alt,
      type: item.type,
      normalizedTitle: normalizeSearch(item.label),
      normalizedSearch: normalizeSearch(item.search),
    })),
  };
}

const groups = [
  makeGroup('Killer', 5, killers.map((item) => ({
    id: item.id,
    label: `${item.name} · ${item.localizedName || 'Killer'}`,
    description: `${item.realName || ''} ${item.powerName || ''} ${item.chapter || ''}`.trim(),
    href: `/killers/${item.slug}/`,
    assetId: item.artwork?.assetId,
    alt: `${item.name} portrait`,
    search: `${item.name} ${item.localizedName || ''} ${item.realName || ''} ${item.powerName || ''} ${item.chapter || ''}`,
    type: 'Killer',
  })), '/killers/'),
  makeGroup('Power', 5, powers.map((item) => {
    const killer = killerById.get(item.killerId);
    return {
      label: item.name,
      description: `${killer?.name || 'Killer'} · ${item.summary || ''}`,
      href: `/killers/${killer?.slug || ''}/#power`,
      entityId: item.id,
      assetId: item.assetId,
      alt: `${item.name} Power icon`,
      search: `${item.name} ${killer?.name || ''} ${killer?.localizedName || ''} ${item.summary || ''} ${(item.mechanics || []).join(' ')}`,
      type: 'Power',
    };
  }), '/killers/'),
  makeGroup('Perk', 6, perks.map((item) => ({
    label: item.name,
    description: `${item.role === 'survivor' ? 'Survivor' : 'Killer'} ${item.sourceSurvivor || item.sourceKiller || (item.ownerType === 'general' ? 'General Pool' : '')} ${item.localizedName || ''} ${item.summary || ''}`.trim(),
    href: `/perks/${item.slug}/`,
    entityId: item.id,
    assetId: item.assetId,
    alt: `${item.name} Perk icon`,
    search: `${item.name} ${item.localizedName || ''} ${(item.aliases || []).join(' ')} ${(item.historicalNames || []).join(' ')} ${item.sourceKiller || ''} ${item.sourceSurvivor || ''} ${item.summary || ''} ${(item.categories || []).join(' ')}`,
    type: 'Perk',
  })), '/perks/'),
  makeGroup('Add-on', 6, addons.map((item) => ({
    label: item.name,
    description: `${item.killerName || ''} · ${item.effect || item.mechanic || ''}`.trim(),
    href: `/addons/${item.slug}/`,
    entityId: item.id,
    assetId: item.assetId,
    alt: `${item.name} Add-on icon`,
    search: `${item.name} ${item.localizedName || ''} ${item.killerName || ''} ${item.effect || ''} ${item.mechanic || ''}`,
    type: 'Add-on',
  })), '/addons/'),
  makeGroup('Build', 4, builds.map((item) => {
    const killer = killerById.get(item.killerId);
    return {
      label: item.name,
      description: `${killer?.name || ''} · ${item.category} · ${item.difficulty} · ${item.description}`,
      href: `/builds/#${item.slug}`,
      assetId: killer?.artwork?.assetId,
      alt: `${killer?.name || ''} portrait`,
      search: `${item.name} ${killer?.name || ''} ${item.category} ${item.difficulty} ${item.description}`,
      type: 'Build',
    };
  }), '/builds/'),
  makeGroup('Lore', 3, lore.map((item) => {
    const killer = killerById.get(item.killerId);
    return {
      label: `${killer?.name || 'Killer'} · Lore`,
      description: item.canonicalSummary,
      href: `/lore/${killer?.slug}/`,
      assetId: killer?.artwork?.assetId,
      alt: `${killer?.name || ''} portrait`,
      search: `${killer?.name || ''} ${killer?.localizedName || ''} ${item.canonicalSummary}`,
      type: 'Lore',
    };
  }), '/lore/'),
  makeGroup('Academy', 5, academyLessons.map((item) => ({
    label: item.title,
    description: `${item.section} · ${item.level} · ${item.summary}`,
    href: `/knowledge/academy/${item.slug}/`,
    search: `${item.title} ${item.titleEn} ${item.section} ${item.summary} ${item.objective} ${item.role}`,
    type: 'Academy',
  })), '/knowledge/academy/'),
  makeGroup('Glossary', 5, glossary.map((item) => ({
    id: item.id,
    label: `${item.term} · ${item.localizedTerm}`,
    description: item.definition,
    href: `/knowledge/glossary/#${item.id}`,
    search: `${item.term} ${item.localizedTerm} ${item.definition} ${item.example} ${item.category} ${(item.aliases || []).join(' ')}`,
    type: 'Glossary',
  })), '/knowledge/glossary/'),
  makeGroup('Patch', 3, updates.map((item) => ({
    label: `${item.id} · ${item.title}`,
    description: item.summary,
    href: '/updates/',
    search: `${item.id} ${item.title} ${item.summary}`,
    type: 'Patch',
  })), '/updates/'),
];

const index = { groups };
fs.writeFileSync(outputPath, `${JSON.stringify(index)}\n`);
console.log(`Generated ${path.relative(root, outputPath)} (${fs.statSync(outputPath).size.toLocaleString()} bytes) across ${groups.reduce((sum, group) => sum + group.items.length, 0)} searchable records.`);
