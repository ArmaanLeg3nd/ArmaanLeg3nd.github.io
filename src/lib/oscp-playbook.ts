import snapshot from '../content/oscp-plain.snapshot.json' with { type: 'json' };
import nstsecSnapshot from '../content/oscp-nstsec.snapshot.json' with { type: 'json' };
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import type { Root, RootContent } from 'hast';
import { plainPages, plainURL, renderPlain } from './oscp-plain.ts';
import { prepareSearchPage } from './nstsec-search-index.ts';
import type { SearchPage } from './nstsec-search.ts';

export interface PlaybookPage { path: string; slug: string; title: string; markdown: string }
export const playbookPages: PlaybookPage[] = snapshot.playbookPages;
const trackSlugs = ['windows', 'linux', 'active-directory', 'web'];
const procedureOrder: Record<string, string[]> = {
  windows: ['tokens-and-uac', 'services', 'scheduled-tasks', 'installer-and-autoruns', 'credentials-and-sessions', 'files-and-groups', 'application-and-kernel'],
  linux: ['sudo-and-doas', 'suid-sgid-and-capabilities', 'scheduled-jobs-and-services', 'writable-files-and-secrets', 'containers-mounts-and-nfs', 'software-and-kernel'],
  'active-directory': ['identity-and-directory', 'kerberos-credentials', 'directory-rights', 'managed-secrets', 'delegation', 'certificates', 'host-access', 'domain-control'],
  web: ['authentication-and-access', 'sql-injection', 'command-injection', 'paths-and-inclusion', 'file-upload', 'server-side-parsers', 'browser-side', 'tokens-data-and-products'],
};
export function playbookTrackPages(track: string) {
  const order = procedureOrder[track];
  if (!order) throw new Error(`Unknown playbook track: ${track}`);
  const children = playbookPages.filter(page => page.slug.startsWith(track + '/'));
  if (children.length !== order.length || order.some((slug, index) => children.filter(page => page.slug === track + '/' + slug).length !== 1 || order.indexOf(slug) !== index))
    throw new Error(`Unordered or missing playbook procedure: ${track}`);
  return order.map(slug => children.find(page => page.slug === track + '/' + slug)!);
}
export function validatePlaybookTree(pages: PlaybookPage[]) {
  const slugs = new Set(pages.map(page => page.slug));
  if (slugs.size !== pages.length || !slugs.has('')) throw new Error('Invalid playbook index or duplicate route');
  for (const track of trackSlugs) if (!slugs.has(track)) throw new Error(`Missing playbook track landing: ${track}`);
  for (const slug of slugs) {
    if (!slug) continue;
    const [track, child, extra] = slug.split('/');
    if (!trackSlugs.includes(track) || extra !== undefined || (slug.includes('/') && !child))
      throw new Error(`Unnavigable playbook route: ${slug}`);
  }
}
type Heading = { depth: number; slug: string; text: string };
type Link = { kind: 'playbook' | 'plain' | 'nstsec' | 'self'; path: string; fragment: string };
type Compiled = { html: string; headings: Heading[]; ids: Set<string>; links: Link[]; index: SearchPage };
const processor = createMarkdownProcessor({ syntaxHighlight: false, smartypants: false });
const byPath = new Map(playbookPages.map(page => [page.path, page]));
const plainByPath = new Map(plainPages.map(page => [page.path, page]));
const allowedTags = new Set(['a','blockquote','br','code','del','details','div','em','h1','h2','h3','h4','h5','h6','hr','img','kbd','li','mark','ol','p','pre','s','span','strong','sub','summary','sup','table','tbody','td','th','thead','tr','ul']);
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
  if (target.startsWith('/')) {
    if (!target.startsWith('/oscp/')) throw new Error(`Out-of-section playbook link: ${page.path}`);
    const absolute = new URL(target, 'https://playbook.invalid');
    const pathname = absolute.pathname;
    const playbook = playbookPages.find(candidate => playbookURL(candidate) === pathname);
    if (playbook) {
      links.push({ kind: 'playbook', path: playbook.path, fragment: decodeURIComponent(absolute.hash.slice(1)) });
      return target;
    }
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
      if (!allowedTags.has(node.tagName) || properties.some(key =>
        !['id','className','title','align'].includes(key) &&
        !(node.tagName === 'ol' && key === 'start') &&
        !(node.tagName === 'a' && key === 'href') &&
        !(node.tagName === 'img' && ['src','alt','width','height'].includes(key)) &&
        !(node.tagName === 'details' && key === 'open')))
        throw new Error('Active playbook markup: ' + page.path);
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
  return [...(await validatedPages()).values()].map(page => page.index);
}
