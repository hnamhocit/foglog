import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const registryPath = path.join(root, 'src/data/generated/media-assets.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const portraitTypes = new Set(['killer-portrait', 'survivor-portrait']);
const groups = new Map([
  ['perk-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['addon-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['power-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['item-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['item-addon-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['offering-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['status-effect-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['action-icon', { directory: 'icons', widths: [64, 128], lossless: true }],
  ['killer-portrait', { directory: 'portraits', widths: [64, 128, 320, 480, 640], lossless: false }],
  ['survivor-portrait', { directory: 'portraits', widths: [64, 128, 320, 480, 640], lossless: false }],
]);
const imageInfo = (file) => {
  const result = spawnSync('magick', [file, '-format', '%w %h %m %[opaque]', 'info:'], { encoding: 'utf8', timeout: 15000 });
  if (result.status !== 0 || !result.stdout.trim()) throw new Error(`Cannot read image ${file}: ${result.stderr || result.error?.message || 'no decoder output'}`);
  const [width, height, format, opaque] = result.stdout.trim().split(/\s+/);
  return { width: Number(width), height: Number(height), format, opaque: opaque?.toLowerCase() === 'true' };
};
const safeId = (value) => value.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
const runMagick = (args) => {
  const result = spawnSync('magick', args, { encoding: 'utf8', timeout: 45000 });
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message || 'Image processing failed');
};
const inspectOutputs = (files) => {
  if (!files.length) return [];
  const result = spawnSync('magick', ['identify', '-format', '%i|%w|%h|%m|%[opaque]\n', ...files], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 60000 });
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message || 'Responsive derivative validation failed');
  return result.stdout.trim().split(/\r?\n/).filter(Boolean).map((line) => {
    const [file, width, height, format, opaque] = line.split('|');
    return { file, width: Number(width), height: Number(height), format, opaque: opaque?.toLowerCase() === 'true' };
  });
};
let converted = 0;
let skipped = 0;
let originalBytes = 0;
let variantBytes = 0;
const planned = [];

for (const asset of registry) {
  const group = groups.get(asset.type);
  if (!group || !asset.localPath) continue;
  const source = path.resolve(root, asset.localPath);
  if (!source.startsWith(`${root}${path.sep}`) || !fs.existsSync(source)) throw new Error(`${asset.id}: missing or unsafe local source ${asset.localPath}`);
  const sourceBytes = fs.readFileSync(source);
  const sourceHash = crypto.createHash('sha256').update(sourceBytes).digest('hex');
  const info = asset.width && asset.height ? { width: asset.width, height: asset.height } : imageInfo(source);
  asset.width = info.width;
  asset.height = info.height;
  const variants = [];
  for (const targetWidth of group.widths) {
    if (info.width <= targetWidth) continue;
    const outputName = `${safeId(asset.id)}-${sourceHash.slice(0, 12)}-${targetWidth}.webp`;
    const outputRelative = `public/assets/responsive/${group.directory}/${outputName}`;
    const output = path.join(root, outputRelative);
    if (fs.existsSync(output)) skipped++;
    else {
      fs.mkdirSync(path.dirname(output), { recursive: true });
      const args = [source, '-resize', `${targetWidth}x>`];
      if (group.lossless) args.push('-define', 'webp:lossless=true');
      else args.push('-quality', '86', '-define', 'webp:alpha-quality=100');
      args.push(output);
      runMagick(args);
      converted++;
    }
    const variant = { targetWidth, localPath: outputRelative, format: 'webp', bytes: fs.statSync(output).size, sourceSha256: sourceHash };
    variants.push(variant);
    planned.push({ asset, info, variant, output });
  }
  asset.responsiveVariants = variants;
  asset.responsivePrefix = variants.length ? variants[0].localPath.replace(/-\d+\.webp$/, '') : undefined;
  originalBytes += sourceBytes.byteLength;
  variantBytes += variants.reduce((sum, item) => sum + item.bytes, 0);
}

const inspected = inspectOutputs(planned.map((item) => item.output));
if (inspected.length !== planned.length) throw new Error(`Expected ${planned.length} derivative validations, got ${inspected.length}`);
for (let index = 0; index < planned.length; index++) {
  const { asset, info, variant, output } = planned[index];
  const outputInfo = inspected[index];
  if (path.resolve(outputInfo.file) !== path.resolve(output) || outputInfo.format.toLowerCase() !== 'webp' || outputInfo.width > variant.targetWidth || outputInfo.width >= info.width || (!portraitTypes.has(asset.type) && outputInfo.opaque)) {
    throw new Error(`${asset.id}: invalid responsive derivative ${variant.localPath}`);
  }
  variant.width = outputInfo.width;
  variant.height = outputInfo.height;
  delete variant.targetWidth;
}

fs.writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
console.log(JSON.stringify({ assets: registry.filter((asset) => groups.has(asset.type) && asset.localPath).length, converted, reused: skipped, sourceBytes: originalBytes, aggregateDerivativeBytes: variantBytes, derivativeFiles: planned.length, registry: path.relative(root, registryPath) }, null, 2));
