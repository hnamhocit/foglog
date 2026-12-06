import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
if (!fs.existsSync(dist)) { console.error('dist/ not found. Run `bun run build` first.'); process.exit(1); }
const files = [];
const walk = (directory) => { for (const entry of fs.readdirSync(directory, { withFileTypes: true })) { const target = path.join(directory, entry.name); if (entry.isDirectory()) walk(target); else files.push(target); } };
walk(dist);
const htmlFiles = files.filter((file) => file.endsWith('.html'));
const broken = new Set(); let checked = 0;
const resolveLocal = (reference, fromFile) => {
  const cleaned = reference.replaceAll('&amp;', '&').trim();
  if (!cleaned || cleaned.startsWith('#') || /^(https?:|mailto:|tel:|data:|javascript:)/i.test(cleaned)) return null;
  const parsed = new URL(cleaned, 'https://foglog.local');
  if (parsed.origin !== 'https://foglog.local') return null;
  const pathname = decodeURIComponent(parsed.pathname);
  const target = pathname.endsWith('/') ? path.join(dist, pathname, 'index.html') : path.join(dist, pathname);
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return { target, fragment: parsed.hash.slice(1) };
  if (!path.extname(pathname)) {
    const indexTarget = path.join(dist, pathname, 'index.html');
    if (fs.existsSync(indexTarget)) return { target: indexTarget, fragment: parsed.hash.slice(1) };
  }
  return { target, fragment: parsed.hash.slice(1) };
};
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  for (const reference of refs) {
    const result = resolveLocal(reference, file); if (!result) continue; checked++;
    if (!fs.existsSync(result.target)) { broken.add(`${path.relative(dist, file)} → ${reference}`); continue; }
    if (result.fragment && result.target.endsWith('.html')) {
      const page = fs.readFileSync(result.target, 'utf8');
      if (!new RegExp(`(?:id|name)="${result.fragment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(page)) broken.add(`${path.relative(dist, file)} → ${reference} (missing fragment)`);
    }
  }
}
if (broken.size) { console.error(`Broken local routes/assets/fragments (${broken.size}):`); for (const item of broken) console.error(`- ${item}`); process.exit(1); }
console.log(`Local links/assets passed: checked ${checked} references across ${htmlFiles.length} generated HTML pages.`);
