import killers from '../data/repositories/killers.js';
import survivorsData from '../data/repositories/survivors.js';
import perks from '../data/repositories/perks.js';
import addons from '../data/repositories/addons.js';
import lore from '../data/repositories/lore.js';
import academyLessons from '../data/repositories/academy-lessons.js';

export const prerender = true;

const staticRoutes = [
  '/',
  '/killers/',
  '/survivors/',
  '/characters/',
  '/perks/',
  '/addons/',
  '/builds/',
  '/tier-list/',
  '/lore/',
  '/knowledge/',
  '/knowledge/items/',
  '/knowledge/offerings-status/',
  '/knowledge/academy/',
  '/knowledge/glossary/',
  '/knowledge/training/',
  '/updates/',
  '/coverage/',
];
const detailRoutes = [
  ...killers.map(({ slug }) => `/killers/${slug}/`),
  ...survivorsData.records.map(({ slug }) => `/survivors/${slug}/`),
  ...perks.map(({ slug }) => `/perks/${slug}/`),
  ...addons.map(({ slug }) => `/addons/${slug}/`),
  ...lore.map(({ killerId }) => {
    const killer = killers.find((entry) => entry.id === killerId);
    return killer ? `/lore/${killer.slug}/` : null;
  }).filter((route): route is string => Boolean(route)),
  ...academyLessons.map(({ slug }) => `/knowledge/academy/${slug}/`),
];
const routes = [...new Set([...staticRoutes, ...detailRoutes])];
const escapeXml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

export function GET() {
  const site = import.meta.env.SITE;
  if (!site) throw new Error('Set SITE_URL in astro.config.mjs before generating the production sitemap.');

  const entries = routes.map((route) => `  <url><loc>${escapeXml(new URL(route, site).href)}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
