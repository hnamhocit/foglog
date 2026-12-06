import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { usableIcon, iconTypes } from '../src/lib/asset-policy.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const registryPath = path.join(root, 'src/data/generated/media-assets.json');
const outputPath = path.join(root, 'src/data/generated/runtime-assets.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));

// Runtime pages only render current gameplay entities. Import/discovery history
// can contain many superseded records, so keep those in the full provenance
// registry instead of shipping them to every browser session.
const currentDataFiles = ['killers', 'survivors', 'perks', 'addons', 'powers', 'items', 'offerings', 'status-effects'];
const referencedIds = new Set();
for (const name of currentDataFiles) {
  const records = JSON.parse(fs.readFileSync(path.join(root, `src/data/generated/${name}.json`), 'utf8'));
  const visit = (value) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object') return;
    for (const [key, entry] of Object.entries(value)) {
      if (/(?:assetId|AssetId)$/.test(key) && typeof entry === 'string') referencedIds.add(entry);
      visit(entry);
    }
  };
  visit(records);
}

const selected = registry.filter((asset) =>
  referencedIds.has(asset.id) || asset.sourceType === 'user-provided-local'
);
const missing = [...referencedIds].filter((id) => !registry.some((asset) => asset.id === id));
if (missing.length) throw new Error(`Runtime asset references missing from media registry: ${missing.join(', ')}`);

// Keep the complete rights/provenance records in media-assets.json. The browser
// needs only display fields and the already-reviewed render decision.
const runtimeAssets = selected.map((asset) => {
  const display = {
    id: asset.id,
    entityId: asset.entityId,
    type: asset.type,
    localPath: asset.localPath,
    remoteUrl: asset.remoteUrl,
    altText: asset.altText,
    cropPosition: asset.cropPosition,
    width: asset.width,
    height: asset.height,
    responsivePrefix: asset.responsivePrefix,
    presentation: asset.presentation,
    sourceType: asset.sourceType,
    renderAllowed: asset.availabilityStatus !== 'local-source-missing' && (!iconTypes.has(asset.type) || usableIcon(asset)),
  };

  // Only Killer detail heroes expose image credits in the current UI. Keep
  // those fields client-side for portraits; the complete registry remains the
  // canonical source for every asset's provenance and permission evidence.
  if (asset.type === 'killer-portrait' || asset.type === 'survivor-portrait') {
    display.sourceUrl = asset.sourceUrl;
    display.attribution = asset.attribution;
    display.sourceType = asset.sourceType;
    display.sourceNote = asset.sourceNote;
    display.usageNote = asset.usageNote;
  }
  return display;
});

fs.writeFileSync(outputPath, `${JSON.stringify(runtimeAssets)}\n`);
console.log(`Generated ${path.relative(root, outputPath)} with ${runtimeAssets.length}/${registry.length} current display records (${fs.statSync(outputPath).size.toLocaleString()} bytes); ${referencedIds.size} asset IDs referenced.`);
