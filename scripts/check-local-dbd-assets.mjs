import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isUserProvidedLocalAsset, usableIcon } from '../src/lib/asset-policy.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'src/data/generated', `${name}.json`), 'utf8'));
const index = read('local-dbd-asset-index');
const media = read('media-assets');
const killers = read('killers');
const survivors = read('survivors').records;
const perks = read('perks');
const powers = read('powers');
const addons = read('addons');
const items = read('items');
const offerings = read('offerings');
const statusEffects = read('status-effects');
const byId = new Map(media.map((asset) => [asset.id, asset]));
const selectedRows = index.files.filter((row) => row.selectedAssetId);
const roleRoots = ['Items', 'items'];

assert.equal(index.provenance, 'user-provided-local');
assert.equal(index.sourceDirectory, 'public/DBD/');
assert.ok(index.directories.Items > 0 && index.directories.items > 0, 'Both case-sensitive Items directories must be indexed independently.');
assert.equal(new Set(index.files.map((row) => row.path)).size, index.files.length, 'Source paths must be unique and case-preserved.');
assert.ok(index.files.every((row) => row.path.startsWith('public/DBD/')));
assert.ok(index.files.every((row) => row.hasAlpha), 'Every supplied PNG currently has an alpha channel.');
assert.ok(index.files.every((row) => path.extname(row.path) === '.png'), 'Current source extensions must retain their case.');
assert.ok(index.files.every((row) => row.width > 0 && row.height > 0 && row.sha256.length === 64));

for (const row of index.files) {
  const absolute = path.resolve(root, row.path);
  assert.ok(fs.existsSync(absolute), `Case-sensitive local path must exist: ${row.path}`);
  assert.ok(fs.statSync(absolute).isFile(), `Indexed path must be a file: ${row.path}`);
}

for (const row of selectedRows) {
  const asset = byId.get(row.selectedAssetId);
  assert.ok(asset, `Mapped record ${row.selectedAssetId} must exist.`);
  assert.equal(asset.entityId, row.entityId);
  assert.equal(asset.localPath, row.path, 'Manifest path must match media registry path exactly, including case.');
  assert.equal(asset.sourceSha256, row.sha256);
  assert.equal(asset.sourceType, 'user-provided-local');
  assert.equal(asset.permissionStatus, 'user-provided-local-unverified');
  assert.equal(asset.sourceUrl, null, 'Local assets must not invent an external source URL.');
  assert.deepEqual(asset.permissionEvidence, [], 'No independent rights evidence was collected for this task.');
  assert.equal(isUserProvidedLocalAsset(asset), true);
  assert.ok(asset.responsiveVariants?.every((variant) => fs.existsSync(path.resolve(root, variant.localPath))));
  if (['perk-icon', 'power-icon', 'addon-icon'].includes(asset.type)) assert.equal(usableIcon(asset), true);
}

for (const row of index.files.filter((item) => item.matchStatus.startsWith('ambiguous') || item.matchStatus === 'duplicate-content-conflict')) {
  assert.equal(row.selectedAssetId, null, `Ambiguous asset must not be automatically assigned: ${row.path}`);
}

for (const killer of killers) {
  const asset = killer.artwork?.assetId ? byId.get(killer.artwork.assetId) : null;
  if (asset?.sourceType === 'user-provided-local') assert.equal(asset.entityId, killer.id);
}
for (const survivor of survivors) {
  const asset = survivor.artwork?.assetId ? byId.get(survivor.artwork.assetId) : null;
  if (asset?.sourceType === 'user-provided-local') assert.equal(asset.entityId, survivor.id);
}
for (const entity of perks) {
  const asset = entity.assetId ? byId.get(entity.assetId) : null;
  if (asset?.sourceType === 'user-provided-local') assert.equal(asset.entityId, entity.id);
}
const barbecuePerk = perks.find((entity) => entity.id === 'perk.cannibal.barbecue-and-chilli');
const barbecueAsset = byId.get(barbecuePerk?.assetId);
assert.equal(barbecueAsset?.sourceType, 'user-provided-local', 'The BBQAndChili internal asset name must resolve to Barbecue & Chilli.');
assert.equal(barbecueAsset?.localPath, 'public/DBD/Perks/Cannibal/iconPerks_BBQAndChili.png');
const verifiedPerkAliasPaths = new Map([
  ['perk.demogorgon.cruel-limits', 'public/DBD/Perks/Qatar/iconPerks_CruelConfinement.png'],
  ['perk.nurse.thanatophobia', 'public/DBD/Perks/iconPerks_Thatanophobia.png'],
  ['perk.hag.hex-ruin', 'public/DBD/Perks/DLC3/iconPerks_Ruin.png'],
  ['perk.spirit.rancor', 'public/DBD/Perks/Haiti/iconPerks_Hatred.png'],
  ['perk.cannibal.franklins-demise', 'public/DBD/Perks/Cannibal/iconPerks_FranklinsLoss.png'],
  ['perk.dredge.darkness-revealed', 'public/DBD/Perks/Meteor/iconPerks_DarknessRevelated.png'],
  ['perk.shattered-hope', 'public/DBD/Perks/Meteor/iconPerks_BoonDestroyer.png'],
  ['perk.shape.keep-them-waiting', 'public/DBD/Perks/DLC2/iconPerks_SaveTheBestForLast.png'],
  ['perk.shape.see-how-they-run', 'public/DBD/Perks/DLC2/iconPerks_PlayWithYourFood.png'],
  ['perk.shape.cull-the-weak', 'public/DBD/Perks/DLC2/iconPerks_DyingLight.png'],
  ['perk.survivor.quick-quiet', 'public/DBD/Perks/iconPerks_QuickAndQuiet.png'],
  ['perk.survivor.quick-gambit', 'public/DBD/Perks/Quantum/iconPerks_VittoriosGambit.png'],
]);
for (const [entityId, expectedPath] of verifiedPerkAliasPaths) {
  const entity = perks.find((item) => item.id === entityId);
  const asset = entity?.assetId ? byId.get(entity.assetId) : null;
  assert.equal(asset?.sourceType, 'user-provided-local', `${entityId} should resolve through its recorded local filename alias.`);
  assert.equal(asset?.localPath, expectedPath, `${entityId} should select the verified local source file.`);
}
const verifiedAddonAliasPaths = new Map([
  ['addon.doctor.discipline-class-ii', 'public/DBD/ItemAddons/DLC4/iconAddon_diciplineClassII.png'],
  ['addon.onryo.iridescent-videotape', 'public/DBD/ItemAddons/Kepler/iconAddon_IridescentVHStape.png'],
  ['addon.skull-merchant.supercharge', 'public/DBD/ItemAddons/Saturn/iconAddon_Overcharge.png'],
  ['addon.skull-merchant.ultrasonic-speaker', 'public/DBD/ItemAddons/Saturn/iconAddon_UltrasonicTrapSpeaker.png'],
  ['addon.nurse.catatonic-boys-treasure', 'public/DBD/ItemAddons/iconAddon_catatonicTreasure.png'],
  ['addon.onryo.videotape-copy', 'public/DBD/ItemAddons/Kepler/iconAddon_VhsCopy.png'],
  ['addon.mastermind.chalice-gold', 'public/DBD/ItemAddons/Orion/iconAddon_goldChalice.png'],
  ['addon.wraith.shadow-dance-blood', 'public/DBD/ItemAddons/iconAddon_bloodShadowDance.png'],
  ['addon.wraith.swift-hunt-blood', 'public/DBD/ItemAddons/iconAddon_bloodSwiftHunt.png'],
  ['addon.wraith.windstorm-blood', 'public/DBD/ItemAddons/iconAddon_bloodWindstorm.png'],
  ['addon.wraith.blink-mud', 'public/DBD/ItemAddons/iconAddon_mudBlink.png'],
  ['addon.wraith.swift-hunt-mud', 'public/DBD/ItemAddons/iconAddon_mudSwiftHunt.png'],
  ['addon.wraith.windstorm-mud', 'public/DBD/ItemAddons/iconAddon_mudWindstorm.png'],
  ['addon.wraith.the-beast-soot', 'public/DBD/ItemAddons/iconAddon_sootTheBeast.png'],
  ['addon.wraith.the-ghost-soot', 'public/DBD/ItemAddons/iconAddon_sootTheGhost.png'],
  ['addon.wraith.the-hound-soot', 'public/DBD/ItemAddons/iconAddon_sootTheHound.png'],
  ['addon.wraith.the-serpent-soot', 'public/DBD/ItemAddons/iconAddon_sootTheSerpent.png'],
  ['addon.wraith.all-seeing-spirit', 'public/DBD/ItemAddons/iconAddon_spiritAllSeeing.png'],
  ['addon.wraith.blind-warrior-white', 'public/DBD/ItemAddons/iconAddon_whiteBlindWarrior.png'],
  ['addon.wraith.blink-white', 'public/DBD/ItemAddons/iconAddon_whiteBlink.png'],
  ['addon.wraith.shadow-dance-white', 'public/DBD/ItemAddons/iconAddon_whiteShadowDance.png'],
  ['addon.wraith.windstorm-white', 'public/DBD/ItemAddons/iconAddon_whiteWindstorm.png'],
  ['addon.shape.fragrant-tuft-of-hair', 'public/DBD/ItemAddons/DLC2/iconAddon_tuftOfHair.png'],
  ['addon.spirit.muddy-sports-day-cap', 'public/DBD/ItemAddons/Haiti/iconAddon_muddySportCap.png'],
  ['addon.legion.the-legion-pin', 'public/DBD/ItemAddons/Kenya/iconAddon_theLegionButton.png'],
  ['addon.legion.defaced-smiley-pin', 'public/DBD/ItemAddons/Kenya/iconAddon_defacedSmileyButton.png'],
  ['addon.legion.smiley-face-pin', 'public/DBD/ItemAddons/Kenya/iconAddon_smileyFaceButton.png'],
  ['addon.plague.blessed-apple', 'public/DBD/ItemAddons/Mali/iconAddon_prayerApple.png'],
  ['addon.ghost-face.ghost-face-caught-on-tape', 'public/DBD/ItemAddons/Oman/iconAddon_caughtOnTape.png'],
  ['addon.ghost-face.cinch-straps', 'public/DBD/ItemAddons/Oman/iconAddon_reusuableCinchStraps.png'],
  ['addon.deathslinger.gold-creek-whiskey', 'public/DBD/ItemAddons/Ukraine/iconAddon_clearCreekWhiskey.png'],
  ['addon.executioner.misty-day-remains-of-judgment', 'public/DBD/ItemAddons/Wales/iconAddon_mistyDay.png'],
  ['addon.artist.matias-baby-shoes', 'public/DBD/ItemAddons/Ion/iconAddon_JacobsBabyShoes.png'],
  ['addon.mastermind.egg-gold', 'public/DBD/ItemAddons/Orion/iconAddon_goldenEgg.png'],
  ['addon.good-guy.hair-spray-candle', 'public/DBD/ItemAddons/Yerkes/iconAddon_flamingHairSpray.png'],
  ['addon.trapper.iridescent-stone', 'public/DBD/ItemAddons/iconAddon_diamondStone.png'],
  ['addon.trapper.4-coil-spring-kit', 'public/DBD/ItemAddons/iconAddon_coilsKit4.png'],
  ['addon.cannibal.rusted-chain', 'public/DBD/ItemAddons/iconAddon_chainsRusted.png'],
  ['addon.cannibal.grisly-chain', 'public/DBD/ItemAddons/iconAddon_chainsGrisly.png'],
]);
for (const [entityId, expectedPath] of verifiedAddonAliasPaths) {
  const entity = addons.find((item) => item.id === entityId);
  const asset = entity?.assetId ? byId.get(entity.assetId) : null;
  assert.equal(asset?.sourceType, 'user-provided-local', `${entityId} should resolve through its recorded local filename alias.`);
  assert.equal(asset?.localPath, expectedPath, `${entityId} should select the verified local source file.`);
}
const verifiedSameNameAddonPaths = new Map([
  ['public/DBD/ItemAddons/Eclair/iconAddon_PocketWatch.png', 'addon.dark-lord.pocket-watch'],
  ['public/DBD/ItemAddons/iconAddon_pocketWatch.png', 'addon.nurse.pocket-watch'],
  ['public/DBD/ItemAddons/England/iconAddon_jumpRope.png', 'addon.nightmare.jump-rope'],
  ['public/DBD/ItemAddons/Yerkes/iconAddon_jumpRope.png', 'addon.good-guy.jump-rope'],
  ['public/DBD/ItemAddons/Mali/iconAddon_IridescentSeal.png', 'addon.plague.iridescent-seal'],
  ['public/DBD/ItemAddons/Wales/iconAddon_iridescentSeal.png', 'addon.executioner.iridescent-seal-of-metatron'],
]);
for (const [sourcePath, expectedEntityId] of verifiedSameNameAddonPaths) {
  const row = index.files.find((item) => item.path === sourcePath);
  assert.equal(row?.entityId, expectedEntityId, `${sourcePath} should resolve using its Killer's sibling assets.`);
  assert.ok(row?.selectedAssetId, `${sourcePath} should be selected as the local entity asset.`);
}
const verifiedPowerPaths = new Map([
  ['public/DBD/Powers/iconPowers_trap.png', 'power.trapper'],
  ['public/DBD/Powers/iconPowers_bell.png', 'power.wraith'],
  ['public/DBD/Powers/iconPowers_breath.png', 'power.nurse'],
  ['public/DBD/Powers/England/iconPowers_dreamMaster.png', 'power.nightmare'],
  ['public/DBD/Powers/Finland/iconPowers_reverseBearTrap.png', 'power.pig'],
  ['public/DBD/Powers/Eclipse/iconPowers_T-virus1.png', 'power.nemesis'],
  ['public/DBD/Powers/Aurora/iconPowers_bloodBond_01.png', 'power.twins'],
  ['public/DBD/Powers/Comet/iconPowers_Showstopper_01.png', 'power.trickster'],
  ['public/DBD/Powers/Guam/iconPowers_gasBomb.png', 'power.clown'],
  ['public/DBD/Powers/Wormhole/iconPowers_hiddenPursuit_active.png', 'power.xenomorph'],
  ['public/DBD/Powers/Yemen/iconPowers_K21.png', 'power.blight'],
]);
for (const [sourcePath, expectedEntityId] of verifiedPowerPaths) {
  const row = index.files.find((item) => item.path === sourcePath);
  assert.equal(row?.entityId, expectedEntityId, `${sourcePath} should resolve to the Killer power identity.`);
  assert.ok(row?.selectedAssetId, `${sourcePath} should be selected as the local Power icon.`);
}
const speedLimiterRows = index.files.filter((item) => item.sourceDirectory === 'ItemAddons' && item.normalizedKey === 'speedlimiter');
assert.equal(speedLimiterRows.length, 2);
assert.equal(new Set(speedLimiterRows.map((item) => item.pixelSignature)).size, 1, 'Re-encoded copies of the same icon should be compared by pixels.');
assert.equal(speedLimiterRows.filter((item) => item.matchStatus === 'matched').length, 1, 'Pixel-identical copies should resolve to one selected source.');
assert.equal(speedLimiterRows.filter((item) => item.matchStatus === 'duplicate-source-file').length, 1, 'The redundant pixel-identical source should remain recorded as a duplicate.');
for (const entity of [...powers, ...addons, ...items, ...offerings, ...statusEffects]) {
  const asset = entity.assetId ? byId.get(entity.assetId) : null;
  if (asset?.sourceType === 'user-provided-local') assert.equal(asset.entityId, entity.id);
}

const selectedHashes = new Map();
for (const row of selectedRows) {
  if (!selectedHashes.has(row.sha256)) selectedHashes.set(row.sha256, new Set());
  selectedHashes.get(row.sha256).add(row.entityId);
}
assert.ok([...selectedHashes.values()].every((entityIds) => entityIds.size === 1), 'One file hash must not silently serve conflicting gameplay identities.');

const mismatchedHashRows = selectedRows.filter((row) => {
  const bytes = fs.readFileSync(path.resolve(root, row.path));
  return crypto.createHash('sha256').update(bytes).digest('hex') !== row.sha256;
});
assert.equal(mismatchedHashRows.length, 0, 'Selected source hashes must match the current local files.');

const localAssets = media.filter((asset) => asset.sourceType === 'user-provided-local' && asset.availabilityStatus === 'local-file-validated');
assert.equal(localAssets.length, index.summary.matchedEntities, 'Each matched entity should have one generated local media record.');
assert.ok(roleRoots.every((name) => index.directories[name] > 0));
console.log(`Local DBD asset checks passed: ${index.summary.files} source files, ${index.summary.matchedEntities} matched entities, ${index.summary.ambiguousFiles} ambiguous files, ${index.summary.duplicateFiles} duplicate source file, exact path casing, hashes, provenance and responsive derivatives.`);
