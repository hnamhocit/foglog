export const prerender = true;

export function GET() {
  const sitemapUrl = import.meta.env.SITE ? new URL('/sitemap.xml', import.meta.env.SITE).href : undefined;
  const content = ['User-agent: *', 'Allow: /', 'Disallow: /search-index.json', ...(sitemapUrl ? ['', `Sitemap: ${sitemapUrl}`] : []), ''].join('\n');
  return new Response(content, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
