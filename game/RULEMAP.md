# 简报编号对照

规则正文只在 `docs/00_项目简报.md`。这里只写改哪一处。

| 编号 | 目录 |
| --- | --- |
| D-003 离散回合 | `scripts/core/battle`。回合顺序未定，正式结算器必须抛出 `ActionOrderUndecided` |
| D-004 招募与选择 | `scripts/core/recruit` |
| D-006 主羁绊和辅助羁绊 | 章节数据由 `content` 读取。效果在 `synergy` |
| D-007 通关解锁 | `contracts/settle.ts` 的 `settleFight`。流程只调用它 |
| D-008 三个主题章后自由章 | 常数 `THEME_CHAPTERS_BEFORE_FREE`。本阶段不排自由关 |
| D-010 D-011 倾斜但其他猫仍在 | `recruit/weights.ts`。当前权重恒为 1 |
| D-013 失败从本章重来 | `settleFight` 在失败时把 run 置空 |
| D-014 局内清空、解锁留下 | `settleFight` 与 `run` 的存储 |
| D-015 2×3 与三种站位 | 简报已改。代码仍是 `formal-2x2`，`selectTargetByRange` 在距离或优先级未定时空返回。实现任务再改格子 |
| D-016 三份图片路径 | `CatDefinition` 的三个路径字段。画面目录以后再填 |
| D-022 商店价格 | `purchaseCost` 与 `REFRESH_PRICE`。刷新的 +1 还没有累计方式 |
| D-023 每章 5 场 | `FORMAL_FIGHT_COUNT`。Demo 章是 `DEMO_FIGHT_COUNT` |
| D-024 只预留临时强化 | `reward` 返回原局内状态。列表留在 `RunState.tempBuffs` |
| D-025 暂定 12 只 | `FORMAL_ROSTER_TARGET`。正式目录是空的 |
| D-026 固定敌人配置 | `enemy`。正式配置是空表 |
| D-027 平台顺序 | `scripts/platform`。本阶段不接 SDK |
| U-002 准备和战斗怎么穿插 | `flow` 固定为开始、招募、放置、战斗。不另排节点 |
| U-003 刷新 +1 与战后奖励 | 不在价格函数里发明累计。`reward` 不发奖 |
| U-004 换位 | `formation` 只有放入空位 |
| U-006 重复招募、强化种类 | `addOwnedCat` 对重复 id 返回 `duplicate-undecided` |
| D-028 四系与 2/3/4 | 设计在 `docs/06_羁绊.md`。`synergy` 的 `evaluate` 仍返回空数组，不写待定数字 |
| U-007 羁绊各档数字 | 同上。数字未定前不要写进 `evaluate` |
| U-008 倾斜倍率 | `recruit/weights.ts` |
| U-009 五场敌人 | `data/formal/enemies.json` 保持空表 |
| U-010 属性、伤害、距离 | 猫的定义里没有这些字段 |
| U-012 名册和章节分配 | `data/formal/catalog.json` 保持空表 |
| U-016 行动顺序和攻击优先级 | `battle/turn.ts` 抛出 `ActionOrderUndecided` |

Demo 占位不回写简报：3 只猫、棋盘 `demo-2x3`、2 场战斗、写死候选。
