import snapshot from '../content/oscp-plain.snapshot.json' with { type: 'json' };
import nstsecSnapshot from '../content/oscp-nstsec.snapshot.json' with { type: 'json' };
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import type { Root, RootContent } from 'hast';
import { plainPages, plainURL, renderPlain } from './oscp-plain.ts';
import { prepareSearchPage } from './nstsec-search-index.ts';
import { importedByRoute, importedSearchPages, preparedImportedPages, rebaseFormerNotesURL } from './oscp-playbook-import.ts';
import type { SearchPage } from './nstsec-search.ts';

export interface PlaybookPage { path: string; slug: string; title: string; markdown: string }
export const playbookPages: PlaybookPage[] = snapshot.playbookPages;
const trackSlugs = ['windows', 'linux', 'active-directory', 'web'];
// Historical child URLs stay available even after their source files leave the snapshot.
// Each destination is a section in one of the four canonical track documents.
export const legacyPlaybookTargets: Record<string, string> = {
  'windows/tokens-and-uac': '/oscp/playbook/windows/#windows-tokens-and-uac',
  'windows/services': '/oscp/playbook/windows/#windows-service-escalation',
  'windows/scheduled-tasks': '/oscp/playbook/windows/#windows-scheduled-task-escalation',
  'windows/installer-and-autoruns': '/oscp/playbook/windows/#windows-installers-and-autoruns',
  'windows/credentials-and-sessions': '/oscp/playbook/windows/#windows-credentials-and-sessions',
  'windows/files-and-groups': '/oscp/playbook/windows/#windows-files-groups-and-backup-rights',
  'windows/application-and-kernel': '/oscp/playbook/windows/#windows-application-and-kernel-candidates',
  'linux/sudo-and-doas': '/oscp/playbook/linux/#sudo-and-doas',
  'linux/suid-sgid-and-capabilities': '/oscp/playbook/linux/#suid-sgid-and-capabilities',
  'linux/scheduled-jobs-and-services': '/oscp/playbook/linux/#scheduled-jobs-and-services',
  'linux/writable-files-and-secrets': '/oscp/playbook/linux/#writable-files-and-secrets',
  'linux/containers-mounts-and-nfs': '/oscp/playbook/linux/#containers-mounts-and-nfs',
  'linux/software-and-kernel': '/oscp/playbook/linux/#software-and-kernel',
  'active-directory/identity-and-directory': '/oscp/playbook/active-directory/#domain-enumeration',
  'active-directory/kerberos-credentials': '/oscp/playbook/active-directory/#kerberoast',
  'active-directory/directory-rights': '/oscp/playbook/active-directory/#abusing-acls',
  'active-directory/managed-secrets': '/oscp/playbook/active-directory/#list-and-decrypt-stored-credentials-using-mimikatz',
  'active-directory/delegation': '/oscp/playbook/active-directory/#unconstrained-delegation',
  'active-directory/certificates': '/oscp/playbook/active-directory/#active-directory-certificate-services',
  'active-directory/host-access': '/oscp/playbook/active-directory/#lateral-movement',
  'active-directory/domain-control': '/oscp/playbook/active-directory/#domain-privilege-escalation',
  'web/authentication-and-access': '/oscp/playbook/web/#authorization-idor-and-functions',
  'web/sql-injection': '/oscp/playbook/web/#sql-injection',
  'web/command-injection': '/oscp/playbook/web/#command-injection',
  'web/paths-and-inclusion': '/oscp/playbook/web/#traversal-and-file-inclusion',
  'web/file-upload': '/oscp/playbook/web/#upload-put-and-cms',
  'web/server-side-parsers': '/oscp/playbook/web/#ssrf-ssti-xml-and-xxe',
  'web/browser-side': '/oscp/playbook/web/#browser-side-attacks',
  'web/tokens-data-and-products': '/oscp/playbook/web/#tokens-apis-and-protocols',
};
export function validatePlaybookTree(pages: PlaybookPage[]) {
  const slugs = new Set(pages.map(page => page.slug));
  if (slugs.size !== pages.length || slugs.has('')) throw new Error('Unexpected playbook index or duplicate route');
  for (const track of trackSlugs) if (!slugs.has(track)) throw new Error(`Missing playbook track landing: ${track}`);
  for (const slug of slugs) {
    if (!slug) continue;
    const [track, child, extra] = slug.split('/');
    if (!trackSlugs.includes(track) || extra !== undefined || (slug.includes('/') && !child))
      throw new Error(`Unnavigable playbook route: ${slug}`);
    if (child && !(slug in legacyPlaybookTargets)) throw new Error(`Unmapped playbook child: ${slug}`);
  }
}
type Heading = { depth: number; slug: string; text: string };
type Link = { kind: 'playbook' | 'plain' | 'nstsec' | 'imported' | 'self'; path: string; fragment: string };
type Compiled = { html: string; headings: Heading[]; ids: Set<string>; links: Link[]; index: SearchPage };
const processor = createMarkdownProcessor({ syntaxHighlight: 'shiki', shikiConfig: { theme: 'github-light', langAlias: { cmd: 'bat', conf: 'ini' } }, smartypants: false });
const byPath = new Map(playbookPages.map(page => [page.path, page]));
const plainByPath = new Map(plainPages.map(page => [page.path, page]));
const allowedTags = new Set(['a','blockquote','br','code','del','details','div','em','h1','h2','h3','h4','h5','h6','hr','img','input','kbd','li','mark','ol','p','pre','s','span','strong','sub','summary','sup','table','tbody','td','th','thead','tr','ul']);
const shellIds = new Set(['content','find','results','search-status','search-backdrop','track-browser','notes-search-data']);
const siteOrigin = 'https://armaanleg3nd.github.io';
const otherRoutes = new Set(['/oscp/','/oscp/nstsec/','/oscp/nstsec/misc/','/oscp/nstsec/ad-enumeration-manual/','/oscp/manual-exploitation/',
  ...nstsecSnapshot.pages.map(page => page.url)]);
const nstsecByURL = new Map(nstsecSnapshot.pages.map(page => [page.url, page]));
let allCompiled: Promise<Map<string, Compiled>> | undefined;

export function playbookURL(page: PlaybookPage) {
  return '/oscp/playbook/' + (page.slug ? page.slug + '/' : '');
}

function idsIn(html: string, path: string, reserveShell = false) {
  const ids = new Set<string>();
  const tree = fromHtml(html, { fragment: true });
  const visit = (node: Root | RootContent) => {
    if (node.type === 'element' && node.properties.id !== undefined) {
      const id = String(node.properties.id);
      if (ids.has(id) || (reserveShell && shellIds.has(id))) throw new Error(`Duplicate playbook anchor ${id}: ${path}`);
      ids.add(id);
    }
    if ('children' in node) for (const child of node.children) visit(child);
  };
  visit(tree);
  return ids;
}

function targetFor(target: string, page: PlaybookPage, links: Link[]) {
  if (target.startsWith('#')) {
    links.push({ kind: 'self', path: page.path, fragment: decodeURIComponent(target.slice(1)) });
    return target;
  }
  if (/^mailto:/i.test(target)) return target;
  if (/^https?:/i.test(target)) {
    const absolute = new URL(target);
    if (absolute.origin !== siteOrigin) return target;
    target = absolute.pathname + absolute.search + absolute.hash;
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith('//'))
    throw new Error(`Unsupported playbook link protocol: ${page.path}`);
  if (target.startsWith('/oscp/nstsec/')) {
    const migrated = rebaseFormerNotesURL(target);
    if (migrated !== target) return targetFor(migrated, page, links);
  }
  if (target.startsWith('/')) {
    if (!target.startsWith('/oscp/')) throw new Error(`Out-of-section playbook link: ${page.path}`);
    const absolute = new URL(target, 'https://playbook.invalid');
    const pathname = absolute.pathname;
    const playbook = playbookPages.find(candidate => playbookURL(candidate) === pathname);
    if (playbook) {
      links.push({ kind: 'playbook', path: playbook.path, fragment: decodeURIComponent(absolute.hash.slice(1)) });
      return target;
    }
    if (importedByRoute.has(pathname)) {
      links.push({ kind: 'imported', path: pathname, fragment: decodeURIComponent(absolute.hash.slice(1)) });
      return target;
    }
    if (pathname === '/oscp/playbook/' || pathname === '/oscp/playbook/reference/' || pathname === '/oscp/playbook/archive/' || pathname === '/oscp/playbook/archive/misc/' || pathname.startsWith('/oscp/playbook/assets/') || pathname.startsWith('/oscp/playbook/archive/misc/')) return target;
    if (pathname.startsWith('/oscp/playbook/')) throw new Error(`Missing playbook route ${target} from ${page.path}`);
    const plain = plainPages.find(candidate => plainURL(candidate) === pathname);
    if (plain) {
      links.push({ kind: 'plain', path: plain.path, fragment: decodeURIComponent(absolute.hash.slice(1)) });
      return target;
    }
    if (otherRoutes.has(pathname)) {
      if (absolute.hash) {
        if (!nstsecByURL.has(pathname)) throw new Error(`Unvalidated playbook site fragment ${target} from ${page.path}`);
        links.push({ kind: 'nstsec', path: pathname, fragment: decodeURIComponent(absolute.hash.slice(1)) });
      }
      return target;
    }
    if (snapshot.assets.some(asset => '/oscp/' + asset === pathname)) {
      if (absolute.hash) throw new Error(`Unvalidated playbook asset fragment ${target} from ${page.path}`);
      return target;
    }
    throw new Error(`Missing playbook site route ${target} from ${page.path}`);
  }
  const resolved = new URL(target, 'https://playbook.invalid/' + page.path);
  const path = decodeURIComponent(resolved.pathname.slice(1));
  const fragment = decodeURIComponent(resolved.hash.slice(1));
  const playbook = byPath.get(path);
  if (playbook) {
    links.push({ kind: 'playbook', path, fragment });
    return playbookURL(playbook) + resolved.search + resolved.hash;
  }
  const plain = plainByPath.get(path);
  if (plain) {
    links.push({ kind: 'plain', path, fragment });
    return plainURL(plain) + resolved.search + resolved.hash;
  }
  if (snapshot.assets.includes(path)) return '/oscp/' + path + resolved.search + resolved.hash;
  throw new Error(`Missing playbook source link ${target} from ${page.path}`);
}

async function compile(page: PlaybookPage): Promise<Compiled> {
  const result = await (await processor).render(page.markdown);
  const tree = fromHtml(result.code, { fragment: true });
  const links: Link[] = [];
  const visit = (node: Root | RootContent) => {
    if (node.type === 'element') {
      const properties = Object.keys(node.properties);
      if ((node.tagName === 'input' && (node.properties.type !== 'checkbox' || node.properties.disabled !== true || properties.some(key => !['type','disabled','checked'].includes(key)))) ||
        !allowedTags.has(node.tagName) || properties.some(key =>
        !['id','className','title','align'].includes(key) &&
        !(node.tagName === 'ol' && key === 'start') &&
        !(node.tagName === 'a' && key === 'href') &&
        !(node.tagName === 'img' && ['src','alt','width','height'].includes(key)) &&
        !(node.tagName === 'input' && ['type','disabled','checked'].includes(key)) &&
        !(node.tagName === 'pre' && ['style','tabIndex','dataLanguage'].includes(key)) &&
        !(node.tagName === 'span' && key === 'style' && /^color:\s*#[0-9a-fA-F]{6};?$/.test(String(node.properties.style))) &&
        !(node.tagName === 'details' && key === 'open')))
        throw new Error(`Active playbook markup: ${page.path}: <${node.tagName}> ${properties.join(',')}`);
      if (node.tagName === 'a' && node.properties.href !== undefined)
        node.properties.href = targetFor(String(node.properties.href), page, links);
      if (node.tagName === 'img' && node.properties.src !== undefined)
        node.properties.src = targetFor(String(node.properties.src), page, links);
    }
    if ('children' in node) for (const child of node.children) visit(child);
  };
  visit(tree);
  const headings = result.metadata.headings as Heading[];
  const prepared = prepareSearchPage({ title: page.title, url: playbookURL(page), html: toHtml(tree) },
    page.slug.split('/')[0] || 'Playbook');
  return { html: prepared.html, headings, ids: idsIn(prepared.html, page.path, true), links, index: prepared.index };
}

async function compileAll() {
  const entries = await Promise.all(playbookPages.map(async page => [page.path, await compile(page)] as const));
  const compiled = new Map(entries);
  const plainIds = new Map<string, Promise<Set<string>>>();
  for (const [path, item] of compiled) {
    for (const link of item.links) {
      if (!link.fragment) continue;
      let destination: Set<string>;
      if (link.kind === 'nstsec') {
        destination = idsIn(prepareSearchPage({ title: nstsecByURL.get(link.path)!.title, url: link.path, html: nstsecByURL.get(link.path)!.html }, 'NSTSec').html, link.path);
      } else if (link.kind === 'imported') {
        destination = idsIn(preparedImportedPages.get(link.path)!.html, link.path);
      } else if (link.kind === 'plain') {
        if (!plainIds.has(link.path)) plainIds.set(link.path, renderPlain(plainByPath.get(link.path)!).then(rendered => idsIn(rendered.html, link.path)));
        destination = await plainIds.get(link.path)!;
      } else destination = compiled.get(link.path)?.ids || new Set();
      if (!destination.has(link.fragment))
        throw new Error(`Missing playbook destination #${link.fragment}: ${path} -> ${link.path}`);
    }
  }
  return compiled;
}

function validatedPages() {
  if (!allCompiled) allCompiled = compileAll();
  return allCompiled;
}

export async function renderPlaybook(page: PlaybookPage) {
  return (await validatedPages()).get(page.path)!;
}

export async function playbookSearchPages() {
  const compiled = await validatedPages();
  return [...playbookPages.filter(page => trackSlugs.includes(page.slug)).map(page => compiled.get(page.path)!.index), ...importedSearchPages];
}
