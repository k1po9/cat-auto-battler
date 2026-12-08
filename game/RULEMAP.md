# 简报编号对照

规则正文只在 `docs/00_项目简报.md`。这里只写改哪一处。

| 编号 | 目录 |
| --- | --- |
| D-003 离散回合 | `scripts/core/battle`。当前正式结算器仍是占位，会抛出 `ActionOrderUndecided` |
| D-004 招募与选择 | `scripts/core/recruit` |
| D-006 主羁绊和辅助羁绊 | 章节数据由 `content` 读取。效果在 `synergy` |
| D-007 通关解锁 | `contracts/settle.ts` 的 `settleFight`。流程只调用它 |
| D-008 三个主题章后自由章 | 常数 `THEME_CHAPTERS_BEFORE_FREE`。本阶段不排自由关 |
| D-010、D-011 羁绊软权重 | `recruit/weights.ts` 和 `bootstrap.ts`。当前装配统一权重 1 |
| D-012 未选中的羁绊也能激活 | 正式激活只看部署阵容。章节选择用于招募权重 |
| D-013 失败从本章重来 | `settleFight` 在失败时把 run 置空 |
| D-014 局内清空、解锁留下 | `settleFight` 与 `run` 的存储 |
| D-015 2×3 与三种站位 | 简报已改。代码仍是 `formal-2x2`，`selectTargetByRange` 在距离或优先级未定时空返回。实现任务再改格子 |
| D-016 三份图片路径 | `CatDefinition` 的三个路径字段。画面目录以后再填 |
| D-022 候选组与刷新 | `flow/index.ts`、`contracts/chapter-flow.ts` 和 `contracts/shop.ts`。当前只有候选生成和价格预览 |
| D-023 每章 5 场 | `FORMAL_FIGHT_COUNT`。Demo 章是 `DEMO_FIGHT_COUNT` |
| D-024 局内成长采用临时强化 | 当前核心骨架通过 `RunState.tempBuffs` 预留本章已取得的强化 ID |
| D-025 暂定 12 只 | `FORMAL_ROSTER_TARGET`。正式目录是空的 |
| D-026 固定敌人配置 | `enemy`。正式配置是空表 |
| D-027 平台顺序 | `scripts/platform`。本阶段不接 SDK |
| U-002 章节额外节点 | `flow` 的基础准备、战斗和结算按 D-022、D-023 接入 |
| U-004 换位 | `formation` 只有放入空位 |
| U-006 强化再平衡 | 首批 16 项的 V0.1 参数见 [战后奖励与临时强化](../docs/07_战后奖励与临时强化.md#首批强化) |
| D-028 四系计数与战前锁档 | `synergy.evaluate` 当前接收平铺标签、返回空数组，`flow` 在战后调用。正式接入需要以各方实际部署的单位为计数依据，在战斗开始时锁定档位 |
| D-029 四系效果 | 触发条件、作用对象与数据约束见 [羁绊](../docs/06_羁绊.md)。战斗运行时尚未接入效果 |
| D-030 候选资格与禁止重复招募 | `flow/index.ts` 构造资格集合，`contracts/run.ts` 保留购买时的重复校验 |
| D-031 章节金币 | `contracts/run.ts`、`contracts/shop.ts`、`contracts/settle.ts` 与 `flow/index.ts` |
| D-032 分进度抽稀有度 | `contracts/catalog.ts`、`contracts/recruit.ts` 和 `recruit/policy.ts` |
| D-033 战后奖励与章节结束清理 | `flow/index.ts`、`contracts/settle.ts` 和 `reward/` |
| D-034、D-035 强化候选及效果复用 | `contracts/reward.ts`、`contracts/run.ts` 与战斗运行时。见 [战后奖励与临时强化接入](#战后奖励与临时强化接入) |
| D-036 计算与播放分离 | `BattleResolver` 先返回完整 `BattleRecord`，Cocos 播放事件。契约与模块的接入见 [自动战斗结算机制](../docs/07_自动战斗结算机制.md#10-模块划分与现有契约) |
| U-007 羁绊平衡 | [V0.1 初始测试参数](../docs/06_羁绊.md#四系效果) 用于首轮测试，最终数值待定 |
| U-008 概率再平衡 | 按正式候选池、进度档位和羁绊分布验证 |
| U-009 五场敌人 | `data/formal/enemies.json` 保持空表 |
| U-010 属性、伤害公式、距离与难度 | 当前猫的定义未接入正式战斗属性。V0.1 参数与公式见 [伤害计算公式](../docs/07_自动战斗结算机制.md#5-伤害计算公式) |
| U-012 名册和章节分配 | `data/formal/catalog.json` 保持空表 |
| U-016 行动、回合、选敌和技能 | 推荐固定队列、同速交替和技能时序见 [自动战斗结算机制](../docs/07_自动战斗结算机制.md) |
| U-017 通用护盾结算 | 吸收、同源刷新和到期方案仍待确认。见 [治疗、护盾与状态](../docs/07_自动战斗结算机制.md#6-治疗护盾与状态) |
| U-018、U-019、U-020 | 候补区容量、候选耗尽、可选商店扩展见 [项目简报](../docs/00_项目简报.md#还没定的) |
| U-021、U-022 | 强化候选补足、战术触发细节见 [战后奖励与临时强化](../docs/07_战后奖励与临时强化.md#待定依赖) |
| U-023 战斗终局与回合上限 | 当前 `BattleWinner` 只有玩家和敌方。建议战报保留平局，章节结算映射为失败。20 回合为待验证参数 |

Demo 占位不回写简报：3 只猫、棋盘 `demo-2x3`、2 场战斗、写死候选。

## 商店与招募改造清单

按 D-010、D-011、D-022、D-030 至 D-032 实现正式商店。下表记录当前骨架和接入工作。抽样顺序见 [本项目商店与招募结论](../docs/01_自走棋.md#5108-本项目商店与招募结论)。

| 改造项 | 当前代码 | 实现要求 |
| --- | --- | --- |
| 候选资格 | `candidateCats` 对本章和永久解锁 ID 做并集，对自由章也传入本章猫。生成前未过滤 `ownedCatIds`，购买时才由 `addOwnedCat` 拒绝重复 | 按章节类型构造集合，按猫咪 ID 去重，抽取前排除已拥有的猫。购买时仍校验当前资格，替换表明规则尚未确定的 `duplicate-undecided`。见 [章节流程](scripts/core/flow/index.ts) 和 [局内状态](scripts/core/contracts/run.ts) |
| 每组一次购买 | `offered` 是流程的局部数组。`take` 成功后仍可购买同组另一只，普通胜利进入下一场时旧组也仍在 | 记录当前候选组及其可购买状态。成功购买时一次提交入队、扣费、购买计数和关闭整组。拒绝旧组、无效候选、重复购买和余额不足的请求，失败时保持状态一致。见 [章节流程](scripts/core/flow/index.ts) 和 [流程契约](scripts/core/contracts/chapter-flow.ts) |
| 自动候选与主动刷新 | `offer()` 每次调用都会抽取。`previewRefresh()` 只返回 `{ base: 1, increment: 1 }`。没有准备阶段自动生成、刷新扣费或累计 | 分开读取当前组与主动刷新。进入每个准备阶段重置刷新次数，并自动生成一组。付费刷新按本阶段已成功刷新次数算下一次费用，成功替换候选并递增计数。余额不足或生成失败时避免重复扣费或丢掉旧组，候选耗尽行为由 U-019 确定。见 [价格契约](scripts/core/contracts/shop.ts) 和 [招募策略](scripts/core/recruit/policy.ts) |
| 金币及胜负结算 | `RunState` 无金币或刷新次数，只有购买次数和场次。`purchaseCost` 已区分首次与后续预览，但 `take` 未校验或扣款。`reward` 为空，胜负结算已推进场次和清空终局状态 | 增加本局金币与本阶段刷新状态，复用成功购买计数确定价格。开局置 4 金币，前四场获胜按已完成场次发放一次固定金币，同批进入 D-033 的强化选择，再结转到下一准备阶段。第五场走现有通关解锁，失败清空局内状态。见 [局内状态](scripts/core/contracts/run.ts)、[胜负结算](scripts/core/contracts/settle.ts) 和 [奖励策略](scripts/core/reward/index.ts) |
| 战斗进度与稀有度抽样 | `fightIndex` 从 0 起，进入战斗和结算时已使用，`RecruitContext` 没有这个参数。`CatDefinition` 也没有稀有度，策略只在整池做一次加权不放回 | 将下一场战斗的 `fightIndex` 传给招募策略，验证 0–1、2–3、4 分别对应三行配置。数据目录提供稀有度，按槽抽档后再在该档内抽猫，组内按 ID 不放回。复用现有带随机源的抽样能力。见 [目录契约](scripts/core/contracts/catalog.ts) 和 [招募契约](scripts/core/contracts/recruit.ts) |
| 主辅羁绊权重 | 章节定义已有主辅 ID，招募却只收到平铺的 `selectedSynergyIds` 和猫的通用标签，正式装配也用统一权重 | 让招募上下文区分主题和自由章，读取猫的主副羁绊，按 D-010 取最高倍率。未匹配的合格猫保留基础权重。见 [权重策略](scripts/core/recruit/weights.ts) 和 [正式装配](scripts/core/bootstrap.ts) |

接入验收覆盖同组第二次购买被拒、已拥有猫不再出现、首购免费后的扣费、刷新费用递增与换阶段重置、三个进度区间的边界、首尾场金币结算、胜负后旧组失效，以及双标签只取最高权重。U-012、U-018、U-019 和 U-008 分别跟踪正式名册、容量、耗尽处理和数值验证。

## 战后奖励与临时强化接入

- 当前流程在胜负结算前调用空的 `RewardPolicy.apply`，还没有强化候选或选择入口。正式接入需按已结束的战斗场次和结果判断奖励资格。前四场胜利各结算一次，选取后进入下一准备阶段，第五场走永久解锁，失败结束本局。见 [章节流程](scripts/core/flow/index.ts)、[奖励契约](scripts/core/contracts/reward.ts) 和 [胜负结算](scripts/core/contracts/settle.ts)。
- 同一候选组只接收一次有效选择，取得的强化 ID 放入 `RunState.tempBuffs`，生成下一组时排除已取得项。进入后续战斗时读取已取得 ID 和实际部署阵容，挂载来源为 `reward` 的统一效果。回合、护盾和战术触发依赖确认后再接入相应项。见 [战后奖励与临时强化](../docs/07_战后奖励与临时强化.md)。
