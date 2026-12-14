# 更新记录

扑克胜率计算器值得一提的改动。在线使用：https://holdemforge.com/zh/poker-odds-calculator/ 。[English](CHANGELOG.md) · [繁體中文](CHANGELOG.zh-Hant.md)

## 1.0.0 — 首个版本

- 支持德州扑克、短牌（6+）和奥马哈，2～9 人，可填翻牌、转牌、河牌和死牌。
- 能把所有公共牌穷举完时给精确值（两人翻前：德州 1,712,304 种、短牌 201,376 种、奥马哈 1,086,008 种）；超过 200 万种时用蒙特卡洛估算，页面会标明。
- 德州和短牌支持手牌范围：13 × 13 手牌矩阵（短牌 9 × 9）点选或拖动选取、前 X% 滑块、快捷按钮，也可以直接写 `QQ+, AKs` 这类通用写法。
- 起手牌胜率表：每手起手牌在 2～9 人桌的翻牌前全押胜率，热力图和可排序的排名，附各个位置后面有人更强的概率；数据来自 [poker-starting-hand-equity](https://github.com/HoldemForge/poker-starting-hand-equity) 数据集。
- 全部在浏览器里计算：不用注册，选的牌不会离开你的设备。可以安装成应用，断网也能用。
- 英文、简体中文、繁体中文三种语言，顶部可切换。
- 计算由 [holdem-core](https://github.com/HoldemForge/holdem-core) 0.4.0 完成，放在后台线程里跑，页面不会卡住。
