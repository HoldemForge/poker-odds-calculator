# Contributing

Thanks for helping improve the Poker Odds Calculator. Issues, discussions and pull requests in English or Chinese are all welcome.

- **Found a wrong result or a bug?** [Open an issue](https://github.com/HoldemForge/poker-odds-calculator/issues/new/choose) with the page address, the cards you entered and what you got.
- **A question or an idea?** Start a [discussion](https://github.com/HoldemForge/poker-odds-calculator/discussions).
- **The odds themselves** come from [holdem-core](https://github.com/HoldemForge/holdem-core). If a number looks wrong, it may belong there; either repository is fine for the report.

## Setup

Requires Node.js 20 or later.

```sh
npm ci
npm run dev        # build into dist/ and serve it on http://localhost:8080/
npm test           # build, then check every page and the data (run this before a pull request)
```

The README's [Develop](README.md#develop) section lists where everything lives.

## Guidelines

- No framework and no bundler; the only dependency is holdem-core.
- The live site allows no inline scripts or styles. The local server enforces the same Content-Security-Policy, so check your change there.
- The English, Simplified Chinese and Traditional Chinese pages stay in step: a change to one needs the same change in the other two.
- Check on a phone-sized screen as well as a desktop one.
- Keep pull requests focused; describe the problem, the change and how you checked it.

## Releases

Maintainers add a section to `CHANGELOG.md` (and the Chinese changelogs) and push a matching `vX.Y.Z` tag; GitHub Actions creates the release page from the changelog.

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
