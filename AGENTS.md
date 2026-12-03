# Website editing instructions

The active OSCP learner-facing collection is `/oscp/playbook/`. Its home page leads to four current exploitation tracks (Windows, Linux, Active Directory and Web), a field reference, and an archive. Current tracks come from `OSCP-Exploitation-Reference/playbook/`. The reference and archive preserve the last NSTSec snapshot before November 15, 2026 (`src/content/oscp-nstsec-2026-11-15.snapshot.json`); do not regenerate them from the later working checkout. Service, scanning, shell and transfer pages are reference material; overlapping AD, privilege escalation and web pages are archived. Old `/oscp/nstsec/` page URLs redirect to the new routes. Preserve the current four track URLs, imported pages, assets, anchors, search and redirects. The playbook keeps the left tree, right current-page contents, mobile contents, code copy controls and optional theme switch. Current method pages need a short gate, copyable checks and direct exploit/trigger commands where generic, a decisive result and next move.

Before changing site structure, read [OSCP_NOTES_BLUEPRINT.md](OSCP_NOTES_BLUEPRINT.md) and [CONTENT_GUIDE.md](CONTENT_GUIDE.md). Keep the four current tracks visually primary. Avoid new parallel note collections and duplicated procedures. Update the blueprint with intentional route or ownership changes.

Keep imported historical prose and commands unchanged except for route, asset and duplicate-anchor repairs. New content belongs in a current track, with original prose and verified tool syntax.

The committed Markdown in the OSCP vault is the current-track authoring source. The historical NSTSec snapshot is pinned. Follow validation and verified Pages publishing in CONTENT_GUIDE.md. Keep private course and target evidence out of this repository.

Work from the project-local website checkout under `C:/Vault/Cyber Security/OSCP/Tools/playbook-v3/site`; do not launch commands from the separate website checkout.
