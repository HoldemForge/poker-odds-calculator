// Odds calculator worker: runs holdem-core off the main thread so the page never freezes.
// In:  { id, game, hands: number[][], board, dead }                 known hands (cards 0..51) → calculateEquity
//      { id, game, ranges: (string | number[][])[], board, dead }   any range, e.g. "QQ+, AKs" → calculateRangeEquity
//      game is 'holdem', 'short-deck' or 'omaha' (ranges: Hold'em and Short Deck only)
// Out: { id, ok: true, result, ms } or { id, ok: false, code, message }
import { calculateEquity, calculateRangeEquity } from './holdem-core.js';

self.onmessage = (event) => {
  const { id, game, hands, ranges, board, dead, exactLimit, iterations } = event.data;
  const options = { game, board, dead };
  if (exactLimit !== undefined) options.exactLimit = exactLimit;
  if (iterations !== undefined) options.iterations = iterations;
  try {
    const start = performance.now();
    const result = ranges ? calculateRangeEquity(ranges, options) : calculateEquity(hands, options);
    self.postMessage({ id, ok: true, result, ms: performance.now() - start });
  } catch (err) {
    self.postMessage({ id, ok: false, code: err && err.code, message: String((err && err.message) || err) });
  }
};
