import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';

const siteRoot = fileURLToPath(new URL('..', import.meta.url));
const sourcePath = resolve(siteRoot, '../../../OSCP-Exploitation-Reference/playbook/ad-attack-chains.md');
const templatePath = resolve(siteRoot, 'public/oscp/playbook/archive/misc/windows-privesc-oscp-speedrun.html');
const outputPath = resolve(siteRoot, 'public/oscp/playbook/active-directory/attack-chains.html');
const [markdown, template] = await Promise.all([
  readFile(sourcePath, 'utf8'), readFile(templatePath, 'utf8'),
]);
const style = template.match(/<style>([\s\S]*?)<\/style>/)?.[1];
if (!style) throw new Error('Windows speedrun CSS not found');
const processor = await createMarkdownProcessor({ syntaxHighlight: false, smartypants: false });
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const slug = text => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sections = markdown.replace(/^# .+\r?\n/, '').split(/(?=^## )/m).filter(Boolean);
const used = new Set(['top', 'content', 'overview', 'sources']);
const unique = label => {
  const base = slug(label);
  let id = base, n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
};
const toc = [];
let codeCount = 0;
async function render(section, chapterIndex) {
  const headings = [...section.matchAll(/^#{2,3} (.+)$/gm)].map(match => ({
    depth: match[0].startsWith('###') ? 3 : 2,
    label: match[1].trim(),
    id: unique(match[1].trim()),
  }));
  if (chapterIndex === 0) toc.push({ depth: 2, label: 'Overview & workflow', id: 'overview' });
  else toc.push(...headings.filter(h => h.depth === 2 || /^Attack \d+:/.test(h.label) || /^Chain [A-E]:/.test(h.label) || h.label === 'Windows/AD credential-location checks'));
  let headingIndex = 0;
  let html = (await processor.render(section)).code;
  html = html.replace(/<h([23])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (_, depth, inner) => {
    const heading = headings[headingIndex++];
    if (!heading || Number(depth) !== heading.depth) throw new Error(`Heading mismatch in chapter ${chapterIndex}`);
    return `<h${depth} id="${heading.id}" tabindex="-1">${inner}<a class="permalink" href="#${heading.id}" aria-label="Link to this heading">#</a></h${depth}>`;
  });
  if (headingIndex !== headings.length) throw new Error(`Unrendered headings in chapter ${chapterIndex}`);
  html = html.replace(/<pre><code(?: class="language-([^"]+)")?>([\s\S]*?)<\/code><\/pre>/g, (_, lang, code) => {
    const label = lang || 'reference';
    return `<div class="codebox"><div class="codebar"><span>${escape(label)}</span><button class="copy" type="button" aria-label="Copy code block ${++codeCount}">Copy</button></div><pre tabindex="0"><code>${code}</code></pre></div>`;
  });
  html = html.replace(/<table>/g, '<div class="table-scroll" tabindex="0" role="region" aria-label="Reference table"><table>')
    .replace(/<\/table>/g, '</table></div>');
  html = html.replace('<p><strong>Objective:</strong>', '<p class="callout"><strong>Objective:</strong>');
  return `<section class="chapter${chapterIndex === 0 ? ' intro' : ''}" id="${chapterIndex === 0 ? 'overview' : `chapter-${chapterIndex}`}"${chapterIndex ? ` data-chapter="${chapterIndex}"` : ''}>${html}</section>`;
}
const chapters = (await Promise.all(sections.map(render))).join('\n');
const nav = toc.map(h => `<a class="${h.depth === 3 ? 'nav-attack' : h.id === 'overview' ? 'nav-top' : 'nav-part'}" href="#${h.id}">${escape(h.label)}</a>`).join('');
const script = `(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const theme=$('#theme');
function updateTheme(){theme.textContent=document.documentElement.dataset.theme==='dark'?'Light mode':'Dark mode';theme.setAttribute('aria-label','Switch to '+theme.textContent.toLowerCase())}
theme.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('ad-chain-theme',next)}catch(e){}updateTheme()});updateTheme();
$('#menu').addEventListener('click',()=>{const open=document.body.classList.toggle('nav-open');$('#menu').setAttribute('aria-expanded',String(open))});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('nav-open');$('#menu').setAttribute('aria-expanded','false')}});
let toastTimer;function toast(text){$('#toast').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2400)}
function legacyCopy(text){const box=document.createElement('textarea');box.value=text;box.style.cssText='position:fixed;opacity:0';document.body.append(box);box.select();const ok=document.execCommand('copy');box.remove();if(!ok)throw Error('Copy unavailable')}
$$('.copy').forEach(button=>button.addEventListener('click',async()=>{const text=button.closest('.codebox').querySelector('code').textContent;try{try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(text)}catch(e){legacyCopy(text)}button.textContent='Copied!';toast('Code copied to clipboard');setTimeout(()=>button.textContent='Copy',1800)}catch(e){const range=document.createRange();range.selectNodeContents(button.closest('.codebox').querySelector('code'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);toast('Code selected — press Ctrl+C or ⌘C')}}));
const chapters=$$('#content .chapter'), search=$('#search'), status=$('#searchstatus');
const index=chapters.map(el=>({el,text:el.textContent.toLowerCase()}));
function filter(){const query=search.value.trim().toLowerCase();let matches=0;index.forEach(({el,text})=>{el.hidden=!!query&&!text.includes(query);if(!el.hidden)matches++});status.textContent=query?(matches?matches+' matching chapter'+(matches===1?'':'s')+' — clear to show the complete guide.':'No chapters match. Try a shorter term or command name.'):'Search filters whole chapters. Use your browser’s Find for individual matches.'}
search.addEventListener('input',filter);$('#clear').addEventListener('click',()=>{search.value='';filter();search.focus()});
function closeNav(){document.body.classList.remove('nav-open');$('#menu').setAttribute('aria-expanded','false')}
$$('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{const target=document.getElementById(decodeURIComponent(link.hash.slice(1)));if(target){search.value='';filter();closeNav();requestAnimationFrame(()=>{target.scrollIntoView();if(target.matches('h2,h3,h4'))target.focus({preventScroll:true})})}}));
function revealHash(){const id=decodeURIComponent(location.hash.slice(1));const target=document.getElementById(id);if(target){const chapter=target.closest('.chapter');if(chapter)chapter.hidden=false}}window.addEventListener('hashchange',revealHash);revealHash();
$('#print').addEventListener('click',()=>window.print());
const navLinks=$$('.sidebar nav a');let ticking=false;
function track(){const height=document.documentElement.scrollHeight-innerHeight;$('#progress').style.width=(height>0?Math.min(100,scrollY/height*100):100)+'%';let active=null;navLinks.forEach(link=>{const target=document.getElementById(link.hash.slice(1));if(target&&target.getBoundingClientRect().top<=130&&!target.closest('[hidden]'))active=link});navLinks.forEach(link=>{link.classList.toggle('active',link===active);if(link===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});ticking=false}
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(track);ticking=true}},{passive:true});track();
})();`;
const output = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="description" content="An Active Directory attack-chain study guide built from Proving Grounds walkthrough patterns: enumeration, credential transitions, lateral movement, and domain escalation."><title>Active Directory Attack Chains — OSCP Study Guide</title>
<script>try{document.documentElement.dataset.theme=localStorage.getItem('ad-chain-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch(e){}</script>
<style>${style}</style></head><body>
<a class="skip" href="#content">Skip to study guide</a>
<header class="topbar"><a class="brand" href="#top"><span class="brand-mark">&gt;_</span> FIELDNOTES <small>/ AD Attack Chains</small></a><div class="tools"><button class="menu-btn" id="menu" aria-expanded="false" aria-controls="navigation">Contents</button><button id="theme" aria-label="Switch color theme">Light mode</button><button id="print">Print / PDF</button></div><div class="progress" id="progress"></div></header>
<aside class="sidebar" id="navigation"><div class="sidebar-label">THE STUDY MAP</div><nav aria-label="Table of contents">${nav}</nav><div class="side-foot">OSCP PREPARATION<br>AD attack chains · works offline<br>Use in authorized labs.</div></aside>
<main id="top"><div class="hero"><div class="eyebrow">Security fieldnotes / AD chains</div><h1>Active Directory<br>attack chains.<br><span>From clue to control.</span></h1><p class="lead">Follow observed clues through identity, host access, and directory rights. Verify every transition before choosing the next move.</p><div class="meta"><span class="pill">10 attack patterns</span><span class="pill">21 Windows boxes checked</span><span class="pill">5 worked chains</span><span class="pill">Offline ready</span></div><div class="route" aria-label="Five-step workflow"><div><span>01</span>Place yourself</div><div><span>02</span>Find a clue</div><div><span>03</span>Test a right</div><div><span>04</span>Advance</div><div><span>05</span>Verify &amp; re-enumerate</div></div><div class="searchbox"><label for="search">Find a topic</label><input id="search" type="search" placeholder="Search chapters, commands, or concepts…" autocomplete="off"><button id="clear" type="button">Clear</button></div><div class="searchstatus" id="searchstatus" aria-live="polite">Search filters whole chapters. Use your browser’s Find for individual matches.</div><noscript><p class="no-js">The complete guide is available below. Theme switching, search, and copy buttons require JavaScript.</p></noscript><p class="print-note">Active Directory Attack Chains — OSCP study edition, December 2026.</p></div>
<div id="content">${chapters}</div><footer class="page-end"><span>AD ATTACK CHAINS / OSCP STUDY EDITION · 2026</span><a href="#top">Back to top ↑</a></footer></main><div class="toast" id="toast" role="status" aria-live="polite"></div><script>${script}</script></body></html>`;
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, output, 'utf8');
console.log(`Built ${outputPath}: ${sections.length} chapters, ${codeCount} code blocks`);
