// Computes the data behind the starting hand chart and writes it to data/starting-hands/.
//   node scripts/starting-hands.mjs equity holdem|short-deck   (about 20-25 minutes on 10 cores)
//   node scripts/starting-hands.mjs behind holdem|short-deck   (needs the equity file; about 10-30 minutes)
// Then run node scripts/chart-data.mjs to turn the JSON into the page's data file and the CSV downloads.
// Every number comes from fixed seeds, so a rerun with the same holdem-core version gives the same files.
//
// equity: each starting hand class, all-in before the flop against N-1 random hands (N = 2..9), dealt to
//   the river. Equity = wins plus the share of split pots. Each cell first runs a 200,000-deal pilot to
//   estimate p, then runs n = p(1-p)·(1.96/0.0005)² deals from its own seed, so the 95% margin is within
//   ±0.05 points (a deal's equity lies in [0,1], so its variance is at most p(1-p)).
// behind: with k players still to act (k = 1..N-1), the chance that at least one of them holds a hand class
//   with higher N-player equity than yours. Everyone's cards are random; your two cards are removed from
//   the deck. 4,000,000 deals per cell; each deal records the first better hand, so every k comes from the
//   same deals.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIB = join(root, 'node_modules/holdem-core/dist/index.cjs');
const OUT = join(root, 'data/starting-hands');
const Z = 1.96, HALF = 0.0005, PILOT = 200_000, BEHIND = 4_000_000;
const ranksOf = (game) => (game === 'short-deck' ? 'AKQJT9876' : 'AKQJT98765432');
function classes(game) {
  const R = ranksOf(game), out = [];
  for (let i = 0; i < R.length; i++)
    for (let j = 0; j < R.length; j++) out.push(i === j ? R[i] + R[i] : i < j ? R[i] + R[j] + 's' : R[j] + R[i] + 'o');
  return out;
}

if (!isMainThread) {
  const { calculateRangeEquity, createSeededRandom } = createRequire(import.meta.url)(LIB);
  const { game } = workerData;
  parentPort.on('message', ({ n, c }) => {
    const hands = [c, ...Array(n - 1).fill('random')];
    const pilot = calculateRangeEquity(hands, { game, iterations: PILOT, random: createSeededRandom(`pilot-${game}-${n}-${c}`) }).players[0].equity;
    const iterations = Math.max(PILOT, Math.ceil(pilot * (1 - pilot) * (Z / HALF) ** 2));
    const p = calculateRangeEquity(hands, { game, iterations, random: createSeededRandom(`${game}-${n}-${c}`) }).players[0];
    const ci95 = Z * Math.sqrt((p.equity * (1 - p.equity)) / iterations);
    parentPort.postMessage({ n, c, r: { equity: p.equity, win: p.win, tie: p.tie, iterations, ci95 } });
  });
} else {
  const [what, game] = process.argv.slice(2);
  if (!['equity', 'behind'].includes(what) || !['holdem', 'short-deck'].includes(game)) {
    console.error('Usage: node scripts/starting-hands.mjs equity|behind holdem|short-deck');
    process.exit(1);
  }
  if (what === 'equity') await equity(game);
  else behind(game);
}

async function equity(game) {
  const list = classes(game), tasks = [];
  for (let n = 9; n >= 2; n--) for (const c of list) tasks.push({ n, c });
  const result = { game, method: 'Monte Carlo, all-in preflop vs N-1 random hands, equity = win + tie share', target95: HALF, tables: {} };
  const t0 = Date.now();
  let next = 0, done = 0;
  await new Promise((resolve) => {
    for (let w = 0; w < Math.max(1, cpus().length - 1); w++) {
      const wk = new Worker(new URL(import.meta.url), { workerData: { game } });
      const feed = () => (next < tasks.length ? wk.postMessage(tasks[next++]) : wk.terminate());
      wk.on('message', (m) => {
        (result.tables[m.n] ??= {})[m.c] = m.r;
        if (++done % 50 === 0 || done === tasks.length) console.log(`${done}/${tasks.length}  ${((Date.now() - t0) / 60000).toFixed(1)} min`);
        if (done === tasks.length) resolve();
        feed();
      });
      feed();
    }
  });
  for (const n of Object.keys(result.tables)) result.tables[n] = Object.fromEntries(list.map((c) => [c, result.tables[n][c]]));
  result.minutes = +((Date.now() - t0) / 60000).toFixed(1);
  writeFileSync(join(OUT, `equity-${game}.json`), JSON.stringify(result));
}

function behind(game) {
  const { createSeededRandom } = createRequire(import.meta.url)(LIB);
  const eq = JSON.parse(readFileSync(join(OUT, `equity-${game}.json`), 'utf8'));
  const R = ranksOf(game), deck = [];
  for (let r = 0; r < R.length; r++) for (let s = 0; s < 4; s++) deck.push(r * 4 + s);
  const cls = (a, b) => {
    const ra = a >> 2, rb = b >> 2;
    if (ra === rb) return R[ra] + R[ra];
    const [hi, lo] = ra < rb ? [ra, rb] : [rb, ra];
    return R[hi] + R[lo] + ((a & 3) === (b & 3) ? 's' : 'o');
  };
  const result = { game, samples: BEHIND, definition: 'P(at least one of the k players behind holds a hand class with higher N-player equity)', tables: {} };
  const t0 = Date.now();
  for (const n of Object.keys(eq.tables).map(Number).sort((a, b) => a - b)) {
    const order = Object.entries(eq.tables[n]).sort((a, b) => b[1].equity - a[1].equity).map(([c]) => c);
    const rank = Object.fromEntries(order.map((c, i) => [c, i]));
    const rankOf = new Int16Array(64 * 64);
    for (const a of deck) for (const b of deck) if (a !== b) rankOf[a * 64 + b] = rank[cls(a, b)];
    const table = {};
    for (const c of order) {
      const h1 = R.indexOf(c[0]) * 4, h2 = R.indexOf(c[1]) * 4 + (c[2] === 's' ? 0 : 1); // one combo stands for the class
      const d = deck.filter((x) => x !== h1 && x !== h2);
      const my = rank[c], first = new Float64Array(n), rnd = createSeededRandom(`behind-${game}-${n}-${c}`);
      for (let s = 0; s < BEHIND; s++) {
        let hit = n - 1;
        for (let j = 0, m = d.length; j < n - 1; j++) {
          let i = j * 2 + rnd.int(m - j * 2);
          let t = d[j * 2]; d[j * 2] = d[i]; d[i] = t;
          i = j * 2 + 1 + rnd.int(m - j * 2 - 1);
          t = d[j * 2 + 1]; d[j * 2 + 1] = d[i]; d[i] = t;
          if (rankOf[d[j * 2] * 64 + d[j * 2 + 1]] < my) { hit = j; break; }
        }
        first[hit]++;
      }
      const p = [];
      for (let k = 1, acc = 0; k <= n - 1; k++) { acc += first[k - 1]; p.push(acc / BEHIND); }
      table[c] = p;
    }
    result.tables[n] = table;
    console.log(`${n} players done, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }
  writeFileSync(join(OUT, `behind-${game}.json`), JSON.stringify(result));
}
