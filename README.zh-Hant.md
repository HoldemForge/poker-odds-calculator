# 撲克勝率計算器

**免費的撲克勝率計算器，支援德州撲克、短牌（6+）和奧馬哈。全部在瀏覽器裡計算，可以像 App 一樣安裝，斷網也能用。**

**線上使用：https://holdemforge.com/zh-hant/poker-odds-calculator/**

<p>
  <a href="https://holdemforge.com/zh-hant/poker-odds-calculator/"><img src="https://img.shields.io/badge/%E7%B7%9A%E4%B8%8A%E8%A9%A6%E7%94%A8-holdemforge.com-C8963E?style=flat-square" alt="線上試用"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/%E6%8E%88%E6%AC%8A-MIT-2E7D32?style=flat-square" alt="授權：MIT"></a>
  <a href="https://github.com/HoldemForge/poker-odds-calculator/actions/workflows/ci.yml"><img src="https://github.com/HoldemForge/poker-odds-calculator/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/PWA-%E5%8F%AF%E5%AE%89%E8%A3%9D_%C2%B7_%E5%8F%AF%E9%9B%A2%E7%B7%9A-5A0FC8?style=flat-square" alt="可安裝、可離線使用">
  <a href="https://github.com/HoldemForge/holdem-core"><img src="https://img.shields.io/badge/%E5%9F%BA%E6%96%BC-holdem--core-555555?style=flat-square" alt="基於 holdem-core"></a>
</p>

[English](README.md) · [简体中文](README.zh-CN.md)

<a href="https://holdemforge.com/zh-hant/poker-odds-calculator/"><img src="docs/odds-calculator.gif" alt="勝率計算器：翻牌前 AA 對 KK，翻牌發出一張 K 後勝率反轉" width="720"></a>

## 功能

- **三種玩法**：德州撲克；短牌（36 張牌，同花大於葫蘆，A-6-7-8-9 是最小的順子）；奧馬哈（每人 4 張手牌，必須正好用其中 2 張，加上公共牌裡的 3 張）。

  <img src="docs/screenshot-short-deck-zh.png" alt="手機上的短牌勝率：AA 對 KK" width="320">

- **2 到 9 位玩家**，可加翻牌、轉牌、河牌和死牌。
- **結果精確**：手牌已知時逐一計算所有可能的發牌。兩人翻牌前，德州共 1,712,304 種，短牌 201,376 種，奧馬哈 1,086,008 種。只有超過兩百萬種時才改用蒙特卡洛估算，頁面上會寫明。
- **手牌範圍**（德州和短牌）：在 13×13 的手牌矩陣裡點選或按住拖動（短牌是 9×9），也可以按強弱一鍵選「前 X%」的起手牌；會打字的也能直接輸入 `QQ+`、`AKs`、`ATs+`、`99-66`、`T9s-65s`、具體的一手牌如 `AsKs`，以及 `random`。矩陣和輸入框互相同步。

  <img src="docs/screenshot-ranges-zh.png" alt="範圍對範圍：翻牌 K-7-2，QQ+, AKs 對 JJ-99, AQs 權益 92.84%，逐一計算全部 365,310 種組合" width="320">

- **不上傳**：計算在你自己的裝置上完成，選的牌不會離開裝置，也不用註冊。
- **可安裝、斷網能用**：帶 Web App 清單和 Service Worker，新增到主螢幕或桌面後，開啟是全螢幕的，沒有網路也照樣能算。
- **方便分享**：網址會記住玩法，如 `?game=short-deck`、`?game=omaha`。
- **支援鍵盤**：選牌框裡用方向鍵和 Enter，也可以直接輸入，比如先按 A 再按 S，選黑桃 A。
- **英文、簡體中文、繁體中文**三個頁面。
- **體積小**：不用框架、不用打包工具，唯一的依賴是 [holdem-core](https://github.com/HoldemForge/holdem-core)，它本身零依賴。

## 計算原理

計算來自我們開源的撲克工具庫 [holdem-core](https://github.com/HoldemForge/holdem-core)：手牌已知用 `calculateEquity`，有範圍用 `calculateRangeEquity`，在 Web Worker 裡執行，頁面不會卡住。holdem-core 已對全部 133,784,560 種七張牌組合、全部短牌牌型做過窮舉驗證，奧馬哈也和一份按「2 + 3」規則寫的樸素實現做過對拍。

## 起手牌勝率表

同一個網站上還有免費的 **[德州撲克起手牌勝率表](https://holdemforge.com/zh-hant/poker-starting-hand-chart/)**：德州撲克和短牌每一手起手牌在 2 到 9 人桌的翻牌前全押勝率，熱力圖和可排序的排名表，還能按位置看後面有人比你強的機率。有英文、簡體、繁體三版。

表裡的數來自我們的開源資料集 **[poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity)**：誤差不超過 ±0.05 個百分點的 CSV 表格、生成資料的腳本（重跑得到的檔案逐位元組相同），還有一個查表用的 npm 套件。

## 本地開發

需要 Node.js 20 或更高版本。

```sh
npm ci
npm run dev        # 建置到 dist/，並在 http://localhost:8080/ 開啟
npm test           # 建置，再檢查每個頁面和資料
```

`npm run build` 生成 `dist/`，目錄結構與 holdemforge.com 上的網址一致：

| 路徑 | 內容 |
|---|---|
| `src/poker-odds-calculator/index.html` | 英文頁 |
| `src/zh/poker-odds-calculator/index.html` | 簡體中文頁 |
| `src/zh-hant/poker-odds-calculator/index.html` | 繁體中文頁（`calc.js` 裡的繁體文字要和簡體同步改） |
| `src/calc/calc.js` | 計算器本體：玩法切換、選牌、範圍、校驗、結果、安裝提示 |
| `src/calc/worker.js` | 執行 holdem-core 的 Web Worker |
| `src/calc/calc.css`、`src/calc/base.css` | 樣式（`base.css` 是 HoldemForge 的通用外觀） |
| `src/calc/manifest-*.webmanifest` | Web App 清單，每種語言一份 |
| `src/poker-starting-hand-chart/index.html`、`src/zh/…`、`src/zh-hant/…` | 起手牌勝率表的英文、簡體、繁體頁 |
| `src/calc/chart.js`、`src/calc/chart.css` | 勝率表本體：熱力圖、排名表、手牌詳情、位置 |
| `src/calc/chart-data.js` | 勝率表的資料，由 `node scripts/chart-data.mjs [poker-starting-hand-equity 的路径]` 生成 |
| `src/sw.js` | Service Worker 模板；建置時在每個頁面旁寫一份，帶離線要快取的檔案清單和版本號 |
| `scripts/build.mjs`、`scripts/serve.mjs` | 建置腳本，以及與線上相同安全策略（CSP）的本地伺服器 |
| `test/` | `npm test` 和每次推送時自動執行的檢查：標準網址、語言互指、結構化資料、沒有行內樣式和腳本、連結和資源檔案、起手牌表預先算繪、離線快取清單、勝率表和對局資料 |

頁面和腳本原樣複製，再加上 `node_modules` 裡 holdem-core 的 ES 模組。線上的安全策略不允許內聯腳本和內聯樣式，本地伺服器也一樣，開發時就能發現會被攔下的寫法。

## 出自 HoldemForge

我們是一家獨立的小型撲克軟體工作室。主要產品是 [HoldemForge](https://holdemforge.com/zh-hant/)：一套可以自己部署的撲克俱樂部平台，完整源碼，含德州撲克、短牌、奧馬哈多人牌桌，私人俱樂部和管理後台，裝在你自己的伺服器上，用你自己的品牌。

## 許可

MIT © HoldemForge。字型 Cinzel、Source Sans 3 採用 SIL Open Font License 1.1（見 `src/calc/fonts/`）。
