import { usableIcon, iconTypes, isUserProvidedLocalAsset } from '../src/lib/asset-policy.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'src/data/generated', name), 'utf8'));
const killers = read('killers.json');
const perks = read('perks.json');
const addons = read('addons.json');
const addonCatalogs = read('addon-catalogs.json');
const powers = read('powers.json');
const guides = read('guides.json');
const lore = read('lore.json');
const builds = read('builds.json');
const survivorBuildData = read('survivor-builds.json');
const survivorBuilds = survivorBuildData.records || [];
const references = read('references.json');
const killerTierRanking = read('killer-tier-rankings.json');
const chapters = read('chapters.json');
const offerings = read('offerings.json');
const items = read('items.json');
const statusEffects = read('status-effects.json');
const mediaAssets = read('media-assets.json');
const localDbdIndexPath = path.join(root, 'src/data/generated/local-dbd-asset-index.json');
const localDbdIndex = fs.existsSync(localDbdIndexPath) ? JSON.parse(fs.readFileSync(localDbdIndexPath, 'utf8')) : null;
const functionalIcons = read('functional-icons.json');
const missingArtwork = read('missing-artwork-manifest.json');
const archetypes = read('archetypes.json');
const survivorsData = read('survivors.json');
const survivors = survivorsData.records;
const survivorPlaystyles = read('survivor-playstyles.json');
const version = read('game-version.json');

const errors = [];
const warnings = [];
const unique = (items, key, label) => {
  const seen = new Set();
  for (const item of items) {
    if (!item[key]) errors.push(`${label}: missing ${key}`);
    else if (seen.has(item[key])) errors.push(`${label}: duplicate ${key} ${item[key]}`);
    else seen.add(item[key]);
  }
};

unique(killers, 'id', 'Killer'); unique(killers, 'slug', 'Killer'); unique(perks, 'id', 'Perk'); unique(perks, 'slug', 'Perk');
unique(addons, 'id', 'Add-on'); unique(addons, 'slug', 'Add-on'); unique(builds, 'id', 'Killer Build'); unique(survivorBuilds, 'id', 'Survivor Build'); unique(guides, 'killerId', 'Guide'); unique(lore, 'killerId', 'Lore');
unique(addonCatalogs, 'killerId', 'Add-on catalog');
unique(powers, 'id', 'Power'); unique(powers, 'killerId', 'Power owner');
unique(lore, 'id', 'Lore');
unique(chapters, 'id', 'Chapter'); unique(references, 'id', 'Source reference');
unique(mediaAssets, 'id', 'Media asset');
unique(archetypes, 'id', 'Archetype');
unique(items, 'id', 'Survivor Item'); unique(items, 'slug', 'Survivor Item');
unique(offerings, 'id', 'Offering'); unique(offerings, 'slug', 'Offering');
unique(statusEffects, 'id', 'Status Effect'); unique(statusEffects, 'slug', 'Status Effect');
unique(missingArtwork, 'killerId', 'Missing-artwork manifest');
unique(survivors, 'id', 'Survivor'); unique(survivors, 'slug', 'Survivor');
unique([...killers, ...survivors].filter((character) => character.gameAssetCode), 'gameAssetCode', 'Character game asset code');
unique(survivorPlaystyles, 'id', 'Survivor playstyle');
unique(killerTierRanking.placements, 'killerId', 'Killer tier placement');

if (killers.length !== version.rosterCount) errors.push(`Roster count ${killers.length} does not match declared ${version.rosterCount}`);
const originalCount = killers.filter((killer) => killer.origin === 'original').length;
const licensedCount = killers.filter((killer) => killer.origin === 'licensed').length;
if (originalCount !== version.originalCount || licensedCount !== version.licensedCount) errors.push(`Origin counts mismatch: Original ${originalCount}, Licensed ${licensedCount}`);

const killerIds = new Set(killers.map((killer) => killer.id));
const survivorIds = new Set(survivors.map((survivor) => survivor.id));
const perkIds = new Set(perks.map((perk) => perk.id));
const powerIds = new Set(powers.map((power) => power.id));
const perkById = new Map(perks.map((perk) => [perk.id, perk]));
const addonIds = new Set(addons.map((addon) => addon.id));
const mediaAssetIds = new Set(mediaAssets.map((asset) => asset.id));
const functionalGlyphIds = new Set(Object.keys(functionalIcons.glyphs || {}));
const functionalEntityIds = new Set(Object.keys(functionalIcons.entityIcons || {}));
const sourceIds = new Set(references.map((source) => source.id));
const archetypeIds = new Set(archetypes.map((archetype) => archetype.id));
const survivorPlaystyleIds = new Set(survivorPlaystyles.map((item) => item.id));
const checkSources = (record, label) => (record.sourceIds || []).forEach((id) => { if (!sourceIds.has(id)) errors.push(`${label}: unknown source ${id}`); });

if (killerTierRanking.version !== version.supportedVersion) errors.push(`Killer tier ranking ${killerTierRanking.version} does not match supported version ${version.supportedVersion}`);
if (killerTierRanking.placements.length !== killers.length) errors.push(`Killer tier ranking covers ${killerTierRanking.placements.length}/${killers.length} roster records`);
for (const placement of killerTierRanking.placements) {
  if (!killerIds.has(placement.killerId)) errors.push(`Killer tier ranking: unknown Killer ${placement.killerId}`);
  if (!['S', 'A', 'B', 'C', 'D'].includes(placement.tier)) errors.push(`Killer tier ranking: invalid tier ${placement.tier} for ${placement.killerId}`);
  if (!placement.rationale?.trim() || !['S', 'A+', 'A', 'A-', 'B', 'C', 'D'].includes(placement.sourceTier)) errors.push(`Killer tier ranking: missing source placement note for ${placement.killerId}`);
}
for (const sourceId of killerTierRanking.sourceIds || []) if (!sourceIds.has(sourceId)) errors.push(`Killer tier ranking: unknown source ${sourceId}`);

if (survivorsData.supportedVersion !== version.supportedVersion) errors.push(`Survivor data version ${survivorsData.supportedVersion} does not match supported version ${version.supportedVersion}`);
if (!survivorsData.verifiedAt || !survivorsData.sourceIds?.length) errors.push('Survivor dataset needs a verification date and source references');
for (const survivor of survivors) {
  if (survivor.role !== 'survivor') errors.push(`${survivor.id}: role must be survivor`);
  if (!['original', 'licensed'].includes(survivor.origin)) errors.push(`${survivor.id}: invalid origin`);
  if (!['available', 'retired-owner-only'].includes(survivor.availability)) errors.push(`${survivor.id}: invalid roster availability`);
  if (survivor.availability === 'retired-owner-only' && survivor.id !== 'survivor.laurie-strode') errors.push(`${survivor.id}: unexpected legacy availability status`);
  if (!Array.isArray(survivor.uniquePerks) || survivor.uniquePerks.length !== 3) errors.push(`${survivor.id}: expected three unique Survivor Perks`);
  if (!Array.isArray(survivor.uniquePerkIds) || survivor.uniquePerkIds.length !== 3 || survivor.uniquePerks?.some((perk) => !perk.id || !perk.slug || !perk.name)) errors.push(`${survivor.id}: unique Perk references need stable IDs, slugs and names`);
  if (survivor.uniquePerkIds?.some((id, index) => id !== survivor.uniquePerks?.[index]?.id)) errors.push(`${survivor.id}: unique Perk IDs do not match the named unique Perks`);
  for (const id of survivor.playstyles || []) if (!survivorPlaystyleIds.has(id)) errors.push(`${survivor.id}: unknown editorial playstyle ${id}`);
  if (survivor.loreSummary && !['official-summary-paraphrased', 'source-paraphrased-10.2.2'].includes(survivor.verification?.lore)) errors.push(`${survivor.id}: lore summary must identify its source classification`);
  if (!survivor.artwork?.assetId && survivor.artwork?.status !== 'not-acquired') errors.push(`${survivor.id}: missing artwork must be clearly marked as not acquired`);
  if (survivor.artwork?.assetId) {
    const asset = mediaAssets.find((item) => item.id === survivor.artwork.assetId && item.entityId === survivor.id && item.type === 'survivor-portrait');
    if (!asset) errors.push(`${survivor.id}: portrait must resolve to a matching Survivor asset record`);
    if (survivor.artwork.sourceType === 'user-provided-local' && (!isUserProvidedLocalAsset(asset) || survivor.artwork.permissionStatus !== 'user-provided-local-unverified')) errors.push(`${survivor.id}: local portrait provenance and rights status do not match the shared asset registry`);
  }
  if (survivor.verifiedVersion !== version.supportedVersion || !survivor.lastVerifiedAt) errors.push(`${survivor.id}: roster record needs a current version and verification date`);
  checkSources(survivor, survivor.id);
  checkSources({ sourceIds: survivor.loreSourceIds }, `${survivor.id} lore`);
  for (const entry of survivor.uniquePerks || []) {
    const record = perkById.get(entry.id);
    if (!record) errors.push(`${survivor.id}: unique Perk ${entry.id} has no gameplay record`);
    else if (record.role !== 'survivor' || record.ownerType !== 'character' || record.survivorId !== survivor.id || record.name !== entry.name) errors.push(`${survivor.id}: unique Perk ${entry.id} has a mismatched role, owner, or name`);
  }
}

for (const killer of killers) {
  if (!['original', 'licensed'].includes(killer.origin)) errors.push(`${killer.id}: invalid origin`);
  for (const archetypeId of killer.archetypes || []) if (!archetypeIds.has(archetypeId)) errors.push(`${killer.id}: unknown archetype ${archetypeId}`);
  for (const perkId of killer.uniquePerkIds || []) if (!perkIds.has(perkId)) errors.push(`${killer.id}: unique perk ${perkId} has no record`);
  checkSources(killer, killer.id);
  if (killer.stats) {
    checkSources(killer.stats, `${killer.id} stats`);
    const modes = killer.stats.modes || [];
    if (killer.stats.status === 'verified') {
      if (!killer.stats.height) errors.push(`${killer.id}: verified stats are missing height`);
      if (killer.stats.movementMps == null && !modes.some((mode) => mode.movementMps != null)) errors.push(`${killer.id}: verified stats are missing movement speed`);
      if (killer.stats.terrorRadiusM == null && !modes.some((mode) => mode.terrorRadiusM != null)) errors.push(`${killer.id}: verified stats are missing Terror Radius`);
    }
    if (killer.stats.status === 'partial' && !(killer.stats.missingFields || []).length) errors.push(`${killer.id}: partial stats must name missingFields`);
    if (killer.verification?.stats !== killer.stats.status) errors.push(`${killer.id}: stats verification status does not match stats record`);
  }
  if (killer.chapterId && !chapters.some((chapter) => chapter.id === killer.chapterId)) errors.push(`${killer.id}: unknown chapter ${killer.chapterId}`);
  if (killer.origin === 'original') {
    if (!killer.artwork?.assetId || !killer.powerAssetId) errors.push(`${killer.id}: Original character portrait or power icon is missing from the asset index`);
    if ((killer.uniquePerkIds || []).length !== 3 || killer.uniquePerkIds.some((id) => { const perk = perks.find((item) => item.id === id); return !perk || (!perk.assetId && !functionalEntityIds.has(id)); })) errors.push(`${killer.id}: each Original unique Perk needs a media icon or functional symbol`);
  }
  if (killer.origin === 'licensed') {
    if (killer.artwork?.status === 'user-provided-source-unverified') {
      const asset = mediaAssets.find((item) => item.id === killer.artwork?.assetId && item.entityId === killer.id && item.type === 'killer-portrait');
      if (asset?.sourceType !== 'user-provided' || asset.permissionStatus !== 'user-authorized-integration-source-unverified') errors.push(`${killer.id}: user-provided licensed art must retain its unverified provenance status`);
    } else if (killer.artwork?.status === 'user-provided-local-unverified') {
      const asset = mediaAssets.find((item) => item.id === killer.artwork?.assetId && item.entityId === killer.id && item.type === 'killer-portrait');
      if (asset?.sourceType !== 'user-provided-local' || asset.permissionStatus !== 'user-provided-local-unverified' || !asset.usageNote?.includes('not independently verified')) errors.push(`${killer.id}: user-provided local licensed art must retain its explicit unverified provenance`);
    } else {
      if (killer.artwork?.status !== 'rights-blocked') errors.push(`${killer.id}: Licensed artwork must document its IP-holder permission status`);
      const review = killer.artwork?.rightsReview;
      if (!review?.licensedProperty || review.clearanceStatus !== 'not-obtained' || review.rightsHolderStatus !== 'not-independently-verified') errors.push(`${killer.id}: Licensed artwork needs a specific IP property and explicit clearance/rights-holder status`);
      for (const id of review?.sourceIds || []) if (!sourceIds.has(id)) errors.push(`${killer.id}: unknown rights-review source ${id}`);
    }
  }
}
for (const perk of perks) {
  if (perk.killerId && !killerIds.has(perk.killerId)) errors.push(`${perk.id}: unknown owner ${perk.killerId}`);
  if (perk.role === 'survivor') {
    if (!['character', 'general'].includes(perk.ownerType)) errors.push(`${perk.id}: Survivor Perk needs character or general ownerType`);
    if (perk.killerId || perk.sourceKiller) errors.push(`${perk.id}: Survivor Perk must not use Killer ownership fields`);
    if (perk.ownerType === 'character' && (!survivorIds.has(perk.survivorId) || perk.ownerCharacterId !== perk.survivorId)) errors.push(`${perk.id}: unknown or inconsistent Survivor owner ${perk.survivorId}`);
    if (perk.ownerType === 'general' && (perk.survivorId || perk.ownerCharacterId)) errors.push(`${perk.id}: General Survivor Perk must not have a character owner`);
    if (!Array.isArray(perk.categories) || !Array.isArray(perk.tiers) || !Array.isArray(perk.sourceIds)) errors.push(`${perk.id}: Survivor Perk categories, tiers, and sources must be arrays`);
    if (perk.detailsStatus === 'verified' && perk.tipStatus !== 'editorial-advice') errors.push(`${perk.id}: verified Survivor Perk must mark practical advice as editorial`);
  }
  if (!['icon-only', 'mechanics-pending', 'verified'].includes(perk.detailsStatus)) errors.push(`${perk.id}: detailsStatus must be explicitly icon-only, mechanics-pending, or verified`);
  if (perk.detailsStatus === 'icon-only') {
    if (!perk.assetId || !perk.name || !perk.killerId) errors.push(`${perk.id}: icon-only record needs a sourced icon, official name, and Killer owner`);
    if (perk.summary || (perk.tiers || []).length || perk.trigger || perk.tip) errors.push(`${perk.id}: icon-only record must not contain unverified mechanics copy`);
  } else if (perk.detailsStatus === 'mechanics-pending') {
    if (!perk.name || !perk.role || !(perk.sourceIds || []).length) errors.push(`${perk.id}: mechanics-pending record needs a name, role, and identity source`);
    if (perk.summary || (perk.tiers || []).length || perk.trigger || perk.cooldown || perk.restrictions || (perk.synergies || []).length || perk.tip || perk.verifiedVersion) errors.push(`${perk.id}: mechanics-pending record must not contain unverified mechanics or claim a verified version`);
  } else if (perk.detailsStatus === 'verified') {
    if (!Array.isArray(perk.tiers) || perk.tiers.length !== 3) errors.push(`${perk.id}: expected 3 tier records`);
    for (const field of ['summary', 'trigger', 'restrictions', 'tip', 'verifiedVersion', 'lastVerifiedAt']) {
      if (!perk[field]) errors.push(`${perk.id}: verified mechanics are missing ${field}`);
    }
    if (perk.verifiedVersion !== version.supportedVersion) errors.push(`${perk.id}: verified mechanics are not current for supported version ${version.supportedVersion}`);
    if (perk.localizedName && perk.localizedNameStatus !== 'editorial-translation') errors.push(`${perk.id}: localizedName must identify its editorial translation status`);
  }
  checkSources(perk, perk.id);
  if (perk.assetId && !mediaAssetIds.has(perk.assetId)) errors.push(`${perk.id}: unknown perk icon asset ${perk.assetId}`);
  if (!perk.assetId && !functionalEntityIds.has(perk.id)) errors.push(`${perk.id}: no media icon or functional fallback mapping`);
}
const survivorPerkRecords = perks.filter((perk) => perk.role === 'survivor');
const survivorUniquePerkRecords = survivorPerkRecords.filter((perk) => perk.ownerType === 'character');
const survivorGeneralPerkRecords = survivorPerkRecords.filter((perk) => perk.ownerType === 'general');
const survivorUniqueReferenceIds = new Set(survivors.flatMap((survivor) => survivor.uniquePerkIds || []));
if (survivorUniquePerkRecords.length !== survivorUniqueReferenceIds.size || survivorUniquePerkRecords.some((perk) => !survivorUniqueReferenceIds.has(perk.id))) errors.push('Survivor character-owned Perk records do not exactly match the roster unique-Perk references');
if (survivorPerkRecords.some((perk) => perk.detailsStatus === 'verified' && perk.verifiedVersion !== version.supportedVersion)) errors.push(`Verified Survivor Perks must match supported version ${version.supportedVersion}`);
for (const addon of addons) {
  if (!killerIds.has(addon.killerId)) errors.push(`${addon.id}: unknown Killer ${addon.killerId}`);
  if (addon.rarityStatus === 'verified' && !addon.rarity) errors.push(`${addon.id}: verified rarity is empty`);
  checkSources(addon, addon.id);
  if (addon.assetId && !mediaAssetIds.has(addon.assetId)) errors.push(`${addon.id}: unknown add-on icon asset ${addon.assetId}`);
  if (!addon.assetId && !functionalEntityIds.has(addon.id)) errors.push(`${addon.id}: no media icon or functional fallback mapping`);
}
for (const power of powers) {
  if (!killerIds.has(power.killerId)) errors.push(`${power.id}: unknown Killer`);
  checkSources(power, power.id);
  if (!power.summary || !power.mechanics?.length || !power.limits?.length || !power.examples?.length) errors.push(`${power.id}: incomplete core power guide fields`);
  if (!power.mechanicsDetails?.length) warnings.push(`${power.id}: no quick-reference mechanics table`);
  if (power.verifiedVersion !== version.supportedVersion) warnings.push(`${power.id}: core mechanics reviewed for ${power.verifiedVersion || 'no version'}, supported version is ${version.supportedVersion}.`);
}
for (const guide of guides) {
  if (!killerIds.has(guide.killerId)) errors.push(`Guide: unknown Killer ${guide.killerId}`);
  checkSources(guide, `Guide ${guide.killerId}`);
  for (const field of ['beginner','intermediate','advanced','counterplay','commonMistakes']) if (!Array.isArray(guide[field]) || guide[field].length < 2 || guide[field].some((text) => typeof text !== 'string' || !text.trim())) errors.push(`${guide.killerId}: incomplete guide section ${field}`);
  if (['early','mid','late'].some((phase) => !guide.phases?.[phase]?.trim()) || !guide.scenarios?.length || guide.scenarios.some((scenario) => !scenario.title?.trim() || !scenario.action?.trim())) errors.push(`${guide.killerId}: guide lacks match phases or practical scenarios`);
  if (guide.status !== 'editorial-guide' || guide.version !== version.supportedVersion || !guide.verifiedAt || !guide.sourceIds?.length) errors.push(`${guide.killerId}: guide needs editorial classification and current source/version review`);
}
for (const entry of lore) {
  if (!killerIds.has(entry.killerId)) errors.push(`Lore: unknown Killer ${entry.killerId}`);
  checkSources(entry, `Lore ${entry.killerId}`);
  if (!entry.canonicalSummary?.trim() || !entry.entityPerspective?.trim() || !['canonical-summary','canonical-summary-paraphrase'].includes(entry.classification?.biography) || !['interpretation','editorial-interpretation'].includes(entry.classification?.entityPerspective)) errors.push(`${entry.killerId}: lore must separate canonical summary and editorial interpretation`);
  if (entry.version !== version.supportedVersion || !entry.verifiedAt || !entry.sourceIds?.length) errors.push(`${entry.killerId}: lore needs current source/version review`);
}
for (const killer of killers) {
  if (!guides.some((guide) => guide.killerId === killer.id)) errors.push(`${killer.id}: missing gameplay guide`);
  if (!lore.some((entry) => entry.killerId === killer.id)) errors.push(`${killer.id}: missing lore summary`);
  if (!powers.some((power) => power.killerId === killer.id && power.id === killer.powerId)) errors.push(`${killer.id}: missing core Power record`);
}
const validateCuratedBuild = (build, role) => {
  const editorial = build.editorial;
  if (build.role && build.role !== role) errors.push(`${build.id}: role must be ${role}`);
  if (!build.nameEn?.trim() || !build.name?.trim() || !build.description?.trim() || !build.whyItWorks?.trim() || !build.advantages?.length || !build.weaknesses?.length || build.status !== 'editorial-recommendation') errors.push(`${build.id}: incomplete bilingual summary or editorial explanation`);
  if (build.version !== version.supportedVersion || !build.verifiedAt || !build.sourceIds?.length) errors.push(`${build.id}: needs current gameplay version, verification date, and source references`);
  checkSources(build, build.id);
  if (!editorial || !editorial.objective?.trim() || !editorial.synergyExplanation?.trim() || (role === 'killer' && !editorial.powerSynergy?.trim()) || !editorial.difficultyBasis?.trim() || !editorial.avoidWhen?.trim() || !Array.isArray(editorial.alternatives) || !editorial.alternatives.length) errors.push(`${build.id}: missing structured objective, synergy, strategy context, or alternatives`);
  if (!['beginner-friendly', 'competitive-oriented', 'general-purpose', 'power-synergy', 'experimental', 'meme-challenge'].includes(editorial?.classification)) errors.push(`${build.id}: invalid or unsupported editorial classification`);
  if (editorial?.classification === 'competitive-oriented' && !editorial.classificationBasis?.match(/verified|source|evidence/i)) errors.push(`${build.id}: competitive classification needs evidence`);
  if (!['beginner-friendly', 'competitive-oriented', 'general-purpose', 'power-synergy', 'experimental', 'meme-challenge'].includes(editorial?.classification)) errors.push(`${build.id}: classification must not make unsupported meta/optimal claims`);
  if (editorial?.verification?.status !== 'verified' || editorial.verification.version !== version.supportedVersion || editorial.verification.checkedAt !== build.verifiedAt) errors.push(`${build.id}: verification metadata does not match supported version/date`);
  checkSources({ sourceIds: editorial?.verification?.sourceIds || [] }, `${build.id} verification`);
  if (build.perkIds?.length !== 4 || new Set(build.perkIds).size !== 4) errors.push(`${build.id}: must have four distinct Perks`);
  const rationaleIds = editorial?.perkRationale?.map((entry) => entry.perkId) || [];
  if (rationaleIds.length !== 4 || rationaleIds.some((id, index) => id !== build.perkIds[index]) || editorial?.perkRationale?.some((entry) => !entry.rationale?.trim())) errors.push(`${build.id}: every selected Perk needs a matching specific rationale`);
  if (!editorial?.strategy?.early?.trim() || !editorial?.strategy?.mid?.trim() || !editorial?.strategy?.late?.trim()) errors.push(`${build.id}: missing practical early/mid/late strategy`);
  if (role === 'killer') {
    if (!killerIds.has(build.killerId)) errors.push(`${build.id}: unknown Killer ${build.killerId}`);
    if (build.addonIds?.length !== 2 || new Set(build.addonIds).size !== build.addonIds.length) errors.push(`${build.id}: must have two distinct Add-ons`);
    for (const id of build.perkIds || []) {
      const perk = perkById.get(id);
      if (!perk) errors.push(`${build.id}: unknown Perk ${id}`);
      else if (!(perk.role === 'killer' || (perk.role !== 'survivor' && perk.sourceKiller))) errors.push(`${build.id}: incompatible or unclassified Killer Perk ${id}`);
    }
    for (const id of build.addonIds || []) if (!addonIds.has(id)) errors.push(`${build.id}: unknown Add-on ${id}`);
    if ((build.addonIds || []).some((id) => addons.find((addon) => addon.id === id)?.killerId !== build.killerId)) errors.push(`${build.id}: incompatible Add-on owner`);
    const equipmentIds = editorial?.equipmentRationale?.map((entry) => entry.addonId) || [];
    if (equipmentIds.length !== 2 || equipmentIds.some((id, index) => id !== build.addonIds[index]) || editorial?.equipmentRationale?.some((entry) => !entry.rationale?.trim())) errors.push(`${build.id}: each Add-on needs a matching rationale`);
  } else {
    if (build.mechanicsStatus !== 'verified') errors.push(`${build.id}: Survivor build references unverified Perk mechanics`);
    for (const id of build.perkIds || []) {
      const perk = perkById.get(id);
      if (!perk || perk.role !== 'survivor' || perk.detailsStatus !== 'verified') errors.push(`${build.id}: incompatible or unverified Survivor Perk ${id}`);
    }
    if ((build.itemId && !items.some((item) => item.id === build.itemId)) || (build.itemAddonIds || []).some((id) => !items.some((item) => item.id === id))) errors.push(`${build.id}: unknown or unverified Item/Item Add-on reference`);
    if (!build.itemConfiguration?.trim() || (editorial?.equipmentRationale || []).length !== 0) errors.push(`${build.id}: Survivor Item configuration must be explicit without unsupported compatibility claims`);
  }
  if (/^(Bộ thử nghiệm:|Build học cơ chế cho)|ghép ba Perk liên quan đến nhân vật/i.test(`${build.name} ${build.description}`)) errors.push(`${build.id}: generic template description must not be published`);
};
for (const build of builds) validateCuratedBuild(build, 'killer');
for (const build of survivorBuilds) validateCuratedBuild(build, 'survivor');
for (const chapter of chapters) {
  chapter.killerIds.forEach((id) => { if (!killerIds.has(id)) errors.push(`${chapter.id}: unknown Killer ${id}`); });
  if (chapter.releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(chapter.releaseDate)) errors.push(`${chapter.id}: releaseDate must use YYYY-MM-DD`);
  if (chapter.status === 'verified' && !chapter.releaseDate) errors.push(`${chapter.id}: verified chapter is missing releaseDate`);
  checkSources(chapter, chapter.id);
}
for (const item of items) {
  checkSources(item, item.id);
  if (item.role !== 'survivor' || !item.localizedName || !item.summary || !item.family) errors.push(`${item.id}: incomplete Survivor Item reference`);
  if (item.sourceSnapshotVersion !== item.verifiedVersion || !item.verificationStatus?.includes('source-snapshot')) errors.push(`${item.id}: item source snapshot/version status is unclear`);
  if (item.assetId) {
    const asset = mediaAssets.find((entry) => entry.id === item.assetId && entry.entityId === item.id && entry.type === 'item-icon');
    if (!asset) errors.push(`${item.id}: Item icon must resolve to its local media record`);
  }
}
for (const offering of offerings) {
  checkSources(offering, offering.id);
  if (!offering.category || !offering.side || !offering.effect || !offering.sourceSnapshotVersion) errors.push(`${offering.id}: incomplete Offering reference`);
  if (offering.sourceSnapshotVersion !== offering.verifiedVersion || !offering.verificationStatus?.includes('source-snapshot')) errors.push(`${offering.id}: offering source snapshot/version status is unclear`);
  if (offering.assetId) {
    const asset = mediaAssets.find((entry) => entry.id === offering.assetId && entry.entityId === offering.id && entry.type === 'offering-icon');
    if (!asset) errors.push(`${offering.id}: Offering icon must resolve to its local media record`);
  }
}
for (const effect of statusEffects) {
  checkSources(effect, effect.id);
  if (!effect.localizedName || !effect.summary || !['survivor','killer','both'].includes(effect.role) || !['buff','debuff'].includes(effect.kind)) errors.push(`${effect.id}: incomplete Status Effect reference`);
  if (effect.verifiedVersion !== version.supportedVersion) errors.push(`${effect.id}: status effect should be checked against supported version ${version.supportedVersion}`);
  if (effect.assetId) {
    const asset = mediaAssets.find((entry) => entry.id === effect.assetId && entry.entityId === effect.id && entry.type === 'status-effect-icon');
    if (!asset) errors.push(`${effect.id}: Status Effect icon must resolve to its local media record`);
  }
}
const sourceItemAddonCount = items.reduce((sum, item) => sum + item.addonCountInSourceSnapshot, 0);
if (items.length !== 6 || sourceItemAddonCount !== 62) errors.push(`Knowledge item families should have 6 records and 62 source-snapshot Item Add-ons; found ${items.length} and ${sourceItemAddonCount}`);
for (const asset of mediaAssets) {
  const userProvided = asset.sourceType === 'user-provided';
  const userProvidedLocal = asset.sourceType === 'user-provided-local';
  const ownerDirectedUnverified = asset.usageStatus === 'owner-directed-unverified';
  const rightsQuarantined = asset.rightsReview?.outcome === 'unresolved-not-served';
  for (const field of ['assetType','originalFilename','variant','rightsHolder','supportedGameVersion','fallbackAsset']) if (!asset[field]) errors.push(`Media asset ${asset.id}: missing registry field ${field}`);
  if (!rightsQuarantined && !asset.assetPath) errors.push(`Media asset ${asset.id}: missing registry field assetPath`);
  if (!Array.isArray(asset.permissionEvidence)) errors.push(`Media asset ${asset.id}: missing permission evidence array`);
  const sourceMissing = userProvidedLocal && asset.availabilityStatus === 'local-source-missing';
  if (!asset.entityId || !asset.type || (!rightsQuarantined && !sourceMissing && !asset.remoteUrl && !asset.localPath) || (!asset.sourceUrl && !userProvided && !userProvidedLocal) || !asset.attribution || !asset.altText || !asset.usageStatus || !asset.fallback || !asset.availabilityStatus || !asset.sourceType || !asset.permissionStatus || !asset.cropPosition || !asset.creator) errors.push(`Media asset ${asset.id || '(missing id)'} lacks a local/remote asset, source, creator, attribution, permission, usage, crop, availability, alt, or fallback metadata`);
  if (!['official','community-wiki','screenshot','fan-art','original-illustration','ai-generated','silhouette','placeholder','user-provided','user-provided-local'].includes(asset.sourceType)) errors.push(`Media asset ${asset.id}: unsupported source type ${asset.sourceType}`);
  if (!['killer-portrait','survivor-portrait','chapter-background','power-icon','perk-icon','addon-icon','item-icon','item-addon-icon','offering-icon','status-effect-icon','action-icon','brand-mark'].includes(asset.type)) errors.push(`Media asset ${asset.id}: unsupported type ${asset.type}`);
  if (!sourceIds.has(asset.sourceReferenceId) && !(userProvided && asset.sourceReferenceId === 'user-provided-chat') && !(userProvidedLocal && asset.sourceReferenceId === 'user-provided-local-dbd-assets')) errors.push(`Media asset ${asset.id}: unknown source reference ${asset.sourceReferenceId}`);
  if (!Array.isArray(asset.usageReferenceIds) || (!asset.usageReferenceIds.length && !userProvided && !userProvidedLocal && !ownerDirectedUnverified)) errors.push(`Media asset ${asset.id}: missing asset-usage references`);
  for (const id of asset.usageReferenceIds || []) if (!sourceIds.has(id)) errors.push(`Media asset ${asset.id}: unknown asset-usage reference ${id}`);
  if (asset.usageStatus === 'noncommercial-fan-content-guidance' && !(asset.usageReferenceIds || []).includes('bhvr-terms-of-use-fan-content')) errors.push(`Media asset ${asset.id}: noncommercial fan-content use must reference BHVR's Terms of Use`);
  if (ownerDirectedUnverified && (!iconTypes.has(asset.type) || asset.permissionStatus !== 'owner-directed-unverified' || asset.assetReview?.inclusionAuthority !== 'explicit-user-instruction' || asset.assetReview?.thirdPartyContent !== null || asset.permissionEvidence?.length || !/rights|permission.*unverified/i.test(asset.assetReview?.note || ''))) errors.push(`Media asset ${asset.id}: owner-directed unverified use must remain explicitly non-cleared`);
  const ownerReportedAuthorization = asset.rightsReview?.outcome === 'user-reported-authorization' && asset.rightsReview?.directDisplayInstruction === true;
  if (ownerDirectedUnverified && !rightsQuarantined && !ownerReportedAuthorization) errors.push(`Media asset ${asset.id}: owner-directed use must record the current user-reported authorization`);
  if (userProvidedLocal && ((!sourceMissing && !isUserProvidedLocalAsset(asset)) || asset.permissionStatus !== 'user-provided-local-unverified' || asset.usageStatus !== 'user-provided-local-unverified' || asset.permissionEvidence?.length || asset.usageReferenceIds?.length || asset.sourceReferenceId !== 'user-provided-local-dbd-assets' || !/not independently verified/i.test(asset.usageNote || '') || !/not independently reviewed/i.test(asset.assetReview?.note || ''))) errors.push(`Media asset ${asset.id}: local user-provided artwork must be usable only under explicit owner instruction and remain rights-unverified`);
  if (sourceMissing && (asset.localPath || !asset.assetPath?.startsWith('public/DBD/'))) errors.push(`Media asset ${asset.id}: missing local source must retain its original path and stay out of runtime rendering`);
  if (rightsQuarantined && (!iconTypes.has(asset.type) || !ownerDirectedUnverified || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(asset.rightsReview?.reviewedAt || '') || !asset.rightsReview?.referenceIds?.length || !asset.rightsReview?.note)) errors.push(`Media asset ${asset.id}: incomplete rights-review quarantine record`);
  for (const id of asset.rightsReview?.referenceIds || []) if (!sourceIds.has(id)) errors.push(`Media asset ${asset.id}: unknown rights-review reference ${id}`);
  if ((asset.usageConditions || []).length < 3) errors.push(`Media asset ${asset.id}: usage restrictions must be recorded`);
  if (asset.remoteUrl) {
    try { if (new URL(asset.remoteUrl).protocol !== 'https:') errors.push(`Media asset ${asset.id}: remote asset URLs must use HTTPS`); }
    catch { errors.push(`Media asset ${asset.id}: invalid remote URL`); }
  }
  if (asset.sourceUrl) {
    try { if (new URL(asset.sourceUrl).protocol !== 'https:') errors.push(`Media asset ${asset.id}: source URLs must use HTTPS`); }
    catch { errors.push(`Media asset ${asset.id}: invalid source URL`); }
  }
  if (asset.localPath) {
    const resolved = path.resolve(root, asset.localPath);
    const publicRoot = path.resolve(root, 'public') + path.sep;
    if (!resolved.startsWith(publicRoot)) errors.push(`Media asset ${asset.id}: localPath must stay inside public/`);
    if (!fs.existsSync(resolved)) errors.push(`Media asset ${asset.id}: missing local file ${asset.localPath}`);
  }
  const entityExists = asset.entityId.startsWith('killer.') ? killerIds.has(asset.entityId) : asset.entityId.startsWith('survivor.') ? survivorIds.has(asset.entityId) : asset.entityId.startsWith('perk.') ? perkIds.has(asset.entityId) : asset.entityId.startsWith('addon.') ? addonIds.has(asset.entityId) : asset.entityId.startsWith('power.') ? powerIds.has(asset.entityId) : true;
  if (!entityExists) errors.push(`Media asset ${asset.id}: unknown entity ${asset.entityId}`);
  if (asset.type === 'killer-portrait' && asset.entityId.startsWith('killer.') && killers.find((killer) => killer.id === asset.entityId)?.origin === 'licensed') {
    if (asset.sourceType === 'silhouette') {
      if (asset.usageStatus !== 'character-silhouette-fallback-rights-unreviewed' || asset.permissionStatus !== 'unreviewed-character-derivative') errors.push(`Media asset ${asset.id}: licensed-character silhouette must remain explicitly marked as rights-unreviewed`);
    } else if (asset.sourceType === 'user-provided') {
      if (asset.usageStatus !== 'user-provided-source-unverified' || asset.permissionStatus !== 'user-authorized-integration-source-unverified' || !asset.sourceNote) errors.push(`Media asset ${asset.id}: user-provided licensed art must disclose unknown original source/permission`);
    } else if (asset.sourceType === 'user-provided-local') {
      if (asset.usageStatus !== 'user-provided-local-unverified' || asset.permissionStatus !== 'user-provided-local-unverified' || !asset.usageNote?.includes('not independently verified')) errors.push(`Media asset ${asset.id}: user-provided local licensed art must remain explicitly rights-unverified`);
    } else if (asset.usageStatus !== 'rights-cleared') errors.push(`Media asset ${asset.id}: Licensed Killer artwork requires explicit rights clearance`);
  }
  if (iconTypes.has(asset.type) && ['rights-cleared','noncommercial-fan-content-guidance'].includes(asset.usageStatus) && !usableIcon(asset)) errors.push(`Media asset ${asset.id}: incomplete individual permission evidence`);
}
if (localDbdIndex) {
  if (localDbdIndex.provenance !== 'user-provided-local' || localDbdIndex.sourceDirectory !== 'public/DBD/') errors.push('Local DBD asset index must retain its user-provided provenance and exact source directory.');
  unique(localDbdIndex.files || [], 'path', 'Local DBD source file');
  for (const row of localDbdIndex.files || []) {
    const absolute = path.resolve(root, row.path);
    if (!row.path.startsWith('public/DBD/') || !fs.existsSync(absolute)) errors.push(`Local DBD index points to a missing/case-mismatched file: ${row.path}`);
    if (!row.sha256 || !row.width || !row.height || !row.format || !row.sourceDirectory) errors.push(`Local DBD index lacks inspected file metadata: ${row.path}`);
    if (row.selectedAssetId) {
      const asset = mediaAssets.find((item) => item.id === row.selectedAssetId && item.entityId === row.entityId && item.localPath === row.path && item.sourceSha256 === row.sha256);
      if (!asset || !isUserProvidedLocalAsset(asset)) errors.push(`Local DBD selected mapping does not resolve through the shared registry: ${row.path} → ${row.entityId}`);
    }
  }
  if (localDbdIndex.summary?.files !== localDbdIndex.files?.length) errors.push('Local DBD asset index file count does not match its manifest entries.');
} else warnings.push('Local DBD asset index has not been generated yet.');
for (const item of missingArtwork) {
  if (!killerIds.has(item.killerId) || killers.find((killer) => killer.id === item.killerId)?.origin !== 'licensed') errors.push(`Missing-artwork manifest ${item.killerId}: entry must reference a Licensed Killer`);
  for (const field of ['officialName', 'imageGenerationPrompt', 'aspectRatio', 'minimumResolution', 'preferredResolution', 'expectedFilename', 'intendedAssetPath', 'blocker', 'permissionStatus', 'researchStatus', 'generationStatus']) if (!item[field]) errors.push(`Missing-artwork manifest ${item.killerId}: missing ${field}`);
  for (const sourceUrl of [...(item.characterReferenceSources || []), ...(item.rightsReferenceSources || []).map((source) => source.url)]) {
    try { if (new URL(sourceUrl).protocol !== 'https:') errors.push(`Missing-artwork manifest ${item.killerId}: reference must use HTTPS`); }
    catch { errors.push(`Missing-artwork manifest ${item.killerId}: invalid reference URL`); }
  }
  if ((item.characterReferenceSources || []).length < 1 || (item.rightsReferenceSources || []).length < 3) errors.push(`Missing-artwork manifest ${item.killerId}: incomplete character/rights sources`);
  if (mediaAssets.some((asset) => asset.entityId === item.killerId && asset.type === 'killer-portrait')) errors.push(`Missing-artwork manifest ${item.killerId}: portrait is present but still marked as missing`);
}
for (const killer of killers.filter((item) => item.origin === 'licensed' && !item.artwork?.assetId)) if (!missingArtwork.some((item) => item.killerId === killer.id)) errors.push(`${killer.id}: missing Licensed portrait is not documented in the artwork manifest`);
for (const killer of killers) {
  for (const assetId of [killer.artwork?.assetId, killer.backgroundAssetId, killer.powerAssetId].filter(Boolean)) if (!mediaAssetIds.has(assetId)) errors.push(`${killer.id}: unknown media asset ${assetId}`);
  if (killer.addonCatalogStatus === 'complete') {
    const catalog = addons.filter((addon) => addon.killerId === killer.id);
    const manifest = addonCatalogs.find((item) => item.killerId === killer.id);
    const expected = manifest?.expectedCount;
    if (!expected || catalog.length !== expected) errors.push(`${killer.id}: complete add-on catalog has ${catalog.length} entries; expected count is not verified`);
    if (!manifest || manifest.verifiedVersion !== version.supportedVersion || manifest.status !== 'complete' || manifest.addonIds.length !== expected || new Set(manifest.addonIds).size !== expected || catalog.some((addon) => !manifest.addonIds.includes(addon.id))) errors.push(`${killer.id}: complete catalog membership or version does not match its source manifest`);
    if (catalog.some((addon) => addon.rarityStatus !== 'verified' || (!addon.assetId && !functionalEntityIds.has(addon.id)) || !addon.sourceIds?.length || addon.verifiedVersion !== version.supportedVersion || !addon.effect || !addon.mechanic || !addon.implication || !addon.useCase)) errors.push(`${killer.id}: complete add-on catalog contains incomplete gameplay, icon fallback, rarity, source, or version data`);
    if (new Set(catalog.map((addon) => addon.name)).size !== catalog.length) errors.push(`${killer.id}: duplicate add-on names in complete catalog`);
  }
}
for (const catalog of addonCatalogs) {
  if (!killerIds.has(catalog.killerId)) errors.push(`Add-on catalog has unknown Killer ${catalog.killerId}`);
  if (!catalog.sourceIds?.length || !catalog.sourceVersion || !catalog.lastVerifiedAt) errors.push(`${catalog.killerId}: catalog lacks source/version review metadata`);
  checkSources(catalog, `${catalog.killerId} Add-on catalog`);
}
for (const [entityId, glyphId] of Object.entries(functionalIcons.entityIcons || {})) {
  if (!functionalGlyphIds.has(glyphId)) errors.push(`${entityId}: unknown original functional icon ${glyphId}`);
  if (!perkIds.has(entityId) && !addonIds.has(entityId) && !powers.some(power => power.id === entityId)) errors.push(`Functional icon mapping points to unknown gameplay entity ${entityId}`);
}
for (const entity of [...perks, ...addons]) if (!functionalEntityIds.has(entity.id)) errors.push(`${entity.id}: missing original functional icon mapping`);
if (functionalIcons.artwork?.creator !== 'FOGLOG' || !functionalIcons.artwork?.source || !functionalIcons.artwork?.license) errors.push('Functional icon manifest must identify original artwork source and license status');
const licensedUniquePerks = perks.filter((perk) => {
  const owner = killers.find((killer) => killer.id === perk.killerId);
  return owner?.origin === 'licensed' && owner.uniquePerkIds?.includes(perk.id);
});
if (licensedUniquePerks.length !== 60) errors.push(`Expected 60 licensed unique Perks; found ${licensedUniquePerks.length}`);
if (licensedUniquePerks.some((perk) => perk.detailsStatus !== 'verified' || !functionalEntityIds.has(perk.id))) errors.push('All 60 licensed unique Perks must retain verified gameplay and a functional icon fallback');
for (const perk of perks.filter((item) => item.assetId)) if (!mediaAssets.some((asset) => asset.id === perk.assetId && asset.entityId === perk.id && asset.type === 'perk-icon')) errors.push(`${perk.id}: icon asset does not resolve back to this perk`);
for (const addon of addons.filter((item) => item.assetId)) if (!mediaAssets.some((asset) => asset.id === addon.assetId && asset.entityId === addon.id && asset.type === 'addon-icon')) errors.push(`${addon.id}: icon asset does not resolve back to this Add-on`);
for (const source of references) {
  try { const url = new URL(source.url); if (url.protocol !== 'https:') errors.push(`${source.id}: source must use HTTPS`); }
  catch { errors.push(`${source.id}: invalid source URL`); }
}
for (const record of [...perks.filter((perk) => !['icon-only', 'mechanics-pending'].includes(perk.detailsStatus)), ...addons]) if (record.verifiedVersion !== version.supportedVersion) warnings.push(`${record.id}: verified on ${record.verifiedVersion || 'no version'}, supported version is ${version.supportedVersion}.`);
for (const source of references) if (source.checkedVersion !== version.supportedVersion) warnings.push(`${source.id}: source review version is stale.`);

const completeRoster = killers.filter((killer) => killer.contentStatus === 'complete').length;
const completePerkOwners = killers.filter((killer) => (killer.uniquePerkIds || []).length === 3 && killer.uniquePerkIds.every((id) => { const perk=perks.find((item)=>item.id===id); return perk && perk.detailsStatus === 'verified' && perk.verifiedVersion === version.supportedVersion; })).length;
const fullAddonCatalogs = killers.filter((killer) => killer.addonCatalogStatus === 'complete').length;
const portraitCoverage = killers.filter((killer) => {
  const asset = mediaAssets.find((item) => item.id === killer.artwork?.assetId && item.type === 'killer-portrait');
  return asset && (asset.localPath || asset.remoteUrl);
}).length;
const portraitAssets = mediaAssets.filter((asset) => asset.type === 'killer-portrait').length;
const officialKillerPortraits = killers.filter((killer) => {
  const asset = mediaAssets.find((item) => item.id === killer.artwork?.assetId && item.type === 'killer-portrait');
  return asset?.sourceType === 'official';
}).length;
const userProvidedKillerPortraits = killers.filter((killer) => {
  const asset = mediaAssets.find((item) => item.id === killer.artwork?.assetId && item.type === 'killer-portrait');
  return ['user-provided','user-provided-local'].includes(asset?.sourceType);
}).length;
const silhouetteKillerPortraits = killers.filter((killer) => {
  const asset = mediaAssets.find((item) => item.id === killer.artwork?.assetId && item.type === 'killer-portrait');
  return asset?.sourceType === 'silhouette';
}).length;
const mediaById = new Map(mediaAssets.map((asset) => [asset.id, asset]));
const iconForEntity = (entity, type) => mediaById.get(entity.assetId) || mediaAssets.find((asset) => asset.entityId === entity.id && asset.type === type) || (type === 'power-icon' ? mediaAssets.find((asset) => asset.entityId === entity.killerId && asset.type === type) : undefined);
const perkIconCount = perks.filter((perk) => usableIcon(iconForEntity(perk, 'perk-icon'))).length;
const addonIconCount = addons.filter((addon) => usableIcon(iconForEntity(addon, 'addon-icon'))).length;
const powerIconCount = powers.filter((power) => usableIcon(iconForEntity(power, 'power-icon'))).length;
const quarantinedIconCount = mediaAssets.filter((asset) => iconTypes.has(asset.type) && asset.rightsReview?.outcome === 'unresolved-not-served').length;
const iconOnlyPerks = perks.filter((perk) => perk.detailsStatus === 'icon-only');
const survivorPendingMechanics = survivorPerkRecords.filter((perk) => perk.detailsStatus !== 'verified').length;
const verifiedSurvivorUniqueOwners = survivors.filter((survivor) => survivor.uniquePerkIds?.length === 3 && survivor.uniquePerkIds.every((id) => { const perk=perkById.get(id); return perk?.detailsStatus === 'verified' && perk.verifiedVersion === version.supportedVersion; })).length;
const originalKillerPortraits = killers.filter((killer) => killer.origin === 'original' && killer.artwork?.assetId && mediaAssetIds.has(killer.artwork.assetId)).length;
const rightsBlockedLicensed = killers.filter((killer) => killer.origin === 'licensed' && killer.artwork?.rightsReview?.clearanceStatus !== 'granted').length;
const perkFunctionalFallbacks = perks.filter((perk) => !usableIcon(iconForEntity(perk, 'perk-icon')) && functionalEntityIds.has(perk.id)).length;
const addonFunctionalFallbacks = addons.filter((addon) => !usableIcon(iconForEntity(addon, 'addon-icon')) && functionalEntityIds.has(addon.id)).length;
const missingChapters = killers.filter((killer) => killer.verification?.chapter !== 'verified').length;
const datedChapters = chapters.filter((chapter) => chapter.releaseDate && chapter.status === 'verified').length;
const verifiedStats = killers.filter((killer) => killer.stats?.status === 'verified').length;
const partialStats = killers.filter((killer) => killer.stats?.status === 'partial').length;
const missingStats = killers.filter((killer) => !['verified', 'partial'].includes(killer.stats?.status)).length;
const missingUniquePerks = killers.filter((killer) => killer.verification?.uniquePerks !== 'verified').length;
const userReportedPermissionIcons = [...perks.map((entity) => [entity, 'perk-icon']), ...powers.map((entity) => [entity, 'power-icon']), ...addons.map((entity) => [entity, 'addon-icon'])].filter(([entity, type]) => {
  const asset = iconForEntity(entity, type);
  return asset?.usageStatus === 'owner-directed-unverified' && usableIcon(asset);
}).length;

if (completeRoster !== killers.length) warnings.push(`${killers.length - completeRoster} Killer records are not fully complete.`);
if (killers.length !== completePerkOwners) warnings.push(`${killers.length - completePerkOwners} Killers do not have a verified full set of unique Perks.`);
if (fullAddonCatalogs < killers.length) warnings.push(`${killers.length - fullAddonCatalogs} Killers do not have a verified complete Add-on catalog.`);
if (portraitCoverage !== killers.length) warnings.push(`${killers.length - portraitCoverage} Killer records have no usable portrait asset.`);
warnings.push(`Portrait sources: ${officialKillerPortraits} official remote portraits (reachability not verified here), ${userProvidedKillerPortraits} user-provided local portraits, ${silhouetteKillerPortraits} silhouettes, ${killers.length - portraitCoverage} Killer records without a portrait asset. ${rightsBlockedLicensed} Licensed portraits have no independently verified usage clearance; user-provided image provenance is also unverified.`);
if (iconOnlyPerks.length) warnings.push(`${iconOnlyPerks.length} unique Killer Perk records lack verified mechanics and remain unavailable in Build Creator.`);
if (survivorPendingMechanics) warnings.push(`${survivorPendingMechanics} Survivor Perk records still need current mechanics and tier verification; pending records are excluded from Build Creator.`);
if (perkFunctionalFallbacks) warnings.push(`${perkFunctionalFallbacks} Perks use original FOGLOG functional symbols because no usable image icon is integrated.`);
if (addonFunctionalFallbacks) warnings.push(`${addonFunctionalFallbacks} Add-ons use original FOGLOG functional symbols because no usable image icon is integrated.`);
if (quarantinedIconCount) warnings.push(`${quarantinedIconCount} imported icon records with unresolved rights are quarantined and not served.`);
if (userReportedPermissionIcons) warnings.push(`${userReportedPermissionIcons} currently selected remote icons are served under direct site-owner instruction based on user-reported author permission; this permission has not been independently documented.`);
warnings.push(`${missingChapters} chapter fields remain unverified; quick stats: ${verifiedStats} verified, ${partialStats} partial, ${missingStats} missing or unverified.`);
if (missingUniquePerks) warnings.push(`${missingUniquePerks} Killer unique-Perk sets are incomplete or missing from verified coverage.`);
warnings.push(`${chapters.length}/${killers.length} Killer chapter records have verified names; ${datedChapters} of those also have verified release dates. ${offerings.length} Offering examples are recorded from a 10.2.2 source snapshot; this is not a complete 10.3.1 Offering catalog.`);
warnings.push(`Survivor Items: ${items.length} family-level records; ${items.reduce((sum, item) => sum + item.addonCountInSourceSnapshot, 0)} Item Add-ons are represented by compatibility-group counts from 10.2.2, not individual ingested records.`);
warnings.push(`Status Effects: ${statusEffects.length} locally mapped and described records; the full Status Effect roster and 10.3.1 Item Add-on mechanics remain incomplete.`);

console.log(`FOGLOG content report · supported ${version.supportedVersion} · checked ${version.verifiedAt}`);
console.log(`Roster: ${killers.length} (${originalCount} Original / ${licensedCount} Licensed)`);
console.log(`Killer gameplay ranking: ${killerTierRanking.placements.length}/${killers.length} sourced placements for ${killerTierRanking.version}; ${killerTierRanking.placements.reduce((counts, placement) => (counts[placement.tier] = (counts[placement.tier] || 0) + 1, counts), {}) && ['S','A','B','C','D'].map((tier) => `${tier} ${killerTierRanking.placements.filter((entry) => entry.tier === tier).length}`).join(' / ')}.`);
const survivorOriginalCount = survivors.filter((survivor) => survivor.origin === 'original').length;
const survivorLicensedCount = survivors.filter((survivor) => survivor.origin === 'licensed').length;
const survivorPortraitCount = survivors.filter((survivor) => survivor.artwork?.assetId && mediaAssetIds.has(survivor.artwork.assetId)).length;
const survivorLoreCount = survivors.filter((survivor) => survivor.loreSummary).length;
console.log(`Survivor roster: ${survivors.length} records (${survivorOriginalCount} Original / ${survivorLicensedCount} Licensed; ${survivors.filter((survivor) => survivor.availability === 'retired-owner-only').length} retired owner-only). Counts are derived from the records.`);
console.log(`Survivor coverage: ${survivors.reduce((sum, survivor) => sum + survivor.uniquePerks.length, 0)} unique Perk name references; ${survivorLoreCount}/${survivors.length} paraphrased lore summaries; ${survivorPortraitCount}/${survivors.length} registered Survivor portraits.`);
console.log(`Perk coverage: ${perks.length} records (${perks.length - survivorPerkRecords.length} existing Killer/general records; ${survivorPerkRecords.length} Survivor records = ${survivorUniquePerkRecords.length} character-owned + ${survivorGeneralPerkRecords.length} General Pool; ${perks.filter((perk) => perk.detailsStatus === 'verified').length} mechanics verified; ${survivorPendingMechanics} Survivor mechanics pending; ${iconOnlyPerks.length} icon-only; ${perkIconCount} image icons + ${perkFunctionalFallbacks} original functional fallbacks).`);
console.log(`Other content records: ${addons.length} Add-ons, ${guides.length} guides, ${lore.length} lore entries, ${builds.length + survivorBuilds.length} curated builds (${builds.length} Killer, ${survivorBuilds.length} Survivor).`);
console.log(`Supporting entities: ${chapters.length} Chapters, ${offerings.length} Offerings, ${mediaAssets.length} centralized media assets (${portraitAssets} portraits, ${perkIconCount} usable perk icons, ${powerIconCount} usable Power icons, ${addonIconCount} usable add-on icons), ${Object.keys(functionalIcons.entityIcons || {}).length} original functional icon mappings (${addonFunctionalFallbacks} Add-on fallbacks), ${references.length} source references.`);
if (localDbdIndex) console.log(`Local DBD assets: ${localDbdIndex.summary.files} user-provided files, ${localDbdIndex.summary.matchedEntities} matched gameplay entities, ${localDbdIndex.summary.ambiguousFiles} ambiguous files left unassigned, ${localDbdIndex.summary.duplicateFiles} exact duplicate file; local rights are not independently verified.`);
console.log(`Artwork manifest: ${missingArtwork.length} Licensed Killer portraits documented as unresolved; no placeholder is counted as completed artwork.`);
console.log(`Source integrity: ${references.length} references have valid HTTPS URLs and all content records resolve their source IDs (URL reachability is not checked by this offline validator).`);
console.log(`Visual coverage: ${portraitCoverage}/${killers.length} Killer portrait assets (${officialKillerPortraits} official remote / ${userProvidedKillerPortraits} user-provided local / ${silhouetteKillerPortraits} silhouettes); ${originalKillerPortraits}/${version.originalCount} Original Killer portraits indexed; ${rightsBlockedLicensed}/${version.licensedCount} Licensed portraits lack independently verified rights clearance.`);
console.log(`Completeness: ${completeRoster}/${killers.length} complete Killer profiles; ${completePerkOwners}/${killers.length} Killer unique-Perk sets have complete mechanics; ${fullAddonCatalogs}/${killers.length} complete Add-on catalogs.`);
console.log(`Survivor Perk mechanics: ${verifiedSurvivorUniqueOwners}/${survivors.length} Survivors have all three unique Perks verified; ${survivorGeneralPerkRecords.filter((perk) => perk.detailsStatus === 'verified').length}/${survivorGeneralPerkRecords.length} General Pool mechanics verified.`);
if (warnings.length) { console.log('\nKnown gaps:'); warnings.forEach((warning) => console.log(`- ${warning}`)); }
if (errors.length) { console.error('\nValidation errors:'); errors.forEach((error) => console.error(`- ${error}`)); process.exitCode = 1; }
else console.log('\nStructural validation passed. Expected content gaps are reported above.');
