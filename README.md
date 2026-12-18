# Poker Odds Calculator

**Free odds calculator for Texas Hold'em, Short Deck (6+) and Omaha. It runs entirely in your browser, installs like an app and works offline.**

**Try it: https://holdemforge.com/poker-odds-calculator/**

<p>
  <a href="https://holdemforge.com/poker-odds-calculator/"><img src="https://img.shields.io/badge/try_it-online-C8963E?style=flat-square" alt="Try it online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2E7D32?style=flat-square" alt="License: MIT"></a>
  <a href="https://github.com/HoldemForge/poker-odds-calculator/actions/workflows/ci.yml"><img src="https://github.com/HoldemForge/poker-odds-calculator/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/PWA-installable_%C2%B7_offline-5A0FC8?style=flat-square" alt="Installable web app, works offline">
  <a href="https://github.com/HoldemForge/holdem-core"><img src="https://img.shields.io/badge/built_on-holdem--core-555555?style=flat-square" alt="Built on holdem-core"></a>
</p>

[简体中文](README.zh-CN.md) · [繁體中文](README.zh-Hant.md)

<a href="https://holdemforge.com/poker-odds-calculator/"><img src="docs/odds-calculator.gif" alt="Odds calculator: aces against kings before the flop, then a king on the flop" width="720"></a>

## Features

- **Three games.** Texas Hold'em; Short Deck (36 cards, a flush beats a full house, A-6-7-8-9 is the lowest straight); Omaha (four hole cards, a hand uses exactly two of them with three from the board).

  ![Omaha odds: a set against a wrap on the flop](docs/screenshot-omaha-en.png)

  <img src="docs/screenshot-short-deck-en.png" alt="Short Deck odds on a phone: aces against kings before the flop, 74.26% to 25.74%" width="320">

- **2 to 9 players**, with an optional flop, turn or river and dead cards.
- **Exact results.** With known hands every possible runout is counted: two players before the flop is 1,712,304 runouts in Hold'em, 201,376 in Short Deck and 1,086,008 in Omaha. A Monte Carlo estimate is used only above two million runouts, and the page says when.
- **Hand ranges** in Hold'em and Short Deck: pick them on a 13 × 13 hand grid (9 × 9 in Short Deck) by clicking or dragging across cells, or take the top X% of starting hands by strength in one move; or type `QQ+`, `AKs`, `ATs+`, `99-66`, `T9s-65s`, exact hands such as `AsKs`, and `random`. The grid and the text stay in step.

  <img src="docs/screenshot-ranges-en.png" alt="Range against range on a K-7-2 flop: QQ+, AKs has 92.84% equity against JJ-99, AQs, all 365,310 combinations checked" width="320">

- **Private.** The calculation runs on your own device; the cards you pick never leave it. No sign-up.
- **Installable and offline.** A web app manifest and a service worker: add it to your home screen or desktop, and it opens full screen and keeps working without a connection.
- **Shareable.** The address keeps the game: `?game=short-deck` or `?game=omaha`.
- **Keyboard friendly.** Arrow keys and Enter in the card picker, or type a card: A then S for the ace of spades.
- **English, Simplified Chinese and Traditional Chinese** pages.
- **Small.** No framework and no bundler; the only dependency is [holdem-core](https://github.com/HoldemForge/holdem-core), which has none.

## How it works

The maths is [holdem-core](https://github.com/HoldemForge/holdem-core), our open-source poker library: `calculateEquity` for known hands and `calculateRangeEquity` for ranges, run in a Web Worker so the page never freezes. holdem-core is verified against all 133,784,560 seven-card hands, every Short Deck hand, and a naive two-plus-three reference for Omaha.

## Starting hand chart

The same site has a free **[Poker Starting Hand Chart](https://holdemforge.com/poker-starting-hand-chart/)**: the preflop all-in equity of every Texas Hold'em and Short Deck starting hand at 2 to 9 players, as a heat map and a sortable ranking, with the chance that someone behind you holds a better hand from each seat. English, Simplified and Traditional Chinese.

Its numbers come from **[poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity)**, our open dataset: CSV files accurate to ±0.05 percentage points, the script that computes them (a rerun gives the same files byte for byte), and an npm package that looks them up.

## Develop

Requires Node.js 20 or later.

```sh
npm ci
npm run dev        # build into dist/ and serve it on http://localhost:8080/
npm test           # build, then check every page and the data
```

`npm run build` writes `dist/`, laid out as it is served on holdemforge.com:

| Path | What it is |
|---|---|
| `src/poker-odds-calculator/index.html` | English page |
| `src/zh/poker-odds-calculator/index.html` | Simplified Chinese page |
| `src/zh-hant/poker-odds-calculator/index.html` | Traditional Chinese page (its strings in `calc.js` are kept in step with the Simplified ones) |
| `src/calc/calc.js` | The calculator: game switch, card picker, ranges, validation, results, install prompt |
| `src/calc/worker.js` | Web Worker that runs holdem-core |
| `src/calc/calc.css`, `src/calc/base.css` | Styles (`base.css` is the shared HoldemForge look) |
| `src/calc/manifest-*.webmanifest` | Web app manifests, one per language |
| `src/poker-starting-hand-chart/index.html`, `src/zh/…`, `src/zh-hant/…` | Starting hand chart in English, Simplified and Traditional Chinese |
| `src/calc/chart.js`, `src/calc/chart.css` | The chart: heat map, ranking, hand panel, seats |
| `src/calc/chart-data.js` | The chart's numbers, written by `node scripts/chart-data.mjs [path to poker-starting-hand-equity]` |
| `src/sw.js` | Service worker template; the build writes one next to each page with the list of files to keep offline and a version hash |
| `scripts/build.mjs`, `scripts/serve.mjs` | Build, and a local server with the same Content-Security-Policy as the live site |
| `test/` | Checks run by `npm test` and on every push: canonical links, language alternates, structured data, no inline styles or scripts, links and assets, the pre-rendered chart, the service worker file lists, and the chart and matchup data |

The pages and scripts are copied as they are, plus holdem-core's ES module build from `node_modules`. The live site's Content-Security-Policy allows no inline scripts or styles, and the local server enforces the same, so anything it would block shows up while you develop.

## Made by HoldemForge

We're a small, independent studio that builds poker software. Our main product is [HoldemForge](https://holdemforge.com/), a self-hosted poker club platform with full source code: multiplayer tables for Texas Hold'em, Short Deck and Omaha, private clubs and admin panels, on your own server and under your own brand.

## License

MIT © HoldemForge. Fonts: Cinzel and Source Sans 3, SIL Open Font License 1.1 (see `src/calc/fonts/`).
