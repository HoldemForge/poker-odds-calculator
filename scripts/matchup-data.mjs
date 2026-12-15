// Writes data/matchups.json: exact heads-up all-in numbers for the common preflop matchups on /preflop-odds/.
// Usage: node scripts/matchup-data.mjs   (a few minutes; uses one worker per CPU core)
//
// For each matchup every pair of combos is grouped by suit pattern (suits only matter through which cards share one),
// and each pattern is dealt out completely with holdem-core's scoreHand: all 17,296 flops, then every turn and river
// (1,712,304 boards, each visited the same number of times). Per pattern it records the preflop result, and on how many
// flops and turns each hand is ahead (more than half the pot in equity from there). The preflop numbers are checked
// against calculateEquity, which enumerates the same boards independently.
import { writeFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { calculateEquity, parseCards, scoreHand } from 'holdem-core';

const SUITS = 'shdc';

// slug, the two hands as people search them, and the kind of matchup
export const MATCHUPS = [
  ['aa-vs-kk', 'AA', 'KK', 'pairs'],
  ['aa-vs-qq', 'AA', 'QQ', 'pairs'],
  ['kk-vs-qq', 'KK', 'QQ', 'pairs'],
  ['qq-vs-jj', 'QQ', 'JJ', 'pairs'],
  ['ak-vs-qq', 'AK', 'QQ', 'race'],
  ['ak-vs-jj', 'AK', 'JJ', 'race'],
  ['ak-vs-tt', 'AK', 'TT', 'race'],
  ['ak-vs-22', 'AK', '22', 'race'],
  ['aq-vs-jj', 'AQ', 'JJ', 'race'],
  ['kq-vs-jj', 'KQ', 'JJ', 'race'],
  ['aa-vs-ak', 'AA', 'AK', 'shared'],
  ['ak-vs-kk', 'AK', 'KK', 'shared'],
  ['aq-vs-qq', 'AQ', 'QQ', 'shared'],
  ['aq-vs-kk', 'AQ', 'KK', 'overcard'],
  ['aj-vs-kk', 'AJ', 'KK', 'overcard'],
  ['ak-vs-aq', 'AK', 'AQ', 'kicker'],
  ['ak-vs-aj', 'AK', 'AJ', 'kicker'],
  ['ak-vs-kq', 'AK', 'KQ', 'kicker'],
  ['aq-vs-aj', 'AQ', 'AJ', 'kicker'],
];

function combos(h) {
  const out = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      if (h[0] === h[1] ? j <= i : false) continue;
      out.push(h[0] + SUITS[i] + h[1] + SUITS[j]);
    }
  return out;
}
// Canonical suit pattern: two deals that differ only by renaming suits (and by the order of a pair's two cards)
// have the same numbers, so they share a key. Try all 24 renamings and keep the smallest spelling.
const PERMS = [];
(function perm(rest, acc) {
  if (!rest.length) return PERMS.push(acc);
  for (let i = 0; i < rest.length; i++) perm(rest.slice(0, i) + rest.slice(i + 1), acc + rest[i]);
})(SUITS, '');
function pattern(cards) {
  let best = null;
  for (const p of PERMS) {
    const c = cards.match(/../g).map((x) => x[0] + p[SUITS.indexOf(x[1])]);
    const hands = [c.slice(0, 2), c.slice(2, 4)].map((h) => (h[0][0] === h[1][0] ? [...h].sort() : h).join(''));
    const key = hands.join('');
    if (best === null || key < best) best = key;
  }
  return best;
}

function deal(a, b) {
  const A = parseCards(a.match(/../g).join(' '));
  const B = parseCards(b.match(/../g).join(' '));
  const used = new Set([...A, ...B]);
  const deck = [];
  for (const r of '23456789TJQKA') for (const s of SUITS) { const c = parseCards(r + s)[0]; if (!used.has(c)) deck.push(c); }
  const ha = [A[0], A[1], 0, 0, 0, 0, 0], hb = [B[0], B[1], 0, 0, 0, 0, 0];
  let w1 = 0, w2 = 0, tie = 0;
  const flop = { a: 0, b: 0, even: 0 }, turn = { a: 0, b: 0, even: 0 };
  const n = deck.length; // 48
  const tally = (t, x, y) => { if (x > y) t.a++; else if (y > x) t.b++; else t.even++; };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    ha[2] = hb[2] = deck[i]; ha[3] = hb[3] = deck[j]; ha[4] = hb[4] = deck[k];
    let fa = 0, fb = 0; // flop: twice the equity sums (a win counts 2, a split 1), over ordered turn/river pairs
    for (let t = 0; t < n; t++) {
      if (t === i || t === j || t === k) continue;
      ha[5] = hb[5] = deck[t];
      let ta = 0, tb = 0;
      for (let r = 0; r < n; r++) {
        if (r === i || r === j || r === k || r === t) continue;
        ha[6] = hb[6] = deck[r];
        const sa = scoreHand(ha), sb = scoreHand(hb);
        if (sa > sb) { w1++; ta += 2; } else if (sb > sa) { w2++; tb += 2; } else { tie++; ta++; tb++; }
      }
      tally(turn, ta, tb);
      fa += ta; fb += tb;
    }
    tally(flop, fa, fb);
  }
  const all = w1 + w2 + tie, flops = flop.a + flop.b + flop.even, turns = turn.a + turn.b + turn.even;
  const f = (x, d) => Math.round((x / d) * 1e6) / 1e6;
  return {
    win1: f(w1, all), win2: f(w2, all), tie: f(tie, all),
    flop: { ahead1: f(flop.a, flops), ahead2: f(flop.b, flops), even: f(flop.even, flops) },
    turn: { ahead1: f(turn.a, turns), ahead2: f(turn.b, turns), even: f(turn.even, turns) },
  };
}

if (!isMainThread) {
  for (const job of workerData) parentPort.postMessage({ ...job, ...deal(job.cards1, job.cards2) });
} else {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const jobs = [];
  const groups = {};
  for (const [slug, h1, h2] of MATCHUPS) {
    for (const a of combos(h1))
      for (const b of combos(h2)) {
        if (new Set((a + b).match(/../g)).size < 4) continue;
        const key = slug + ' ' + pattern(a + b);
        if (!groups[key]) { groups[key] = { slug, cards1: a, cards2: b, combos: 0 }; jobs.push(groups[key]); }
        groups[key].combos++;
      }
  }
  const nw = Math.max(1, cpus().length - 1);
  console.log(`${MATCHUPS.length} matchups, ${jobs.length} suit patterns, ${nw} workers`);
  const t0 = Date.now();
  const results = [];
  await Promise.all(Array.from({ length: nw }, (_, w) => new Promise((ok, fail) => {
    const mine = jobs.filter((_, i) => i % nw === w).map(({ slug, cards1, cards2 }) => ({ slug, cards1, cards2 }));
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: mine });
    worker.on('message', (m) => { results.push(m); process.stdout.write(`\r${results.length}/${jobs.length}`); });
    worker.on('error', fail);
    worker.on('exit', ok);
  })));
  console.log(`\ndealt in ${((Date.now() - t0) / 1000).toFixed(0)} s`);

  const out = { engine: 'holdem-core', boards: 1712304, matchups: [] };
  for (const [slug, h1, h2, kind] of MATCHUPS) {
    const rows = results.filter((r) => r.slug === slug).map((r) => {
      const g = groups[slug + ' ' + pattern(r.cards1 + r.cards2)];
      // independent check: calculateEquity enumerates the boards itself
      const e = calculateEquity([parseCards(r.cards1.match(/../g).join(' ')), parseCards(r.cards2.match(/../g).join(' '))]);
      if (Math.abs(e.players[0].win - r.win1) > 2e-6 || Math.abs(e.players[0].tie - r.tie) > 2e-6) throw new Error(`mismatch ${slug} ${r.cards1} ${r.cards2}`);
      const { slug: _s, ...rest } = r;
      return { ...rest, combos: g.combos };
    });
    rows.sort((x, y) => x.cards1.localeCompare(y.cards1) || y.win1 - x.win1);
    out.matchups.push({ slug, h1, h2, kind, rows });
  }
  mkdirSync(join(root, 'data'), { recursive: true });
  writeFileSync(join(root, 'data/matchups.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('data/matchups.json written; every preflop number matches calculateEquity');
}
