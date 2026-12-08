# 并行编写约束

本文件给执行代理看。玩法以 `docs/00_项目简报.md` 为准。类型和已定纯函数以 `scripts/core/contracts` 为准。两边冲突时，停止并报告，不要另写一套。

## 已经冻结，任何代理都不能改

- `scripts/core/contracts/**`
- `data/demo/*.json`
- `data/formal/*.json`
- `tools/check-imports.mjs`
- `tools/run-tests.mjs`
- `tests/contracts.test.ts`
- `tests/imports.test.ts`
- `docs/00_项目简报.md`
- `docs/01_自走棋.md`
- `docs/02_猫咪.md`

可以改的测试只有各代理自己的 `tests/<模块>.test.ts`，以及收口时的 `tests/flow.test.ts` 和 `tests/bootstrap.test.ts`。测试断言按 `agent-tasks/` 里的原文创建，不要放宽。

## 目录所有权

同一层的模块互相不 import。`flow` 只 import `contracts`，具体实现从参数传入。只有 `scripts/core/bootstrap.ts` 可以把模块接在一起。

| 代理 | 只能创建或修改 | 任务书 |
| --- | --- | --- |
| content | `scripts/core/content/**`、`tests/content.test.ts` | `agent-tasks/content.md` |
| meta | `scripts/core/meta/**`、`tests/meta.test.ts` | `agent-tasks/meta.md` |
| run | `scripts/core/run/**`、`tests/run.test.ts` | `agent-tasks/run.md` |
| board | `scripts/core/board/**`、`tests/board.test.ts` | `agent-tasks/board.md` |
| recruit | `scripts/core/recruit/**`、`tests/recruit.test.ts` | `agent-tasks/recruit.md` |
| formation | `scripts/core/formation/**`、`tests/formation.test.ts` | `agent-tasks/formation.md` |
| battle | `scripts/core/battle/**`、`tests/battle.test.ts` | `agent-tasks/battle.md` |
| synergy | `scripts/core/synergy/**`、`tests/synergy.test.ts` | `agent-tasks/synergy.md` |
| reward | `scripts/core/reward/**`、`tests/reward.test.ts` | `agent-tasks/reward.md` |
| enemy | `scripts/core/enemy/**`、`tests/enemy.test.ts` | `agent-tasks/enemy.md` |

收口由派出这些代理的那个窗口亲自做，不再并行：

- `scripts/core/flow/**`
- `scripts/core/bootstrap.ts`
- `tests/flow.test.ts`
- `tests/bootstrap.test.ts`

本阶段不创建 Cocos 工程，不写 `scripts/view` 和 `scripts/platform` 里的实现，不提交 git。

## 导入

相对路径以 `.ts` 结尾。模块文件只能引用本目录、`contracts` 和 `node:`。`content` 可以读目录数据里的 `catalog.json`。`enemy` 可以读 `enemies.json`。用 `node:fs` 和 `JSON.parse` 读取，路径相对 `import.meta.url`。

`npm run check-imports` 会拒绝跨模块引用，也会拒绝 `cc` 和 `cocos`。

## 本阶段的临时闸门

以下记录核心骨架阶段的占位行为。后续正式商店接入见 [商店与招募改造清单](RULEMAP.md#商店与招募改造清单)。

- 同一局里第二次加入同一只猫，返回 `duplicate-undecided`，不合成。
- 正式回合结算器一律抛出 `ActionOrderUndecided`，不编行动顺序。
- 攻击距离缺失或优先级未定时，`selectTargetByRange` 返回 `null`。
- 刷新价格只暴露 `{ base: 1, increment: 1 }`，不累计、不重置、不扣金币。
- 羁绊表在本阶段作为占位，收到标签仍返回空数组。正式机制见 D-028、D-029，首轮测试参数见 [羁绊](../docs/06_羁绊.md)。
- 奖励策略不修改局内状态。
- 正式猫表和正式敌人表保持为空。

## 统一

十个模块的测试和导入检查都通过之后，再写流程。

`scripts/core/flow/index.ts` 导出 `createChapterFlow(deps: ChapterFlowDeps): ChapterFlow`。它不 import 具体模块。

- `start(chapterId)`：目录里没有这个章节就抛出 `name` 为 `ChapterNotFound` 的错误。否则用 `createInitialRun` 替换当前局并返回副本。
- `offer()`：没有当前局就抛出 `RunMissing`。候选猫是本章 `catIds`，再加上已解锁且目录里存在的猫，按 id 去重，保持先章节、后解锁的顺序。调用 `recruit.offer`，权重用依赖里的 `weighting`，随机源用依赖里的 `random`。记住这次候选。
- `take(catId)`：不在上一次候选里，返回 `not-offered`。否则调用 `addOwnedCat`。成功时再 `recordPurchase`，写入存储并返回新局。重复猫不增加购买次数。
- `place(command)`：没有当前局就抛出 `RunMissing`。调用 `place`。成功时写入返回的局。
- `fight()`：没有当前局就抛出 `RunMissing`。`enemies.get` 为空就抛出 `EnemyConfigMissing`。玩家单位来自当前站位，`side` 为 `player`。调用战斗结算、奖励策略和占位羁绊表，然后调用 `settleFight`。保存返回的 meta。`run` 为空就清空存储，否则写入。返回 `{ outcome, record }`。正式羁绊改在开战时按部署阵容计算并锁定，见 D-028。

`scripts/core/bootstrap.ts` 导出 `createDemoApp()` 和 `createFormalApp()`，两个都返回 `ChapterFlow`。

Demo 装配使用：`readDemoCatalog`、`createMetaStore`、`createRunStore`、`demoBoard`、`createDemoRecruitPolicy`、`uniformWeighting`、`placeUnit`、`createDemoBattleResolver`、`createSynergyTable([])`、`createEmptyRewardPolicy`、`readDemoEnemies`、随机函数恒返回 `0`。

正式装配使用：`readFormalCatalog`、`formalBoard`、`createFormalRecruitPolicy`、`createTurnBattleResolver`、`readFormalEnemies`，其余与 Demo 相同。

收口测试按 `agent-tasks/unify.md` 原文创建。然后在 `game/` 运行：

```bash
npm test
npm run check-imports
npm run typecheck
```

三件都要通过。最后说明每个目录的导出，以及失败清空和最后一场胜利解锁分别由哪个测试覆盖。
