import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const registry = JSON.parse(fs.readFileSync(path.join(root, 'src/data/generated/media-assets.json'), 'utf8'));
const sizeTargets = new Map([
  ['perk-icon', [64, 128]], ['addon-icon', [64, 128]], ['power-icon', [64, 128]], ['killer-portrait', [64, 128, 320, 480, 640]],
  ['item-icon', [64, 128]], ['item-addon-icon', [64, 128]], ['offering-icon', [64, 128]], ['status-effect-icon', [64, 128]], ['action-icon', [64, 128]],
  ['survivor-portrait', [64, 128, 320, 480, 640]],
]);
const portraitTypes = new Set(['killer-portrait', 'survivor-portrait']);
const targets = [];
let sourceBytes = 0;
let derivativeBytes = 0;
for (const asset of registry) {
  const widths = sizeTargets.get(asset.type);
  if (!widths || !asset.localPath) continue;
  const sourcePath = path.resolve(root, asset.localPath);
  if (!sourcePath.startsWith(`${root}${path.sep}`) || !fs.existsSync(sourcePath)) throw new Error(`${asset.id}: missing image source ${asset.localPath}`);
  const sourceHash = crypto.createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex');
  sourceBytes += fs.statSync(sourcePath).size;
  if (asset.responsiveVariants?.some((variant) => variant.sourceSha256 !== sourceHash)) throw new Error(`${asset.id}: responsive derivatives are stale for the current source`);
  const actualWidth = asset.width;
  if (!actualWidth || !asset.height) throw new Error(`${asset.id}: missing intrinsic image dimensions`);
  const expected = widths.filter((width) => actualWidth > width);
  for (const width of expected) {
    const variant = asset.responsiveVariants?.find((item) => item.sourceSha256 === sourceHash && item.width === width);
    if (!variant) throw new Error(`${asset.id}: missing ${width}px responsive derivative`);
    const file = path.resolve(root, variant.localPath);
    if (!file.startsWith(`${path.join(root, 'public/assets/responsive')}${path.sep}`) || !fs.existsSync(file)) throw new Error(`${asset.id}: missing or unsafe responsive file ${variant.localPath}`);
    derivativeBytes += fs.statSync(file).size;
    targets.push({ asset, variant, file });
  }
}

const result = spawnSync('magick', ['identify', '-format', '%i|%w|%h|%m|%[opaque]\n', ...targets.map((item) => item.file)], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 60000 });
if (result.status !== 0) throw new Error(result.stderr || result.error?.message || 'Responsive image validation failed');
const inspected = result.stdout.trim().split(/\r?\n/).filter(Boolean);
if (inspected.length !== targets.length) throw new Error(`Validated ${inspected.length} of ${targets.length} responsive images`);
for (let index = 0; index < targets.length; index += 1) {
  const [file, width, height, format, opaque] = inspected[index].split('|');
  const { asset, variant } = targets[index];
  if (path.resolve(file) !== path.resolve(targets[index].file) || Number(width) !== variant.width || Number(height) !== variant.height || format.toLowerCase() !== 'webp') throw new Error(`${asset.id}: invalid responsive image metadata for ${variant.localPath}`);
  if (!portraitTypes.has(asset.type) && opaque?.toLowerCase() === 'true') throw new Error(`${asset.id}: gameplay icon derivative lost transparency`);
}
console.log(`Responsive image checks passed: ${targets.length} derivatives across ${registry.filter((item) => sizeTargets.has(item.type) && item.localPath).length} local assets; ${sourceBytes.toLocaleString()} source bytes, ${derivativeBytes.toLocaleString()} derivative bytes.`);
