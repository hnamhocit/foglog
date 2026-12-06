import glossary from '../data/repositories/gameplay-glossary.js';

export const prerender = true;

export function GET() {
  return new Response(JSON.stringify(glossary), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
