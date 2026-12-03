const root = document.documentElement;
const themeChoices = [...document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]')];
const themes = new Set(['original', 'hacktricks-light', 'hacktricks-dark']);
const setTheme = (theme: string, preservePosition = false) => {
  const chosen = themes.has(theme) ? theme : 'original';
  const line = (document.querySelector('header')?.getBoundingClientRect().bottom || 0) + 70;
  const pointBlock = document.elementFromPoint(Math.min(innerWidth / 2, innerWidth - 30), line)?.closest<HTMLElement>('article :is(h1,h2,h3,h4,p,pre,blockquote,li)');
  const headings = [...document.querySelectorAll<HTMLElement>('article h2, article h3, article h4')];
  const readingBlock = preservePosition ? pointBlock || headings.filter(heading => heading.getBoundingClientRect().top <= line).at(-1) || headings[0] : null;
  const previousTop = readingBlock?.getBoundingClientRect().top;
  root.dataset.playbookTheme = chosen;
  for (const button of themeChoices) button.setAttribute('aria-pressed', String(button.dataset.themeChoice === chosen));
  try { localStorage.setItem('oscp-playbook-theme', chosen); } catch { /* Storage is optional. */ }
  if (readingBlock && previousTop !== undefined) {
    const restore = () => window.scrollBy(0, readingBlock.getBoundingClientRect().top - previousTop);
    requestAnimationFrame(restore);
    void document.fonts.ready.then(() => requestAnimationFrame(restore));
  }
};
setTheme(root.dataset.playbookTheme || 'original');
for (const button of themeChoices) button.addEventListener('click', () => setTheme(button.dataset.themeChoice || 'original', true));

for (const button of document.querySelectorAll<HTMLButtonElement>('.track-expander')) {
  const branch = document.getElementById(button.getAttribute('aria-controls') || '');
  if (!branch) continue;
  button.addEventListener('click', () => {
    branch.hidden = !branch.hidden;
    button.setAttribute('aria-expanded', String(!branch.hidden));
  });
}

for (const [buttonSelector, className] of [['.left-pane-toggle', 'nav-left-hidden'], ['.right-pane-toggle', 'nav-right-hidden']] as const) {
  const button = document.querySelector<HTMLButtonElement>(buttonSelector);
  if (!button) continue;
  button.addEventListener('click', () => {
    const hidden = document.body.classList.toggle(className);
    button.setAttribute('aria-expanded', String(!hidden));
    button.setAttribute('aria-label', `${hidden ? 'Show' : 'Hide'} ${className === 'nav-left-hidden' ? 'track navigation' : 'page contents'}`);
  });
}

const pageToc = document.querySelector<HTMLElement>('#page-toc');
const trackBrowser = document.querySelector<HTMLDetailsElement>('#track-browser');
const mobileNavigation = matchMedia('(max-width: 760px)');
const fitNavigation = () => { if (trackBrowser) trackBrowser.open = !mobileNavigation.matches; };
fitNavigation();
mobileNavigation.addEventListener('change', fitNavigation);
const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>('#page-toc nav a')];
const sections = tocLinks.map(link => ({ link, heading: document.getElementById(decodeURIComponent(link.hash.slice(1))) })).filter(item => item.heading);
const currentTrack = document.querySelector<HTMLElement>('.track-row a[aria-current="page"]')?.getAttribute('href');
const trackLinks = [...document.querySelectorAll<HTMLAnchorElement>('.track-children a')].filter(link => new URL(link.href).pathname === currentTrack);

try {
  const remembered = sessionStorage.getItem('oscp-playbook-left-scroll');
  if (remembered && trackBrowser) trackBrowser.scrollTop = Number(remembered) || 0;
} catch { /* Storage is optional. */ }
window.addEventListener('pagehide', () => {
  try { if (trackBrowser) sessionStorage.setItem('oscp-playbook-left-scroll', String(trackBrowser.scrollTop)); } catch { /* Storage is optional. */ }
});

const revealHash = () => {
  if (!location.hash) return;
  let target: HTMLElement | null = null;
  try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; }
  if (!target) return;
  for (let parent = target.closest('details'); parent; parent = parent.parentElement?.closest('details') || null) parent.open = true;
  requestAnimationFrame(() => target?.scrollIntoView({ block: 'start' }));
};
document.addEventListener('click', event => {
  const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
  if (!anchor || new URL(anchor.href).pathname !== location.pathname) return;
  let target: HTMLElement | null = null;
  try { target = document.getElementById(decodeURIComponent(anchor.hash.slice(1))); } catch { return; }
  if (!target) return;
  for (let parent = target.closest('details'); parent; parent = parent.parentElement?.closest('details') || null) parent.open = true;
  requestAnimationFrame(() => target?.scrollIntoView({ block: 'start' }));
});
window.addEventListener('hashchange', revealHash);
revealHash();

let prior = '';
const centerLink = (container: HTMLElement | null, link: HTMLAnchorElement | undefined) => {
  if (!container || !link) return;
  const box = container.getBoundingClientRect();
  const linkBox = link.getBoundingClientRect();
  if (linkBox.top < box.top + 20 || linkBox.bottom > box.bottom - 20)
    container.scrollTop += linkBox.top - box.top - box.height / 2 + linkBox.height / 2;
};
const markCurrent = () => {
  const line = (document.querySelector('header')?.getBoundingClientRect().bottom || 0) + 36;
  let active = sections.find(item => item.heading!.getClientRects().length);
  for (const item of sections) {
    if (item.heading!.getClientRects().length && item.heading!.getBoundingClientRect().top <= line) active = item;
  }
  if (!active || active.link.hash === prior) return;
  prior = active.link.hash;
  for (const item of sections) {
    if (item === active) item.link.setAttribute('aria-current', 'location');
    else item.link.removeAttribute('aria-current');
  }
  const activeTrackLink = trackLinks.find(link => link.hash === active!.link.hash) ||
    [...trackLinks].reverse().find(link => {
      const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      return heading && heading.getBoundingClientRect().top <= line;
    });
  for (const link of trackLinks) {
    if (link === activeTrackLink) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  centerLink(pageToc, active.link);
  centerLink(trackBrowser, activeTrackLink);
};
let scheduled = false;
const scheduleMark = () => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; markCurrent(); });
};
window.addEventListener('scroll', scheduleMark, { passive: true });
window.addEventListener('resize', scheduleMark);
document.querySelector('article')?.addEventListener('toggle', scheduleMark, true);
scheduleMark();
