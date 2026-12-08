# 游戏核心

玩法规则只看 `docs/00_项目简报.md`。本目录不复制第二套规则。

`scripts/core/contracts` 是已经冻结的类型和纯函数。并行编写时不要改它。`data/demo` 里的 3 只猫、2×3 和 2 轮是占位。`data/formal` 里的正式名册和敌人分配还是空的。

核心骨架的原始分工和收口步骤见 `PROMPT.md`、`PARALLEL.md`。正式商店的现有接口差距与接入工作见 [商店与招募改造清单](RULEMAP.md#商店与招募改造清单)。

胜利奖励、强化候选和战斗效果接入见 [战后奖励与临时强化接入](RULEMAP.md#战后奖励与临时强化接入)。

正式战斗的模块边界、事件字段与验收见 [自动战斗结算机制](../docs/07_自动战斗结算机制.md)。

这里还没有 Cocos 工程。测试不打开编辑器：

```bash
cd game
npm run test:ready
npm run check-imports
```
