# 游戏核心

狸花猫「蹲好再扑」、橘猫「橘力全开」、美国短毛猫「银纹卷风」、俄罗斯蓝猫「月瞳凝视」、暹罗猫「风铃探远」、孟加拉猫「摘星落桂」、斯芬克斯猫「借你一暖」、苏格兰折耳猫「一枕春芽」、英国短毛猫「一肩鸣钟」、西伯利亚猫「尾藏初雪」、奶牛猫「纸鸢探路」和挪威森林猫「松涛落掌」已接入左上动态标签。构建 Web Mobile 后运行 `node tools/test-lihua-effects.mjs` 检查狸花猫，追加 `--orange`、`--american`、`--russian` 或 `--siamese` 检查橘猫、美短、俄蓝或暹罗，详见[专属技能特效接入记录](../docs/11_猫咪专属技能特效接入记录.md)。

TypeScript 核心已接通四章 20 场的招募、布阵、战斗、强化和永久解锁。第一章首战只上固定赠猫时，美国短毛猫第 7 回合获胜，终局剩余 34/106 HP。[工程现状与规则对照](RULEMAP.md) · [项目架构与模块化报告](../docs/07_技术架构/工程架构.md) · [文档群索引](../docs/README.md)

`data/formal` 包含首发猫咪面板与技能、鼠族原型与逐场倍率、招募经济和 16 项强化。强化及羁绊数值在 `battle-rules.json`，强化抽选类别在 `rewards.json`。章节流程在 `scripts/core/flow/`，战斗结算和回放在 `scripts/core/battle/` 与 `scripts/replay/`。

## Cocos 工程

在 `game/` 安装开发依赖后运行 `npm run sync:cocos`。它将 TypeScript 核心编译进 Cocos 工程并同步本场素材。修改原图或正式数据后重跑同一条命令。[素材编辑位置](art/README.md)

用 Cocos Creator 3.8.8 打开 `game/cocos/` 的 `assets/scenes/Main.scene`。在「章节选择」进入可挑战章节，开局发放固定赠猫及 RC1 的 5 金币。点候选卡看详情，在详情中确认招募。首购成功后进入「布阵」，可从候补拖猫上场、拖到队友身上互换，或点猫查看详情。阵容下方的羁绊栏显示当前人数、下一档缺口和效果，点图标可查看全部档位。「查看敌方」显示该场实际面板和技能。

「开战」锁定上场阵容并播放。开场展示已激活的羁绊，有触发效果时会在相关角色附近短暂显示同一图标。新猫首次使用招牌技能时会强调动作，结算可查看该技能实际带来的贡献。战斗中可跳过，结算后可重播或查看战报。前四场胜利各发 2 金币并选择一项强化，末场胜利解锁本章新增猫咪与下一章。失败或平局可重新挑战本章。自由章直接重试沿用本次选系，从章节选择重新进入时可重选。

用 Web Mobile 构建并通过本机 HTTP 服务试玩。永久进度保存在当前浏览器站点的本地存储中，同一地址重新打开可继续使用已解锁的章节和猫咪。局内阵容、金币与临时强化保存在当次游戏会话中。

在本机试玩地址后加 `?battleTest=courtyard` 可直接查看六猫三鼠的庭院站位。运行 `npm run test:web:first-fight -- --courtyard` 检查底图、人数、格位隐藏和攻击轨迹。

用 `?battleTest=<单挑场景 ID>` 查看角色动作，ID 见[测试场景表](data/demo/phase3-battles.json)。单挑鼠的属性仅用于回归测试。

- 橘猫运行 `npm run test:web:first-fight -- --orange`，检查动作切换、重播与跳过。
- 美国短毛猫运行 `npm run test:web:first-fight -- --american`，检查银纹卷风、普攻、受击、舔爪、重播与跳过。布阵时保持上阵约 6 秒可看到探听。
- 暹罗猫用 `?battleTest=siamese-v4` 检查风铃探远，`siamese-six` 检查多人遮挡，`siamese-repeat` 检查后续普攻与重复施放，`siamese-outside` 用仅测试的 4 格目标检查无普攻时的落爪。
- 孟加拉猫用 `node tools/test-bengal-effects.mjs` 检查摘星落桂的首放、单段、六猫三鼠、复放、战报和清理。`npm run test:web:first-fight -- --motion` 检查命中、受击和扣血同步。
- 折耳猫用 `node tools/test-fold-effects.mjs` 检查首次与重复、接掌、仅治疗、不自疗、跳过和重播。本地 `?battleTest=fold-six&foldTier=1` 可手动切换 1–3 档，普通战斗固定第三档，分档条件另定。
- 俄罗斯蓝猫用 `?battleTest=russian-v4` 检查月瞳凝视、普攻、半血并爪及胜利。布阵追影在四轮待机后出现。`?battleTest=russian-repeat` 可复测第二次施放省略标签。
- 狸花猫运行 `npm run test:web:first-fight -- --lihua`，检查低扑后恢复直爪普攻，以及受击、舔爪、重播与跳过。

### 本地试玩

在 Creator 中构建 Web Mobile，输出到 `game/cocos/build/web-mobile`。在 `game/` 运行 `npm run play:local`，打开 [本地试玩](http://127.0.0.1:41736/)。从章节选择开始，通关前三章后可进入自由章。以后使用同一浏览器和同一地址可继续使用永久解锁。

### Web 首战验收

安装项目依赖并构建最新的 Web Mobile 后，在 `game/` 运行 `npm run test:web:first-fight`。命令会在临时端口启动本地服务，并使用独立的浏览器会话。可使用已安装的 Google Chrome，也可先运行一次 `npx playwright-core install chromium`。

运行 `node tools/test-norwegian-effects.mjs` 核验挪威森林猫三档、击倒、全挡、部分吸收、无目标和复放。本机 `?battleTest=norwegian-six&norwegianTier=2` 可选择 1–3 档，默认第三档。

三花猫「双蝶追花」随第一章招募。运行 `node tools/test-calico-effects.mjs` 验证三档、护盾、击倒、标记转移和复放。本机 `?battleTest=calico-six&calicoTier=2` 可选档，正式默认第三档。

玳瑁猫「灯下解千结」随第一章招募。构建 Web Mobile 后运行 `node tools/test-tortoiseshell-effects.mjs` 验证三档、站位、降防到期和复放。仅本机测试可用 `?battleTest=tortoiseshell-six&tortoiseshellTier=2` 切档。

运行 `node tools/test-tuxedo-effects.mjs` 核验奶牛猫首放、三档、到期、复放和探索选敌。本机 `?battleTest=tuxedo-six&tuxedoTier=2` 可选择 1–3 档，默认第三档。

运行 `node tools/test-siberian-effects.mjs` 核验西伯利亚猫三档授盾与挡伤、警戒叠盾、破盾、复放和重播。本机 `?battleTest=siberian-six&siberianTier=2` 可选择 1–3 档，默认第三档。

运行 `node tools/test-british-effects.mjs` 核验英短首放、三档命中、冷却普攻、复放、击倒、全挡、部分吸收、跳过及重播。本机 `?battleTest=british-six&britishTier=2` 可选择 1–3 档，未指定时为三档。

运行 `node tools/test-sphynx-effects.mjs` 验证三档护盾、满血普攻、首次标签、重复施放、挡伤、跳过与重播。仅本机 `?battleTest=sphynx-six&sphynxTier=1` 可手动指定档位 1–3，长局使用 `sphynx-repeat`。默认第三档，无自动切档。

验收从章节选择进入第一场，确认招募斯芬克斯并将它从候补拖到美短后方。检查亲和还差 1 只、首次「借你一暖」护住美短、第 2 和第 3 回合分别挡下 12 点与 6 点，以及结算共挡下 18 点。首次直接跳过、重播后跳过和完整播放都核对终局、奖励与贡献。

羁绊对照另走美短＋橘猫，验证拖拽预览与撤回、捕猎 2 档开场展示。下一场加入狸花升到捕猎 3 档，检查真正标记敌人时闪现的捕猎图标。

单独复验布阵时运行 `npm run test:web:first-fight -- --formation`。脚本分别用鼠标和模拟触屏检查短按详情、有效格高亮、悬停交换、拖出取消，以及猫咪上场和换位。

#### 战斗品质验收

| 改进 | 可复验结果 | 专项参数 |
| --- | --- | --- |
| 治疗归因与受击反馈 | 显示治疗技能、羁绊或强化来源，区分全挡、部分挡和纯扣血。首战分两次挡下 12 点和 6 点 | 完整回归、`--feedback` |
| 命中与技能动作 | 美短普攻和孟加拉逐段命中的出手、受击、生命变化和飘字同帧。银纹卷风、摘星落桂和借你一暖有各自的视觉提示 | 完整回归、`--motion` |
| [攻击节奏和五档飘字](../版本对比/README.md) | 检查最大生命值占比阈值、动作档位、扣血与切换时刻 | Node 24 下运行 `node --experimental-strip-types --test tools/attack-feel.test.mjs` |
| 密集战斗信息 | 常驻生命与状态，行动者用实线圈标出，目标用角标标出。精确生命和盾量随焦点显示 | `--hud` |
| 手机战报和触区 | 摘要固定，9 回合和 25 回合战报均可滚到终局。320×568 下正文约 14.2 CSS px，回放操作热区至少 44×44 CSS px | `--report` |
| 开场与转场 | 十单位的六份强化盾同拍，开启美短首次标签后首次扣血约 5 秒，超过原 2.5 秒目标。加载时保留备战画面并取消未完成的拖拽，资源失败后可重试。自然终局的展示时间从画面出现时计算 | `--pacing` |

使用 `npm run test:web:first-fight -- <专项参数>` 单独复验，或运行完整 Web 回归。完整播放和跳过共享终局、奖励与贡献。当前验收覆盖浏览器渲染与模拟触屏，真机手势区和玩家试读、技能辨识仍待验证。

### 固定战况

用本机 HTTP 服务打开预览或 Web Mobile 构建，在地址后附加下列参数。战况配置位于 `data/demo/phase3-battles.json`，入口只在回环地址启用。

| 参数 | 验收内容 |
| --- | --- |
| `?battleTest=bengal-one` | 首段结束战斗，画面和战报各显示一段命中 |
| `?battleTest=bengal-two` | 同一次「摘星落桂」显示两段命中，跳过和完整播放的末帧均保留孟加拉 10.8 点护盾 |
| `?battleTest=feedback` | 检查技能、国王重击、治疗、生成护盾与吸收、捕猎标记及退场 |
| `?battleTest=report-limit` | 复现 25 回合平局，验证手机战报可以滚到终局状态 |

## 核心测试

在 `game/` 目录运行以下命令。

```bash
npm test
npm run check-imports
npm run typecheck
```

运行 `npm run regress:rc1` 可重现固定抽样的第一章通关、旧章招募、开局 4/5 金币对照及第三章和自由章 Boss 专项战况。
