// Writes the preflop matchup pages from data/matchups.json (made by scripts/matchup-data.mjs):
//   <out>/preflop-odds/index.html             summary of all matchups (English)
//   <out>/preflop-odds/<slug>/index.html      one page per matchup (English only: almost nobody searches these in Chinese)
//   <out>/zh/preflop-odds/index.html, <out>/zh-hant/preflop-odds/index.html   the summary in Chinese
// The header, footer and company data come from the starting hand chart page of the same language, so every page
// keeps the same navigation as the rest of the site.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://holdemforge.com';
const REPO = 'https://github.com/HoldemForge/poker-odds-calculator';
const SUIT = { s: ['♠', ''], h: ['♥', 'red'], d: ['♦', 'red'], c: ['♣', ''] };

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pc = (x, d = 2) => (x * 100).toFixed(d) + '%';
const cards = (s) => '<span class="cd">' + s.match(/../g).map((c) => { const [sym, cls] = SUIT[c[1]]; return c[0] + (cls ? `<span class="${cls}">${sym}</span>` : sym); }).join('') + '</span>';
const cardsText = (s) => s.match(/../g).map((c) => c[0] + SUIT[c[1]][0]).join('');
const isPair = (h) => h[0] === h[1];
const suited = (c) => c[1] === c[3];

function totals(rows) {
  const n = rows.reduce((a, r) => a + r.combos, 0);
  const w = (f) => rows.reduce((a, r) => a + f(r) * r.combos, 0) / n;
  return {
    combos: n, win1: w((r) => r.win1), win2: w((r) => r.win2), tie: w((r) => r.tie),
    flop1: w((r) => r.flop.ahead1), flop2: w((r) => r.flop.ahead2), flopEven: w((r) => r.flop.even),
    turn1: w((r) => r.turn.ahead1), turn2: w((r) => r.turn.ahead2), turnEven: w((r) => r.turn.even),
  };
}
const equity = (win, tie) => win + tie / 2;

// What a suit pattern is, in words: whether each unpaired hand is suited, and how many suits the two hands share.
function label(m, r) {
  const parts = [];
  if (!isPair(m.h1)) parts.push(`${m.h1} ${suited(r.cards1) ? 'suited' : 'offsuit'}`);
  if (!isPair(m.h2)) parts.push(`${m.h2} ${suited(r.cards2) ? 'suited' : 'offsuit'}`);
  // which cards of the two hands have the same suit, e.g. "same suit: A♠ Q♠, K♥ Q♥"
  const one = r.cards1.match(/../g), two = r.cards2.match(/../g);
  const links = [];
  for (const y of two) for (const x of one) if (x[1] === y[1]) links.push(`${x[0]}${SUIT[x[1]][0]} ${y[0]}${SUIT[y[1]][0]}`);
  parts.push(links.length ? `same suit: ${links.join(', ')}` : 'no suit in common');
  return parts.join(' · ');
}
// Groups for the short table: suited / offsuit for each unpaired hand.
function groups(m) {
  const key = (r) => (isPair(m.h1) ? '' : suited(r.cards1) ? 's' : 'o') + '|' + (isPair(m.h2) ? '' : suited(r.cards2) ? 's' : 'o');
  const map = new Map();
  for (const r of m.rows) { const k = key(r); if (!map.has(k)) map.set(k, []); map.get(k).push(r); }
  if (map.size < 2) return [];
  return [...map].sort().map(([k, rows]) => {
    const [a, b] = k.split('|');
    return { name: `${m.h1}${a} vs ${m.h2}${b}`, ...totals(rows) };
  });
}

// One or two plain sentences per kind of matchup, with this matchup's numbers.
function about(m, t) {
  const fav1 = equity(t.win1, t.tie) >= 0.5;
  const [fav, dog] = fav1 ? [m.h1, m.h2] : [m.h2, m.h1];
  const [wf, wd] = fav1 ? [t.win1, t.win2] : [t.win2, t.win1];
  const fd = fav1 ? t.flop2 : t.flop1;
  const g = groups(m);
  const spread = Math.max(...m.rows.map((r) => (fav1 ? r.win2 : r.win1))) - Math.min(...m.rows.map((r) => (fav1 ? r.win2 : r.win1)));
  switch (m.kind) {
    case 'pairs':
      return `A pair against a lower pair is more than four to one. ${dog} wins ${pc(wd)} of the time and is ahead after the flop on only ${pc(fd, 1)} of boards. Suits make little difference: across all suit combinations ${dog}'s chance moves by ${(spread * 100).toFixed(1)} points.`;
    case 'race': {
      const s = g.find((x) => x.name.startsWith(`${m.h1}s`)), o = g.find((x) => x.name.startsWith(`${m.h1}o`));
      return `A pair against two higher cards is often called a coin flip, but the pair is the favourite: ${m.h2} wins ${pc(t.win2)} against ${m.h1}. Suited ${m.h1} wins ${pc(s.win1)}, offsuit ${pc(o.win1)}. The flop puts ${m.h1} ahead on ${pc(t.flop1, 1)} of boards.`;
    }
    case 'shared': {
      const pair = isPair(m.h1) ? m.h1 : m.h2, other = isPair(m.h1) ? m.h2 : m.h1;
      const wo = isPair(m.h1) ? t.win2 : t.win1;
      return `${other} shares a rank with ${pair}, so it is dominated: it wins ${pc(wo)} and splits ${pc(t.tie)}. After the flop ${other} is ahead on ${pc(isPair(m.h1) ? t.flop2 : t.flop1, 1)} of boards.`;
    }
    case 'overcard':
      return `${m.h1} has one card higher than ${m.h2}: the ace. ${m.h2} wins ${pc(t.win2)}, ${m.h1} wins ${pc(t.win1)}, and the flop puts ${m.h1} ahead on ${pc(t.flop1, 1)} of boards.`;
    case 'kicker':
      return `Both hands share a card, so the other card usually decides. ${m.h2} wins ${pc(t.win2)}, and ${pc(t.tie)} of boards are split, far more than in other matchups, because the shared card often plays for both.`;
  }
  return '';
}

function page({ lang, url, title, description, h1, crumbs, body, header, footer, org, alternates, extraLd = [] }) {
  const og = lang === 'en' ? 'en_US' : lang === 'zh' ? 'zh_CN' : 'zh_TW';
  const ld = { '@context': 'https://schema.org', '@graph': [org, { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + href })) }, ...extraLd] };
  const alt = alternates ? alternates.map(([hl, href]) => `<link rel="alternate" hreflang="${hl}" href="${SITE}${href}">`).join('\n') + '\n' : '';
  return `<!doctype html>
<html lang="${lang === 'en' ? 'en' : lang === 'zh' ? 'zh-CN' : 'zh-Hant'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${url}">
${alt}<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#17100A">
<link rel="icon" href="/calc/img/favicon.ico" sizes="32x32">
<link rel="icon" href="/calc/img/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/calc/img/apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="HoldemForge">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:title" content="${esc(title.replace(/ \| HoldemForge$/, ''))}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/calc/img/og-${lang === 'en' ? 'en' : 'zh'}-v2.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/calc/fonts/cinzel-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/calc/base.css">
<link rel="stylesheet" href="/calc/calc.css">
<link rel="stylesheet" href="/calc/matchups.css">
<script type="application/ld+json">
${JSON.stringify(ld)}
</script>
</head>
<body>
<a class="skip" href="#main">${lang === 'en' ? 'Skip to content' : lang === 'zh' ? '跳到正文' : '跳到正文'}</a>

${header}

<main id="main">
<div class="calc-top mu-top">
  <div class="wrap">
    <p class="mu-crumbs">${crumbs.map(([name, href], i) => (i < crumbs.length - 1 ? `<a href="${href}">${esc(name)}</a>` : esc(name))).join('<span>›</span>')}</p>
    <h1>${esc(h1)}</h1>
${body}
</main>

${footer}
</body>
</html>
`;
}

// Header and footer of the chart page in this language, pointed at this page.
function chrome(lang, here, langLinks) {
  const dir = lang === 'en' ? '' : lang + '/';
  const html = readFileSync(join(root, 'src', dir, 'poker-starting-hand-chart/index.html'), 'utf8');
  let header = html.match(/<header class="top">[\s\S]*?<\/header>/)[0].replace(/ aria-current="page"/g, '');
  const names = { 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', en: 'English' };
  const cur = lang === 'en' ? 'en' : lang === 'zh' ? 'zh-Hans' : 'zh-Hant';
  const list = ['zh-Hans', 'zh-Hant', 'en'].map((hl) => `<a${hl === cur ? ' class="on" aria-current="true"' : ''} href="${langLinks[hl]}" hreflang="${hl}" lang="${hl}">${names[hl]}</a>`).join('');
  header = header.replace(/<div class="lang-list">[\s\S]*?<\/div>/, `<div class="lang-list">${list}</div>`);
  let footer = html.match(/<footer>[\s\S]*?<\/footer>/)[0].replace(/ aria-current="page"/g, '');
  footer = footer.replace(/href="\/(zh\/|zh-hant\/)?poker-starting-hand-chart\/"( hreflang)/g, (_, d, h) => `href="${d === 'zh/' ? langLinks['zh-Hans'] : d === 'zh-hant/' ? langLinks['zh-Hant'] : langLinks.en}"${h}`);
  footer = footer.replace(new RegExp(`<a href="${here.replace(/[/]/g, '\\/')}">`), `<a href="${here}" aria-current="page">`);
  const ldBlock = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const org = JSON.parse(ldBlock)['@graph'].find((n) => n['@type'] === 'Organization');
  return { header, footer, org };
}

export function buildMatchups(out) {
  const data = JSON.parse(readFileSync(join(root, 'data/matchups.json'), 'utf8'));
  const ms = data.matchups.map((m) => ({ ...m, t: totals(m.rows) }));
  const hubLinks = { 'zh-Hans': '/zh/preflop-odds/', 'zh-Hant': '/zh-hant/preflop-odds/', en: '/preflop-odds/' };
  const KINDS = {
    pairs: ['Pair against a lower pair', '对子对小一点的对子', '對子對小一點的對子'],
    race: ['Pair against two higher cards', '对子对两张更大的牌', '對子對兩張更大的牌'],
    overcard: ['Pair against an ace with a lower card', '对子对一张 A 加一张小牌', '對子對一張 A 加一張小牌'],
    shared: ['Pair against a hand holding one of its cards', '对子对一手含有同点数牌的牌', '對子對一手含有同點數牌的牌'],
    kicker: ['Same high card, different kicker', '同一张大牌，踢脚不同', '同一張大牌，踢腳不同'],
  };
  const order = ['pairs', 'race', 'overcard', 'shared', 'kicker'];
  const range = (k, f) => { const v = ms.filter((m) => m.kind === k).map(f); return [Math.min(...v), Math.max(...v)]; };
  const favWin = (m) => (equity(m.t.win1, m.t.tie) >= 0.5 ? m.t.win1 : m.t.win2);

  // ---------- one page per matchup ----------
  for (const m of ms) {
    const url = `/preflop-odds/${m.slug}/`;
    const { header, footer, org } = chrome('en', url, { ...hubLinks, en: url });
    const t = m.t, g = groups(m);
    const e1 = equity(t.win1, t.tie), e2 = equity(t.win2, t.tie);
    const top = [...m.rows].sort((a, b) => b.combos - a.combos)[0];
    const calc = `/poker-odds-calculator/?hands=${top.cards1},${top.cards2}`;
    const same = ms.filter((x) => x.kind === m.kind && x.slug !== m.slug);
    const others = ms.filter((x) => x.kind !== m.kind).slice(0, 6);
    const title = `${m.h1} vs ${m.h2} Odds: ${Math.round(e1 * 100)}% vs ${Math.round(e2 * 100)}% Preflop (Exact) | HoldemForge`;
    const description = `All in before the flop, ${m.h1} wins ${pc(t.win1)} against ${m.h2}, ${m.h2} wins ${pc(t.win2)} and ${pc(t.tie)} split. Exact for every suit combination, with how often the lead changes on the flop and turn.`;
    const short = g.length
      ? `<h2>Suited and offsuit</h2>
    <div class="mu-scroll"><table class="mu-tab">
      <thead><tr><th>Hands</th><th class="n">Combos</th><th class="n">${m.h1} wins</th><th class="n">${m.h2} wins</th><th class="n">Split</th></tr></thead>
      <tbody>
${g.map((x) => `        <tr><td>${x.name}</td><td class="n">${x.combos}</td><td class="n">${pc(x.win1)}</td><td class="n">${pc(x.win2)}</td><td class="n">${pc(x.tie)}</td></tr>`).join('\n')}
        <tr class="sum"><td>All ${m.h1} vs ${m.h2}</td><td class="n">${t.combos}</td><td class="n">${pc(t.win1)}</td><td class="n">${pc(t.win2)}</td><td class="n">${pc(t.tie)}</td></tr>
      </tbody>
    </table></div>
`
      : '';
    const body = `    <p class="sub">All in before the flop, <b>${m.h1} wins ${pc(t.win1)}</b> of the time against ${m.h2}, <b>${m.h2} wins ${pc(t.win2)}</b>, and ${pc(t.tie)} of boards split the pot. That is ${pc(e1)} equity for ${m.h1} and ${pc(e2)} for ${m.h2}, averaged over all ${t.combos} ways the two hands can be dealt.</p>
    <div class="mu-big">
      <div class="mu-side"><span class="h">${m.h1}</span><b>${pc(e1)}</b><span>equity · wins ${pc(t.win1)}</span></div>
      <div class="mu-side"><span class="h">${m.h2}</span><b>${pc(e2)}</b><span>equity · wins ${pc(t.win2)}</span></div>
    </div>
    <div class="ways"><a class="btn gold mu-open" href="${calc}">Open ${cardsText(top.cards1)} vs ${cardsText(top.cards2)} in the calculator</a></div>
  </div>
</div>

<section class="mu-sec">
  <div class="wrap">
    <p>${esc(about(m, t))}</p>
${short}    <h2>Every suit combination</h2>
    <p class="mu-note">Hands that differ only in which suit is which have the same odds, so they are counted together.</p>
    <div class="mu-scroll"><table class="mu-tab">
      <thead><tr><th>Example</th><th class="n">Combos</th><th class="n">${m.h1} wins</th><th class="n">${m.h2} wins</th><th class="n">Split</th></tr></thead>
      <tbody>
${m.rows.map((r) => `        <tr><td>${cards(r.cards1)} vs ${cards(r.cards2)}<span class="lab">${label(m, r)}</span></td><td class="n">${r.combos}</td><td class="n">${pc(r.win1)}</td><td class="n">${pc(r.win2)}</td><td class="n">${pc(r.tie)}</td></tr>`).join('\n')}
      </tbody>
    </table></div>

    <h2>Street by street</h2>
    <p>Who is ahead once the flop and the turn are out, counting a hand as ahead when it would win more than half the pot from there.</p>
    <div class="mu-scroll"><table class="mu-tab">
      <thead><tr><th></th><th class="n">${m.h1} ahead</th><th class="n">${m.h2} ahead</th><th class="n">Even</th></tr></thead>
      <tbody>
        <tr><td>After the flop</td><td class="n">${pc(t.flop1, 1)}</td><td class="n">${pc(t.flop2, 1)}</td><td class="n">${pc(t.flopEven, 1)}</td></tr>
        <tr><td>After the turn</td><td class="n">${pc(t.turn1, 1)}</td><td class="n">${pc(t.turn2, 1)}</td><td class="n">${pc(t.turnEven, 1)}</td></tr>
        <tr class="sum"><td>Final result</td><td class="n">${pc(t.win1, 1)}</td><td class="n">${pc(t.win2, 1)}</td><td class="n">${pc(t.tie, 1)}</td></tr>
      </tbody>
    </table></div>
  </div>
</section>

<section class="mu-sec">
  <div class="wrap">
    <h2>How these numbers were made</h2>
    <p>Every suit combination was dealt out completely with <a href="https://github.com/HoldemForge/holdem-core" rel="noopener">holdem-core</a>, our open-source hand evaluator: all 17,296 flops, then every turn and river, ${data.boards.toLocaleString('en-US')} boards per combination. Nothing is simulated or rounded before the last step. The results and the script that produces them are on <a href="${REPO}/blob/main/data/matchups.json" rel="noopener">GitHub</a>.</p>
    <h2>${same.length ? 'Similar matchups' : 'More matchups'}</h2>
    <ul class="mu-list">
${[...same, ...others].map((x) => `      <li><a href="/preflop-odds/${x.slug}/">${x.h1} vs ${x.h2}</a></li>`).join('\n')}
    </ul>
    <div class="ways"><a class="btn line" href="/preflop-odds/">All matchups</a> <a class="btn line" href="/poker-odds-calculator/">Odds calculator</a> <a class="btn line" href="/poker-starting-hand-chart/">Starting hand chart</a></div>
  </div>
</section>`;
    const crumbs = [['Home', '/'], ['Preflop odds', '/preflop-odds/'], [`${m.h1} vs ${m.h2}`, url]];
    mkdirSync(join(out, 'preflop-odds', m.slug), { recursive: true });
    writeFileSync(join(out, 'preflop-odds', m.slug, 'index.html'), page({ lang: 'en', url, title, description, h1: `${m.h1} vs ${m.h2} preflop odds`, crumbs, body, header, footer, org }));
  }

  // ---------- the summary in three languages ----------
  const T = {
    en: {
      dir: '', title: 'Preflop Poker Odds: Hand vs Hand, Exact | HoldemForge', h1: 'Preflop odds: hand vs hand',
      description: 'Exact all-in odds for 19 common heads-up preflop matchups, from AA vs KK to AK vs QQ, with every suit combination dealt out over all 1,712,304 boards.',
      sub: 'Exact all-in odds for 19 heads-up matchups that come up again and again. Every suit combination is dealt out over all 1,712,304 boards. Pick a matchup for the suit-by-suit numbers and how often the lead changes on the flop and turn.',
      head: ['Matchup', 'Favourite wins', 'Underdog wins', 'Split'], k: 0,
      rule: { pairs: (a, b) => `The higher pair wins ${a}–${b}.`, race: (a, b) => `The pair wins ${a}–${b}. Often called a coin flip, but the pair is always ahead.`, overcard: (a, b) => `The pair wins ${a}–${b}.`, shared: (a, b) => `The pair wins ${a}–${b}: the other hand is dominated.`, kicker: (a, b) => `The higher kicker wins ${a}–${b}, and more boards split than anywhere else.` },
      more: 'Any other hands', calc: 'Open the odds calculator', chart: 'Starting hand chart', note: '', crumbs: [['Home', '/'], ['Preflop odds', '/preflop-odds/']],
      data: 'The numbers come from dealing every combination out with holdem-core, our open-source hand evaluator. The results and the script are on',
    },
    zh: {
      dir: 'zh/', title: '翻牌前对局胜率表：AA 对 KK、AK 对 QQ 等精确胜率 | HoldemForge', h1: '翻牌前对局胜率表',
      description: '19 个常见的两人全下对局（AA 对 KK、AK 对 QQ 等）的精确胜率，每种花色组合都把 1,712,304 种公共牌全部算完。',
      sub: '19 个最常碰到的两人全下对局，每种花色组合都把 1,712,304 种公共牌全部算完，不是抽样估算。点对局可以看每种花色的胜率，以及翻牌、转牌后谁领先（详细页目前只有英文）。',
      head: ['对局', '优势方赢', '劣势方赢', '平分'], k: 1,
      rule: { pairs: (a, b) => `大对子赢 ${a}～${b}。`, race: (a, b) => `对子赢 ${a}～${b}。常被叫作「抛硬币」，其实对子一直略占优。`, overcard: (a, b) => `对子赢 ${a}～${b}。`, shared: (a, b) => `对子赢 ${a}～${b}，另一手牌被压制。`, kicker: (a, b) => `踢脚大的赢 ${a}～${b}，平分的比例也比其他对局高。` },
      more: '其他任意两手牌', calc: '打开胜率计算器', chart: '起手牌胜率表', crumbs: [['首页', '/zh/'], ['对局胜率表', '/zh/preflop-odds/']],
      data: '数据来自我们开源的比牌库 holdem-core，把每种组合全部发完算出。结果和脚本都在',
    },
    'zh-hant': {
      dir: 'zh-hant/', title: '翻牌前對局勝率表：AA 對 KK、AK 對 QQ 等精確勝率 | HoldemForge', h1: '翻牌前對局勝率表',
      description: '19 個常見的兩人全下對局（AA 對 KK、AK 對 QQ 等）的精確勝率，每種花色組合都把 1,712,304 種公共牌全部算完。',
      sub: '19 個最常碰到的兩人全下對局，每種花色組合都把 1,712,304 種公共牌全部算完，不是抽樣估算。點對局可以看每種花色的勝率，以及翻牌、轉牌後誰領先（詳細頁目前只有英文）。',
      head: ['對局', '優勢方贏', '劣勢方贏', '平分'], k: 2,
      rule: { pairs: (a, b) => `大對子贏 ${a}～${b}。`, race: (a, b) => `對子贏 ${a}～${b}。常被叫作「拋硬幣」，其實對子一直略占優。`, overcard: (a, b) => `對子贏 ${a}～${b}。`, shared: (a, b) => `對子贏 ${a}～${b}，另一手牌被壓制。`, kicker: (a, b) => `踢腳大的贏 ${a}～${b}，平分的比例也比其他對局高。` },
      more: '其他任意兩手牌', calc: '打開勝率計算器', chart: '起手牌勝率表', crumbs: [['首頁', '/zh-hant/'], ['對局勝率表', '/zh-hant/preflop-odds/']],
      data: '資料來自我們開源的比牌庫 holdem-core，把每種組合全部發完算出。結果和腳本都在',
    },
  };
  for (const [lang, x] of Object.entries(T)) {
    const url = `/${x.dir}preflop-odds/`;
    const { header, footer, org } = chrome(lang, url, hubLinks);
    const sections = order.map((k) => {
      const [lo, hi] = range(k, favWin).map((v) => pc(v, 1));
      const rows = ms.filter((m) => m.kind === k).map((m) => {
        const f1 = equity(m.t.win1, m.t.tie) >= 0.5;
        return `        <tr><td><a href="/preflop-odds/${m.slug}/">${m.h1} vs ${m.h2}</a></td><td class="n">${f1 ? m.h1 : m.h2} ${pc(f1 ? m.t.win1 : m.t.win2)}</td><td class="n">${pc(f1 ? m.t.win2 : m.t.win1)}</td><td class="n">${pc(m.t.tie)}</td></tr>`;
      });
      return `    <h2>${KINDS[k][x.k]}</h2>
    <p>${esc(x.rule[k](lo, hi))}</p>
    <div class="mu-scroll"><table class="mu-tab">
      <thead><tr>${x.head.map((h, i) => `<th${i ? ' class="n"' : ''}>${h}</th>`).join('')}</tr></thead>
      <tbody>
${rows.join('\n')}
      </tbody>
    </table></div>`;
    }).join('\n\n');
    const calcHref = lang === 'en' ? '/poker-odds-calculator/' : `/${x.dir}poker-odds-calculator/`;
    const chartHref = lang === 'en' ? '/poker-starting-hand-chart/' : `/${x.dir}poker-starting-hand-chart/`;
    const body = `    <p class="sub">${esc(x.sub)}</p>
    <div class="ways"><a class="btn gold" href="${calcHref}">${x.calc}</a> <a class="btn line" href="${chartHref}">${x.chart}</a></div>
  </div>
</div>

<section class="mu-sec">
  <div class="wrap">
${sections}
    <p class="mu-note">${esc(x.data)} <a href="${REPO}/blob/main/data/matchups.json" rel="noopener">GitHub</a>${lang === 'en' ? '.' : '。'}</p>
  </div>
</section>`;
    const dataset = lang === 'en'
      ? [{ '@type': 'Dataset', '@id': `${SITE}/preflop-odds/#data`, name: 'Exact preflop all-in odds for common heads-up poker matchups', description: 'Win, loss and split frequencies of 19 common Texas Hold\'em heads-up preflop matchups for every suit combination, enumerated over all 1,712,304 boards, with how often each hand is ahead after the flop and after the turn.', url: `${SITE}/preflop-odds/`, license: 'https://opensource.org/licenses/MIT', creator: { '@id': `${SITE}/#org` }, distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: 'https://raw.githubusercontent.com/HoldemForge/poker-odds-calculator/main/data/matchups.json' } }]
      : [];
    mkdirSync(join(out, x.dir, 'preflop-odds'), { recursive: true });
    writeFileSync(join(out, x.dir, 'preflop-odds', 'index.html'), page({
      lang, url, title: x.title, description: x.description, h1: x.h1, crumbs: x.crumbs, body, header, footer, org,
      alternates: [['en', '/preflop-odds/'], ['zh-Hans', '/zh/preflop-odds/'], ['zh-Hant', '/zh-hant/preflop-odds/'], ['x-default', '/preflop-odds/']], extraLd: dataset,
    }));
  }
  console.log(`preflop-odds: ${ms.length} matchup pages + summary in 3 languages`);
}
