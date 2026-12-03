import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fromHtml } from 'hast-util-from-html';
import { playbookPages, playbookURL, legacyPlaybookTargets, renderPlaybook, playbookSearchPages, validatePlaybookTree } from '../src/lib/oscp-playbook.ts';
import { searchNotes } from '../src/lib/nstsec-search.ts';
import snapshot from '../src/content/oscp-plain.snapshot.json' with { type: 'json' };
import { importedPages, historicalRevision } from '../src/lib/oscp-playbook-import.ts';

function codeBlocks(html) {
  const blocks = [];
  const rawText = node => node.type === 'text' ? node.value : ('children' in node ? node.children.map(rawText).join('') : '');
  const visit = node => {
    if (node.type === 'element' && node.tagName === 'pre') {
      const code = node.children.find(child => child.type === 'element' && child.tagName === 'code');
      if (code) blocks.push(rawText(code).trimEnd());
    }
    if ('children' in node) for (const child of node.children) visit(child);
  };
  visit(fromHtml(html, { fragment: true }));
  return blocks;
}

test('pinned playbook has four canonical track pages and compatible legacy routes', () => {
  assert.match(snapshot.sourceRevision, /^[0-9a-f]{40}$/);
  assert.ok(playbookPages.length >= 4, 'sync the committed source before accepting the site');
  validatePlaybookTree(playbookPages);
  const slugs = new Set(playbookPages.map(page => page.slug));
  const tracks = ['windows', 'linux', 'active-directory', 'web'];
  const trackTitles = { windows: 'Windows privilege escalation', linux: 'Linux privilege escalation', 'active-directory': 'Active Directory', web: 'Web applications' };
  assert.ok(!slugs.has(''), 'Start here is no longer a document');
  for (const slug of tracks) assert.ok(slugs.has(slug), slug);
  for (const page of playbookPages.filter(page => !page.slug.includes('/'))) {
    const route = playbookURL(page);
    const file = new URL('../dist' + route + 'index.html', import.meta.url);
    assert.ok(existsSync(file), route);
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes('aria-label="Playbook tracks"') && html.includes('id="notes-search-data"'), route);
    if (tracks.includes(page.slug)) {
      const track = page.slug;
      const nav = html.match(/<nav aria-label="Playbook tracks">([\s\S]*?)<\/nav>/)?.[1] || '';
      assert.ok(nav.includes(`href="${route}" aria-current="page"`), `${route}: inactive canonical link`);
      assert.ok(nav.includes(`>${trackTitles[track]}</a>`), `${route}: missing track link`);
      assert.ok(html.includes('aria-label="Current page contents"') && html.includes('class="toc-parent" href="#'), `${route}: no current-page contents`);
      assert.ok(!nav.includes(`href="${route}#`), `${route}: page headings should be in the right index only`);
      assert.ok(html.includes('data-theme-choice="hacktricks-dark"'), `${route}: missing theme switch`);
    }
  }
  const index = readFileSync(new URL('../dist/oscp/playbook/index.html', import.meta.url), 'utf8');
  assert.ok(index.includes('Find the next move.') && index.includes('/oscp/playbook/reference/') && index.includes('/oscp/playbook/archive/'), 'playbook home should expose current, reference and archive routes');
  const archiveIndex = readFileSync(new URL('../dist/oscp/playbook/archive/index.html', import.meta.url), 'utf8');
  assert.ok(archiveIndex.includes('class="no-page-toc"'), 'landing should not reserve an empty contents pane');
  assert.ok(!archiveIndex.includes('Toggle Network Scan pages'), 'leaf reference links should not show expand controls');
  for (const [slug, target] of Object.entries(legacyPlaybookTargets)) {
    const route = `/oscp/playbook/${slug}/`;
    const html = readFileSync(new URL('../dist' + route + 'index.html', import.meta.url), 'utf8');
    assert.ok(html.includes('http-equiv="refresh"') && html.includes(target), `${route}: missing compatibility redirect`);
    assert.ok(html.includes('name="robots" content="noindex"'), `${route}: legacy route should not be indexed`);
  }
});

test('playbook rejects routes outside the navigable four-track tree', () => {
  assert.throws(() => validatePlaybookTree([...playbookPages, { ...playbookPages[0], slug: 'other/procedure' }]), /Unnavigable playbook route/);
  assert.throws(() => validatePlaybookTree([...playbookPages, { ...playbookPages[0], slug: 'windows/deeper/procedure' }]), /Unnavigable playbook route/);
  assert.throws(() => validatePlaybookTree([...playbookPages, { ...playbookPages[0], slug: 'windows/new-child' }]), /Unmapped playbook child/);
});

test('rendered playbook retains fenced commands and resolves internal fragments', async () => {
  const search = await playbookSearchPages();
  assert.equal(search.length, 4 + importedPages.length);
  for (const slug of ['windows', 'linux', 'active-directory', 'web']) assert.ok(search.some(page => page.url === `/oscp/playbook/${slug}/`));
  for (const page of playbookPages) {
    const rendered = await renderPlaybook(page); // compileAll rejects missing paths and fragments.
    const actual = codeBlocks(rendered.html);
    const authored = [...page.markdown.matchAll(/^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1/gm)].map(match => match[2].trimEnd());
    for (const block of authored) assert.ok(actual.includes(block), `${page.path}: changed code block ${JSON.stringify(block.slice(0, 120))}`);
    const ids = new Set([...rendered.html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
    for (const heading of rendered.headings) assert.ok(ids.has(heading.slug), `${page.path}#${heading.slug}`);
  }
});

test('November 15 NSTSec snapshot is complete under reference and archive routes', () => {
  assert.equal(historicalRevision, '17bdd49cec585eada7c31354f7579bf60f061c93');
  assert.equal(importedPages.length, 44);
  const search = JSON.parse(readFileSync(new URL('../dist/oscp/playbook/search.json', import.meta.url), 'utf8'));
  for (const page of importedPages) {
    const file = new URL('../dist' + page.route + 'index.html', import.meta.url);
    assert.ok(existsSync(file), page.route);
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes(page.title), page.route);
    assert.ok(search.some(hit => hit.url === page.route), `${page.route}: absent from search`);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${page.route}: duplicate IDs`);
    const redirect = new URL('../dist/oscp/nstsec/' + page.slug + '/index.html', import.meta.url);
    assert.ok(existsSync(redirect) && readFileSync(redirect, 'utf8').includes(page.route), `${page.slug}: old route should redirect`);
  }
  assert.ok(existsSync(new URL('../dist/oscp/playbook/assets/image.png', import.meta.url)));
  assert.ok(existsSync(new URL('../dist/oscp/playbook/archive/misc/linwinpwn-quick-use.html', import.meta.url)));
});

test('imported pages point to built local routes and moved assets', () => {
  for (const page of importedPages) {
    for (const match of page.html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const value = match[1];
      if (!value.startsWith('/oscp/')) continue;
      assert.ok(!value.startsWith('/oscp/nstsec/'), `${page.route}: unmigrated URL ${value}`);
      const url = new URL(value, 'https://playbook.invalid');
      const target = decodeURIComponent(url.pathname);
      const file = new URL('../dist' + target + (target.endsWith('/') ? 'index.html' : ''), import.meta.url);
      assert.ok(existsSync(file), `${page.route}: broken local link ${value}`);
    }
  }
  for (const name of ['active-directory-oscp-speedrun.html', 'windows-privesc-oscp-speedrun.html', 'linwinpwn-quick-use.html']) {
    const guide = readFileSync(new URL('../dist/oscp/playbook/archive/misc/' + name, import.meta.url), 'utf8');
    for (const match of guide.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const value = match[1];
      if (!value.startsWith('/oscp/')) continue;
      assert.ok(!value.startsWith('/oscp/nstsec/'), `${name}: unmigrated URL ${value}`);
      const url = new URL(value, 'https://playbook.invalid');
      const target = decodeURIComponent(url.pathname);
      const file = new URL('../dist' + target + (target.endsWith('/') ? 'index.html' : ''), import.meta.url);
      assert.ok(existsSync(file), `${name}: broken local link ${value}`);
    }
  }
});

test('canonical track heading search links and current-page TOC agree', async () => {
  const search = await playbookSearchPages();
  for (const track of ['windows', 'linux', 'active-directory', 'web']) {
    const page = playbookPages.find(candidate => candidate.slug === track);
    assert.ok(page, `missing ${track} canonical page`);
    const route = playbookURL(page);
    const html = readFileSync(new URL('../dist' + route + 'index.html', import.meta.url), 'utf8');
    const rendered = await renderPlaybook(page);
    const headings = rendered.headings.filter(heading => heading.depth === 2 || heading.depth === 3);
    const builtIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(builtIds).size, builtIds.length, `${route}: duplicate built-page IDs`);
    for (const heading of headings) assert.ok(builtIds.includes(heading.slug), `${route}: missing TOC target #${heading.slug}`);
    const aside = html.match(/<aside id="page-toc" aria-label="On this page">([\s\S]*?)<\/aside>/)?.[1] || '';
    const toc = [...aside.matchAll(/<a class="toc-(?:parent|child)" href="#([^"]+)">/g)].map(match => match[1]);
    assert.deepEqual(toc, headings.map(heading => heading.slug), `${route}: wrong page TOC`);
    assert.ok(!aside.includes('<details'), `${route}: desktop TOC should be a flat visible tree`);
    const mobile = html.match(/<details class="mobile-page-toc">([\s\S]*?)<\/details>/)?.[1] || '';
    const mobileToc = [...mobile.matchAll(/<a class="toc-(?:parent|child)" href="#([^"]+)">/g)].map(match => match[1]);
    assert.deepEqual(mobileToc, headings.map(heading => heading.slug), `${route}: wrong mobile page TOC`);
    assert.ok(headings.some(heading => {
      const result = searchNotes(search, heading.text, search.length).results.find(hit => hit.page.url === route);
      return result?.previews.some(preview => preview.url === route + '#' + encodeURIComponent(heading.slug));
    }), `${route}: no canonical heading search anchor`);
  }
});

test('legacy URLs land on existing canonical sections', async () => {
  for (const [slug, target] of Object.entries(legacyPlaybookTargets)) {
    const [track] = slug.split('/');
    const page = playbookPages.find(candidate => candidate.slug === track);
    assert.ok(page, `${slug}: missing canonical track`);
    const url = new URL(target, 'https://playbook.invalid');
    assert.equal(url.pathname, playbookURL(page), `${slug}: wrong canonical track`);
    const rendered = await renderPlaybook(page);
    assert.ok(rendered.ids.has(decodeURIComponent(url.hash.slice(1))), `${slug}: missing target anchor ${url.hash}`);
  }
});
