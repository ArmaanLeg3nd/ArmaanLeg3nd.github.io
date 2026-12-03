import historical from '../content/oscp-nstsec-2026-11-15.snapshot.json' with { type: 'json' };
import { prepareSearchPage } from './nstsec-search-index.ts';

type HistoricalPage = (typeof historical.pages)[number];
export type ImportedPage = HistoricalPage & { route: string; html: string; collection: 'reference' | 'archive' };

const archivedRoots = new Set(['active-directory', 'privilege-escalation', 'web-application-attacks']);
const oldPrefix = '/oscp/nstsec/';
const routeFor = (slug: string) => `/oscp/playbook/${archivedRoots.has(slug.split('/')[0]) ? 'archive' : 'reference'}/${slug}/`;
const routes = new Map(historical.pages.map(page => [page.url, routeFor(page.slug)]));

export function rebaseFormerNotesURL(value: string): string {
  if (!value.startsWith(oldPrefix)) return value;
  const url = new URL(value, 'https://notes.invalid');
  const route = routes.get(url.pathname) ||
    (url.pathname === oldPrefix ? '/oscp/playbook/' :
      url.pathname === `${oldPrefix}misc/` ? '/oscp/playbook/archive/misc/' :
      url.pathname === `${oldPrefix}ad-enumeration-manual/` ? '/oscp/playbook/active-directory/#domain-enumeration' :
      url.pathname.startsWith(`${oldPrefix}misc/`) ? url.pathname.replace(oldPrefix, '/oscp/playbook/archive/') :
      url.pathname.startsWith(`${oldPrefix}assets/`) ? url.pathname.replace(oldPrefix, '/oscp/playbook/') :
      value);
  if (route.includes('#')) return route;
  return route + url.search + url.hash;
}

function rebaseHTML(html: string) {
  const links = html.replace(/\b(href|src)="([^"]+)"/g, (_match, attribute: string, value: string) =>
    `${attribute}="${rebaseFormerNotesURL(value)}"`);
  const ids = new Map<string, number>();
  return links.replace(/\bid="([^"]+)"/g, (_match, id: string) => {
    const count = (ids.get(id) || 0) + 1;
    ids.set(id, count);
    return `id="${count === 1 ? id : `${id}-${count}`}"`;
  });
}

export const importedPages: ImportedPage[] = historical.pages.map(page => ({
  ...page,
  collection: archivedRoots.has(page.slug.split('/')[0]) ? 'archive' : 'reference',
  route: routeFor(page.slug),
  html: rebaseHTML(page.html),
}));

export const importedByRoute = new Map(importedPages.map(page => [page.route, page]));
export const preparedImportedPages = new Map(importedPages.map(page => [page.route,
  prepareSearchPage({ title: page.title, url: page.route, html: page.html },
    `${page.collection === 'archive' ? 'Archive' : 'Field reference'} · ${page.slug.split('/')[0]}`)] as const));
export const importedSearchPages = [...preparedImportedPages.values()].map(page => page.index);
export const historicalRevision = '17bdd49cec585eada7c31354f7579bf60f061c93';
