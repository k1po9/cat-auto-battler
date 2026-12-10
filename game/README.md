# 游戏核心

TypeScript 核心已接通四章 20 场的招募、布阵、战斗、强化和永久解锁。第一章首战只上固定赠猫时，美国短毛猫第 7 回合获胜，终局剩余 34/106 HP。[工程现状与规则对照](RULEMAP.md) · [玩法文档索引](../docs/README.md)

`data/formal` 包含首发猫咪面板与技能、鼠族原型与逐场倍率、招募经济和 16 项强化。强化及羁绊数值在 `battle-rules.json`，强化抽选类别在 `rewards.json`。章节流程在 `scripts/core/flow/`，战斗结算和回放在 `scripts/core/battle/` 与 `scripts/replay/`。

## Cocos 工程

在 `game/` 安装开发依赖后运行 `npm run sync:cocos`。它将 TypeScript 核心编译进 Cocos 工程并同步本场素材。修改原图或正式数据后重跑同一条命令。[素材编辑位置](art/README.md)

用 Cocos Creator 3.8.8 打开 `game/cocos/` 的 `assets/scenes/Main.scene`。在「章节选择」进入可挑战章节，开局发放固定赠猫及 RC1 的 5 金币。点击候选卡招募，在「布阵」点选猫和目标格完成移动或互换。「查看敌方」显示该场实际面板和技能。

「开战」锁定上场阵容并播放，战斗中可跳过，结算后可重播或查看战报。前四场胜利各发 2 金币并选择一项强化，末场胜利解锁本章新增猫咪与下一章。失败或平局可重新挑战本章。自由章直接重试沿用本次选系，从章节选择重新进入时可重选。

用 Web Mobile 构建并通过本机 HTTP 服务试玩。永久进度保存在当前浏览器站点的本地存储中，同一地址重新打开可继续使用已解锁的章节和猫咪。局内阵容、金币与临时强化保存在当次游戏会话中。

### 本地试玩

在 Creator 中构建 Web Mobile，输出到 `game/cocos/build/web-mobile`。在 `game/` 运行 `npm run play:local`，打开 [本地试玩](http://127.0.0.1:41736/)。从章节选择开始，通关前三章后可进入自由章。以后使用同一浏览器和同一地址可继续使用永久解锁。

### 固定战况

用本机 HTTP 服务打开预览或 Web Mobile 构建，在地址后附加下列参数。战况配置位于 `data/demo/phase3-battles.json`，入口只在回环地址启用。

| 参数 | 验收内容 |
| --- | --- |
| `?battleTest=bengal-one` | 首段结束战斗，画面和战报各显示一段命中 |
| `?battleTest=bengal-two` | 同一次「斑纹纵跳」显示两段命中，跳过和完整播放的末帧均保留孟加拉 10.8 点护盾 |
| `?battleTest=feedback` | 检查技能、国王重击、治疗、生成护盾与吸收、捕猎标记及退场 |

## 核心测试

在 `game/` 目录运行以下命令。

```bash
npm test
npm run check-imports
npm run typecheck
```

运行 `npm run regress:rc1` 可重现固定抽样的第一章通关、旧章招募、开局 4/5 金币对照及第三章和自由章 Boss 专项战况。
