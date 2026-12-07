# 代理任务：run

只能创建或修改 `scripts/core/run/**` 和 `tests/run.test.ts`。

禁止修改 contracts 和其他模块。不要在这里判断胜负。局的形状用 `createInitialRun`，不要另写一份字段。

导出 `createRunStore(initial?: RunState | null): RunStore`。缺省 `current()` 为 `null`。`replace` 保存副本，`current` 返回副本，`clear` 回到 `null`。

把下面的测试原样写入 `tests/run.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/run.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { createInitialRun } from "../scripts/core/contracts/index.ts";
import { createRunStore } from "../scripts/core/run/index.ts";

test("run store starts empty and clears without keeping a copy", () => {
  const store = createRunStore();
  assert.equal(store.current(), null);
  const run = createInitialRun("demo-theme-1");
  run.ownedCatIds = ["demo-cat-a"];
  store.replace(run);
  const loaded = store.current();
  assert.deepEqual(loaded?.ownedCatIds, ["demo-cat-a"]);
  loaded?.ownedCatIds.push("demo-cat-b");
  assert.deepEqual(store.current()?.ownedCatIds, ["demo-cat-a"]);
  store.clear();
  assert.equal(store.current(), null);
  const seeded = createInitialRun("demo-theme-1");
  seeded.fightIndex = 4;
  const seededStore = createRunStore(seeded);
  seeded.fightIndex = 0;
  assert.equal(seededStore.current()?.fightIndex, 4);
});
```
