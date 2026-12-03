import { searchNotes, occurrences } from '../lib/nstsec-search';
import type { SearchPage } from '../lib/nstsec-search';

const input = document.querySelector<HTMLInputElement>('#find')!;
const results = document.querySelector<HTMLDivElement>('#results')!;
const status = document.querySelector<HTMLDivElement>('#search-status')!;
const backdrop = document.querySelector<HTMLDivElement>('#search-backdrop')!;
let isOpen = false;
function setOpen(open: boolean) {
  isOpen = open; results.hidden = !open; backdrop.hidden = !open;
  document.body.classList.toggle('search-open', open);
  input.setAttribute('aria-expanded', String(open));
}
function closeSearch() { input.focus(); setOpen(false); }
let pages: SearchPage[] = JSON.parse(document.querySelector('#notes-search-data')?.textContent || '[]');
let indexRequest: Promise<void> | undefined;
async function loadIndex() {
  if (pages.length || !input.dataset.searchIndexUrl) return;
  if (!indexRequest) indexRequest = fetch(input.dataset.searchIndexUrl).then(async response => {
    if (!response.ok) throw new Error(`Search index returned ${response.status}`);
    pages = await response.json() as SearchPage[];
  });
  await indexRequest;
}
function refreshSearch() {
  void loadIndex().then(update).catch(() => {
    status.textContent = 'Search is unavailable. Use the navigation links.';
    results.textContent = status.textContent;
  });
}
function highlighted(text: string, query: string) {
  const fragment = document.createDocumentFragment();
  let cursor = 0;
  for (const position of occurrences(text, query)) {
    fragment.append(document.createTextNode(text.slice(cursor, position)));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(position, position + query.length);
    fragment.append(mark); cursor = position + query.length;
  }
  fragment.append(document.createTextNode(text.slice(cursor)));
  return fragment;
}
function update() {
  const found = searchNotes(pages, input.value);
  results.replaceChildren();
  if (!found.query) {
    status.textContent = '';
    const prompt = document.createElement('p'); prompt.className = 'search-empty';
    prompt.textContent = 'Search tools, commands and techniques across your notes.';
    results.append(prompt); appendHelp(); return;
  }
  const description = found.pages
    ? `${found.matches} match${found.matches === 1 ? '' : 'es'} in ${found.pages} page${found.pages === 1 ? '' : 's'}${found.pages > found.results.length ? ` · showing ${found.results.length}` : ''}`
    : 'No matches. Try a tool name, command option or shorter phrase.';
  const summary = document.createElement('p'); summary.className = 'search-summary'; summary.textContent = description;
  results.append(summary); status.textContent = description;
  for (const result of found.results) {
    const card = document.createElement('div'); card.className = 'search-result';
    const top = document.createElement('div'); top.className = 'search-result-top';
    const title = document.createElement('a'); title.className = 'search-result-title';
    title.href = result.previews[0]?.url || result.page.url;
    title.append(highlighted(result.page.title, found.query));
    const count = document.createElement('span'); count.className = 'search-count';
    count.textContent = `${result.count} match${result.count === 1 ? '' : 'es'}`;
    top.append(title, count); card.append(top);
    if (result.page.track !== result.page.title) {
      const track = document.createElement('span'); track.className = 'search-track'; track.textContent = result.page.track; card.append(track);
    }
    for (const preview of result.previews) {
      const link = document.createElement('a'); link.className = 'search-occurrence'; link.href = preview.url;
      const label = document.createElement('span'); label.className = 'search-section'; label.textContent = preview.label;
      const snippet = document.createElement('span'); snippet.className = 'search-excerpt'; snippet.append(highlighted(preview.text, found.query));
      link.append(label, snippet); card.append(link);
    }
    results.append(card);
  }
  appendHelp();
}
function appendHelp() {
  const help = document.createElement('div'); help.className = 'search-help';
  for (const [key, label] of [['↑ ↓', 'browse'], ['Enter', 'open'], ['Esc', 'close']]) {
    const item = document.createElement('span'), keyboard = document.createElement('kbd');
    keyboard.textContent = key; item.append(keyboard, document.createTextNode(' ' + label)); help.append(item);
  }
  results.append(help);
}
input.addEventListener('input', () => { refreshSearch(); setOpen(true); });
input.addEventListener('focus', () => { refreshSearch(); setOpen(true); });
backdrop.addEventListener('click', closeSearch);
document.addEventListener('pointerdown', event => {
  const target = event.target as Node;
  if (isOpen && !input.parentElement?.contains(target) && !results.contains(target)) setOpen(false);
});
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); input.focus(); refreshSearch(); setOpen(true); }
  if (event.key === 'Escape' && isOpen) { event.preventDefault(); closeSearch(); }
});
document.addEventListener('focusin', event => { if (event.target !== input && !results.contains(event.target as Node)) setOpen(false); });
input.addEventListener('keydown', event => {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeSearch(); return; }
  if (event.key === 'ArrowDown') { const first = results.querySelector<HTMLAnchorElement>('a'); if (first) { event.preventDefault(); first.focus(); } }
  if (event.key === 'Enter' && !event.isComposing) results.querySelector<HTMLAnchorElement>('a')?.click();
});
results.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeSearch(); return; }
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  const links = [...results.querySelectorAll<HTMLAnchorElement>('a')], current = links.indexOf(document.activeElement as HTMLAnchorElement);
  if (current < 0) return;
  event.preventDefault(); const next = current + (event.key === 'ArrowDown' ? 1 : -1);
  if (next < 0) input.focus(); else links[Math.min(next, links.length - 1)].focus();
});
function revealSection() {
  let id: string; try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  if (!id) return;
  const target = document.getElementById(id); if (!target) return;
  for (let element: HTMLElement | null = target; element; element = element.parentElement) if (element instanceof HTMLDetailsElement) element.open = true;
  requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
}
window.addEventListener('hashchange', revealSection);
results.addEventListener('click', event => {
  const link = (event.target as HTMLElement).closest('a');
  if (link) { setOpen(false); if (new URL(link.href).pathname === location.pathname) setTimeout(revealSection, 0); }
});
revealSection();
const browser = document.querySelector<HTMLDetailsElement>('#track-browser'), narrow = matchMedia('(max-width: 760px)');
if (browser) { browser.open = !narrow.matches; narrow.addEventListener('change', event => browser.open = !event.matches); }
