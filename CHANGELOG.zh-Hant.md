# 更新記錄

撲克勝率計算器值得一提的改動。線上使用：https://holdemforge.com/zh-hant/poker-odds-calculator/ 。[English](CHANGELOG.md) · [简体中文](CHANGELOG.zh-CN.md)

## 1.0.0 — 第一個版本

- 支援德州撲克、短牌（6+）和奧馬哈，2～9 人，可填翻牌、轉牌、河牌和死牌。
- 能把所有公共牌窮舉完時給精確值（兩人翻前：德州 1,712,304 種、短牌 201,376 種、奧馬哈 1,086,008 種）；超過 200 萬種時用蒙特卡洛估算，頁面會標明。
- 德州和短牌支援手牌範圍：13 × 13 手牌矩陣（短牌 9 × 9）點選或拖動選取、前 X% 滑桿、快捷按鈕，也可以直接寫 `QQ+, AKs` 這類通用寫法。
- 起手牌勝率表：每手起手牌在 2～9 人桌的翻牌前全押勝率，熱力圖和可排序的排名，附各個位置後面有人更強的機率；資料來自 [poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity) 資料集。
- 全部在瀏覽器裡計算：不用註冊，選的牌不會離開你的裝置。可以安裝成 App，斷網也能用。
- 英文、簡體中文、繁體中文三種語言，頂部可切換。
- 計算由 [holdem-core](https://github.com/HoldemForge/holdem-core) 0.4.0 完成，放在後台執行緒裡跑，頁面不會卡住。
