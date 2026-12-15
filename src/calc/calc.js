// Poker odds calculator for Texas Hold'em, Short Deck (6+) and Omaha: game switch, card picker, ranges,
// validation and results. The maths is holdem-core's calculateEquity (known hands) or calculateRangeEquity
// (when any player has a range such as "QQ+, AKs"; Hold'em and Short Deck only), run in a module Web Worker (worker.js).
// Cards are integers 0..51 as in holdem-core: rank * 4 + suit (rank 0 = deuce … 12 = ace; suit 0 c, 1 d, 2 h, 3 s).
// The short deck is the 36 cards from six up (card >= 16). The game is kept in the address as ?game=short-deck / omaha.

import { HAND_ORDER } from './hand-order.js';

const ZH = document.documentElement.lang.indexOf('zh') === 0;
const HANT = document.documentElement.lang === 'zh-Hant'; // Traditional Chinese page: its own strings below, kept in step with the Simplified ones
const SHOW = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_KEYS = '23456789tjqka';
const SUIT_KEYS = 'cdhs';
const SUIT_ROWS = [3, 2, 0, 1]; // picker rows: spades, hearts, clubs, diamonds
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 9;
const MAX_DEAD = 10;
const GAMES = ['holdem', 'short-deck', 'omaha'];
const HOLE = { holdem: 2, 'short-deck': 2, omaha: 4 }; // hole cards per player

const num = new Intl.NumberFormat(ZH ? 'zh-CN' : 'en-US');
const pct = (x) => (Math.max(0, x) * 100).toFixed(2) + '%';
const andList = (xs) => (xs.length < 2 ? String(xs[0]) : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

const EN_RANK = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
const EN_SUIT = ['clubs', 'diamonds', 'hearts', 'spades'];
const ZH_SUIT = ['梅花', '方块', '红桃', '黑桃'];
const ZH_STREET = (j) => (j < 3 ? `翻牌第 ${j + 1} 张` : j === 3 ? '转牌' : '河牌');
const HT_SUIT = ['梅花', '方塊', '紅心', '黑桃'];
const HT_STREET = (j) => (j < 3 ? `翻牌第 ${j + 1} 張` : j === 3 ? '轉牌' : '河牌');
const EN_STREET = (j) => (j < 3 ? `Flop card ${j + 1}` : j === 3 ? 'Turn' : 'River');

const T = HANT
  ? {
      player: (n) => `玩家 ${n}`,
      card: (c) => `${HT_SUIT[c & 3]} ${SHOW[c >> 2]}`,
      suitRow: (s) => HT_SUIT[s],
      flop: '翻牌', turn: '轉牌', river: '河牌',
      where: (k) => (k.g === 'p' ? `玩家 ${k.i + 1} 第 ${k.j + 1} 張手牌` : k.g === 'b' ? `公共牌 ${HT_STREET(k.j)}` : `死牌第 ${k.j + 1} 張`),
      empty: (w) => `${w}：未選，點一下選牌`,
      filled: (w, c) => `${w}：${c}，點一下更換`,
      addDead: '新增死牌',
      addPlayer: '新增玩家',
      removePlayer: (n) => `移除玩家 ${n}`,
      equity: '權益', win: '勝率', tie: '平局率',
      title: (k) => (k.g === 'p' ? `玩家 ${k.i + 1}` : k.g === 'b' ? '公共牌' : '死牌'),
      sub: (k) => (k.g === 'p' ? `第 ${k.j + 1} 張手牌，共 ${hole()} 張` : k.g === 'b' ? (k.j < 3 ? `翻牌 · 第 ${k.j + 1} 張，共 3 張` : k.j === 3 ? '轉牌' : '河牌') : `第 ${k.j + 1} 張死牌`),
      held: (h) => (h.g === 'p' ? `在玩家 ${h.i + 1} 手中` : h.g === 'b' ? '已在公共牌中' : '已標為死牌'),
      taken: (c, h) => `${c} ${h}，不能重複使用。`,
      selected: '目前選取',
      calc: '計算', busy: '計算中…',
      idle: () => (S.game === 'omaha' ? '給每位玩家選四張手牌，然後點「計算」。' : '給每位玩家選兩張手牌（或填一個範圍），然後點「計算」。'),
      working: '正在計算…',
      needCards: (ns) => `請給玩家 ${ns.join('、')} 選滿${hole() === 4 ? '四' : '兩'}張手牌。`,
      boardCount: (n) => `公共牌只能是 0、3、4 或 5 張，現在是 ${n} 張：請補齊翻牌，或移除這些公共牌。`,
      failed: '這次計算沒有完成，請再試一次。',
      exactTag: '精確', mcTag: '估算', by: ['由 ', ' 計算'],
      exact: (n) => `已逐一計算全部 ${n} 種可能的發牌，{t}。`,
      complete: '公共牌已發完，結果是確定的。',
      mc: (n) => `蒙特卡洛模擬：隨機發牌 ${n} 次，{t}。`,
      exactR: (n) => `已逐一計算全部 ${n} 種手牌組合與發牌，{t}。`,
      mcR: (n) => `蒙特卡洛模擬：隨機發手牌和公共牌 ${n} 次，{t}。`,
      secs: (ms) => (ms < 10 ? '耗時不到 0.01 秒' : `耗時 ${(ms / 1000).toFixed(2)} 秒`),
      mode: '範圍',
      modeLabel: (n) => `玩家 ${n} 改用範圍`,
      rangeLabel: (n) => `玩家 ${n} 的範圍`,
      rangePh: '例如 QQ+, AKs',
      combos: (n) => `${num.format(n)} 種組合`,
      combosLeft: (m, n) => `去掉撞牌後剩 ${num.format(m)} / ${num.format(n)} 種組合`,
      rangeBad: (tok) => `看不懂「${tok}」`,
      rangeShort: (tok) => `「${tok}」要用到 2～5，短牌裡沒有`,
      needRangeShort: (n, tok) => `玩家 ${n} 的範圍裡「${tok}」要用到 2～5，短牌裡沒有這些牌。`,
      dropped: '短牌沒有 2～5，已把這些牌拿掉。',
      ios: '在 iPhone / iPad 上：點瀏覽器的「分享」，再點「新增到主螢幕」。開啟是全螢幕的，斷網也能用。',
      h1: { holdem: '德州撲克勝率計算器', 'short-deck': '短牌勝率計算器', omaha: '奧馬哈勝率計算器' },
      note: {
        holdem: '',
        'short-deck': '短牌：去掉 2～5，共 36 張；同花大於葫蘆，A-6-7-8-9 是最小的順子。',
        omaha: '奧馬哈：每人 4 張手牌，必須正好用其中 2 張，加上公共牌裡的 3 張。',
      },
      rangeEmpty: '可寫 QQ+、AKs、T9s-65s、random',
      needRange: (n, tok) => (tok ? `玩家 ${n} 的範圍裡「${tok}」看不懂，可以寫 QQ+、AKs、T9s-65s 或 random。` : `請給玩家 ${n} 填一個範圍，例如 QQ+, AKs。`),
      clash: '這些手牌沒法同時發出：每種組合都會和其他玩家、公共牌或死牌撞牌。',
      gridBtn: '選範圍',
      gridBtnLabel: (n) => `玩家 ${n}：在手牌矩陣裡選範圍`,
      gridTitle: (n) => `玩家 ${n} 的範圍`,
      gridSum: (n, p) => `已選 ${num.format(n)} 種組合，佔全部起手牌的 ${p}`,
      gridTop: (x) => `按強弱選：前 ${x}%`,
      gridQuick: { clear: '清空', pairs: '所有對子', aces: '所有同花 A', all: '全部' },
      gridHint: '按住拖動可以一次選一片。對角線是對子，右上是同花，左下是不同花。強弱按對一手隨機牌的勝率排序。',
      gridCell: (k, on, part) => `${k}${k.length === 2 ? ' 對子' : k[2] === 's' ? ' 同花' : ' 不同花'}${on ? '，已選' : part ? '，選了一部分' : ''}`,
      gridDone: '完成', close: '關閉',
    }
  : ZH
  ? {
      player: (n) => `玩家 ${n}`,
      card: (c) => `${ZH_SUIT[c & 3]} ${SHOW[c >> 2]}`,
      suitRow: (s) => ZH_SUIT[s],
      flop: '翻牌', turn: '转牌', river: '河牌',
      where: (k) => (k.g === 'p' ? `玩家 ${k.i + 1} 第 ${k.j + 1} 张手牌` : k.g === 'b' ? `公共牌 ${ZH_STREET(k.j)}` : `死牌第 ${k.j + 1} 张`),
      empty: (w) => `${w}：未选，点击选牌`,
      filled: (w, c) => `${w}：${c}，点击更换`,
      addDead: '添加死牌',
      addPlayer: '添加玩家',
      removePlayer: (n) => `移除玩家 ${n}`,
      equity: '权益', win: '胜率', tie: '平局率',
      title: (k) => (k.g === 'p' ? `玩家 ${k.i + 1}` : k.g === 'b' ? '公共牌' : '死牌'),
      sub: (k) => (k.g === 'p' ? `第 ${k.j + 1} 张手牌，共 ${hole()} 张` : k.g === 'b' ? (k.j < 3 ? `翻牌 · 第 ${k.j + 1} 张，共 3 张` : k.j === 3 ? '转牌' : '河牌') : `第 ${k.j + 1} 张死牌`),
      held: (h) => (h.g === 'p' ? `在玩家 ${h.i + 1} 手中` : h.g === 'b' ? '已在公共牌中' : '已标为死牌'),
      taken: (c, h) => `${c} ${h}，不能重复使用。`,
      selected: '当前选中',
      calc: '计算', busy: '计算中…',
      idle: () => (S.game === 'omaha' ? '给每位玩家选四张手牌，然后点「计算」。' : '给每位玩家选两张手牌（或填一个范围），然后点「计算」。'),
      working: '正在计算…',
      needCards: (ns) => `请给玩家 ${ns.join('、')} 选满${hole() === 4 ? '四' : '两'}张手牌。`,
      boardCount: (n) => `公共牌只能是 0、3、4 或 5 张，现在是 ${n} 张：请补齐翻牌，或移除这些公共牌。`,
      failed: '这次计算没有完成，请再试一次。',
      exactTag: '精确', mcTag: '估算', by: ['由 ', ' 计算'],
      exact: (n) => `已逐一计算全部 ${n} 种可能的发牌，{t}。`,
      complete: '公共牌已发完，结果是确定的。',
      mc: (n) => `蒙特卡洛模拟：随机发牌 ${n} 次，{t}。`,
      exactR: (n) => `已逐一计算全部 ${n} 种手牌组合与发牌，{t}。`,
      mcR: (n) => `蒙特卡洛模拟：随机发手牌和公共牌 ${n} 次，{t}。`,
      secs: (ms) => (ms < 10 ? '用时不到 0.01 秒' : `用时 ${(ms / 1000).toFixed(2)} 秒`),
      mode: '范围',
      modeLabel: (n) => `玩家 ${n} 改用范围`,
      rangeLabel: (n) => `玩家 ${n} 的范围`,
      rangePh: '例如 QQ+, AKs',
      combos: (n) => `${num.format(n)} 种组合`,
      combosLeft: (m, n) => `去掉撞牌后剩 ${num.format(m)} / ${num.format(n)} 种组合`,
      rangeBad: (tok) => `看不懂「${tok}」`,
      rangeShort: (tok) => `「${tok}」要用到 2～5，短牌里没有`,
      needRangeShort: (n, tok) => `玩家 ${n} 的范围里「${tok}」要用到 2～5，短牌里没有这些牌。`,
      dropped: '短牌没有 2～5，已把这些牌拿掉。',
      ios: '在 iPhone / iPad 上：点浏览器的「分享」，再点「添加到主屏幕」。打开是全屏的，断网也能用。',
      h1: { holdem: '德州扑克胜率计算器', 'short-deck': '短牌胜率计算器', omaha: '奥马哈胜率计算器' },
      note: {
        holdem: '',
        'short-deck': '短牌：去掉 2～5，共 36 张；同花大于葫芦，A-6-7-8-9 是最小的顺子。',
        omaha: '奥马哈：每人 4 张手牌，必须正好用其中 2 张，加上公共牌里的 3 张。',
      },
      rangeEmpty: '可写 QQ+、AKs、T9s-65s、random',
      needRange: (n, tok) => (tok ? `玩家 ${n} 的范围里「${tok}」看不懂，可以写 QQ+、AKs、T9s-65s 或 random。` : `请给玩家 ${n} 填一个范围，例如 QQ+, AKs。`),
      clash: '这些手牌没法同时发出：每种组合都会和其他玩家、公共牌或死牌撞牌。',
      gridBtn: '选范围',
      gridBtnLabel: (n) => `玩家 ${n}：在手牌矩阵里选范围`,
      gridTitle: (n) => `玩家 ${n} 的范围`,
      gridSum: (n, p) => `已选 ${num.format(n)} 种组合，占全部起手牌的 ${p}`,
      gridTop: (x) => `按强弱选：前 ${x}%`,
      gridQuick: { clear: '清空', pairs: '所有对子', aces: '所有同花 A', all: '全部' },
      gridHint: '按住拖动可以一次选一片。对角线是对子，右上是同花，左下是不同花。强弱按对一手随机牌的胜率排序。',
      gridCell: (k, on, part) => `${k}${k.length === 2 ? ' 对子' : k[2] === 's' ? ' 同花' : ' 不同花'}${on ? '，已选' : part ? '，选了一部分' : ''}`,
      gridDone: '完成', close: '关闭',
    }
  : {
      player: (n) => `Player ${n}`,
      card: (c) => `${EN_RANK[c >> 2]} of ${EN_SUIT[c & 3]}`,
      suitRow: (s) => EN_SUIT[s][0].toUpperCase() + EN_SUIT[s].slice(1),
      flop: 'Flop', turn: 'Turn', river: 'River',
      where: (k) => (k.g === 'p' ? `Player ${k.i + 1}, card ${k.j + 1}` : k.g === 'b' ? `Board, ${EN_STREET(k.j).toLowerCase()}` : `Dead card ${k.j + 1}`),
      empty: (w) => `${w}: empty, choose a card`,
      filled: (w, c) => `${w}: ${c}, change it`,
      addDead: 'Add a dead card',
      addPlayer: 'Add player',
      removePlayer: (n) => `Remove player ${n}`,
      equity: 'Equity', win: 'Win', tie: 'Tie',
      title: (k) => (k.g === 'p' ? `Player ${k.i + 1}` : k.g === 'b' ? 'Board' : 'Dead cards'),
      sub: (k) => (k.g === 'p' ? `Card ${k.j + 1} of ${hole()}` : k.g === 'b' ? (k.j < 3 ? `Flop, card ${k.j + 1} of 3` : k.j === 3 ? 'Turn' : 'River') : `Dead card ${k.j + 1}`),
      held: (h) => (h.g === 'p' ? `held by Player ${h.i + 1}` : h.g === 'b' ? 'on the board' : 'marked as dead'),
      taken: (c, h) => `The ${c.toLowerCase()} is already ${h}.`,
      selected: 'selected',
      calc: 'Calculate', busy: 'Calculating…',
      idle: () => (S.game === 'omaha' ? 'Pick four cards for each player, then press Calculate.' : 'Pick two cards or type a range for each player, then press Calculate.'),
      working: 'Calculating…',
      needCards: (ns) => {
        const w = hole() === 4 ? 'four' : 'two';
        return ns.length === 1 ? `Player ${ns[0]} needs ${w} cards.` : `Players ${andList(ns)} need ${w} cards each.`;
      },
      boardCount: (n) => `A board has 0, 3, 4 or 5 cards, and this one has ${n}. Add the rest of the flop, or remove ${n === 1 ? 'that card' : 'those cards'}.`,
      failed: 'The calculation didn’t finish. Please try again.',
      exactTag: 'Exact', mcTag: 'Estimate', by: ['computed by ', ''],
      exact: (n) => `Every one of the ${n} possible runouts checked in {t}.`,
      complete: 'The board is complete, so the result is certain.',
      mc: (n) => `Monte Carlo: ${n} random runouts in {t}.`,
      exactR: (n) => `All ${n} combinations of hands and runouts checked in {t}.`,
      mcR: (n) => `Monte Carlo: ${n} random deals of hands and boards in {t}.`,
      secs: (ms) => (ms < 10 ? 'under 0.01 s' : `${(ms / 1000).toFixed(2)} s`),
      mode: 'Range',
      modeLabel: (n) => `Use a range for Player ${n}`,
      rangeLabel: (n) => `Player ${n} range`,
      rangePh: 'e.g. QQ+, AKs',
      combos: (n) => (n === 1 ? '1 combo' : `${num.format(n)} combos`),
      combosLeft: (m, n) => `${num.format(m)} of ${num.format(n)} combos fit with the cards shown`,
      rangeBad: (tok) => `Can’t read “${tok}”`,
      rangeShort: (tok) => `“${tok}” needs a 2–5, and the short deck has none`,
      needRangeShort: (n, tok) => `Player ${n}’s range: “${tok}” needs a 2–5, and the short deck has none.`,
      dropped: 'The short deck has no 2s to 5s, so those cards were taken off.',
      ios: 'On iPhone or iPad: tap Share in the browser, then Add to Home Screen. It opens full screen and works offline.',
      h1: { holdem: 'Texas Hold’em Odds Calculator', 'short-deck': 'Short Deck Odds Calculator', omaha: 'Omaha Odds Calculator' },
      note: {
        holdem: '',
        'short-deck': 'Short Deck: 36 cards, no 2s to 5s. A flush beats a full house, and A-6-7-8-9 is the lowest straight.',
        omaha: 'Omaha: four hole cards each. A hand uses exactly two of them with three from the board.',
      },
      rangeEmpty: 'Try QQ+, AKs, T9s-65s or random',
      needRange: (n, tok) => (tok ? `Player ${n}’s range: can’t read “${tok}”. Try notation like QQ+, AKs, T9s-65s or random.` : `Player ${n} needs a range, such as QQ+, AKs.`),
      clash: 'These hands can’t all be dealt at once: every combination shares a card with another player, the board or the dead cards.',
      gridBtn: 'Grid',
      gridBtnLabel: (n) => `Player ${n}: pick a range on the hand grid`,
      gridTitle: (n) => `Player ${n}’s range`,
      gridSum: (n, p) => `${num.format(n)} combos selected, ${p} of all starting hands`,
      gridTop: (x) => `By strength: top ${x}%`,
      gridQuick: { clear: 'Clear', pairs: 'All pairs', aces: 'All suited aces', all: 'All' },
      gridHint: 'Drag to paint several hands at once. Pairs are on the diagonal, suited hands above it, offsuit below. Strength is equity against one random hand.',
      gridCell: (k, on, part) => `${k}${k.length === 2 ? ', pair' : k[2] === 's' ? ', suited' : ', offsuit'}${on ? ', selected' : part ? ', partly selected' : ''}`,
      gridDone: 'Done', close: 'Close',
    };

// "Load example" presets per game: two-character cards, rank then suit; { r } is a range.
const EXAMPLES = {
  holdem: [
    { en: 'AA vs KK', zh: 'AA vs KK', hant: 'AA vs KK', p: ['AsAh', 'KdKc'] },
    { en: 'QQ vs AK', zh: 'QQ vs AK', hant: 'QQ vs AK', p: ['QsQh', 'AdKc'] },
    { en: 'Three-way', zh: '三人底池', hant: '三人底池', p: ['AhKh', '7s7c', 'QdJd'] },
    { en: 'Flush draw on the flop', zh: '翻牌：超对 vs 同花听牌', hant: '翻牌：超對 vs 同花聽牌', p: ['AcAd', 'KhQh'], b: 'Jh7h2s' },
    { en: 'AK vs QQ+', zh: 'AK vs QQ+', hant: 'AK vs QQ+', p: ['AhKh', { r: 'QQ+' }] },
    { en: 'Range vs range', zh: '范围对范围', hant: '範圍對範圍', p: [{ r: 'QQ+, AKs' }, { r: 'JJ-99, AQs' }], b: 'Kh7d2c' },
  ],
  'short-deck': [
    { en: 'AA vs KK', zh: 'AA vs KK', hant: 'AA vs KK', p: ['AsAh', 'KdKc'] },
    { en: 'QQ vs AK', zh: 'QQ vs AK', hant: 'QQ vs AK', p: ['QsQh', 'AdKc'] },
    { en: 'Three-way', zh: '三人底池', hant: '三人底池', p: ['AhKh', '9s9c', 'JdTd'] },
    { en: 'Flush draw on the flop', zh: '翻牌：超对 vs 同花听牌', hant: '翻牌：超對 vs 同花聽牌', p: ['AcAd', 'KhQh'], b: 'Jh7h6s' },
    { en: 'Range vs range', zh: '范围对范围', hant: '範圍對範圍', p: [{ r: 'QQ+, AKs' }, { r: 'JJ-99, AQs' }], b: 'Kh7d6c' },
  ],
  omaha: [
    { en: 'Aces vs a rundown', zh: 'AA 双同花 vs 连张', hant: 'AA 雙同花 vs 連張', p: ['AsAhKdQd', 'JcTc9h8h'] },
    { en: 'AA vs KK', zh: 'AA vs KK', hant: 'AA vs KK', p: ['AsAd7c2h', 'KhKcQsJs'] },
    { en: 'Three-way', zh: '三人底池', hant: '三人底池', p: ['AsAhKdQd', 'JcTc9h8h', 'KsKc7d6d'] },
    { en: 'Set vs wrap on the flop', zh: '翻牌：暗三 vs 多张听顺', hant: '翻牌：暗三 vs 多張聽順', p: ['9s9dKc2h', 'JhTc7s6d'], b: '9h8c2s' },
  ],
};
const parseCards = (text = '') => (text.match(/../g) || []).map((t) => RANK_KEYS.indexOf(t[0].toLowerCase()) * 4 + SUIT_KEYS.indexOf(t[1]));

// ---------- DOM helpers ----------
const $ = (sel) => document.querySelector(sel);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const SVG = 'http://www.w3.org/2000/svg';
function svg(cls, shapes) {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  s.setAttribute('class', cls);
  for (const [tag, attrs] of shapes) {
    const n = document.createElementNS(SVG, tag);
    for (const a in attrs) n.setAttribute(a, attrs[a]);
    s.append(n);
  }
  return s;
}
const SUIT_SHAPES = [
  [ // clubs
    ['circle', { cx: 12, cy: 7, r: 4.8 }], ['circle', { cx: 6.8, cy: 13.6, r: 4.8 }], ['circle', { cx: 17.2, cy: 13.6, r: 4.8 }],
    ['path', { d: 'M9.5 9.5h5V15h-5zM11 13h2c.3 3.8 1.2 6.4 3.6 9H7.4c2.4-2.6 3.3-5.2 3.6-9z' }],
  ],
  [['path', { d: 'M12 1.5 20 12l-8 10.5L4 12z' }]], // diamonds
  [['path', { d: 'M12 21.3C5.6 16.6 2 12.9 2 8.6 2 5.5 4.4 3.2 7.3 3.2c1.9 0 3.6 1 4.7 2.6 1.1-1.6 2.8-2.6 4.7-2.6 2.9 0 5.3 2.3 5.3 5.4 0 4.3-3.6 8-10 12.7z' }]], // hearts
  [['path', { d: 'M12 1.8C9.2 5.6 3 9.2 3 14c0 2.7 2 4.6 4.5 4.6 1.5 0 2.8-.6 3.7-1.7-.3 2.2-1.2 3.8-2.9 5.1h7.4c-1.7-1.3-2.6-2.9-2.9-5.1.9 1.1 2.2 1.7 3.7 1.7 2.5 0 4.5-1.9 4.5-4.6 0-4.8-6.2-8.4-9-12.2z' }]], // spades
];
const icon = (d) => svg('ico', [['path', { d }]]);
const PLUS = 'M12 5v14M5 12h14';
const CROSS = 'M6.5 6.5l11 11M17.5 6.5l-11 11';
const GRID_ICON = [[0, 0], [8, 0], [16, 0], [0, 8], [8, 8], [16, 8], [0, 16], [8, 16], [16, 16]].map(([x, y]) => ['rect', { x: x + 2, y: y + 2, width: 5, height: 5, rx: 1 }]);

function face(c) {
  const f = el('span', 'face ' + ((c & 3) === 1 || (c & 3) === 2 ? 'red' : 'blk'));
  f.setAttribute('aria-hidden', 'true');
  f.append(el('span', 'r', SHOW[c >> 2]), svg('st', SUIT_SHAPES[c & 3]));
  return f;
}

// ---------- state ----------
// A slot key: { g: 'p', i, j } player i card j · { g: 'b', j } board card j · { g: 'd', j } dead card j
// modes[i] is 'cards' or 'range'; ranges[i] is that player's range text (kept when switching back to cards).
// S.game is 'holdem', 'short-deck' or 'omaha'; each player holds HOLE[S.game] cards.
const S = { game: 'holdem', players: [], modes: ['cards', 'cards'], ranges: ['', ''], board: [null, null, null, null, null], dead: [] };
try {
  const g = new URLSearchParams(location.search).get('game');
  if (GAMES.includes(g)) S.game = g;
} catch {}
const hole = () => HOLE[S.game];
const emptyHand = () => Array(hole()).fill(null);
const inDeck = (c) => S.game !== 'short-deck' || c >= 16; // the short deck starts at the sixes
S.players = [emptyHand(), emptyHand()];
let result = null; // last result, matching the current cards
let need = []; // players flagged by validation
let busy = false;
let job = 0;

const keyId = (k) => (k.g === 'p' ? `p${k.i}-${k.j}` : `${k.g}${k.j}`);
const sameKey = (a, b) => !!a && !!b && a.g === b.g && a.j === b.j && (a.g !== 'p' || a.i === b.i);
function get(k) {
  if (k.g === 'p') return S.players[k.i][k.j];
  if (k.g === 'b') return S.board[k.j];
  return S.dead[k.j] ?? null;
}
function put(k, c) {
  if (k.g === 'p') S.players[k.i][k.j] = c;
  else if (k.g === 'b') S.board[k.j] = c;
  else if (c == null) S.dead.splice(k.j, 1);
  else S.dead[k.j] = c;
}
function holder(c) {
  for (let i = 0; i < S.players.length; i++) {
    const j = S.players[i].indexOf(c);
    if (j >= 0) return { g: 'p', i, j };
  }
  let j = S.board.indexOf(c);
  if (j >= 0) return { g: 'b', j };
  j = S.dead.indexOf(c);
  if (j >= 0) return { g: 'd', j };
  return null;
}

// ---------- ranges ----------
// The library also loads on the page (it is preloaded), so a range can be checked as it is typed.
let lib = null;
import('./holdem-core.js').then((m) => {
  lib = m;
  if (S.modes.includes('range')) render();
}, () => {});

const cardText = (c) => RANK_KEYS[c >> 2].toUpperCase() + SUIT_KEYS[c & 3];
const tidyRange = (text) => text.replace(/[，、；]/g, ',').trim();
// { empty } · { n, text } (combos before card removal) · { bad: token, short } · null while the library loads
// short: the token is fine in Hold'em but needs a 2–5, which the short deck doesn't have.
function readRange(text) {
  const t = tidyRange(text);
  if (!t) return { empty: true };
  if (!lib) return null;
  const opts = { game: S.game };
  const reads = (x, o) => {
    try {
      lib.parseRange(x, o);
      return true;
    } catch {
      return false;
    }
  };
  try {
    return { n: lib.parseRange(t, opts).length, text: t };
  } catch {
    const tokens = t.replace(/\s*-\s*/g, '-').split(/[\s,;]+/);
    const bad = tokens.find((tok) => !reads(tok, opts)) || t;
    return { bad, short: S.game === 'short-deck' && reads(bad, { game: 'holdem' }) };
  }
}
function rangeHint(i) {
  const r = readRange(S.ranges[i]);
  if (!r) return { text: '' };
  if (r.empty) return { text: T.rangeEmpty };
  if (r.bad) return { text: r.short ? T.rangeShort(r.bad) : T.rangeBad(r.bad), err: true };
  const left = result && result.combos ? result.combos[i] : r.n;
  return { text: left < r.n ? T.combosLeft(left, r.n) : T.combos(r.n) };
}

// ---------- table ----------
const root = $('#calc');
const elBoard = $('#calc-board');
const elDead = $('#calc-dead');
const elSeats = $('#calc-seats');
const elGo = $('#calc-go');
const elClear = $('#calc-clear');
const elStatus = $('#calc-status');

function slot(k, c, label) {
  const b = el('button', c == null ? 'slot empty' : 'slot');
  b.type = 'button';
  b.dataset.f = keyId(k);
  b.dataset.g = k.g;
  b.dataset.j = k.j;
  if (k.g === 'p') b.dataset.i = k.i;
  const where = T.where(k);
  b.setAttribute('aria-label', c == null ? label || T.empty(where) : T.filled(where, T.card(c)));
  b.append(c == null ? icon(PLUS) : face(c));
  return b;
}
const keyOf = (b) => (b.dataset.g === 'p' ? { g: 'p', i: +b.dataset.i, j: +b.dataset.j } : { g: b.dataset.g, j: +b.dataset.j });

function street(name, idx) {
  const s = el('div', 'street');
  const row = el('div', 'slots');
  for (const j of idx) row.append(slot({ g: 'b', j }, S.board[j]));
  s.append(row, el('span', 'street-name', name));
  return s;
}

function stat(label, value) {
  const s = el('span', 'stat', label + ' ');
  s.append(el('b', null, value == null ? '—' : pct(value)));
  return s;
}

function seat(i, r, best, animate) {
  const d = el('div', 'seat' + (S.modes[i] === 'range' ? ' is-range' : '') + (r && r.equity >= best - 1e-12 ? ' is-best' : '') + (need.includes(i) ? ' need' : ''));
  d.setAttribute('role', 'group');
  d.setAttribute('aria-label', T.player(i + 1));
  const head = el('div', 'seat-head');
  const isRange = S.modes[i] === 'range';
  const mode = el('button', 'seat-mode', T.mode);
  mode.type = 'button';
  mode.dataset.f = 'm' + i;
  mode.dataset.mode = i;
  mode.setAttribute('aria-pressed', isRange ? 'true' : 'false');
  mode.setAttribute('aria-label', T.modeLabel(i + 1));
  head.append(el('span', 'seat-name', T.player(i + 1)));
  if (S.game !== 'omaha') head.append(mode); // ranges describe two-card hands
  if (S.players.length > MIN_PLAYERS) {
    const x = el('button', 'seat-x');
    x.type = 'button';
    x.dataset.f = 'x' + i;
    x.dataset.rm = i;
    x.setAttribute('aria-label', T.removePlayer(i + 1));
    x.append(icon(CROSS));
    head.append(x);
  }
  const body = el('div', 'seat-body');
  let hand;
  if (isRange) {
    hand = el('div', 'seat-range');
    const input = el('input', 'range-in');
    input.type = 'text';
    input.value = S.ranges[i];
    input.placeholder = T.rangePh;
    input.dataset.f = 'r' + i;
    input.dataset.ri = i;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('enterkeyhint', 'go');
    input.setAttribute('aria-label', T.rangeLabel(i + 1));
    const h = rangeHint(i);
    const hint = el('p', 'range-hint' + (h.err ? ' err' : ''), h.text);
    hint.id = 'rh' + i;
    input.setAttribute('aria-describedby', hint.id);
    if (h.err) input.setAttribute('aria-invalid', 'true');
    const g = el('button', 'range-grid');
    g.type = 'button';
    g.dataset.f = 'g' + i;
    g.dataset.grid = i;
    g.setAttribute('aria-label', T.gridBtnLabel(i + 1));
    g.append(svg('ico', GRID_ICON), el('span', null, T.gridBtn));
    const row = el('div', 'range-row');
    row.append(input, g);
    hand.append(row, hint);
  } else {
    hand = el('div', 'seat-cards');
    for (let j = 0; j < hole(); j++) hand.append(slot({ g: 'p', i, j }, S.players[i][j]));
  }
  const eq = el('div', 'seat-eq');
  eq.append(el('span', r ? 'eq-num' : 'eq-num none', r ? pct(r.equity) : '—'), el('span', 'eq-label', T.equity));
  body.append(hand, eq);
  const meter = el('div', 'meter');
  meter.setAttribute('aria-hidden', 'true');
  const w = el('i', 'mw');
  const t = el('i', 'mt');
  meter.append(w, t);
  if (r) {
    const fill = () => {
      w.style.width = pct(r.win);
      t.style.width = pct(r.equity - r.win);
    };
    if (animate) requestAnimationFrame(() => requestAnimationFrame(fill));
    else fill();
  }
  const wt = el('div', 'wt');
  wt.append(stat(T.win, r && r.win), stat(T.tie, r && r.tie));
  d.append(head, body, meter, wt);
  return d;
}

function render(animate = false) {
  const active = document.activeElement;
  const focusId = active && root.contains(active) ? active.dataset.f : null;
  const caret = focusId && active.matches('input') ? [active.selectionStart, active.selectionEnd] : null;

  elBoard.replaceChildren(street(T.flop, [0, 1, 2]), street(T.turn, [3]), street(T.river, [4]));

  const dead = S.dead.map((c, j) => slot({ g: 'd', j }, c));
  if (S.dead.length < MAX_DEAD) dead.push(slot({ g: 'd', j: S.dead.length }, null, T.addDead));
  elDead.replaceChildren(...dead);

  const best = result ? Math.max(...result.players.map((p) => p.equity)) : 0;
  const seats = S.players.map((_, i) => seat(i, result && result.players[i], best, animate));
  if (S.players.length < MAX_PLAYERS) {
    const add = el('button', 'seat-add');
    add.type = 'button';
    add.dataset.f = 'add';
    add.append(icon(PLUS), document.createTextNode(T.addPlayer));
    seats.push(add);
  }
  elSeats.replaceChildren(...seats);

  if (focusId) focusId === 'add' && !$('[data-f="add"]') ? elGo.focus() : focusF(focusId);
  if (caret && document.activeElement && document.activeElement.matches('input')) document.activeElement.setSelectionRange(caret[0], caret[1]);
}

function focusF(id) {
  const t = id && root.querySelector(`[data-f="${id}"]`);
  if (t) t.focus();
  return !!t;
}

function status(text, kind) {
  elStatus.className = 'calc-status' + (kind ? ' ' + kind : '');
  elStatus.textContent = text;
}

function setBusy(on) {
  busy = on;
  elGo.setAttribute('aria-disabled', on ? 'true' : 'false');
  elGo.classList.toggle('is-busy', on);
  elGo.replaceChildren();
  if (on) elGo.append(el('span', 'spin'));
  elGo.append(document.createTextNode(on ? T.busy : T.calc));
  elSeats.classList.toggle('busy', on);
  elSeats.setAttribute('aria-busy', on ? 'true' : 'false');
  if (on) status(T.working);
}

// Any change to the cards or players: old numbers no longer apply.
function changed() {
  result = null;
  need = [];
  if (busy) {
    job++;
    setBusy(false);
  }
  status(T.idle());
  render();
}

// ---------- worker ----------
let worker = null;
let workerFailed = false;
let seq = 0;
const waiting = new Map();

async function runHere(task) {
  const lib = await import('./holdem-core.js');
  const start = performance.now();
  const options = { game: task.game, board: task.board, dead: task.dead };
  const r = task.ranges ? lib.calculateRangeEquity(task.ranges, options) : lib.calculateEquity(task.hands, options);
  return { ok: true, result: r, ms: performance.now() - start };
}

function getWorker() {
  if (worker || workerFailed || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  } catch {
    workerFailed = true;
    return null;
  }
  worker.onmessage = (e) => {
    const w = waiting.get(e.data.id);
    if (!w) return;
    waiting.delete(e.data.id);
    if (e.data.ok) w.resolve(e.data);
    else w.reject(e.data);
  };
  // The worker could not start (very old browser, blocked file): finish the work on the page instead.
  worker.onerror = (e) => {
    e.preventDefault();
    workerFailed = true;
    worker.terminate();
    worker = null;
    for (const [id, w] of waiting) {
      waiting.delete(id);
      runHere(w.task).then(w.resolve, w.reject);
    }
  };
  return worker;
}

function run(task) {
  const w = getWorker();
  if (!w) return runHere(task);
  return new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject, task });
    w.postMessage({ id, ...task });
  });
}

// ---------- actions ----------
function calculate() {
  if (busy) return;
  const cardsMissing = S.players.map((p, i) => (S.modes[i] === 'cards' && p.includes(null) ? i : -1)).filter((i) => i >= 0);
  const ranges = S.ranges.map((t, i) => (S.modes[i] === 'range' ? readRange(t) : null));
  const rangeBad = ranges.map((r, i) => (r && (r.empty || r.bad) ? i : -1)).filter((i) => i >= 0);
  need = [...cardsMissing, ...rangeBad].sort((a, b) => a - b);
  if (need.length) {
    result = null;
    render();
    if (cardsMissing.length) status(T.needCards(cardsMissing.map((i) => i + 1)), 'err');
    else {
      const r = ranges[rangeBad[0]];
      status(r.short ? T.needRangeShort(rangeBad[0] + 1, r.bad) : T.needRange(rangeBad[0] + 1, r.bad), 'err');
    }
    return;
  }
  const board = S.board.filter((c) => c != null);
  if (board.length === 1 || board.length === 2) {
    status(T.boardCount(board.length), 'err');
    return;
  }
  const useRanges = S.modes.includes('range');
  const task = useRanges
    ? { game: S.game, ranges: S.players.map((p, i) => (S.modes[i] === 'range' ? tidyRange(S.ranges[i]) : [p.slice()])), board, dead: S.dead.slice() }
    : { game: S.game, hands: S.players.map((p) => p.slice()), board, dead: S.dead.slice() };
  const id = ++job;
  setBusy(true);
  run(task)
    .then((res) => {
      if (id !== job) return;
      setBusy(false);
      result = res.result;
      render(true);
      const r = res.result;
      const n = num.format(r.runouts);
      const text = useRanges
        ? r.exact ? T.exactR(n) : T.mcR(n)
        : r.exact ? (r.runouts === 1 ? T.complete : T.exact(n)) : T.mc(n);
      const [before, after = ''] = text.split('{t}');
      elStatus.className = 'calc-status ok';
      elStatus.replaceChildren(el('span', 'tag', r.exact ? T.exactTag : T.mcTag), document.createTextNode(' ' + before));
      if (text.includes('{t}')) elStatus.append(el('span', 'nobr', T.secs(res.ms)), document.createTextNode(after)); // keep "0.08 s" on one line
      // Credit the engine at the end of the line: "… 0.09 s · computed by holdem-core" (the closing full stop gives way to it).
      const last = elStatus.lastChild;
      if (last && last.nodeType === 3) last.textContent = last.textContent.replace(/[。.]\s*$/, '');
      const lib = el('a', '', 'holdem-core');
      lib.href = '#holdem-core';
      elStatus.append(document.createTextNode(' · ' + T.by[0]), lib, document.createTextNode(T.by[1]));
    })
    .catch((err) => {
      if (id !== job) return;
      setBusy(false);
      status(err && err.code === 'INVALID_RANGE' ? T.clash : T.failed, 'err');
    });
}

function clearAll() {
  S.players = S.players.map(emptyHand);
  S.ranges = S.ranges.map(() => '');
  S.board = [null, null, null, null, null];
  S.dead = [];
  changed();
}

function addPlayer() {
  if (S.players.length >= MAX_PLAYERS) return;
  S.players.push(emptyHand());
  S.modes.push('cards');
  S.ranges.push('');
  changed();
  focusF(`p${S.players.length - 1}-0`);
}

function removePlayer(i) {
  if (S.players.length <= MIN_PLAYERS) return;
  S.players.splice(i, 1);
  S.modes.splice(i, 1);
  S.ranges.splice(i, 1);
  changed();
  if (!focusF('x' + Math.min(i, S.players.length - 1))) focusF('add');
}

// Cards → range keeps the chosen hand as an exact range ("AsKs"); range → cards starts with empty cards.
function toggleMode(i) {
  if (S.modes[i] === 'cards') {
    const [a, b] = S.players[i];
    if (a != null && b != null) S.ranges[i] = cardText(a) + cardText(b);
    S.players[i] = emptyHand();
    S.modes[i] = 'range';
    changed();
    focusF('r' + i);
  } else {
    S.modes[i] = 'cards';
    changed();
    focusF('m' + i);
  }
}

// Typing in a range box: the hint follows each keystroke; old results are cleared on the first one.
function rangeInput(input) {
  const i = +input.dataset.ri;
  S.ranges[i] = input.value;
  if (result || need.length || busy) return changed();
  const h = rangeHint(i);
  const hint = $('#rh' + i);
  hint.textContent = h.text;
  hint.classList.toggle('err', !!h.err);
  if (h.err) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function loadExample(n) {
  const ex = EXAMPLES[S.game][n];
  if (!ex) return;
  S.players = ex.p.map((h) => (typeof h === 'string' ? parseCards(h) : emptyHand()));
  S.modes = ex.p.map((h) => (typeof h === 'string' ? 'cards' : 'range'));
  S.ranges = ex.p.map((h) => (typeof h === 'string' ? '' : h.r));
  S.board = [null, null, null, null, null];
  parseCards(ex.b).forEach((c, j) => (S.board[j] = c));
  S.dead = [];
  changed();
  calculate();
}

// ---------- card picker ----------
const dlg = $('#picker');
const elTitle = $('#picker-title');
const elSub = $('#picker-sub');
const elMini = $('#picker-mini');
const elDeck = $('#picker-deck');
const elNote = $('#picker-note');
const elRemove = $('#picker-remove');
let target = null;
let lastTarget = null;
let typedRank = -1;

const deckButtons = [];
const deckOrder = [];
for (const s of SUIT_ROWS) {
  const row = el('div', 'suit');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', T.suitRow(s));
  for (let r = 12; r >= 0; r--) {
    const c = r * 4 + s;
    const b = el('button', 'dk');
    b.type = 'button';
    b.tabIndex = -1;
    b.dataset.c = c;
    b.append(face(c));
    row.append(b);
    deckButtons[c] = b;
    deckOrder.push(b);
  }
  elDeck.append(row);
}

function syncPicker() {
  elTitle.textContent = T.title(target);
  elSub.textContent = T.sub(target);
  elNote.textContent = '';
  typedRank = -1;
  let group;
  if (target.g === 'p') group = S.players[target.i].map((c, j) => [{ g: 'p', i: target.i, j }, c]);
  else if (target.g === 'b') group = S.board.map((c, j) => [{ g: 'b', j }, c]);
  else group = [[target, get(target)]];
  elMini.replaceChildren(
    ...group.map(([k, c]) => {
      const m = el('span', 'mini' + (c == null ? ' empty' : '') + (sameKey(k, target) ? ' on' : ''));
      if (c != null) m.append(face(c));
      return m;
    }),
  );
  for (let c = 0; c < 52; c++) {
    const h = holder(c);
    const mine = sameKey(h, target);
    const b = deckButtons[c];
    b.hidden = !inDeck(c);
    b.classList.toggle('cur', mine);
    b.setAttribute('aria-disabled', h && !mine ? 'true' : 'false');
    b.setAttribute('aria-label', T.card(c) + (mine ? `, ${T.selected}` : h ? `, ${T.held(h)}` : ''));
  }
  elRemove.hidden = get(target) == null;
}

const shown = () => deckOrder.filter((b) => !b.hidden);
function focusCard(b) {
  if (!b) return;
  for (const x of deckOrder) x.tabIndex = -1;
  b.tabIndex = 0;
  b.focus();
}

function openPicker(k) {
  if (busy) return;
  if (k.g === 'b' && S.board[k.j] == null) k = { g: 'b', j: S.board.indexOf(null) };
  if (k.g === 'd' && k.j > S.dead.length) k = { g: 'd', j: S.dead.length };
  target = k;
  lastTarget = k;
  syncPicker();
  if (!dlg.open) dlg.showModal();
  const cur = get(k);
  focusCard(cur != null ? deckButtons[cur] : shown().find((b) => b.getAttribute('aria-disabled') !== 'true'));
}

// After a pick: the next empty seat card, or the rest of the flop; otherwise close.
function nextTarget(k) {
  if (k.g === 'p') {
    const n = S.players.length;
    for (let s = 0; s < n; s++) {
      const i = (k.i + s) % n;
      if (S.modes[i] !== 'cards') continue; // a range seat has no cards to pick
      const j = S.players[i].indexOf(null);
      if (j >= 0) return { g: 'p', i, j };
    }
    return null;
  }
  if (k.g === 'b' && k.j < 3) {
    const j = S.board.slice(0, 3).indexOf(null);
    if (j >= 0) return { g: 'b', j };
  }
  return null;
}

function pick(c) {
  if (!target) return;
  const h = holder(c);
  if (h && !sameKey(h, target)) {
    elNote.textContent = T.taken(T.card(c), T.held(h));
    return;
  }
  put(target, c);
  changed();
  const next = nextTarget(target);
  if (next) {
    target = next;
    lastTarget = next;
    syncPicker();
  } else {
    dlg.close();
  }
}

function neighbour(b, dir) {
  // Up/down by geometry, so it follows the layout at every screen width.
  const r = b.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  let best = null;
  let bestScore = Infinity;
  for (const x of shown()) {
    const q = x.getBoundingClientRect();
    const dy = dir > 0 ? q.top - r.bottom : r.top - q.bottom;
    if (dy < -1) continue;
    const score = dy * 1000 + Math.abs(q.left + q.width / 2 - cx);
    if (score < bestScore) {
      bestScore = score;
      best = x;
    }
  }
  return best;
}

elDeck.addEventListener('click', (e) => {
  const b = e.target.closest('.dk');
  if (b) pick(+b.dataset.c);
});
elDeck.addEventListener('keydown', (e) => {
  const b = e.target.closest('.dk');
  if (!b) return;
  const order = shown();
  const i = order.indexOf(b);
  let n = null;
  if (e.key === 'ArrowRight') n = order[Math.min(order.length - 1, i + 1)];
  else if (e.key === 'ArrowLeft') n = order[Math.max(0, i - 1)];
  else if (e.key === 'ArrowDown') n = neighbour(b, 1);
  else if (e.key === 'ArrowUp') n = neighbour(b, -1);
  else if (e.key === 'Home') n = order[0];
  else if (e.key === 'End') n = order[order.length - 1];
  else return;
  e.preventDefault();
  focusCard(n || b);
});
// Type a card: rank then suit, e.g. "a" then "s".
dlg.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  const k = e.key.toLowerCase();
  const r = k === '1' ? 8 : RANK_KEYS.indexOf(k);
  if (r >= 0) {
    typedRank = r;
    return;
  }
  const s = SUIT_KEYS.indexOf(k);
  if (s >= 0 && typedRank >= 0) {
    e.preventDefault();
    const c = typedRank * 4 + s;
    typedRank = -1;
    if (!inDeck(c)) return;
    focusCard(deckButtons[c]);
    pick(c);
  }
});
dlg.addEventListener('click', (e) => {
  if (e.target !== dlg) return;
  const r = dlg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
});
dlg.addEventListener('close', () => {
  if (dlg.open) return; // the picker was reopened before this (asynchronous) event arrived
  target = null;
  if (lastTarget && !focusF(keyId(lastTarget)) && lastTarget.g === 'd') focusF(`d${S.dead.length}`);
});
$('#picker-x').addEventListener('click', () => dlg.close());
$('#picker-done').addEventListener('click', () => dlg.close());
elRemove.addEventListener('click', () => {
  if (!target) return;
  put(target, null);
  changed();
  dlg.close();
});

// ---------- range grid ----------
// A 13 x 13 hand grid (9 x 9 in the short deck): pairs on the diagonal, suited hands above it, offsuit below.
// The grid and the range box stay in step: picking cells writes standard notation ("QQ+, ATs+, KQo"),
// and the grid reads whatever is typed (an exact hand such as "AsKs" shows as a partly selected cell).
const gRanks = () => (S.game === 'short-deck' ? 'AKQJT9876' : 'AKQJT98765432');
const FULL = (k) => (k.length === 2 ? 6 : k[2] === 's' ? 4 : 12);
const gdlg = el('dialog', 'picker rgrid');
gdlg.id = 'rgrid';
gdlg.setAttribute('aria-labelledby', 'rgrid-title');
const gIn = el('div', 'picker-in');
const gHead = el('div', 'picker-head');
const gTitles = el('div', 'picker-titles');
const gTitle = el('h2');
gTitle.id = 'rgrid-title';
const gSum = el('p');
gSum.setAttribute('role', 'status');
gTitles.append(gTitle, gSum);
const gX = el('button', 'picker-x');
gX.type = 'button';
gX.setAttribute('aria-label', T.close);
gX.append(icon(CROSS));
gHead.append(gTitles, gX);
const gTools = el('div', 'rg-tools');
const gTopLabel = el('label', 'rg-top');
const gTopText = el('span');
const gTop = el('input');
gTop.type = 'range';
gTop.min = '0';
gTop.max = '100';
gTop.step = '1';
gTopLabel.append(gTopText, gTop);
const gQuick = el('div', 'rg-quick');
for (const q of ['clear', 'pairs', 'aces', 'all']) {
  const b = el('button', 'chip', T.gridQuick[q]);
  b.type = 'button';
  b.dataset.q = q;
  gQuick.append(b);
}
gTools.append(gTopLabel, gQuick);
const gGrid = el('div', 'rg');
gGrid.setAttribute('role', 'group');
const gFoot = el('div', 'picker-foot');
const gHint = el('p', 'rg-hint', T.gridHint);
const gDone = el('button', 'btn gold', T.gridDone);
gDone.type = 'button';
gFoot.append(gHint, gDone);
gIn.append(gHead, gTools, gGrid, gFoot);
gdlg.append(gIn);
document.body.append(gdlg);

let gi = -1; // the player whose range is open
let gDirty = false;
const gSel = new Set(); // fully selected classes
const gPart = new Map(); // class -> exact combos, when only some of a class is in the range
const gCells = new Map(); // class -> button

function gClasses() {
  const R = gRanks();
  const out = [];
  for (let i = 0; i < R.length; i++)
    for (let j = 0; j < R.length; j++) out.push(i === j ? R[i] + R[i] : i < j ? R[i] + R[j] + 's' : R[j] + R[i] + 'o');
  return out;
}

function gRead(text) {
  gSel.clear();
  gPart.clear();
  const t = tidyRange(text);
  if (!t || !lib) return;
  let combos;
  try {
    combos = lib.parseRange(t, { game: S.game });
  } catch {
    return; // unreadable text: start from an empty grid; the box keeps what was typed until a cell is picked
  }
  for (const c of combos) {
    const k = lib.comboClass(c);
    if (!gPart.has(k)) gPart.set(k, []);
    gPart.get(k).push(c);
  }
  for (const [k, cs] of gPart) if (cs.length >= FULL(k)) {
    gSel.add(k);
    gPart.delete(k);
  }
}

// Runs of neighbouring ranks become "QQ+", "JJ-99", "ATs+", "KTs-K8s"; anything partial is written card by card.
function gWrite() {
  const R = gRanks();
  const n = R.length;
  if (gSel.size === n * n && !gPart.size) return 'random';
  const out = [];
  const runs = (idx, has) => {
    const rs = [];
    let start = -1;
    for (let p = 0; p <= idx.length; p++) {
      const on = p < idx.length && has(idx[p]);
      if (on && start < 0) start = p;
      if (!on && start >= 0) {
        rs.push([idx[start], idx[p - 1]]);
        start = -1;
      }
    }
    return rs;
  };
  const all = [...Array(n).keys()];
  for (const [a, b] of runs(all, (x) => gSel.has(R[x] + R[x]))) {
    const pa = R[a] + R[a];
    const pb = R[b] + R[b];
    out.push(a === b ? pa : a === 0 ? pb + '+' : `${pa}-${pb}`);
  }
  for (const t of ['s', 'o'])
    for (let h = 0; h < n - 1; h++) {
      const lows = all.slice(h + 1);
      for (const [a, b] of runs(lows, (x) => gSel.has(R[h] + R[x] + t))) {
        const ka = R[h] + R[a] + t;
        const kb = R[h] + R[b] + t;
        out.push(a === b ? ka : a === h + 1 ? kb + '+' : `${ka}-${kb}`);
      }
    }
  for (const cs of gPart.values()) for (const c of cs) out.push(cardText(c[0]) + cardText(c[1]));
  return out.join(', ');
}

const gCount = () => [...gSel].reduce((s, k) => s + FULL(k), 0) + [...gPart.values()].reduce((s, cs) => s + cs.length, 0);
const gTotal = () => (S.game === 'short-deck' ? 630 : 1326);

function gPaintCell(k) {
  const b = gCells.get(k);
  if (!b) return;
  const on = gSel.has(k);
  const part = !on && gPart.has(k);
  b.classList.toggle('on', on);
  b.classList.toggle('part', part);
  b.setAttribute('aria-pressed', on ? 'true' : part ? 'mixed' : 'false');
  b.setAttribute('aria-label', T.gridCell(k, on, part));
}

function gSync(fromSlider) {
  const n = gCount();
  const share = n / gTotal();
  gSum.textContent = T.gridSum(n, (share * 100).toFixed(1) + '%');
  if (!fromSlider) gTop.value = String(Math.round(share * 100));
  gTopText.textContent = T.gridTop(gTop.value);
}

function gChanged(fromSlider) {
  gDirty = true;
  S.ranges[gi] = gWrite();
  gSync(fromSlider);
}

function gSet(k, on) {
  if (gSel.has(k) === on && !gPart.has(k)) return;
  gPart.delete(k);
  if (on) gSel.add(k);
  else gSel.delete(k);
  gPaintCell(k);
  gChanged();
}

function gBuild() {
  const R = gRanks();
  gGrid.style.setProperty('--n', R.length);
  gGrid.dataset.game = S.game;
  gCells.clear();
  const cells = gClasses().map((k, idx) => {
    const b = el('button', 'rc ' + (k.length === 2 ? 'rc-pair' : k[2] === 's' ? 'rc-suit' : 'rc-off'), k.length === 2 ? k : k.slice(0, 2) + k[2]);
    b.type = 'button';
    b.tabIndex = idx === 0 ? 0 : -1;
    b.dataset.k = k;
    gCells.set(k, b);
    return b;
  });
  gGrid.replaceChildren(...cells);
  for (const k of gCells.keys()) gPaintCell(k);
}

async function openGrid(i) {
  if (busy) return;
  if (!lib) lib = await import('./holdem-core.js');
  gi = i;
  gDirty = false;
  gTitle.textContent = T.gridTitle(i + 1);
  gRead(S.ranges[i]);
  gBuild();
  gSync();
  gdlg.dataset.game = S.game;
  if (!gdlg.open) gdlg.showModal();
  const first = gCells.values().next().value;
  if (first) first.focus();
}

// Painting: press on a cell, drag across others; the first cell decides whether this stroke selects or clears.
let gPaint = null;
gGrid.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.rc');
  if (!b || e.button > 0) return;
  e.preventDefault();
  gPaint = !gSel.has(b.dataset.k);
  gSet(b.dataset.k, gPaint);
  b.focus({ preventScroll: true });
  try {
    gGrid.setPointerCapture(e.pointerId);
  } catch {}
});
gGrid.addEventListener('pointermove', (e) => {
  if (gPaint == null) return;
  const t = document.elementFromPoint(e.clientX, e.clientY);
  const b = t && t.closest && t.closest('.rc');
  if (b && gGrid.contains(b)) gSet(b.dataset.k, gPaint);
});
const gStop = () => (gPaint = null);
gGrid.addEventListener('pointerup', gStop);
gGrid.addEventListener('pointercancel', gStop);
gGrid.addEventListener('lostpointercapture', gStop);
gGrid.addEventListener('click', (e) => {
  if (e.detail !== 0) return; // pointer clicks were handled on pointerdown; this is the keyboard
  const b = e.target.closest('.rc');
  if (b) gSet(b.dataset.k, !gSel.has(b.dataset.k));
});
gGrid.addEventListener('keydown', (e) => {
  const b = e.target.closest('.rc');
  if (!b) return;
  const n = gRanks().length;
  const cells = [...gCells.values()];
  const at = cells.indexOf(b);
  const r = Math.floor(at / n);
  const c = at % n;
  let to = -1;
  if (e.key === 'ArrowRight') to = r * n + Math.min(n - 1, c + 1);
  else if (e.key === 'ArrowLeft') to = r * n + Math.max(0, c - 1);
  else if (e.key === 'ArrowDown') to = Math.min(n - 1, r + 1) * n + c;
  else if (e.key === 'ArrowUp') to = Math.max(0, r - 1) * n + c;
  else return;
  e.preventDefault();
  b.tabIndex = -1;
  cells[to].tabIndex = 0;
  cells[to].focus();
});

gTop.addEventListener('input', () => {
  const want = (+gTop.value / 100) * gTotal();
  gSel.clear();
  gPart.clear();
  let n = 0;
  for (const k of HAND_ORDER[S.game].split(' ')) {
    if (n >= want - 1e-9) break;
    gSel.add(k);
    n += FULL(k);
  }
  for (const k of gCells.keys()) gPaintCell(k);
  gChanged(true);
});

gQuick.addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]');
  if (!q) return;
  const R = gRanks();
  const ks = gClasses();
  let pick;
  if (q.dataset.q === 'pairs') pick = ks.filter((k) => k.length === 2);
  else if (q.dataset.q === 'aces') pick = ks.filter((k) => k[0] === R[0] && k[2] === 's');
  else if (q.dataset.q === 'all') pick = ks;
  if (q.dataset.q === 'clear') {
    gSel.clear();
    gPart.clear();
  } else {
    const on = !pick.every((k) => gSel.has(k)); // pressing it again clears that group
    for (const k of pick) {
      gPart.delete(k);
      if (on) gSel.add(k);
      else gSel.delete(k);
    }
  }
  for (const k of gCells.keys()) gPaintCell(k);
  gChanged();
});

gdlg.addEventListener('click', (e) => {
  if (e.target !== gdlg) return;
  const r = gdlg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) gdlg.close();
});
gdlg.addEventListener('close', () => {
  if (gdlg.open) return;
  const i = gi;
  gi = -1;
  if (gDirty) changed();
  focusF('g' + i);
});
gX.addEventListener('click', () => gdlg.close());
gDone.addEventListener('click', () => gdlg.close());

// ---------- game ----------
const elGames = document.querySelectorAll('input[name="game"]');
const elH1 = $('#calc-h1');
const elGameNote = $('#calc-note');
const elEx = $('#calc-ex');

// Everything on the page that depends on the game, apart from the table itself.
function syncGame() {
  root.dataset.game = S.game;
  dlg.dataset.game = S.game;
  for (const r of elGames) r.checked = r.value === S.game;
  if (elH1) elH1.textContent = T.h1[S.game];
  if (elGameNote) {
    elGameNote.textContent = T.note[S.game];
    elGameNote.hidden = !T.note[S.game];
  }
  if (elEx) {
    elEx.querySelectorAll('.chip').forEach((b) => b.remove());
    EXAMPLES[S.game].forEach((ex, n) => {
      const b = el('button', 'chip', HANT ? ex.hant : ZH ? ex.zh : ex.en);
      b.type = 'button';
      b.dataset.ex = n;
      elEx.append(b);
    });
  }
  // Links to this page in the other language keep the game.
  const q = S.game === 'holdem' ? '' : '?game=' + S.game;
  document.querySelectorAll('a[href$="poker-odds-calculator/"], a[href*="poker-odds-calculator/?game="]').forEach((a) => {
    a.setAttribute('href', a.getAttribute('href').split('?')[0] + q);
  });
  try {
    const u = new URL(location.href);
    if (q) u.searchParams.set('game', S.game);
    else u.searchParams.delete('game');
    if (u.href !== location.href) history.replaceState(history.state, '', u);
  } catch {}
}

// Switching games keeps what still fits: the first cards of each hand, and every card except 2–5 in the short deck.
function setGame(g) {
  if (!GAMES.includes(g) || g === S.game || busy) return syncGame();
  S.game = g;
  let dropped = false;
  const keep = (c) => {
    if (c == null || inDeck(c)) return c ?? null;
    dropped = true;
    return null;
  };
  S.players = S.players.map((p) => Array.from({ length: hole() }, (_, j) => keep(p[j])));
  S.board = S.board.map(keep);
  S.dead = S.dead.filter((c) => keep(c) != null);
  if (g === 'omaha') S.modes = S.modes.map(() => 'cards');
  syncGame();
  changed();
  if (dropped) status(T.dropped);
}

for (const r of elGames) r.addEventListener('change', () => r.checked && setGame(r.value));

// ---------- wire up ----------
root.addEventListener('click', (e) => {
  const s = e.target.closest('.slot');
  if (s) return openPicker(keyOf(s));
  const x = e.target.closest('.seat-x');
  if (x) return removePlayer(+x.dataset.rm);
  const m = e.target.closest('.seat-mode');
  if (m) return toggleMode(+m.dataset.mode);
  const gb = e.target.closest('.range-grid');
  if (gb) return openGrid(+gb.dataset.grid);
  if (e.target.closest('.seat-add')) return addPlayer();
  const ex = e.target.closest('[data-ex]');
  if (ex) return loadExample(+ex.dataset.ex);
});
root.addEventListener('input', (e) => {
  if (e.target.matches('.range-in') && !e.isComposing) rangeInput(e.target);
});
root.addEventListener('compositionend', (e) => {
  if (e.target.matches('.range-in')) rangeInput(e.target);
});
root.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.range-in') && !e.isComposing) {
    e.preventDefault();
    calculate();
    return;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && e.target.matches('.slot:not(.empty)')) {
    e.preventDefault();
    const k = keyOf(e.target);
    put(k, null);
    changed();
    focusF(keyId(k)) || focusF(`d${S.dead.length}`);
  }
});
elGo.addEventListener('click', calculate);
elClear.addEventListener('click', clearAll);

// ---------- install as an app ----------
// The service worker (sw.js next to this page) keeps the page and its files for offline use.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(location.pathname.replace(/[^/]*$/, '') + 'sw.js').catch(() => {});
}
const elInstall = $('#calc-install');
const elInstallBtn = $('#calc-install-btn');
const elInstallText = $('#calc-install-text');
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installPrompt = null;
if (elInstall && !installed()) {
  // Chrome, Edge, Samsung Internet: the browser says when the page can be installed.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    elInstallBtn.hidden = false;
    elInstall.hidden = false;
  });
  // iPhone / iPad have no install prompt: show the Add to Home Screen steps instead.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    elInstallText.textContent = T.ios;
    elInstall.hidden = false;
  }
  elInstallBtn.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice.catch(() => null);
    installPrompt = null;
    elInstallBtn.hidden = true;
    if (choice && choice.outcome === 'accepted') elInstall.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    elInstall.hidden = true;
  });
}

// A link can open the calculator with hands already in: ?hands=AsKs,QhQd (2 to 9 players), optionally &board=7d2c9h.
// Anything that does not make a valid deal for the current game is ignored. The parameters are then removed from the
// address, so later edits do not leave a link to the old hands.
function loadFromUrl() {
  let u;
  try {
    u = new URL(location.href);
  } catch {
    return false;
  }
  const hands = u.searchParams.get('hands');
  if (!hands) return false;
  const board = u.searchParams.get('board') || '';
  u.searchParams.delete('hands');
  u.searchParams.delete('board');
  try {
    history.replaceState(history.state, '', u);
  } catch {}
  const valid = (t) => /^([2-9tjqkaTJQKA][cdhs])+$/.test(t);
  const parts = hands.split(',').map((t) => t.trim());
  if (parts.length < 2 || parts.length > MAX_PLAYERS || !parts.every(valid) || (board && !valid(board))) return false;
  const players = parts.map((t) => parseCards(t));
  const cards = parseCards(board);
  const all = [...players.flat(), ...cards];
  if (players.some((p) => p.length !== hole()) || cards.length > 5 || cards.length === 1 || cards.length === 2) return false;
  if (new Set(all).size !== all.length || !all.every(inDeck)) return false;
  S.players = players;
  S.modes = players.map(() => 'cards');
  S.ranges = players.map(() => '');
  S.board = [null, null, null, null, null];
  cards.forEach((c, j) => (S.board[j] = c));
  S.dead = [];
  return true;
}

root.classList.add('ready');
const fromUrl = loadFromUrl();
syncGame();
status(T.idle());
render();
getWorker(); // start loading the worker now, so the first calculation is quick
if (fromUrl) calculate();
