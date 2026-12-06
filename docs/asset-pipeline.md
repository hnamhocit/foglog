# Multi-source icon discovery and import

The resolver processes all 1,275 current Killer/Survivor Perk, Killer Power and Killer Power Add-on records for game version 10.3.1. Current coverage is generated from `src/data/media-assets.json`; generic FOGLOG functional marks remain temporary fallbacks and never count as game artwork. Candidate matches are not permission-cleared assets.

## User-provided local DBD collection

`public/DBD/` is the primary local artwork collection. `bun run assets:local` recursively indexes exact filesystem paths and writes `src/data/local-dbd-asset-index.json`. Dev, build, and QA run this indexer before resolving images. It records dimensions, PNG format, alpha channel, byte size, SHA-256, source directory casing, normalized filename key, match result, and any explicit game asset code. `Items/` and `items/` stay separate in the index and URLs retain their original case.

The indexer matches stable IDs and recorded `aliases`/`historicalNames` before normalized current names. It does not use a chapter folder as character ownership. Several source files may resolve only when their identity is unique; conflicting identities, different images competing for one record, and unknown filenames remain unassigned and appear in `reports/local-dbd-asset-coverage.json`. The shared `GameAsset` component selects a matching local registry record before older registered artwork. Every existing component that uses the shared resolver therefore picks up the same portrait or icon without embedding image imports in client code.

Matched records use `sourceType: user-provided-local`, preserve the original paths and files, and remain marked `user-provided-local-unverified`. This records availability and the user's instruction to use the files. It does not claim that the artwork is copyright-free, that its creator or license is known, or that rights were independently verified. Previous media records and their provenance are retained when a local match takes priority. An unavailable local source is left out of runtime selection and falls back normally.

The scanned PNGs use alpha. Character portraits are transparent foreground renders; Perks, Powers, Add-ons, Items, Favors and status/action icons are already composited game icons. The renderer adds no second rarity background. The responsive pipeline writes lossless 64/128px WebP icon derivatives and responsive portrait sizes. Filenames include source hashes, so unchanged derivatives are reused and original PNGs are never rewritten. The full collection is indexed at build time; the browser reads only the generated runtime registry and never scans directories.

Current local coverage and missing database categories are reported by `bun run assets:report`, which writes `reports/local-dbd-asset-coverage.json` and embeds a summary in `reports/asset-coverage.json`. Item, Offering, status-effect, and action assets stay indexed without invented gameplay entity records where the current datasets do not yet contain such entities.

```sh
# Re-index local files after adding, replacing or removing assets.
bun run assets:local

# Rebuild responsive derivatives, validate path/hash mappings and refresh reports.
bun run assets:check
bun run assets:report
```

## Providers

| Provider | Discovery URL | Local archive name | Notes |
| --- | --- | --- | --- |
| Zawgalicious/DBDImages | `https://api.github.com/repos/Zawgalicious/DBDImages/git/trees/main?recursive=1` | `DBDImages-main.zip` | Organized perks, Add-ons, Powers, portraits and backgrounds; README snapshot 9.4.0. No image redistribution grant was identified. |
| newbstar/dbd-assets | `https://api.github.com/repos/newbstar/dbd-assets/git/trees/main?recursive=1` | `dbd-assets-main.zip` | Legacy Perk PNGs and JSON; README data dated 2021-07-19. |
| Techial/DBD-Database | `https://api.github.com/repos/Techial/DBD-Database/git/trees/main?recursive=1` | `DBD-Database-main.zip` | Gameplay mappings and legacy icon URLs. MIT code license does not license game art. |
| DyiingDwight/DBD-API | `https://api.github.com/repos/DyiingDwight/DBD-API/git/trees/main?recursive=1` | `DBD-API-main.zip` | API/CDN metadata; MIT code license does not license returned game art. |
| Wiki Perk image category | `https://deadbydaylight.wiki.gg/api.php?action=query&generator=categorymembers&gcmtitle=Category:Perk_images&gcmlimit=max&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&format=json` | Use API index, or a supplied file export | Discovery only. Review each file page, underlying owner and applicable rights. |
| Wiki Add-on image category | `https://deadbydaylight.wiki.gg/api.php?action=query&generator=categorymembers&gcmtitle=Category:Addon_images&gcmlimit=max&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&format=json` | Use API index, or a supplied file export | Discovery only. Review each file individually. |
| NightLight 10.3.0 pack | `https://nightlight.gg/packs/default-icons-1030` | `default-icons-1030.zip` if supplied by the provider | Optional path and alternate-name index; no redistribution right is inferred from access. |

NightLight's changelog and codename index are discovery references only: `https://docs.nightlight.gg/icon-packs/resources/icon-changelog` and `https://docs.nightlight.gg/icon-packs/resources/codenames`. Previously documented Chucky and Cenobite no-licence paths remain candidate hints, not approved imports.

## Commands

```sh
# Print configured source records
bun run assets:sources

# Refresh all configured GitHub/Wiki indexes. Requests are sequential,
# timeout bounded, retried with backoff, and cached under src/data/asset-source-cache.
bun run assets:discover --all --refresh --timeout 15000 --retries 2

# A provider archive supplied externally can be indexed locally without network access.
bun run assets:discover --archive /tmp/DBDImages-main.zip --source github-zawgalicious-dbdimages

# Or index an extracted directory (dry run does not update discovery cache).
bun run assets:discover --local /tmp/DBDImages-main --source github-zawgalicious-dbdimages --dry-run

# Create a review worksheet from exact filename matches.
bun run assets:template --source github-zawgalicious-dbdimages

# Import only after every candidate has individual permission/version review.
bun run assets:import --archive /tmp/DBDImages-main.zip --source github-zawgalicious-dbdimages --mapping reports/asset-review-template-github-zawgalicious-dbdimages.json --dry-run
bun run assets:import --archive /tmp/DBDImages-main.zip --source github-zawgalicious-dbdimages --mapping reports/asset-review-template-github-zawgalicious-dbdimages.json

# Regenerate coverage and the complete unresolved-entity manifest.
bun run assets:report
```

For a manual archive transfer, use the exact public GitHub archive URLs configured in `src/data/asset-sources.json` and preserve the documented local filenames above. In this execution environment, shell requests to `github.com`, `api.github.com` and `deadbydaylight.wiki.gg` fail DNS resolution, so no archive or image has been acquired. The `--all` refresh still attempts each provider independently and records individual errors instead of blocking the rest of the report.

## Matching and import safety

The batch indexer normalizes punctuation, underscores, camel case, spaces, English names, stable IDs, aliases, historical names, internal game asset names and Killer ownership. It only creates an exact candidate for one unambiguous entity. Ambiguous candidates remain visible in the discovery cache and are not assigned. Every record is processed in priority order: Perks, Powers, then Add-ons.

Local/ZIP discovery hashes original files with SHA-256 and stores relative paths only. ZIP extraction rejects absolute paths and `..` traversal. Import stages the entire batch before any write, verifies image decoding, alpha transparency and dimensions, writes lossless transparent WebP files, hashes the normalized outputs, detects duplicate artwork, preserves existing equal-or-better icons, and updates `media-assets.json` plus the relevant entity's `assetId`. The shared `GameAsset` registry then supplies the selected icon to all existing views without component-specific paths.

An `assets:template` worksheet is deliberately incomplete. Fill `variant`, source and rights-holder identity, attribution, source reference IDs, individually applicable permission evidence, at least three concrete usage conditions, and a dated visual/third-party-content review. Older artwork also needs `currentVisualIdentityVerified: true` after checking that the current game icon remains the same. Register evidence URLs in `src/data/references.json` before import. Code licenses, repository visibility, image downloadability, Wiki hosting, an icon's “No Licence” label, and an existing fan-site use are not sufficient permission evidence by themselves.

The importer accepts `official-current`, `official-unlicensed`, `official-alternate`, `official-legacy`, `community`, or `original-illustration` variants; by default it rejects unresolved or placeholder review data. `official-legacy` preserves an older source snapshot such as DBDImages 9.4.0 without presenting it as current artwork. It requires the source file's non-empty transparent alpha channel because the existing icon presentation expects transparent game icons.

An explicit site-owner instruction can opt a specific mapping batch into public display while preserving unresolved rights metadata. Use `--allow-unresolved-rights` only with entries marked `usageStatus` and `permissionStatus` as `owner-directed-unverified`, an empty `permissionEvidence`/`usageReferenceIds`, `thirdPartyContent: null`, and `inclusionAuthority: explicit-user-instruction`. The importer still requires valid provenance, image checks, and stable entity mappings. This opt-in records the owner's direction to include the file; it does not claim a license, redistribution permission, or verified rights holder. Coverage reports count these separately from permission-reviewed imports.

The DBDImages archive is an asset mirror, not an image license. Imported first-party icons are recorded under the project's conditional non-commercial BHVR fan-content guidance, with attribution and a per-asset check for third-party content. Keep recognizable licensed imagery unresolved unless its use is independently supported. Two source files that normalize to identical artwork are rejected by default; an individually reviewed same-source duplicate may explicitly set `assetReview.sharedArtworkVerified` to share one optimized file across entities.

## Coverage and unresolved manifest

`bun run assets:report` writes `reports/asset-coverage.json` and `src/data/asset-import-manifest.json`. Coverage is split into Perks, Powers and Add-ons, with current authentic artwork, temporary fallback, exact candidate and successfully imported counts kept separate. Each unresolved record includes stable ID, owner, aliases, source candidates, variants, source versions, current asset and next action. A candidate is not counted as imported until the media registry contains a locally validated, permission-reviewed asset.

The report does not claim that remote existing image URLs are reachable; `brokenRemoteImageCount` stays unknown until network/browser validation is available. Local broken images are counted from the local registry. Gameplay records remain independent of visual coverage.
