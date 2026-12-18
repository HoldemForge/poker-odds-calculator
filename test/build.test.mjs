// Checks the built site in dist/: what search engines and the site's security policy rely on.
// Run with `npm test`, which builds first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const ORIGIN = 'https://holdemforge.com';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(DIST);
const pages = files.filter((f) => f.endsWith('index.html')).map((f) => {
  const path = '/' + relative(DIST, f).split(sep).join('/').replace(/index\.html$/, '');
  return { path, url: ORIGIN + path, html: readFileSync(f, 'utf8') };
});
const byUrl = new Map(pages.map((p) => [p.url, p]));
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];
const alternates = (html) => new Map((html.match(/<link [^>]*rel="alternate"[^>]*hreflang=[^>]*>/g) || []).map((t) => [attr(t, 'hreflang'), attr(t, 'href')]));
// Our own pages: the calculator, the chart and the matchup pages, in any language.
const OWN = /^\/(?:zh\/|zh-hant\/)?(?:poker-odds-calculator|poker-starting-hand-chart|preflop-odds)\//;

test('the build produced every page', () => {
  assert.ok(pages.length >= 28, `${pages.length} pages`);
  for (const p of ['/poker-odds-calculator/', '/zh/poker-odds-calculator/', '/zh-hant/poker-odds-calculator/',
    '/poker-starting-hand-chart/', '/zh/poker-starting-hand-chart/', '/zh-hant/poker-starting-hand-chart/',
    '/preflop-odds/', '/zh/preflop-odds/', '/zh-hant/preflop-odds/']) assert.ok(byUrl.has(ORIGIN + p), p);
});

for (const p of pages) {
  test(`page ${p.path}`, () => {
    const { html } = p;
    assert.match(html, /<html lang="[^"]+"/, 'html lang');
    assert.match(html, /<title>[^<]+<\/title>/, 'title');
    assert.match(html, /<meta name="description" content="[^"]+"/, 'meta description');
    // Canonical: absolute and pointing at the page itself.
    const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    assert.equal(canon, p.url, 'canonical');
    // Structured data parses.
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
    // The site's Content-Security-Policy allows no inline styles and no inline scripts.
    assert.doesNotMatch(html, /\sstyle="/, 'inline style attribute');
    assert.doesNotMatch(html, /<style[\s>]/, 'inline <style> block');
    for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)) assert.match(m[1], /type="application\/ld\+json"/, 'inline script');
    // Every link to our own pages and every /calc/ asset exists in the build.
    for (const m of html.matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
      const ref = m[1];
      if (ref.startsWith('/calc/')) assert.ok(existsSync(join(DIST, ref)), `missing asset ${ref}`);
      else if (OWN.test(ref)) assert.ok(byUrl.has(ORIGIN + ref), `broken link ${ref}`);
    }
    // Language alternates point back at this page.
    const alt = alternates(html);
    for (const [lang, href] of alt) {
      const other = byUrl.get(href);
      if (!other || href === p.url) continue;
      assert.ok([...alternates(other.html).values()].includes(p.url), `${href} (${lang}) does not link back`);
    }
    if (alt.size) assert.ok([...alt.values()].includes(p.url), 'alternates include the page itself');
  });
}

test('the starting hand chart is pre-rendered in all three languages', () => {
  for (const p of ['/poker-starting-hand-chart/', '/zh/poker-starting-hand-chart/', '/zh-hant/poker-starting-hand-chart/']) {
    const html = byUrl.get(ORIGIN + p).html;
    assert.equal((html.match(/class="ch-cell"/g) || []).length, 169, `${p}: 169 cells in the raw HTML`);
    assert.match(html, /\/calc\/chart-prerender\.css/, `${p}: links the pre-render colours`);
  }
});

test('every service worker lists files that exist', () => {
  const workers = files.filter((f) => f.endsWith(`${sep}sw.js`));
  assert.equal(workers.length, 6);
  for (const f of workers) {
    const sw = readFileSync(f, 'utf8');
    const page = JSON.parse(sw.match(/const PAGE = ("[^"]*");/)[1]);
    assert.equal(page, '/' + relative(DIST, f).split(sep).join('/').replace(/sw\.js$/, ''), `${f}: PAGE`);
    const assets = JSON.parse(sw.match(/const ASSETS = (\[[^\]]*\]);/)[1]);
    assert.ok(assets.length > 0);
    for (const a of assets) assert.ok(existsSync(join(DIST, a.split('?')[0])), `${page}sw.js lists missing ${a}`);
  }
});
