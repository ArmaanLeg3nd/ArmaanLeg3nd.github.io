import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import snapshot from '../src/content/oscp-nstsec-2026-11-15.snapshot.json' with { type: 'json' };

const root = resolve(import.meta.dirname, '..', 'public/oscp/playbook/archive/misc');
const archived = new Set(['active-directory', 'privilege-escalation', 'web-application-attacks']);
const pairs = snapshot.pages.map(page => [page.url,
  `/oscp/playbook/${archived.has(page.slug.split('/')[0]) ? 'archive' : 'reference'}/${page.slug}/`]);
pairs.push(
  ['/oscp/nstsec/ad-enumeration-manual/', '/oscp/playbook/active-directory/#domain-enumeration'],
  ['/oscp/nstsec/misc/', '/oscp/playbook/archive/misc/'],
  ['/oscp/nstsec/assets/', '/oscp/playbook/assets/'],
  ['/oscp/nstsec/', '/oscp/playbook/'],
);
pairs.sort((a, b) => b[0].length - a[0].length);
for (const name of ['active-directory-oscp-speedrun.html', 'windows-privesc-oscp-speedrun.html', 'linwinpwn-quick-use.html']) {
  const file = resolve(root, name);
  let html = await readFile(file, 'utf8');
  for (const [from, to] of pairs) html = html.replaceAll(from, to);
  await writeFile(file, html);
}
