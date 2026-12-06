import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.join(root, 'public/DBD');
const dataRoot = path.join(root, 'src/data/generated');
const read = (name) => JSON.parse(fs.readFileSync(path.join(dataRoot, `${name}.json`), 'utf8'));
const write = (name, value) => fs.writeFileSync(path.join(dataRoot, `${name}.json`), `${JSON.stringify(value, null, 2)}\n`);
const version = read('game-version').supportedVersion;
const media = read('media-assets');
const killers = read('killers');
const survivorData = read('survivors');
const survivors = survivorData.records;
const perks = read('perks');
const powers = read('powers');
const addons = read('addons');
const offerings = read('offerings');
const items = read('items');
const statusEffects = read('status-effects');
const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const sourceType = 'user-provided-local';
const provenanceNote = 'User-provided local DBD collection in public/DBD, included at the project owner’s explicit instruction. Original creator, copyright status, and license are not independently verified.';
const categoryDefinitions = {
  CharPortraits: 'character-portrait',
  Perks: 'perk-icon',
  Powers: 'power-icon',
  ItemAddons: 'addon-icon',
  Items: 'item-icon',
  items: 'item-icon',
  Favors: 'offering-icon',
  StatusEffects: 'status-effect-icon',
  Actions: 'action-icon',
};

if (!fs.existsSync(publicRoot) || !fs.statSync(publicRoot).isDirectory()) {
  throw new Error('Expected the user-provided asset directory public/DBD/.');
}

const normalize = (value) => String(value ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

function walk(directory) {
  const result = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) result.push(...walk(absolute));
    else result.push(absolute);
  }
  return result;
}

const allPaths = walk(publicRoot);
const unsupported = allPaths.filter((file) => !imageExtensions.has(path.extname(file).toLowerCase()));
if (unsupported.length) throw new Error(`Unsupported files under public/DBD: ${unsupported.map((file) => path.relative(root, file)).join(', ')}`);
const files = allPaths.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);

function inspectImages(inputPaths) {
  const rows = [];
  const batchSize = 80;
  for (let start = 0; start < inputPaths.length; start += batchSize) {
    const batch = inputPaths.slice(start, start + batchSize);
    const result = spawnSync('magick', ['identify', '-format', '%i|%w|%h|%m|%[channels]|%[opaque]|%#\n', ...batch], {
      encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 60000,
    });
    if (result.status !== 0) throw new Error(`Cannot decode local DBD images: ${result.stderr || result.error?.message || 'ImageMagick failed'}`);
    for (const line of result.stdout.trim().split(/\r?\n/).filter(Boolean)) {
      const [file, width, height, format, channels, opaque, pixelSignature] = line.split('|');
      rows.push({ file: path.resolve(file), width: Number(width), height: Number(height), format, channels, pixelSignature, hasAlpha: channels.toLowerCase().includes('a'), opaque: opaque.toLowerCase() === 'true' });
    }
  }
  if (rows.length !== inputPaths.length) throw new Error(`Image inspection returned ${rows.length}/${inputPaths.length} records.`);
  return new Map(rows.map((row) => [row.file, row]));
}

const imageInfo = inspectImages(files);
const portraitEntities = [...killers, ...survivors].map((entity) => ({
  entity,
  entityId: entity.id,
  type: entity.id.startsWith('killer.') ? 'killer-portrait' : 'survivor-portrait',
  assetType: 'character-portrait',
}));
const entityGroups = {
  'character-portrait': portraitEntities,
  'perk-icon': perks.map((entity) => ({ entity, entityId: entity.id, type: 'perk-icon', assetType: 'perk-icon' })),
  'power-icon': powers.map((entity) => ({ entity, entityId: entity.id, type: 'power-icon', assetType: 'power-icon' })),
  'addon-icon': addons.map((entity) => ({ entity, entityId: entity.id, type: 'addon-icon', assetType: 'addon-icon' })),
  'item-icon': items.map((entity) => ({ entity, entityId: entity.id, type: 'item-icon', assetType: 'item-icon' })),
  'offering-icon': offerings.map((entity) => ({ entity, entityId: entity.id, type: 'offering-icon', assetType: 'offering-icon' })),
  'status-effect-icon': statusEffects.map((entity) => ({ entity, entityId: entity.id, type: 'status-effect-icon', assetType: 'status-effect-icon' })),
  'action-icon': [],
};

function filenameKey(relativePath, category) {
  let base = path.basename(relativePath, path.extname(relativePath));
  base = base.replace(/^T_UI_/i, '').replace(/^T_/i, '');
  const prefixes = {
    CharPortraits: /^[KS]\d+_/i,
    Perks: /^icons?Perks?[_-]?/i,
    ItemAddons: /^(?:icons?_?I?Addons?|ItemAddons?)[_-]?/i,
    Powers: /^icons?Powers?[_-]?/i,
    Items: /^icons?Items?[_-]?/i,
    items: /^icons?Items?[_-]?/i,
    Favors: /^icons?Favors?[_-]?/i,
    StatusEffects: /^icons?StatusEffects?[_-]?/i,
    Actions: /^icons?Actions?[_-]?/i,
  };
  base = base.replace(prefixes[category] || /$^/, '');
  if (category === 'CharPortraits') base = base.replace(/_Portrait$/i, '');
  return normalize(base);
}

function identityKeys(record, kind) {
  const values = [];
  const add = (value, score, method) => {
    const key = normalize(value);
    if (key) values.push({ key, score, method });
  };
  add(record.entityId, 0, 'stable-entity-id');
  add(record.entityId?.split('.').at(-1), 0, 'stable-entity-id');
  if (record.entity?.gameAssetCode || record.entity?.internalGameId) {
    add(record.entity.gameAssetCode || record.entity.internalGameId, 0, 'internal-game-id');
  }
  add(record.entity?.name, 10, 'exact-display-name');
  add(record.entity?.assetName, 10, 'exact-asset-name');
  add(record.entity?.internalAssetName, 10, 'exact-internal-asset-name');
  if (kind === 'perk-icon') {
    const qualifiedName = String(record.entity?.name || '').match(/^(?:Hex|Boon|Scourge Hook):\s*(.+)$/i);
    if (qualifiedName) add(qualifiedName[1], 12, 'gameplay-prefix-omitted');
  }
  if (kind === 'power-icon') {
    const killer = killers.find((item) => item.id === record.entity?.killerId);
    add(killer?.powerName, 10, 'exact-power-name');
    add(killer?.gameAssetCode || killer?.internalGameId, 0, 'internal-game-id');
  }
  add(record.entity?.slug, 15, 'stable-slug');
  const assetId = String(record.entity?.assetId || '');
  if (assetId) {
    add(assetId, 15, 'existing-asset-id-alias');
    add(assetId.split('.').at(-1), 15, 'existing-asset-id-alias');
  }
  for (const alias of record.entity?.internalAssetNames || []) add(alias, 18, 'internal-asset-alias');
  for (const alias of record.entity?.aliases || []) add(alias, 20, 'verified-alias');
  for (const alias of record.entity?.historicalNames || []) add(alias, 25, 'historical-alias');
  const best = new Map();
  for (const item of values) if (!best.has(item.key) || best.get(item.key).score > item.score) best.set(item.key, item);
  return [...best.values()];
}

function stableAssetId(type, entityId) {
  return `local.dbd.${type}.${entityId}`;
}

const existingLocalById = new Map(media.filter((asset) => asset.sourceType === sourceType).map((asset) => [asset.id, asset]));
const fileRows = [];
const pendingByEntity = new Map();

// Some internal DBD asset names are reused by different Killers. Use the
// unambiguous sibling add-ons in that source folder to establish its Killer
// before resolving those names (for example, Pocket Watch or Jump Rope).
const addonOwnersByDirectory = new Map();
for (const absolute of files) {
  const relative = path.relative(root, absolute).split(path.sep).join('/');
  if (relative.split('/')[2] !== 'ItemAddons') continue;
  const directory = path.posix.dirname(relative);
  const key = filenameKey(relative, 'ItemAddons');
  const matches = addons.map((entity) => {
    const definition = { entity, entityId: entity.id, type: 'addon-icon', assetType: 'addon-icon' };
    return identityKeys(definition, 'addon-icon').some((item) => item.key === key) ? entity : null;
  }).filter(Boolean);
  const ownerIds = new Set(matches.map((item) => item.killerId).filter(Boolean));
  if (ownerIds.size === 1) {
    if (!addonOwnersByDirectory.has(directory)) addonOwnersByDirectory.set(directory, new Set());
    addonOwnersByDirectory.get(directory).add([...ownerIds][0]);
  }
}

for (const absolute of files) {
  const relative = path.relative(root, absolute).split(path.sep).join('/');
  const sourceCategory = relative.split('/')[2];
  const assetType = categoryDefinitions[sourceCategory];
  if (!assetType) throw new Error(`Unrecognized DBD asset directory in ${relative}`);
  const key = filenameKey(relative, sourceCategory);
  const portraitMatch = sourceCategory === 'CharPortraits' ? path.basename(relative).match(/^(?:T_UI_)?([KS]\d+)_/i) : null;
  const candidatesByEntity = new Map();
  for (const definition of entityGroups[assetType]) {
    const matchedKeys = identityKeys(definition, assetType).filter((item) => item.key === key);
    let score = matchedKeys.length ? Math.min(...matchedKeys.map((item) => item.score)) : Infinity;
    let method = matchedKeys.find((item) => item.score === score)?.method;
    const storedGameCode = definition.entity?.gameAssetCode || definition.entity?.internalGameId;
    if (portraitMatch && storedGameCode && storedGameCode.toUpperCase() === portraitMatch[1].toUpperCase() && score > 0) {
      score = 0;
      method = 'internal-game-id';
    }
    // A character asset can carry a longer internal display identifier such as
    // WilliamBillOverbeck while the roster uses Bill Overbeck. Require a unique
    // full canonical name at the end of the filename; no fuzzy text matching.
    if (!Number.isFinite(score) && sourceCategory === 'CharPortraits') {
      const displayKey = normalize(definition.entity.name);
      if (displayKey && key.endsWith(displayKey)) {
        score = 12;
        method = 'internal-identifier-plus-canonical-name';
      }
    }
    if (Number.isFinite(score)) candidatesByEntity.set(definition.entityId, { ...definition, score, method });
  }
  let viableCandidates = [...candidatesByEntity.values()];
  let ownerDisambiguated = false;
  if (sourceCategory === 'ItemAddons') {
    const directory = path.posix.dirname(relative);
    const ownerIds = addonOwnersByDirectory.get(directory) || new Set();
    if (ownerIds.size === 1) {
      const ownerId = [...ownerIds][0];
      const ownerCandidates = viableCandidates.filter((item) => item.entity.killerId === ownerId);
      if (ownerCandidates.length) {
        ownerDisambiguated = ownerCandidates.length < viableCandidates.length;
        viableCandidates = ownerCandidates;
      }
    }
  }
  const minimumScore = Math.min(...viableCandidates.map((item) => item.score));
  const candidates = viableCandidates.filter((item) => item.score === minimumScore);
  const info = imageInfo.get(absolute);
  const bytes = fs.statSync(absolute).size;
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(absolute)).digest('hex');
  const row = {
    path: relative,
    sourceDirectory: sourceCategory,
    originalFilename: path.basename(relative),
    extension: path.extname(relative),
    format: info.format,
    width: info.width,
    height: info.height,
    channels: info.channels,
    hasAlpha: info.hasAlpha,
    opaque: info.opaque,
    pixelSignature: info.pixelSignature,
    presentation: sourceCategory === 'CharPortraits' ? 'transparent-character-foreground' : 'precomposited-game-icon',
    bytes,
    sha256,
    normalizedKey: key,
    assetType,
    internalGameCode: portraitMatch?.[1]?.toUpperCase() || null,
    entityId: candidates.length === 1 ? candidates[0].entityId : null,
    matchMethod: candidates.length === 1 ? (ownerDisambiguated ? 'disambiguated-by-sibling-assets' : candidates[0].method) : null,
    matchStatus: candidates.length > 1 ? 'ambiguous-entity-match' : candidates.length === 1 ? 'candidate' : 'unmatched',
    possibleEntityIds: candidates.map((item) => item.entityId),
    selectedAssetId: null,
  };
  fileRows.push(row);
  if (candidates.length === 1) {
    const definition = candidates[0];
    const groupKey = `${definition.type}:${definition.entityId}`;
    if (!pendingByEntity.has(groupKey)) pendingByEntity.set(groupKey, []);
    pendingByEntity.get(groupKey).push({ row, definition, score: definition.score });
  }
}

// When multiple source folders contain the same internal name for different
// Killers, folder siblings can resolve one copy while another flat copy remains
// ambiguous. If the file and entity counts now form a one-to-one match, assign
// the remaining entity instead of leaving a false negative.
for (const row of fileRows.filter((item) => item.sourceDirectory === 'ItemAddons' && item.matchStatus === 'ambiguous-entity-match')) {
  const sameKey = fileRows.filter((item) => item.sourceDirectory === 'ItemAddons' && item.normalizedKey === row.normalizedKey);
  const candidateIds = new Set(row.possibleEntityIds);
  const alreadyMatched = new Set(sameKey.map((item) => item.entityId).filter(Boolean));
  const remainingIds = [...candidateIds].filter((id) => !alreadyMatched.has(id));
  if (sameKey.length !== candidateIds.size || remainingIds.length !== 1) continue;
  const definition = entityGroups['addon-icon'].find((item) => item.entityId === remainingIds[0]);
  if (!definition) continue;
  const score = identityKeys(definition, 'addon-icon').find((item) => item.key === row.normalizedKey)?.score ?? 18;
  row.entityId = definition.entityId;
  row.matchMethod = 'disambiguated-by-sibling-assets';
  row.matchStatus = 'candidate';
  row.possibleEntityIds = [definition.entityId];
  const groupKey = `${definition.type}:${definition.entityId}`;
  if (!pendingByEntity.has(groupKey)) pendingByEntity.set(groupKey, []);
  pendingByEntity.get(groupKey).push({ row, definition, score });
}

const selected = [];
for (const [groupKey, candidates] of pendingByEntity) {
  candidates.sort((a, b) => a.score - b.score || (a.row.path < b.row.path ? -1 : a.row.path > b.row.path ? 1 : 0));
  const bestScore = candidates[0].score;
  const best = candidates.filter((item) => item.score === bestScore);
  const distinctHashes = new Set(best.map((item) => item.row.sha256));
  const distinctPixelSignatures = new Set(best.map((item) => item.row.pixelSignature));
  if (distinctHashes.size > 1 && distinctPixelSignatures.size > 1) {
    for (const item of best) item.row.matchStatus = 'ambiguous-conflicting-assets';
    for (const item of candidates.filter((entry) => entry.score > bestScore)) item.row.matchStatus = 'recognized-alias-not-selected';
    continue;
  }
  const chosen = best[0];
  const assetId = stableAssetId(chosen.definition.type, chosen.definition.entityId);
  chosen.row.matchStatus = 'matched';
  chosen.row.selectedAssetId = assetId;
  selected.push({ ...chosen.definition, row: chosen.row, assetId });
  for (const duplicate of best.slice(1)) {
    duplicate.row.matchStatus = 'duplicate-source-file';
    duplicate.row.duplicateOf = chosen.row.path;
    if (duplicate.row.sha256 !== chosen.row.sha256) duplicate.row.visualDuplicateOf = chosen.row.path;
    duplicate.row.entityId = chosen.definition.entityId;
  }
  for (const alternative of candidates.filter((item) => item.score > bestScore)) alternative.row.matchStatus = 'recognized-alias-not-selected';
}

const selectedByEntity = new Map(selected.map((item) => [`${item.type}:${item.entityId}`, item]));
const duplicateGroupsByHash = new Map();
for (const row of fileRows) {
  if (!duplicateGroupsByHash.has(row.sha256)) duplicateGroupsByHash.set(row.sha256, []);
  duplicateGroupsByHash.get(row.sha256).push(row);
}
const exactDuplicateGroups = [...duplicateGroupsByHash.values()].filter((group) => group.length > 1);
const duplicateIdentityConflicts = exactDuplicateGroups.filter((group) => new Set(group.map((row) => row.entityId).filter(Boolean)).size > 1);
for (const group of duplicateIdentityConflicts) {
  const conflictingAssetIds = new Set(group.map((row) => row.selectedAssetId).filter(Boolean));
  for (const item of selected.filter((entry) => conflictingAssetIds.has(entry.assetId))) selectedByEntity.delete(`${item.type}:${item.entityId}`);
  for (const row of group) {
    row.matchStatus = 'duplicate-content-conflict';
    row.selectedAssetId = null;
  }
}

const localMediaById = new Map();
const selectedPaths = new Set();
for (const item of selected) {
  if (item.row.matchStatus !== 'matched') continue;
  const definition = item;
  const { row } = item;
  selectedPaths.add(row.path);
  const prior = existingLocalById.get(item.assetId);
  const entity = definition.entity;
  const previousArtwork = prior?.previousArtwork || (definition.type.endsWith('-portrait') ? structuredClone(entity.artwork || null) : undefined);
  let previousAssetId = prior?.previousAssetId;
  if (previousAssetId === undefined) {
    if (definition.type === 'killer-portrait' || definition.type === 'survivor-portrait') previousAssetId = entity.artwork?.assetId || null;
    else if (definition.type === 'power-icon') previousAssetId = entity.assetId || killers.find((killer) => killer.id === entity.killerId)?.powerAssetId || null;
    else previousAssetId = entity.assetId || null;
  }
  const mediaAsset = {
    ...(prior || {}),
    id: item.assetId,
    entityId: item.entityId,
    type: item.type,
    localPath: row.path,
    remoteUrl: null,
    sourceUrl: null,
    sourceReferenceId: 'user-provided-local-dbd-assets',
    attribution: 'User-provided local DBD asset; provenance and rights not independently verified',
    usageStatus: 'user-provided-local-unverified',
    usageNote: provenanceNote,
    altText: `${entity.name} — user-provided local Dead by Daylight artwork`,
    fallback: 'foglog-functional-icon',
    host: 'user-provided-local',
    availabilityStatus: 'local-file-validated',
    usageReferenceIds: [],
    usageConditions: [
      'Supplied in the project-local public/DBD collection',
      'Included at the project owner’s explicit instruction',
      'Original creator, copyright status, and license are not independently verified',
    ],
    sourceType,
    creator: 'Not recorded; supplied as a local asset collection',
    permissionStatus: 'user-provided-local-unverified',
    permissionEvidence: [],
    cropPosition: 'center',
    assetType: item.type,
    assetPath: row.path,
    originalFilename: row.originalFilename,
    variant: 'user-provided-local',
    rightsHolder: 'Not independently verified',
    permissionEvidence: [],
    supportedGameVersion: 'not-verified',
    fallbackAsset: 'foglog-functional-icon',
    width: row.width,
    height: row.height,
    format: row.format,
    channels: row.channels,
    hasAlpha: row.hasAlpha,
    opaque: row.opaque,
    presentation: row.presentation,
    sourceDirectory: row.sourceDirectory,
    sourceSha256: row.sha256,
    assetReview: {
      inclusionAuthority: 'explicit-user-instruction',
      thirdPartyContent: null,
      reviewedAt: '2026-12-06',
      note: 'Technical identity and file integrity indexed locally. Rights, creator, and license were not independently reviewed, as instructed.',
    },
    previousAssetId,
    ...(previousArtwork ? { previousArtwork } : {}),
    responsiveVariants: prior?.sourceSha256 === row.sha256 ? prior.responsiveVariants : [],
  };
  localMediaById.set(mediaAsset.id, mediaAsset);
}

// Preserve provenance for previously indexed files even if a future source
// update removes one. Such a record is kept but cannot render or pass as a
// valid current file until the same local path is supplied again.
for (const prior of existingLocalById.values()) {
  if (localMediaById.has(prior.id)) continue;
  const missing = { ...prior, localPath: null, responsivePrefix: null, responsiveVariants: [], availabilityStatus: 'local-source-missing' };
  delete missing.width;
  delete missing.height;
  localMediaById.set(missing.id, missing);
}

const localIds = new Set(existingLocalById.keys());
const generatedMedia = [...localMediaById.values()];
const preservedMedia = media.filter((asset) => !localIds.has(asset.id));
const nextMedia = [...preservedMedia, ...generatedMedia];

function restoreOrSet(entity, type, currentId, selection, setValue, restoreValue) {
  const priorLocal = existingLocalById.get(currentId);
  const match = selection.get(`${type}:${entity.id}`);
  if (match) setValue(match.assetId, match.row);
  else if (priorLocal) restoreValue(priorLocal);
}

for (const perk of perks) restoreOrSet(perk, 'perk-icon', perk.assetId, selectedByEntity,
  (assetId) => { perk.assetId = assetId; }, (prior) => { perk.assetId = prior.previousAssetId || null; });
for (const item of items) restoreOrSet(item, 'item-icon', item.assetId, selectedByEntity,
  (assetId) => { item.assetId = assetId; }, (prior) => { item.assetId = prior.previousAssetId || null; });
for (const offering of offerings) restoreOrSet(offering, 'offering-icon', offering.assetId, selectedByEntity,
  (assetId) => { offering.assetId = assetId; }, (prior) => { offering.assetId = prior.previousAssetId || null; });
for (const effect of statusEffects) restoreOrSet(effect, 'status-effect-icon', effect.assetId, selectedByEntity,
  (assetId) => { effect.assetId = assetId; }, (prior) => { effect.assetId = prior.previousAssetId || null; });
for (const addon of addons) restoreOrSet(addon, 'addon-icon', addon.assetId, selectedByEntity,
  (assetId) => { addon.assetId = assetId; }, (prior) => { addon.assetId = prior.previousAssetId || null; });
for (const power of powers) restoreOrSet(power, 'power-icon', power.assetId, selectedByEntity,
  (assetId) => { power.assetId = assetId; }, (prior) => { power.assetId = prior.previousAssetId || null; });
for (const killer of killers) {
  const portraitId = killer.artwork?.assetId;
  const portrait = selectedByEntity.get(`killer-portrait:${killer.id}`);
  if (portrait) {
    killer.artwork = {
      ...(killer.artwork || {}),
      assetId: portrait.assetId,
      sourceType,
      permissionStatus: 'user-provided-local-unverified',
      status: 'user-provided-local-unverified',
      url: null,
      attribution: 'User-provided local artwork; creator and rights not independently verified',
      sourceNote: provenanceNote,
    };
    if (killer.verification) killer.verification.artwork = 'user-provided-local-unverified';
  } else {
    const prior = existingLocalById.get(portraitId);
    if (prior) {
      killer.artwork = prior.previousArtwork || { assetId: prior.previousAssetId || null, status: prior.previousAssetId ? 'previously-indexed' : 'not-acquired' };
      if (!killer.artwork.assetId && killer.artwork.status !== 'not-acquired') killer.artwork.status = 'not-acquired';
      if (killer.verification) killer.verification.artwork = prior.previousArtwork?.status || 'not-acquired';
    }
  }
  const power = selectedByEntity.get(`power-icon:${killer.powerId}`);
  if (power) killer.powerAssetId = power.assetId;
  else {
    const prior = existingLocalById.get(killer.powerAssetId);
    if (prior) killer.powerAssetId = prior.previousAssetId || null;
  }
}
for (const survivor of survivors) {
  const portrait = selectedByEntity.get(`survivor-portrait:${survivor.id}`);
  if (portrait) {
    survivor.artwork = { ...(survivor.artwork || {}), assetId: portrait.assetId, sourceType, permissionStatus: 'user-provided-local-unverified', status: 'user-provided-local-unverified', sourceNote: provenanceNote };
    if (survivor.verification) survivor.verification.artwork = 'user-provided-local-unverified';
  } else {
    const prior = existingLocalById.get(survivor.artwork?.assetId);
    if (prior) {
      survivor.artwork = prior.previousArtwork || { assetId: prior.previousAssetId || null, status: 'not-acquired' };
      if (survivor.verification) survivor.verification.artwork = prior.previousArtwork?.status || 'not-acquired';
    }
  }
}
for (const [entityId, code] of (() => {
  const values = new Map();
  for (const item of selected.filter((entry) => entry.row.internalGameCode)) {
    values.set(item.entityId, item.row.internalGameCode);
  }
  return values;
})()) {
  const entity = [...killers, ...survivors].find((record) => record.id === entityId);
  if (entity) entity.gameAssetCode = code;
}

const aliasConflicts = fileRows.filter((row) => ['ambiguous-entity-match', 'ambiguous-conflicting-assets', 'duplicate-content-conflict'].includes(row.matchStatus));
const mappedRows = fileRows.filter((row) => row.matchStatus === 'matched' || row.matchStatus === 'duplicate-source-file');
const manifest = {
  schemaVersion: 1,
  provenance: sourceType,
  supportedGameDataVersion: version,
  sourceDirectory: 'public/DBD/',
  matchingPolicy: 'Stable IDs and explicit data aliases first; exact normalized current names next; unique character name suffixes only for K/S portrait files. Ambiguous or competing artwork is left unmapped.',
  summary: {
    files: fileRows.length,
    matchedEntities: new Set(mappedRows.filter((row) => row.matchStatus === 'matched').map((row) => row.entityId)).size,
    matchedFiles: mappedRows.length,
    ambiguousFiles: aliasConflicts.length,
    unmatchedFiles: fileRows.filter((row) => row.matchStatus === 'unmatched' || row.matchStatus === 'recognized-alias-not-selected').length,
    exactDuplicateGroups: exactDuplicateGroups.length,
    duplicateFiles: exactDuplicateGroups.reduce((sum, group) => sum + group.length - 1, 0),
    duplicateIdentityConflicts: duplicateIdentityConflicts.length,
    sourceBytes: fileRows.reduce((sum, row) => sum + row.bytes, 0),
  },
  directories: Object.fromEntries(Object.keys(categoryDefinitions).map((directory) => [directory, fileRows.filter((row) => row.sourceDirectory === directory).length])),
  files: fileRows,
  duplicates: exactDuplicateGroups.map((group) => ({ sha256: group[0].sha256, paths: group.map((row) => row.path), entityIds: [...new Set(group.map((row) => row.entityId).filter(Boolean))] })),
  conflicts: aliasConflicts.map((row) => ({ path: row.path, normalizedKey: row.normalizedKey, matchStatus: row.matchStatus, possibleEntityIds: row.possibleEntityIds })),
};

write('media-assets', nextMedia);
write('killers', killers);
write('survivors', { ...survivorData, records: survivors });
write('perks', perks);
write('powers', powers);
write('addons', addons);
write('items', items);
write('offerings', offerings);
write('status-effects', statusEffects);
write('local-dbd-asset-index', manifest);

console.log(JSON.stringify({
  sourceDirectory: 'public/DBD/',
  files: manifest.summary.files,
  matchedEntities: manifest.summary.matchedEntities,
  matchedFiles: manifest.summary.matchedFiles,
  ambiguousFiles: manifest.summary.ambiguousFiles,
  unmatchedFiles: manifest.summary.unmatchedFiles,
  exactDuplicateGroups: manifest.summary.exactDuplicateGroups,
  sourceBytes: manifest.summary.sourceBytes,
  directories: manifest.directories,
}, null, 2));
