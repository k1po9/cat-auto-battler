# 代理任务：formation

只能创建或修改 `scripts/core/formation/**` 和 `tests/formation.test.ts`。

本任务书记录冻结 contracts 的骨架阶段，当时只实现空位放置。正式换位和候补接入见 [布阵与阵容管理待改造](../../docs/04_开发准备.md#45-布阵与阵容管理待改造)。

导出 `placeUnit: PlaceUnit`。检查顺序必须是：

1. 格子不在布局里：`unknown-slot`
2. 猫不在 `ownedCatIds`：`cat-not-owned`
3. 这只猫已经有格子：`already-placed`
4. 格子上已有别的猫：`occupied`

成功时返回新的 `run`，原对象的 `placements` 不变。

把下面的测试原样写入 `tests/formation.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/formation.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { createBoardLayout, createInitialRun } from "../scripts/core/contracts/index.ts";
import { placeUnit } from "../scripts/core/formation/index.ts";

const layout = createBoardLayout("demo-2x3");

function owned() {
  const run = createInitialRun("demo-theme-1");
  run.ownedCatIds = ["demo-cat-a", "demo-cat-b"];
  return run;
}

test("placement checks happen in a fixed order", () => {
  const run = owned();
  assert.equal(placeUnit(layout, run, { catId: "missing", slot: { row: "back", index: 9 } }).ok, false);
  assert.deepEqual(
    placeUnit(layout, run, { catId: "missing", slot: { row: "back", index: 9 } }),
    fail("unknown-slot"),
  );
  assert.deepEqual(placeUnit(layout, run, { catId: "missing", slot: { row: "back", index: 0 } }), fail("cat-not-owned"));
  const placed = placeUnit(layout, run, { catId: "demo-cat-a", slot: { row: "back", index: 0 } });
  assert.equal(placed.ok, true);
  if (!placed.ok) return;
  assert.deepEqual(placeUnit(layout, placed.run, { catId: "demo-cat-a", slot: { row: "front", index: 1 } }), fail("already-placed"));
  assert.deepEqual(placeUnit(layout, placed.run, { catId: "demo-cat-b", slot: { row: "back", index: 0 } }), fail("occupied"));
  assert.deepEqual(run.placements, []);
});

function fail(reason: string) {
  return { ok: false, reason };
}
```

注意：测试里第一次 `unknown-slot` 用了 `assert.equal(..., false)` 只看 `ok`。实现仍要返回上面的原因码。第二个断言检查完整结果。
