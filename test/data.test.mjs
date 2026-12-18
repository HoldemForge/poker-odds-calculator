// Checks the data the pages are built from: the hand order, the starting hand chart and the
// head-to-head matchups. Run with `npm test` (which builds first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HAND_ORDER } from '../src/calc/hand-order.js';
import { CHART } from '../src/calc/chart-data.js';

const matchups = JSON.parse(readFileSync(new URL('../data/matchups.json', import.meta.url), 'utf8'));
const combos = (h) => (h.length === 2 ? 6 : h.endsWith('s') ? 4 : 12);

for (const [game, size, deck] of [['holdem', 169, 1326], ['short-deck', 81, 630]]) {
  test(`${game}: hand order and chart list the same ${size} hands`, () => {
    const order = HAND_ORDER[game].split(' ');
    assert.equal(order.length, size);
    assert.equal(new Set(order).size, size);
    const hands = CHART[game].hands;
    assert.equal(hands.length, size);
    assert.deepEqual([...hands].sort(), [...order].sort());
    assert.equal(hands.reduce((s, h) => s + combos(h), 0), deck, 'every two-card combination is counted once');
  });

  test(`${game}: chart equity is consistent at every table size`, () => {
    const { hands, n } = CHART[game];
    for (let players = 2; players <= 9; players++) {
      const t = n[players];
      for (const key of ['eq', 'win', 'tie', 'ci', 'deals', 'behind']) assert.equal(t[key].length, hands.length, `${key} at ${players} players`);
      // The combination-weighted average equity at a table of N is exactly 1/N.
      const avg = hands.reduce((s, h, i) => s + t.eq[i] * combos(h), 0) / hands.reduce((s, h) => s + combos(h), 0);
      assert.ok(Math.abs(avg - 10000 / players) < 3, `average ${avg.toFixed(1)} bp at ${players} players`);
      // Pocket aces are the strongest hand at every table size.
      assert.equal(Math.max(...t.eq), t.eq[hands.indexOf('AA')]);
      hands.forEach((h, i) => {
        assert.ok(t.win[i] <= t.eq[i] + 1 && t.eq[i] <= t.win[i] + t.tie[i] + 1, `${h} at ${players}: equity between win and win + tie`);
        assert.ok(t.ci[i] <= 50, `${h} at ${players}: margin within ±0.05 points`);
        assert.equal(t.behind[i].length, players - 1);
        for (let k = 1; k < t.behind[i].length; k++) assert.ok(t.behind[i][k] >= t.behind[i][k - 1], `${h}: more players behind is never safer`);
      });
    }
  });
}

test('holdem: heads-up chart matches the published exact values', () => {
  const { hands, n } = CHART.holdem;
  const eq = (h) => n[2].eq[hands.indexOf(h)] / 100;
  assert.equal(Math.round(eq('AA') * 10) / 10, 85.2);
  assert.equal(Math.round(eq('KK') * 10) / 10, 82.4);
  assert.equal(Math.round(eq('72o') * 10) / 10, 34.6);
});

test('matchups: every board is enumerated and every row adds up', () => {
  assert.equal(matchups.boards, 1712304, 'C(48, 5) boards per pair of hands');
  assert.equal(matchups.matchups.length, 19);
  const SUITS = 'shdc';
  const cardsOf = (h) => {
    const out = [];
    for (const a of SUITS) for (const b of SUITS) {
      // 'AA' a pair, 'AKs' suited, 'AKo' offsuit, 'AK' both (16 combinations)
      const ok = h[0] === h[1] ? a < b : h.endsWith('s') ? a === b : h.endsWith('o') ? a !== b : true;
      if (ok) out.push([h[0] + a, h[1] + b]);
    }
    return out;
  };
  for (const m of matchups.matchups) {
    assert.equal(m.slug, `${m.h1}-vs-${m.h2}`.toLowerCase());
    let total = 0;
    for (const r of m.rows) {
      assert.ok(Math.abs(r.win1 + r.win2 + r.tie - 1) < 2e-6, `${m.slug} ${r.cards1} v ${r.cards2}: win + win + tie = 1`);
      for (const street of ['flop', 'turn']) {
        const s = r[street];
        assert.ok(Math.abs(s.ahead1 + s.ahead2 + s.even - 1) < 2e-6, `${m.slug} ${street}`);
      }
      total += r.combos;
    }
    // The rows cover every pair of combinations that share no card, each exactly once.
    const a = cardsOf(m.h1), b = cardsOf(m.h2);
    const expected = a.reduce((s, x) => s + b.filter((y) => !y.some((c) => x.includes(c))).length, 0);
    assert.equal(total, expected, `${m.slug}: ${total} combinations, expected ${expected}`);
  }
});
