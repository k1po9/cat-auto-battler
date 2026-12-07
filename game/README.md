# 游戏核心

玩法规则只看 `docs/00_项目简报.md`。本目录不复制第二套规则。

`scripts/core/contracts` 是已经冻结的类型和纯函数。并行编写时不要改它。`data/demo` 里的 3 只猫、2×3 和 2 轮是占位。`data/formal` 里的正式名册和敌人分配还是空的。

新窗口从 `PROMPT.md` 开始。分工和收口步骤在 `PARALLEL.md`。编号对照在 `RULEMAP.md`。

这里还没有 Cocos 工程。测试不打开编辑器：

```bash
cd game
npm run test:ready
npm run check-imports
```
