import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fromHtml } from 'hast-util-from-html';
import { playbookPages, playbookURL, renderPlaybook, playbookSearchPages } from '../src/lib/oscp-playbook.ts';
import snapshot from '../src/content/oscp-plain.snapshot.json' with { type: 'json' };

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

test('pinned playbook contains all four contexts and built routes', () => {
  assert.match(snapshot.sourceRevision, /^[0-9a-f]{40}$/);
  assert.equal(playbookPages.length, 5, 'keep one index and one self-contained page per area');
  const slugs = new Set(playbookPages.map(page => page.slug));
  for (const slug of ['', 'windows', 'linux', 'active-directory', 'web']) assert.ok(slugs.has(slug), slug);
  for (const page of playbookPages) {
    const route = playbookURL(page);
    const file = new URL('../dist' + route + 'index.html', import.meta.url);
    assert.ok(existsSync(file), route);
    const html = readFileSync(file, 'utf8');
    assert.ok(html.includes('aria-label="Playbook contexts"') && html.includes('id="notes-search-data"'), route);
  }
});

test('rendered playbook retains fenced commands and resolves internal fragments', async () => {
  const search = await playbookSearchPages();
  assert.equal(search.length, playbookPages.length);
  for (const page of playbookPages) {
    const rendered = await renderPlaybook(page); // compileAll rejects missing paths and fragments.
    const actual = codeBlocks(rendered.html);
    const authored = [...page.markdown.matchAll(/^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1/gm)].map(match => match[2].trimEnd());
    for (const block of authored) assert.ok(actual.includes(block), `${page.path}: changed code block ${JSON.stringify(block.slice(0, 120))}`);
    const ids = new Set([...rendered.html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
    for (const heading of rendered.headings) assert.ok(ids.has(heading.slug), `${page.path}#${heading.slug}`);
  }
});
