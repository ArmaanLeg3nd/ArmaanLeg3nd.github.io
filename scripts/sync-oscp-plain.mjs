// Pin only tracked public reference documents. The normal build needs no private vault.
import {writeFile, mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/sync-oscp-plain.mjs <public-reference-checkout>');
const root = fileURLToPath(new URL('../',import.meta.url));
const repo = resolve(source);
const git = (...args) => execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
const revision = git('rev-parse','HEAD');
// The pinned atlas ZIP exceeds Node's 1 MiB execFileSync default buffer.
const gitBlob = path => execFileSync('git',['-C',repo,'show',`${revision}:${path}`],{maxBuffer:32*1024*1024});
const gitText = path => gitBlob(path).toString('utf8');
const tracked = git('ls-tree','-r','--name-only',revision).split('\n').filter(Boolean);
const paths = tracked.filter(path => path === 'README.md' || /^(notes|reference|cheatsheets)\/.*\.md$/.test(path));
const pages = [];
const committedPlaybookPaths = tracked.filter(path => /^playbook\/(?:.*\/)?[^/]+\.md$/.test(path));
const playbookPages = [];
const sections = JSON.parse(gitText('notes/ad-investigation/sections.json'));
const learning = JSON.parse(gitText('notes/ad-investigation/learning.json'));
for (const path of paths) {
  const markdown = gitText(path).replace(/\r\n/g,'\n');
  const title = markdown.match(/^# (.+)$/m)?.[1];
  if (!title) throw new Error('Missing document title: '+path);
  const slug = path === 'README.md' ? '' : path.replace(/(?:^|\/)README\.md$/, '').replace(/\.md$/,'');
  pages.push({path,slug,title,markdown});
}
for (const path of committedPlaybookPaths) {
  const markdown = gitText(path).replace(/\r\n/g,'\n');
  const title = markdown.match(/^# (.+)$/m)?.[1];
  if (!title) throw new Error('Missing playbook document title: '+path);
  const slug = path === 'playbook/README.md' ? '' : path.slice('playbook/'.length).replace(/(?:^|\/)README\.md$/, '').replace(/\.md$/,'');
  playbookPages.push({path,slug,title,markdown});
}
const routes = new Set(pages.map(page=>page.slug));
if (routes.size !== pages.length) throw new Error('Duplicate plain reference route');
if (new Set(playbookPages.map(page=>page.slug)).size !== playbookPages.length) throw new Error('Duplicate playbook route');
const assets = tracked.filter(path=>/^diagrams\/.*\.(svg|png)$/.test(path)||/^mindmaps\/(?:surfaces|tracks)\/.*\.canvas$/.test(path)||path==='mindmaps/START.canvas'||path==='OSCP-Attack-Surface-Atlas.zip');
for (const asset of assets) {
  const target = resolve(root,'public/oscp',asset);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,gitBlob(asset));
}
const contentHash = createHash('sha256').update(JSON.stringify({pages,playbookPages})).digest('hex');
await writeFile(resolve(root,'src/content/oscp-plain.snapshot.json'),JSON.stringify({
  schemaVersion:1, sections, learning, sourceRevision:revision,contentHash,assets,pages,playbookPages
})+'\n');
console.log('Pinned '+pages.length+' plain documents, '+playbookPages.length+' playbook documents and '+assets.length+' diagram assets; '+contentHash.slice(0,12));
