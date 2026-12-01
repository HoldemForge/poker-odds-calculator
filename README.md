# Poker Odds Calculator

Free poker odds calculator for **Texas Hold'em, Short Deck (6+) and Omaha** that runs entirely in the browser.
Live at **https://holdemforge.com/poker-odds-calculator/** (中文: https://holdemforge.com/zh/poker-odds-calculator/).

The maths comes from [holdem-core](https://github.com/HoldemForge/holdem-core). Known hands are counted exactly, runout by runout.

## Develop

```sh
npm ci
npm run dev        # build into dist/ and serve it on http://localhost:8080/
```

`npm run build` writes `dist/`, laid out as it is served: `poker-odds-calculator/`, `zh/poker-odds-calculator/` and `calc/`.
No bundler and no runtime dependencies: the pages, scripts and styles in `src/` are copied as they are, plus holdem-core's ES module.

## License

MIT © HoldemForge. Fonts: Cinzel and Source Sans 3, SIL Open Font License (see `src/calc/fonts/`).
