# OSCP playbook: site structure

The active learner-facing notes live under `/oscp/playbook/`. `/oscp/` redirects to the playbook home. Keep this page aligned with the website when routes or content ownership change.

## Page hierarchy

| Section | Source | Purpose |
| --- | --- | --- |
| `/oscp/playbook/` | `src/pages/oscp/playbook/index.astro` | Main entry with the current tracks, field reference and archive. |
| `/oscp/playbook/windows/`, `/linux/`, `/active-directory/`, `/web/` | Committed `OSCP-Exploitation-Reference/playbook/*.md`, pinned by `scripts/sync-oscp-plain.mjs` | Four current exploitation procedures. Preserve these URLs and their existing anchors. |
| `/oscp/playbook/reference/` | Historical NSTSec snapshot | Network scan, services, brute forcing, transfers, shells, extra tools and public exploit finder. |
| `/oscp/playbook/archive/` | Historical NSTSec snapshot | Overlapping AD, Windows/Linux privilege escalation and web notes. They are preserved for comparison, not the current procedures. |
| `/oscp/playbook/archive/misc/` | Historical standalone HTML guides plus link to current AD companion | Three earlier speedrun/collector guides and the current AD attack-chain guide. |
| `/oscp/playbook/active-directory/attack-chains.html` | `OSCP-Exploitation-Reference/playbook/ad-attack-chains.md`, rendered by `scripts/build-ad-attack-chains.mjs` | Current AD attack-chain study guide in the Windows speedrun visual format; linked from Study guides. |
| `/oscp/playbook/checklist.html` | Public copy built from `Checklist/checklist.html` by `Checklist/build-public-checklist.mjs` | Interactive practice checklist linked from the playbook home and Study guides. The public machine cards retain technique tags while detailed routes and machine-specific credentials stay in the local source. |

The imported snapshot is `src/content/oscp-nstsec-2026-11-15.snapshot.json`, taken from website source commit `17bdd49cec585eada7c31354f7579bf60f061c93` on November 14, 2026. No NSTSec page changed on November 15. It contains 44 rendered pages and 20 source assets. Keep its prose and commands fixed; route and asset rebasing and duplicate-anchor repair are the only import transformations. `src/lib/oscp-playbook-import.ts` owns the route map. The later NSTSec working checkout and `src/content/oscp-nstsec.snapshot.json` are historical build data, not an active publishing source.

The former `/oscp/nstsec/` content routes redirect to the corresponding playbook routes. The old standalone guide URLs have small redirect stubs. The old page renderer and its dedicated section directory are removed. `public/oscp/playbook/assets/` holds the imported assets. Do not repopulate the old section with content.

## Navigation and visual contract

- The playbook home is a compact choice page: four current tracks first, supporting reference second, archive last.
- On content pages, the left pane groups Current playbook, Field reference and Archive as a page tree. The active imported branch is expanded; current-track headings belong only in the right pane. The right pane shows the current page's H2/H3 contents with an active-section marker. Both panes scroll independently and can be collapsed; mobile uses a browse control and page contents disclosure. Start Here is not a document or navigation entry.
- Keep the optional Original, HackTricks light and HackTricks dark modes scoped to `.playbook-page`. Theme choice persists locally and changing it keeps the reading position.
- Search loads `/oscp/playbook/search.json` on demand and includes all four current tracks and 44 imported pages. Results link to the new routes and their headings. Do not embed a full index into each HTML page.
- Preserve legible command blocks, copy controls, attributed historical content and explicit archive labeling. Do not add private lab targets, credentials, proofs or licensed course text.

## Editing and release

New exploitation content belongs in a current track. Use original explanations, verify syntax and exam boundaries, and keep direct commands with their prerequisites and decisive outcomes. The imported snapshot stays fixed unless the owner explicitly requests a different historical point or a documented correction.

Run `npm run check`, `npm run build` and `npm run test:playbook`. Confirm all imported routes, moved assets, old redirects, internal links and search. Inspect the home, a reference page, an archived page, desktop/mobile navigation and theme modes in a browser when available. Review the public diff for private data. Publish through the existing `active-ghub-page` Pages workflow and verify the live revision before reporting completion.
