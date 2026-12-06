# FOGLOG project instructions

## Continue existing work

- Before changing this project, read `HANDOVER.md`. It is the current source of truth for completed work, known gaps, supported game version, and next priorities.
- When the user asks to continue, pick up the highest-priority unfinished item in the handover that matches the request. Update the handover whenever counts, blockers, or completed work change.
- Keep structured content in `src/data/*.json`, media references in `src/data/media-assets.json`, and presentation in `src/components/` and `src/pages/`.
- Never invent Dead by Daylight mechanics, statistics, lore, popularity, rights clearance, or source attribution. Keep unverified fields explicitly marked and record source IDs/version metadata.
- Do not treat a fallback icon or placeholder as completed artwork. Preserve graceful fallbacks and report their actual coverage.
- This is a static Astro site with React islands. Do not add a backend, AI API, database, or provider dependency unless the user explicitly requests one. Never place API secrets in source files.
- Use original synthesized UI sounds; do not copy or embed copyrighted in-game audio.

## Commands

- Install dependencies: `bun install`
- Start local development: `bun run dev`
- Validate content and build all static routes: `bun run qa`

## Delivery

- Report what changed, what remains incomplete, and the actual validation result.
- If visual browser inspection is unavailable, say so rather than claiming it passed.
