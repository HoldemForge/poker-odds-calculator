# Changelog

Notable changes to the Poker Odds Calculator. Live at https://holdemforge.com/poker-odds-calculator/.

[简体中文](CHANGELOG.zh-CN.md) · [繁體中文](CHANGELOG.zh-Hant.md)

## 1.0.0 — first release

- Odds for Texas Hold'em, Short Deck (6+) and Omaha, 2 to 9 players, with an optional flop, turn or river and dead cards.
- Exact results whenever every runout can be counted (two players before the flop: 1,712,304 runouts in Hold'em, 201,376 in Short Deck, 1,086,008 in Omaha); a Monte Carlo estimate above two million runouts, and the page says so.
- Hand ranges in Hold'em and Short Deck: a 13 × 13 hand grid (9 × 9 in Short Deck) you can click or drag across, a top-X% slider, quick buttons, or standard notation such as `QQ+, AKs`.
- Poker Starting Hand Chart: the preflop all-in equity of every starting hand at 2 to 9 players as a heat map and a sortable ranking, with the chance that someone behind you holds a better hand; numbers from the [poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity) dataset.
- Runs entirely in the browser: no sign-up, and the cards you pick never leave your device. Installable as an app and works offline.
- English, Simplified Chinese and Traditional Chinese, with a language menu.
- The maths is [holdem-core](https://github.com/HoldemForge/holdem-core) 0.4.0, run in a Web Worker so the page never freezes.
