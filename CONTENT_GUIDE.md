# Project index

## OSCP playbook

The active learner-facing notes are at `/oscp/playbook/`; `/oscp/` redirects there. The home page leads to four current exploitation tracks, a field reference and an archive. The four current track documents are committed in `OSCP-Exploitation-Reference/playbook/` and pinned into `src/content/oscp-plain.snapshot.json` by `node scripts/sync-oscp-plain.mjs <public-reference-checkout>`. Preserve their established URLs and anchors, and keep their methods direct and self-contained.

The field reference and archive use the immutable 44-page NSTSec snapshot in `src/content/oscp-nstsec-2026-11-15.snapshot.json`, taken from the last source commit before November 15, 2026. `src/lib/oscp-playbook-import.ts` maps it to new routes and rebases internal links. The old `/oscp/nstsec/` pages are redirect-only; do not regenerate that section from the later adapted source checkout. Three historical standalone guides live under `public/oscp/playbook/archive/misc/`, and 20 assets under `public/oscp/playbook/assets/`. The current AD attack-chain companion is generated at `public/oscp/playbook/active-directory/attack-chains.html` from `OSCP-Exploitation-Reference/playbook/ad-attack-chains.md` with `npm run build:ad-chains`. Old guide URLs are redirect stubs.

The content layout is `src/pages/oscp/playbook/[...slug].astro`; its left tree groups Current playbook, Field reference and Archive, with a flat right contents pane. The root home is `src/pages/oscp/playbook/index.astro`. Search loads `/oscp/playbook/search.json` on demand across the four current tracks and 44 imported pages. The Original/HackTricks theme switch applies only to playbook pages. Read [OSCP_NOTES_BLUEPRINT.md](OSCP_NOTES_BLUEPRINT.md) before changing routes, navigation or ownership.

Build with `npm run check` and `npm run build`, then run `npm run test:playbook`. Inspect representative desktop and mobile pages and the intended public diff. Keep target details, credentials, proofs and licensed course content out of public notes. Current methods need verified syntax and OffSec policy checks. The historical NSTSec pages retain their source attribution and archival status; their older examples are not fresh exam-policy endorsements.

`/oscp/library/` and the interactive strategy pages remain for compatibility, not as active note destinations. The former `/oscp/manual-exploitation/` route redirects to the playbook. New learner-facing notes belong in the four current tracks.
## Interactive tools

- `/tools/oscp/`: starting-capability groups, compact topic outlines and focused task reference pages. Existing direct method URLs are the canonical task locations.
- `/tools/attack-path/`: investigation JSON importer, graph, record inspector and connection editor.
- Both tools share the `oscp-investigation` version 1 JSON format. Saving investigation records is opt-in. Disabling saving retains the previous saved copy until explicitly cleared. Command-value inputs are in memory only and are never exported or stored.
- The last visited location is saved separately; browsing tasks does not record investigation outcomes.
- Local records are specific to the current origin/browser. Use Export JSON and Import JSON to move between browsers or devices. Keep secrets and real exam material out of notes.
- The in-memory investigation survives client-side navigation between the two tools, including with local saving off; a full reload clears unsaved records. Export before closing an unsaved investigation.

### Historical strategy tool content

The /tools/oscp/ strategy pages use a pinned snapshot for compatibility. They are not a third active note collection. Do not regenerate the old strategy map or expand its method/procedure source; new learner-facing material belongs in the playbook. Keep existing tool routes and investigation state working when changing site infrastructure.

### Shared site behavior

Navigation availability comes from `site.json` and `src/lib/sections.ts`; the header and footer receive the same links. `src/content/tools.json` owns the tool directory and footer entries. Keep tool descriptions there rather than duplicating them across pages.

All page and workspace navigation uses Astro's ClientRouter. Command values and investigations survive client-side navigation in browser-module memory, and full reloads clear unsaved memory. Do not add a second history/popstate router inside a tool.

`MotionController` installs one reveal lifecycle per page, including panels mounted after hydration. Use `data-reveal` on meaningful sections, not on every keystroke-driven result or graph node. Reduced motion, keyboard focus and hidden documents keep content visible; leaving a page disconnects observers and stops animations. Tool CSS is scoped under `.tools-surface` to keep project/home styling stable across navigation.

JSON imports are limited to 1 MB, 200 steps and 500 connections. Invalid imports leave the current investigation intact. Replacing a nonempty investigation requires an in-page confirmation. Unknown historical method IDs retain their imported titles/evidence without inventing current prerequisites. Repeated methods use distinct step IDs; return connections are preserved.

## Content

Edit `src/content/projects.json` to add or update a project. Each entry has a name, category, summary, stack, and public GitHub repository URL. Optional `link` contains a label and URL for a package or store listing; optional `note` provides attribution.

Edit `src/content/site.json` for the site title, description, and GitHub profile link. Use verified public information only. Do not add a resume link.

The original unfinished sections and sample content are preserved locally in `.local-backup/scaffold/`, outside the build and Git. They are not published.

## Verify

```powershell
npm run check
npm run build
npm run preview -- --host 127.0.0.1 --port 4321
```

## Hosting

Publishing uses the repository-controlled `.github/workflows/pages.yml` on `active-ghub-page`, with GitHub Pages configured for Actions (`build_type: workflow`). The default/source branch owns the workflow; `prepare-pages.mjs` copies it into the deployment checkout and preserves it during later publications. The workflow packages the already validated static build, serializes deployments, allows 20 minutes for the Pages deploy step and then checks the live `_deployment.json` revision plus the extra-tools page. A push or artifact upload is not publication success. Confirm the workflow's verify job and live content before reporting a deployment complete. This adds verification and timeout control; it does not bypass the GitHub Pages backend.

The site is hosted at https://armaanleg3nd.github.io/ from the `active-ghub-page` branch of `ArmaanLeg3nd/ArmaanLeg3nd.github.io`. Production contains only the built `dist/` files, including `.nojekyll`. Source is maintained on `codex/project-index`.

Publish by copying a verified build into a clean checkout of `active-ghub-page`, committing it, and pushing normally. Keep the existing branch history; no force push is needed. To roll back, revert the deployment commit on that branch.

`node scripts/prepare-pages.mjs` prepares `dist/` in the existing `.deploy/` checkout after it has been fetched/fast-forwarded to `origin/active-ghub-page`. It refuses a dirty or unexpected target, preserves Git metadata, and removes only obsolete tracked build files. Review the resulting diff, commit it, then push `HEAD:active-ghub-page` normally.
