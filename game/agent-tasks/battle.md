# 代理任务：battle

只能创建或修改 `scripts/core/battle/**` 和 `tests/battle.test.ts`。

本任务书记录核心骨架阶段，类型和战斗结算均按占位契约冻结。正式流程、推荐算法和验收见 [自动战斗结算机制](../../docs/07_自动战斗结算机制.md)。

导出：

- `createDemoBattleResolver(): BattleResolver`
- `createTurnBattleResolver(): BattleResolver`

Demo 结算器按 `DEMO_FIGHT_WINNERS` 和 `input.fightIndex` 返回 `{ events: [{ type: "end", winner }], winner }`。未知场次抛出 `error.name === "UnknownFight"`。

正式回合结算器的 `resolve` 一律抛出 `actionOrderUndecided()`，不能返回胜负。

把下面的测试原样写入 `tests/battle.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/battle.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_FIGHT_WINNERS, createBoardLayout } from "../scripts/core/contracts/index.ts";
import { createDemoBattleResolver, createTurnBattleResolver } from "../scripts/core/battle/index.ts";

const input = {
  fightIndex: 0,
  player: [],
  enemy: [],
  layout: createBoardLayout("demo-2x3"),
};

test("demo resolver plays the frozen winner script", () => {
  const resolver = createDemoBattleResolver();
  assert.deepEqual(resolver.resolve(input), {
    events: [{ type: "end", winner: "player" }],
    winner: "player",
  });
  assert.equal(resolver.resolve({ ...input, fightIndex: 1 }).winner, DEMO_FIGHT_WINNERS[1].winner);
  assert.throws(() => resolver.resolve({ ...input, fightIndex: 2 }), (error: unknown) => {
    return error instanceof Error && error.name === "UnknownFight";
  });
});

test("turn resolver does not invent an action order", () => {
  assert.throws(() => createTurnBattleResolver().resolve(input), (error: unknown) => {
    return error instanceof Error && error.name === "ActionOrderUndecided";
  });
});
```
