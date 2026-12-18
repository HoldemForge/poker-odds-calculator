# 扑克胜率计算器

**免费的扑克胜率计算器，支持德州扑克、短牌（6+）和奥马哈。全部在浏览器里计算，可以像 App 一样安装，断网也能用。**

**在线使用：https://holdemforge.com/zh/poker-odds-calculator/**

<p>
  <a href="https://holdemforge.com/zh/poker-odds-calculator/"><img src="https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%94%A8-holdemforge.com-C8963E?style=flat-square" alt="在线试用"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/%E8%AE%B8%E5%8F%AF%E8%AF%81-MIT-2E7D32?style=flat-square" alt="许可证：MIT"></a>
  <a href="https://github.com/HoldemForge/poker-odds-calculator/actions/workflows/ci.yml"><img src="https://github.com/HoldemForge/poker-odds-calculator/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/PWA-%E5%8F%AF%E5%AE%89%E8%A3%85_%C2%B7_%E5%8F%AF%E7%A6%BB%E7%BA%BF-5A0FC8?style=flat-square" alt="可安装、可离线使用">
  <a href="https://github.com/HoldemForge/holdem-core"><img src="https://img.shields.io/badge/%E5%9F%BA%E4%BA%8E-holdem--core-555555?style=flat-square" alt="基于 holdem-core"></a>
</p>

[English](README.md) · [繁體中文](README.zh-Hant.md)

<a href="https://holdemforge.com/zh/poker-odds-calculator/"><img src="docs/odds-calculator.gif" alt="胜率计算器：翻牌前 AA 对 KK，翻牌发出一张 K 后胜率反转" width="720"></a>

## 功能

- **三种玩法**：德州扑克；短牌（36 张牌，同花大于葫芦，A-6-7-8-9 是最小的顺子）；奥马哈（每人 4 张手牌，必须正好用其中 2 张，加上公共牌里的 3 张）。

  <img src="docs/screenshot-short-deck-zh.png" alt="手机上的短牌胜率：AA 对 KK" width="320">

- **2 到 9 位玩家**，可加翻牌、转牌、河牌和死牌。
- **结果精确**：手牌已知时逐一计算所有可能的发牌。两人翻牌前，德州共 1,712,304 种，短牌 201,376 种，奥马哈 1,086,008 种。只有超过两百万种时才改用蒙特卡洛估算，页面上会写明。
- **手牌范围**（德州和短牌）：在 13×13 的手牌矩阵里点选或按住拖动（短牌是 9×9），也可以按强弱一键选「前 X%」的起手牌；会打字的也能直接输入 `QQ+`、`AKs`、`ATs+`、`99-66`、`T9s-65s`、具体的一手牌如 `AsKs`，以及 `random`。矩阵和输入框互相同步。

  <img src="docs/screenshot-ranges-zh.png" alt="范围对范围：翻牌 K-7-2，QQ+, AKs 对 JJ-99, AQs 权益 92.84%，逐一计算全部 365,310 种组合" width="320">

- **不上传**：计算在你自己的设备上完成，选的牌不会离开设备，也不用注册。
- **可安装、断网能用**：带 Web App 清单和 Service Worker，添加到主屏幕或桌面后，打开是全屏的，没有网络也照样能算。
- **方便分享**：网址会记住玩法，如 `?game=short-deck`、`?game=omaha`。
- **支持键盘**：选牌框里用方向键和回车，也可以直接输入，比如先按 A 再按 S，选黑桃 A。
- **英文、简体中文、繁体中文**三个页面。
- **体积小**：不用框架、不用打包工具，唯一的依赖是 [holdem-core](https://github.com/HoldemForge/holdem-core)，它本身零依赖。

## 计算原理

计算来自我们开源的扑克工具库 [holdem-core](https://github.com/HoldemForge/holdem-core)：手牌已知用 `calculateEquity`，有范围用 `calculateRangeEquity`，在 Web Worker 里运行，页面不会卡住。holdem-core 已对全部 133,784,560 种七张牌组合、全部短牌牌型做过穷举验证，奥马哈也和一份按「2 + 3」规则写的朴素实现做过对拍。

## 起手牌胜率表

同一个网站上还有免费的 **[德州扑克起手牌胜率表](https://holdemforge.com/zh/poker-starting-hand-chart/)**：德州扑克和短牌每一手起手牌在 2 到 9 人桌的翻牌前全押胜率，热力图和可排序的排名表，还能按位置看后面有人比你强的概率。有英文、简体、繁体三版。

表里的数来自我们的开源数据集 **[poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity)**：误差不超过 ±0.05 个百分点的 CSV 表格、生成数据的脚本（重跑得到的文件逐字节相同），还有一个查表用的 npm 包。

## 本地开发

需要 Node.js 20 或更高版本。

```sh
npm ci
npm run dev        # 构建到 dist/，并在 http://localhost:8080/ 打开
npm test           # 构建，再检查每个页面和数据
```

`npm run build` 生成 `dist/`，目录结构与 holdemforge.com 上的网址一致：

| 路径 | 内容 |
|---|---|
| `src/poker-odds-calculator/index.html` | 英文页 |
| `src/zh/poker-odds-calculator/index.html` | 简体中文页 |
| `src/zh-hant/poker-odds-calculator/index.html` | 繁体中文页（`calc.js` 里的繁体文字要和简体同步改） |
| `src/calc/calc.js` | 计算器本体：玩法切换、选牌、范围、校验、结果、安装提示 |
| `src/calc/worker.js` | 运行 holdem-core 的 Web Worker |
| `src/calc/calc.css`、`src/calc/base.css` | 样式（`base.css` 是 HoldemForge 的通用外观） |
| `src/calc/manifest-*.webmanifest` | Web App 清单，每种语言一份 |
| `src/poker-starting-hand-chart/index.html`、`src/zh/…`、`src/zh-hant/…` | 起手牌胜率表的英文、简体、繁体页 |
| `src/calc/chart.js`、`src/calc/chart.css` | 胜率表本体：热力图、排名表、手牌详情、位置 |
| `src/calc/chart-data.js` | 胜率表的数据，由 `node scripts/chart-data.mjs [poker-starting-hand-equity 的路径]` 生成 |
| `src/sw.js` | Service Worker 模板；构建时在每个页面旁写一份，带离线要缓存的文件清单和版本号 |
| `scripts/build.mjs`、`scripts/serve.mjs` | 构建脚本，以及与线上相同安全策略（CSP）的本地服务器 |
| `test/` | `npm test` 和每次推送时自动运行的检查：规范网址、语言互指、结构化数据、没有行内样式和脚本、链接和资源文件、起手牌表预渲染、离线缓存清单、胜率表和对局数据 |

页面和脚本原样复制，再加上 `node_modules` 里 holdem-core 的 ES 模块。线上的安全策略不允许内联脚本和内联样式，本地服务器也一样，开发时就能发现会被拦下的写法。

## 出自 HoldemForge

我们是一家独立的小型扑克软件工作室。主要产品是 [HoldemForge](https://holdemforge.com/zh/)：一套可以自己部署的扑克俱乐部平台，完整源码，含德州扑克、短牌、奥马哈多人牌桌，私人俱乐部和管理后台，装在你自己的服务器上，用你自己的品牌。

## 许可

MIT © HoldemForge。字体 Cinzel、Source Sans 3 采用 SIL Open Font License 1.1（见 `src/calc/fonts/`）。
