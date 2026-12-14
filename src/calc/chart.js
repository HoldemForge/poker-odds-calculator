// Starting hand chart: heat map or ranking table of every starting hand at 2-9 players, and for the selected
// hand its equity curve and the chance that someone behind holds a better hand from each seat.
// All numbers are precomputed in github.com/HoldemForge/poker-starting-hand-equity (scripts/chart-data.mjs copies them
// into chart-data.js); nothing is simulated here.
// The page's language (en, zh-CN, zh-Hant) picks the strings below; the address keeps game, players and hand.
import { CHART } from './chart-data.js';

const LANG = document.documentElement.lang;
const ZH = LANG.startsWith('zh');
const HANT = LANG === 'zh-Hant';

const T = {
  en: {
    atN: (n) => `at ${n} players`,
    rankOf: (r, t) => `#${r} of ${t}`,
    top: (p) => `top\u00a0${p}%`,
    win: 'Win', split: 'Split', margin: (m) => `margin ±${m}`,
    deals: (d) => `${d.toLocaleString('en-US')} deals`,
    curve: 'Equity by number of players',
    fair: 'fair share 1/N',
    seats: (n) => `Your seat at ${n} players`,
    seat: 'Seat', behind: 'Players behind', better: 'Someone behind is better', last: '— (acts last)',
    note: (h, n) => `“Better” = a hand with higher equity than ${h} at ${n} players. Players behind hold random hands; whether they would call is not modelled.`,
    front: 'Players in front have already acted: if they all folded, their cards no longer matter; if one of them raised, their hand cannot be treated as random and this table does not apply.',
    legend: (n, lo, hi, f) => `${n} players: lowest ${lo}%, highest ${hi}%. Red is above the fair share of ${f}%, blue below.`,
    weak: 'Weak', strong: 'Strong',
    cols: ['Rank', 'Hand', 'Equity', 'Win', 'Split', 'Top %'],
    cell: (h, e, r) => `${h}: ${e}% equity, #${r}`,
    pointTitle: (n, e) => `${n} players: ${e}%`,
    sortBy: (c) => `Sort by ${c}`,
  },
  zh: {
    atN: (n) => `${n} 人桌胜率`,
    rankOf: (r, t) => `第 ${r} / ${t}`,
    top: (p) => `前\u00a0${p}%`,
    win: '赢', split: '平分', margin: (m) => `误差 ±${m}`,
    deals: (d) => `模拟 ${(d / 1e4).toFixed(1)} 万局`,
    curve: '人数越多，胜率越低（2～9 人）',
    fair: '平均份额 1/N',
    seats: (n) => `${n} 人桌，你坐在哪个位置`,
    seat: '位置', behind: '后面还有', better: '至少一人比你强', last: '—（最后行动）',
    note: (h, n) => `「比你强」＝在 ${n} 人桌胜率排名比 ${h} 高的起手牌。后面的人拿随机牌，不考虑他们会不会跟注。`,
    front: '前面的人已经行动过：都弃牌就不用管；有人加注，他的牌不能当随机牌看，这张表不适用。',
    legend: (n, lo, hi, f) => `${n} 人桌：最低 ${lo}%，最高 ${hi}%。红色高于平均份额 ${f}%，蓝色低于。`,
    weak: '弱', strong: '强',
    cols: ['排名', '手牌', '胜率', '赢', '平分', '前百分之几'],
    cell: (h, e, r) => `${h}：胜率 ${e}%，第 ${r}`,
    pointTitle: (n, e) => `${n} 人桌：${e}%`,
    sortBy: (c) => `按${c}排序`,
  },
  hant: {
    atN: (n) => `${n} 人桌勝率`,
    rankOf: (r, t) => `第 ${r} / ${t}`,
    top: (p) => `前\u00a0${p}%`,
    win: '贏', split: '平分', margin: (m) => `誤差 ±${m}`,
    deals: (d) => `模擬 ${(d / 1e4).toFixed(1)} 萬局`,
    curve: '人數越多，勝率越低（2～9 人）',
    fair: '平均份額 1/N',
    seats: (n) => `${n} 人桌，你坐在哪個位置`,
    seat: '位置', behind: '後面還有', better: '至少一人比你強', last: '—（最後行動）',
    note: (h, n) => `「比你強」＝在 ${n} 人桌勝率排名比 ${h} 高的起手牌。後面的人拿隨機牌，不考慮他們會不會跟注。`,
    front: '前面的人已經行動過：都棄牌就不用管；有人加注，他的牌不能當隨機牌看，這張表不適用。',
    legend: (n, lo, hi, f) => `${n} 人桌：最低 ${lo}%，最高 ${hi}%。紅色高於平均份額 ${f}%，藍色低於。`,
    weak: '弱', strong: '強',
    cols: ['排名', '手牌', '勝率', '贏', '平分', '前百分之幾'],
    cell: (h, e, r) => `${h}：勝率 ${e}%，第 ${r}`,
    pointTitle: (n, e) => `${n} 人桌：${e}%`,
    sortBy: (c) => `按${c}排序`,
  },
}[HANT ? 'hant' : ZH ? 'zh' : 'en'];

// Seats in preflop acting order; the first seat acts first, the big blind last.
const SEATS = {
  2: ['BTN', 'BB'], 3: ['BTN', 'SB', 'BB'], 4: ['CO', 'BTN', 'SB', 'BB'], 5: ['HJ', 'CO', 'BTN', 'SB', 'BB'],
  6: ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'], 7: ['UTG', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  8: ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'], 9: ['UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
};
const SEAT_NAME = {
  en: { UTG: 'Under the Gun', 'UTG+1': 'Under the Gun +1', 'UTG+2': 'Under the Gun +2', LJ: 'Lojack', HJ: 'Hijack', CO: 'Cutoff', BTN: 'Button', SB: 'Small Blind', BB: 'Big Blind' },
  zh: { UTG: '枪口位', 'UTG+1': '枪口 +1', 'UTG+2': '枪口 +2', LJ: '低劫位', HJ: '劫持位', CO: '关煞位', BTN: '按钮位', SB: '小盲位', BB: '大盲位' },
  hant: { UTG: '槍口位', 'UTG+1': '槍口 +1', 'UTG+2': '槍口 +2', LJ: '低劫位', HJ: '劫持位', CO: '關煞位', BTN: '按鈕位', SB: '小盲位', BB: '大盲位' },
}[HANT ? 'hant' : ZH ? 'zh' : 'en'];
const HEADS_UP_BTN = { en: 'Button and Small Blind', zh: '按钮兼小盲', hant: '按鈕兼小盲' }[HANT ? 'hant' : ZH ? 'zh' : 'en'];

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => {
  const e = document.createElementNS(SVG, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};
const pct = (v, d = 2) => (v / 100).toFixed(d); // stored in 0.01% units
const combos = (h) => (h.length === 2 ? 6 : h[2] === 's' ? 4 : 12);

const grid = $('ch-grid'), tableBox = $('ch-table'), panel = $('ch-panel'), legend = $('ch-legend');
const params = new URLSearchParams(location.search);
const state = {
  game: params.get('game') === 'short-deck' ? 'short-deck' : 'holdem',
  n: Math.min(9, Math.max(2, parseInt(params.get('players'), 10) || 9)),
  view: params.get('view') === 'table' ? 'table' : 'map',
  hand: params.get('hand') || 'AA',
  sort: { col: 0, dir: 1 },
};

// Rank, top-% and colour for the current game and table size.
function derive() {
  const g = CHART[state.game], c = g.n[state.n];
  const idx = g.hands.map((_, i) => i).sort((a, b) => c.eq[b] - c.eq[a]);
  const rank = new Array(g.hands.length), top = new Array(g.hands.length);
  const total = g.hands.reduce((s, h) => s + combos(h), 0);
  let acc = 0;
  idx.forEach((i, r) => { rank[i] = r + 1; acc += combos(g.hands[i]); top[i] = (acc / total) * 100; });
  const lo = c.eq[idx[idx.length - 1]], hi = c.eq[idx[0]];
  return { g, c, rank, top, lo, hi, idx };
}

// Diverging around the fair share 1/N: red above it (stronger the redder), blue below, grey at the fair share.
// Red and blue stay apart for red-green colour blindness; each side is scaled to its own extreme at this table size.
// RED is dark enough for the light cell text to keep a 4.5:1 contrast at the strongest hands.
const MID = [74, 72, 70], RED = [192, 44, 38], BLUE = [42, 94, 170];
function shade(v, lo, hi, fair) {
  const up = v >= fair;
  const x = up ? Math.pow((v - fair) / (hi - fair || 1), 0.7) : Math.pow((fair - v) / (fair - lo || 1), 0.85);
  const to = up ? RED : BLUE;
  const m = (k) => Math.round(MID[k] + (to[k] - MID[k]) * Math.min(1, x));
  return { bg: `rgb(${m(0)},${m(1)},${m(2)})` };
}

function syncControls() {
  document.querySelectorAll('input[name="ch-game"]').forEach((i) => (i.checked = i.value === state.game));
  document.querySelectorAll('input[name="ch-players"]').forEach((i) => (i.checked = +i.value === state.n));
  document.querySelectorAll('input[name="ch-view"]').forEach((i) => (i.checked = i.value === state.view));
}

function saveUrl() {
  const p = new URLSearchParams();
  if (state.game !== 'holdem') p.set('game', state.game);
  if (state.n !== 9) p.set('players', state.n);
  if (state.view !== 'map') p.set('view', 'table');
  if (state.hand !== 'AA') p.set('hand', state.hand);
  const q = p.toString();
  history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
}

function renderGrid(d) {
  const { g, c, rank, lo, hi } = d, size = g.ranks.length;
  grid.className = 'ch-grid g' + size;
  grid.replaceChildren();
  grid.setAttribute('aria-rowcount', size);
  for (let r = 0; r < size; r++) {
    const row = el('div', 'ch-row');
    row.setAttribute('role', 'row');
    for (let k = 0; k < size; k++) {
      const i = r * size + k, h = g.hands[i];
      const b = el('button', 'ch-cell');
      b.type = 'button';
      b.setAttribute('role', 'gridcell');
      b.dataset.i = i;
      b.style.background = shade(c.eq[i], lo, hi, 1e4 / state.n).bg;
      b.append(el('b', null, h), el('small', null, pct(c.eq[i], 1)));
      b.setAttribute('aria-label', T.cell(h, pct(c.eq[i]), rank[i]));
      const on = h === state.hand;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      row.append(b);
    }
    grid.append(row);
  }
}

function renderTable(d) {
  const { g, c, rank, top } = d;
  const keys = [(i) => rank[i], (i) => g.hands[i], (i) => -c.eq[i], (i) => -c.win[i], (i) => -c.tie[i], (i) => top[i]];
  const { col, dir } = state.sort;
  const rows = g.hands.map((_, i) => i).sort((a, b) => {
    const ka = keys[col](a), kb = keys[col](b);
    return (ka < kb ? -1 : ka > kb ? 1 : rank[a] - rank[b]) * dir;
  });
  const t = el('table', 'ch-tab');
  const head = el('tr');
  T.cols.forEach((name, k) => {
    const th = el('th');
    th.setAttribute('aria-sort', k === col ? (dir === 1 ? 'ascending' : 'descending') : 'none');
    const btn = el('button', null, name);
    btn.type = 'button';
    btn.title = T.sortBy(name);
    btn.addEventListener('click', () => {
      state.sort = { col: k, dir: k === col ? -dir : 1 };
      renderTable(derive());
    });
    th.append(btn);
    head.append(th);
  });
  const thead = el('thead');
  thead.append(head);
  t.append(thead);
  const body = el('tbody');
  for (const i of rows) {
    const tr = el('tr');
    if (g.hands[i] === state.hand) tr.className = 'on';
    tr.dataset.i = i;
    tr.tabIndex = 0;
    [rank[i], g.hands[i], pct(c.eq[i]) + '%', pct(c.win[i]) + '%', pct(c.tie[i]) + '%', T.top(top[i].toFixed(1))].forEach((v, k) => {
      const td = el('td', null, v);
      if (k === 1) td.className = 'h';
      tr.append(td);
    });
    body.append(tr);
  }
  t.append(body);
  tableBox.replaceChildren(t);
}

function renderLegend(d) {
  const ramp = el('span', 'ramp');
  const fair = 1e4 / state.n, at = (((fair - d.lo) / (d.hi - d.lo)) * 100).toFixed(1);
  ramp.style.background = `linear-gradient(90deg,${shade(d.lo, d.lo, d.hi, fair).bg},${shade(fair, d.lo, d.hi, fair).bg} ${at}%,${shade(d.hi, d.lo, d.hi, fair).bg})`;
  legend.replaceChildren(el('span', null, T.weak), ramp, el('span', null, T.strong),
    el('span', 'ch-range', T.legend(state.n, pct(d.lo, 1), pct(d.hi, 1), (100 / state.n).toFixed(1))));
}

function curve(g, i) {
  const W = 320, H = 168, L = 34, R = 14, TOP = 14, B = 24;
  const pts = [2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n, g.n[n].eq[i] / 1e4]);
  const ymax = Math.min(1, Math.ceil(Math.max(pts[0][1], 0.5) / 0.2 - 1e-9) * 0.2);
  const x = (n) => L + ((n - 2) / 7) * (W - L - R), y = (v) => TOP + (1 - v / ymax) * (H - TOP - B);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ch-curve', role: 'img' });
  for (let v = 0; v <= ymax + 1e-9; v += 0.2) {
    s.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'gl' }));
    const t = svg('text', { x: L - 6, y: y(v) + 4, class: 'ax', 'text-anchor': 'end' });
    t.textContent = Math.round(v * 100) + '%';
    s.append(t);
  }
  for (const [n] of pts) {
    const t = svg('text', { x: x(n), y: H - 6, class: 'ax', 'text-anchor': 'middle' });
    t.textContent = n;
    s.append(t);
  }
  s.append(svg('path', { d: pts.map(([n], k) => `${k ? 'L' : 'M'}${x(n).toFixed(1)},${y(1 / n).toFixed(1)}`).join(''), class: 'fair' }));
  const ft = svg('text', { x: x(5.6), y: y(1 / 5.6) + 16, class: 'ax' });
  ft.textContent = T.fair;
  s.append(ft);
  s.append(svg('path', { d: pts.map(([n, v], k) => `${k ? 'L' : 'M'}${x(n).toFixed(1)},${y(v).toFixed(1)}`).join(''), class: 'ln' }));
  for (const [n, v] of pts) {
    const gEl = svg('g', { class: 'pt' + (n === state.n ? ' cur' : ''), tabindex: -1 });
    gEl.dataset.n = n;
    gEl.append(svg('circle', { cx: x(n), cy: y(v), r: 14, class: 'hit' }), svg('circle', { cx: x(n), cy: y(v), r: n === state.n ? 5 : 3.5, class: 'dot' }));
    const tt = svg('title', {});
    tt.textContent = T.pointTitle(n, (v * 100).toFixed(2));
    gEl.append(tt);
    s.append(gEl);
  }
  const labelled = state.n === 2 ? [pts[0]] : [pts[0], pts.find((p) => p[0] === state.n)];
  for (const [n, v] of labelled) {
    const anchor = n === 2 ? 'start' : n === 9 ? 'end' : 'middle';
    const t = svg('text', { x: x(n) + (n === 2 ? 7 : n === 9 ? -4 : 0), y: y(v) - 12, class: 'lab', 'text-anchor': anchor });
    t.textContent = (v * 100).toFixed(1) + '%';
    s.append(t);
  }
  s.setAttribute('aria-label', pts.map(([n, v]) => T.pointTitle(n, (v * 100).toFixed(1))).join(', '));
  s.addEventListener('click', (e) => {
    const p = e.target.closest('.pt');
    if (p) setN(+p.dataset.n);
  });
  return s;
}

function renderPanel(d) {
  const { g, c, rank, top } = d;
  let i = g.hands.indexOf(state.hand);
  if (i < 0) { state.hand = 'AA'; i = 0; }
  const h = state.hand;
  const head = el('div', 'ch-head');
  head.append(el('h2', null, h));
  const big = el('p', 'ch-big');
  big.append(el('b', null, pct(c.eq[i]) + '%'), document.createTextNode(` ${T.atN(state.n)} · ${T.rankOf(rank[i], g.hands.length)} · ${T.top(top[i].toFixed(1))}`));
  const small = el('p', 'ch-small', `${T.win} ${pct(c.win[i])}% · ${T.split} ${pct(c.tie[i])}% · ${T.margin((c.ci[i] / 1000).toFixed(2))} · ${T.deals(c.deals[i])}`);
  const seats = SEATS[state.n];
  const tab = el('table', 'ch-seats');
  const hr = el('tr');
  [T.seat, T.behind, T.better].forEach((x) => hr.append(el('th', null, x)));
  const thead = el('thead');
  thead.append(hr);
  tab.append(thead);
  const body = el('tbody');
  seats.forEach((seat, s) => {
    const k = seats.length - 1 - s;
    const tr = el('tr');
    const td = el('td');
    const name = state.n === 2 && seat === 'BTN' ? HEADS_UP_BTN : SEAT_NAME[seat];
    td.append(el('b', null, state.n === 2 && seat === 'BTN' ? 'BTN/SB' : seat));
    if (ZH) td.append(el('span', null, name));
    else td.title = name;
    tr.append(td, el('td', null, String(k)), el('td', null, k ? pct(c.behind[i][k - 1]) + '%' : T.last));
    body.append(tr);
  });
  tab.append(body);
  panel.replaceChildren(head, big, small, el('h3', null, T.curve), curve(g, i), el('h3', null, T.seats(state.n)), tab, el('p', 'ch-small', T.note(h, state.n)), el('p', 'ch-small ch-front', T.front));
}

function render() {
  const d = derive();
  syncControls();
  grid.hidden = state.view !== 'map';
  tableBox.hidden = state.view !== 'table';
  if (state.view === 'map') renderGrid(d);
  else renderTable(d);
  renderLegend(d);
  renderPanel(d);
  saveUrl();
}

function select(i, focus) {
  state.hand = CHART[state.game].hands[i];
  if (state.view === 'map') {
    grid.querySelectorAll('.ch-cell').forEach((b) => {
      const on = +b.dataset.i === i;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
  } else {
    tableBox.querySelectorAll('tbody tr').forEach((tr) => tr.classList.toggle('on', +tr.dataset.i === i));
  }
  renderPanel(derive());
  saveUrl();
  if (window.matchMedia('(max-width: 900px)').matches && !focus) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setN(n) {
  state.n = n;
  render();
}

grid.addEventListener('click', (e) => {
  const b = e.target.closest('.ch-cell');
  if (b) select(+b.dataset.i, false);
});
grid.addEventListener('keydown', (e) => {
  const b = e.target.closest('.ch-cell');
  if (!b) return;
  const size = CHART[state.game].ranks.length, i = +b.dataset.i;
  const r = Math.floor(i / size), k = i % size;
  const to = { ArrowLeft: [r, k - 1], ArrowRight: [r, k + 1], ArrowUp: [r - 1, k], ArrowDown: [r + 1, k], Home: [r, 0], End: [r, size - 1] }[e.key];
  if (!to) return;
  e.preventDefault();
  const [nr, nk] = to;
  if (nr >= 0 && nr < size && nk >= 0 && nk < size) select(nr * size + nk, true);
});
tableBox.addEventListener('click', (e) => {
  const tr = e.target.closest('tbody tr');
  if (tr) select(+tr.dataset.i, false);
});
tableBox.addEventListener('keydown', (e) => {
  const tr = e.target.closest('tbody tr');
  if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(+tr.dataset.i, false); }
});
document.querySelectorAll('input[name="ch-game"]').forEach((inp) => inp.addEventListener('change', () => {
  state.game = inp.value;
  if (!CHART[state.game].hands.includes(state.hand)) state.hand = 'AA';
  render();
}));
document.querySelectorAll('input[name="ch-players"]').forEach((inp) => inp.addEventListener('change', () => setN(+inp.value)));
document.querySelectorAll('input[name="ch-view"]').forEach((inp) => inp.addEventListener('change', () => { state.view = inp.value; render(); }));

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(location.pathname.replace(/[^/]*$/, '') + 'sw.js').catch(() => {});
}
