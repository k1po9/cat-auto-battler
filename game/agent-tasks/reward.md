# 代理任务：reward

只能创建或修改 `scripts/core/reward/**` 和 `tests/reward.test.ts`。

本任务书记录冻结 contracts 的核心骨架阶段，策略返回原局内数据的副本。正式的金币、强化三选一和效果接入见 [战后奖励与临时强化接入](../RULEMAP.md#战后奖励与临时强化接入)。

导出 `createEmptyRewardPolicy(): RewardPolicy`。`apply` 返回新的局对象和 `tempBuffs` 副本，不修改入参。

把下面的测试原样写入 `tests/reward.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/reward.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { createInitialRun } from "../scripts/core/contracts/index.ts";
import { createEmptyRewardPolicy } from "../scripts/core/reward/index.ts";

test("empty reward keeps the run unchanged", () => {
  const run = createInitialRun("demo-theme-1");
  run.tempBuffs = [{ id: "existing" }];
  const record = { events: [{ type: "end" as const, winner: "player" as const }], winner: "player" as const };
  const next = createEmptyRewardPolicy().apply(record, run);
  next.tempBuffs.push({ id: "new" });
  assert.deepEqual(run.tempBuffs, [{ id: "existing" }]);
  assert.equal(next.purchaseCount, 0);
  assert.deepEqual(next.tempBuffs, [{ id: "existing" }, { id: "new" }]);
});
```

断言的最后一行是在结果副本上 push 之后的期望。入参必须仍只有 `existing`。
