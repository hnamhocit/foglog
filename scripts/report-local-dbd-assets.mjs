import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconTypes, usableIcon } from '../src/lib/asset-policy.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataRoot = path.join(root, 'src/data/generated');
const readData = (name) => JSON.parse(fs.readFileSync(path.join(dataRoot, `${name}.json`), 'utf8'));
const index = readData('local-dbd-asset-index');
const media = readData('media-assets');
const killers = readData('killers');
const survivors = readData('survivors').records;
const perks = readData('perks');
const powers = readData('powers');
const addons = readData('addons');
const offeringEntities = readData('offerings');
const itemEntities = readData('items');
const statusEffectEntities = readData('status-effects');
const mediaById = new Map(media.map((asset) => [asset.id, asset]));
const localByEntityType = new Map(media.filter((asset) => asset.sourceType === 'user-provided-local' && asset.availabilityStatus === 'local-file-validated').map((asset) => [`${asset.entityId}:${asset.type}`, asset]));
const directoryFiles = index.directories;
const percent = (count, total) => total ? Number((count * 100 / total).toFixed(2)) : null;

function selectedAsset(entity, type) {
  const selectedId = entity?.assetId || entity?.artwork?.assetId || entity?.powerAssetId;
  const explicit = selectedId ? mediaById.get(selectedId) : null;
  if (explicit && explicit.type === type && explicit.entityId === entity.id) return explicit;
  return media.find((asset) => asset.entityId === entity?.id && asset.type === type)
    || (type === 'power-icon' && entity?.killerId ? media.find((asset) => asset.entityId === entity.killerId && asset.type === type) : null);
}

function describeGroup(key, entities, type, localSourceFiles = null) {
  const localMatches = entities.filter((entity) => localByEntityType.has(`${entity.id}:${type}`));
  const hasImage = entities.filter((entity) => {
    const asset = selectedAsset(entity, type);
    return asset && (iconTypes.has(type) ? usableIcon(asset) : Boolean(asset.localPath || asset.remoteUrl));
  });
  const fallbackCount = entities.length - hasImage.length;
  return {
    entityCount: entities.length,
    localDbdMatches: localMatches.length,
    localDbdCoveragePercent: percent(localMatches.length, entities.length),
    registeredImageCoverage: hasImage.length,
    registeredImageCoveragePercent: percent(hasImage.length, entities.length),
    functionalOrPlaceholderFallbacks: fallbackCount,
    localSourceFiles: localSourceFiles ?? localMatches.length,
  };
}

const currentEntities = [
  ...killers.map((entity) => ({ ...entity, type: 'killer-portrait' })),
  ...survivors.map((entity) => ({ ...entity, type: 'survivor-portrait' })),
  ...perks.map((entity) => ({ ...entity, type: 'perk-icon' })),
  ...powers.map((entity) => ({ ...entity, type: 'power-icon' })),
  ...addons.map((entity) => ({ ...entity, type: 'addon-icon' })),
];
const selectedFileRows = index.files.filter((row) => row.selectedAssetId);
const localAssets = media.filter((asset) => asset.sourceType === 'user-provided-local');
const activeLocalAssets = localAssets.filter((asset) => asset.availabilityStatus === 'local-file-validated' && asset.localPath);
const uniqueDerivativePaths = new Map();
for (const asset of activeLocalAssets) {
  for (const variant of asset.responsiveVariants || []) uniqueDerivativePaths.set(variant.localPath, variant.bytes || fs.statSync(path.join(root, variant.localPath)).size);
}
const optimizedDerivativeBytes = [...uniqueDerivativePaths.values()].reduce((sum, bytes) => sum + bytes, 0);
const statuses = Object.fromEntries([...new Set(index.files.map((row) => row.matchStatus))].sort().map((status) => [status, index.files.filter((row) => row.matchStatus === status).length]));
const currentAssetCoverage = currentEntities.filter((entity) => {
  const asset = selectedAsset(entity, entity.type);
  return asset && (iconTypes.has(entity.type) ? usableIcon(asset) : Boolean(asset.localPath || asset.remoteUrl));
}).length;
const currentLocalMatches = currentEntities.filter((entity) => localByEntityType.has(`${entity.id}:${entity.type}`)).length;
const localUnmatchedEntities = currentEntities.filter((entity) => !localByEntityType.has(`${entity.id}:${entity.type}`)).map((entity) => {
  const asset = selectedAsset(entity, entity.type);
  const candidateFiles = index.files.filter((row) => row.possibleEntityIds.includes(entity.id)).map((row) => ({
    path: row.path,
    matchStatus: row.matchStatus,
  }));
  return {
    id: entity.id,
    name: entity.name,
    slug: entity.slug || null,
    entityType: entity.type,
    role: entity.role || null,
    owner: entity.sourceKiller || entity.killerName || entity.sourceSurvivor || null,
    currentArtwork: asset ? {
      assetId: asset.id,
      sourceType: asset.sourceType || null,
      sourceId: asset.sourceId || null,
      sourceReferenceId: asset.sourceReferenceId || null,
      sourceSnapshotVersion: asset.sourceSnapshotVersion || null,
      remote: Boolean(asset.remoteUrl),
      localPath: asset.localPath || null,
      sourceUrl: asset.sourceUrl || null,
      permissionStatus: asset.permissionStatus || null,
      rightsReviewOutcome: asset.rightsReview?.outcome || null,
    } : null,
    possibleLocalFiles: candidateFiles,
  };
});
const remoteUnverified = currentEntities.filter((entity) => {
  const asset = selectedAsset(entity, entity.type);
  return asset?.remoteUrl;
}).length;

const categories = {
  killerPortraits: describeGroup('killerPortraits', killers, 'killer-portrait', directoryFiles.CharPortraits),
  survivorPortraits: describeGroup('survivorPortraits', survivors, 'survivor-portrait', directoryFiles.CharPortraits),
  killerAndGeneralPerks: describeGroup('killerAndGeneralPerks', perks.filter((perk) => perk.role !== 'survivor'), 'perk-icon', directoryFiles.Perks),
  survivorCharacterPerks: describeGroup('survivorCharacterPerks', perks.filter((perk) => perk.role === 'survivor' && perk.ownerType === 'character'), 'perk-icon'),
  survivorGeneralPerks: describeGroup('survivorGeneralPerks', perks.filter((perk) => perk.role === 'survivor' && perk.ownerType === 'general'), 'perk-icon'),
  killerPowers: describeGroup('killerPowers', powers, 'power-icon', directoryFiles.Powers),
  killerPowerAddons: describeGroup('killerPowerAddons', addons, 'addon-icon', directoryFiles.ItemAddons),
  survivorItems: { ...describeGroup('survivorItems', itemEntities, 'item-icon', directoryFiles.Items + directoryFiles.items), sourceSnapshotVersion: '10.2.2', scope: 'Six base item families; event and limited variants are not separate FOGLOG records.' },
  survivorItemAddons: { entityCount: 0, sourceCatalogCount: itemEntities.reduce((sum, item) => sum + item.addonCountInSourceSnapshot, 0), localDbdMatches: 0, localDbdCoveragePercent: 0, functionalOrPlaceholderFallbacks: 0, localSourceFiles: directoryFiles.ItemAddons, roleUnclassifiedFiles: directoryFiles.ItemAddons, sourceSnapshotVersion: '10.2.2', status: 'Compatibility-group counts are referenced; individual Survivor Item Add-ons and their local art are not ingested. ItemAddons files remain classified as Killer Power Add-ons only when exact matching succeeded.' },
  offerings: { ...describeGroup('offerings', offeringEntities, 'offering-icon', directoryFiles.Favors), sourceSnapshotVersion: '10.2.2', scope: 'Five sourced examples; this is not the full Offering catalog.' },
  statusEffects: { ...describeGroup('statusEffects', statusEffectEntities, 'status-effect-icon', directoryFiles.StatusEffects), scope: 'Fourteen mapped gameplay Status Effects; activity and proficiency indicators in the same folder are excluded.' },
  gameplayActions: { entityCount: 0, localDbdMatches: 0, localDbdCoveragePercent: null, functionalOrPlaceholderFallbacks: 0, localSourceFiles: directoryFiles.Actions, status: 'Files indexed; no gameplay-action entity dataset exists yet.' },
};

const report = {
  provenance: 'user-provided-local',
  rightsStatement: 'Included at the project owner’s explicit instruction. Creator, copyright status, license, and third-party rights have not been independently verified.',
  sourceDirectory: 'public/DBD/',
  supportedGameDataVersion: index.supportedGameDataVersion,
  sourceInventory: {
    totalLocalImageFiles: index.summary.files,
    totalLocalSourceBytes: index.summary.sourceBytes,
    localAssetFilesByExactDirectoryCase: directoryFiles,
    formats: [...new Set(index.files.map((row) => row.format))].sort(),
    dimensions: Object.fromEntries([...new Set(index.files.map((row) => `${row.width}x${row.height}`))].sort().map((dimensions) => [dimensions, index.files.filter((row) => `${row.width}x${row.height}` === dimensions).length])),
    filesWithAlpha: index.files.filter((row) => row.hasAlpha).length,
    opaqueFiles: index.files.filter((row) => row.opaque).length,
    presentation: Object.fromEntries([...new Set(index.files.map((row) => row.presentation))].sort().map((presentation) => [presentation, index.files.filter((row) => row.presentation === presentation).length])),
    exactDuplicateGroups: index.duplicates.length,
    duplicateFilesBeyondFirst: index.summary.duplicateFiles,
    duplicateIdentityConflicts: index.summary.duplicateIdentityConflicts,
  },
  currentGameplayEntities: {
    total: currentEntities.length,
    matchedLocalDbd: currentLocalMatches,
    localDbdCoveragePercent: percent(currentLocalMatches, currentEntities.length),
    registeredImageCoverage: currentAssetCoverage,
    registeredImageCoveragePercent: percent(currentAssetCoverage, currentEntities.length),
    fallbackOrMissingArtwork: currentEntities.length - currentAssetCoverage,
    remoteImageRecordsNotLiveChecked: remoteUnverified,
  },
  localUnmatchedEntities,
  categories,
  matching: {
    matchedEntityMappings: index.summary.matchedEntities,
    matchedSourceFiles: index.summary.matchedFiles,
    ambiguousFiles: index.summary.ambiguousFiles,
    unusedOrNotSelectedFiles: index.files.filter((row) => ['unmatched', 'recognized-alias-not-selected'].includes(row.matchStatus)).length,
    localUnmatchedEntityCount: localUnmatchedEntities.length,
    statusCounts: statuses,
    ambiguousMatches: index.conflicts,
    unusedSamples: index.files.filter((row) => ['unmatched', 'recognized-alias-not-selected'].includes(row.matchStatus)).slice(0, 80).map((row) => row.path),
  },
  optimizedAssets: {
    matchedLocalRecords: activeLocalAssets.length,
    responsiveDerivativeCount: uniqueDerivativePaths.size,
    responsiveDerivativeBytes: optimizedDerivativeBytes,
    generation: 'Hash-addressed WebP derivatives are reused when the local source hash is unchanged; original PNGs remain untouched.',
  },
};

const reportPath = path.join(dataRoot, 'local-dbd-asset-report.json');
fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'reports/local-dbd-asset-coverage.json'), `${JSON.stringify(report, null, 2)}\n`);
fs.writeFileSync(path.join(root, 'public/local-dbd-asset-coverage.json'), `${JSON.stringify(report, null, 2)}\n`);

const mainReportPath = path.join(root, 'reports/asset-coverage.json');
if (fs.existsSync(mainReportPath)) {
  const mainReport = JSON.parse(fs.readFileSync(mainReportPath, 'utf8'));
  mainReport.localDbdCollection = {
    provenance: report.provenance,
    totalFiles: report.sourceInventory.totalLocalImageFiles,
    matchedEntityMappings: report.matching.matchedEntityMappings,
    ambiguousFiles: report.matching.ambiguousFiles,
    unusedOrNotSelectedFiles: report.matching.unusedOrNotSelectedFiles,
    localGameplayMatches: report.currentGameplayEntities.matchedLocalDbd,
    rightsStatement: report.rightsStatement,
  };
  fs.writeFileSync(mainReportPath, `${JSON.stringify(mainReport, null, 2)}\n`);
}

console.log(JSON.stringify({
  totalLocalImageFiles: report.sourceInventory.totalLocalImageFiles,
  totalCurrentGameplayEntities: report.currentGameplayEntities.total,
  localMatches: report.currentGameplayEntities.matchedLocalDbd,
  registeredImages: report.currentGameplayEntities.registeredImageCoverage,
  fallbacks: report.currentGameplayEntities.fallbackOrMissingArtwork,
  ambiguousFiles: report.matching.ambiguousFiles,
  unusedOrNotSelectedFiles: report.matching.unusedOrNotSelectedFiles,
  optimizedDerivativeCount: report.optimizedAssets.responsiveDerivativeCount,
  optimizedDerivativeBytes: report.optimizedAssets.responsiveDerivativeBytes,
}, null, 2));
