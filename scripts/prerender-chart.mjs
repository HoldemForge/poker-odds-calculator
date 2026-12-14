// Writes the starting hand chart's default view (Hold'em, 9 players, heat map, AA selected) into a chart page's HTML,
// so the numbers are in the page itself: readable without JavaScript, and nothing below the chart moves when the
// script starts. It runs the page's own chart.js against a tiny stand-in for the DOM, so the markup is exactly what
// the browser would build; chart.js then rebuilds the same content on load and takes over as usual.
// The stand-in covers only what chart.js touches while drawing; anything else should fail loudly, not silently.
// The site's Content-Security-Policy blocks style attributes in markup, so the colours chart.js sets inline go to a
// stylesheet instead (returned as css; build.mjs writes it to calc/chart-prerender.css). Once chart.js runs, its own
// inline styles (set through the DOM, which the policy allows) take over.
import { pathToFileURL } from 'node:url';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');
const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

class Text {
  constructor(t) { this.t = String(t); }
  html() { return esc(this.t); }
}

class Elem {
  constructor(tag) {
    this.tag = tag;
    this.attrs = new Map();
    this.kids = [];
    const self = this;
    this.dataset = new Proxy({}, { set(_, k, v) { self.attrs.set('data-' + kebab(k), String(v)); return true; } });
    const style = {};
    this.style = new Proxy(style, {
      set(_, k, v) {
        style[k] = v;
        self.attrs.set('style', Object.entries(style).map(([p, x]) => `${kebab(p)}: ${x};`).join(' '));
        return true;
      },
    });
  }
  append(...nodes) { for (const n of nodes) this.kids.push(typeof n === 'string' ? new Text(n) : n); }
  replaceChildren(...nodes) { this.kids = []; this.append(...nodes); }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  addEventListener() {}
  set className(v) { this.attrs.set('class', v); }
  get className() { return this.attrs.get('class') || ''; }
  set textContent(v) { this.kids = [new Text(v)]; }
  set type(v) { this.attrs.set('type', v); }
  set title(v) { this.attrs.set('title', v); }
  set tabIndex(v) { this.attrs.set('tabindex', String(v)); }
  set hidden(v) { if (v) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  inner(rules) { return this.kids.map((k) => k.html(rules)).join(''); }
  html(rules) {
    const style = this.attrs.get('style');
    if (style) {
      const cls = this.className.split(' ');
      if (cls.includes('ch-cell')) rules.push(`.ch-cell[data-i="${this.attrs.get('data-i')}"]{${style}}`);
      else if (cls.includes('ramp')) rules.push(`.ch-legend .ramp{${style}}`);
      else throw new Error(`prerender-chart: unexpected inline style on <${this.tag} class="${this.className}">`);
    }
    const a = [...this.attrs].filter(([k]) => k !== 'style').map(([k, v]) => (v === '' && k === 'hidden' ? ' hidden' : ` ${k}="${escAttr(v)}"`)).join('');
    return `<${this.tag}${a}>${this.inner(rules)}</${this.tag}>`;
  }
}

let run = 0;

// html: a chart page; chartJs: path to its chart.js (chart-data.js next to it).
// Returns { html: the page with the view filled in, css: the colours of that view }.
export async function prerenderChart(html, chartJs) {
  const lang = html.match(/<html[^>]*\slang="([^"]+)"/)[1];
  const path = html.match(/<link rel="canonical" href="https:\/\/[^/]+([^"]+)"/)[1];
  const nodes = { 'ch-grid': new Elem('div'), 'ch-table': new Elem('div'), 'ch-panel': new Elem('aside'), 'ch-legend': new Elem('div') };
  const saved = { document: globalThis.document, location: globalThis.location, history: globalThis.history, window: globalThis.window, navigator: globalThis.navigator };
  Object.assign(globalThis, {
    document: {
      documentElement: { lang },
      getElementById: (id) => nodes[id],
      createElement: (tag) => new Elem(tag),
      createElementNS: (_, tag) => new Elem(tag),
      createTextNode: (t) => new Text(t),
      querySelectorAll: () => [],
    },
    location: { search: '', pathname: path, hash: '' },
    history: { replaceState() {} },
    window: { matchMedia: () => ({ matches: false }) },
  });
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
  try {
    // A fresh module instance per page: chart.js reads the page language once, at load.
    await import(pathToFileURL(chartJs).href + '?prerender=' + ++run);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (k === 'navigator') Object.defineProperty(globalThis, 'navigator', { value: v, configurable: true, writable: true });
      else globalThis[k] = v;
    }
  }
  const grid = nodes['ch-grid'];
  const rules = [];
  const fill = (re, open, inner) => {
    if (!re.test(html)) throw new Error(`prerender-chart: ${re} not found in ${path}`);
    html = html.replace(re, (m) => open(m) + inner + m.slice(m.lastIndexOf('</')));
  };
  fill(/<div class="ch-grid" id="ch-grid"[^>]*><\/div>/, (m) => m.slice(0, m.indexOf('>')).replace('class="ch-grid"', `class="${grid.className}"`) + ` aria-rowcount="${grid.getAttribute('aria-rowcount')}">`, grid.inner(rules));
  fill(/<div class="ch-legend" id="ch-legend"><\/div>/, (m) => m.slice(0, m.indexOf('>') + 1), nodes['ch-legend'].inner(rules));
  fill(/<aside class="ch-panel" id="ch-panel"[^>]*><\/aside>/, (m) => m.slice(0, m.indexOf('>') + 1), nodes['ch-panel'].inner(rules));
  return { html, css: rules.join('\n') + '\n' };
}
