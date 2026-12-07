# 代理任务：synergy

只能创建或修改 `scripts/core/synergy/**` 和 `tests/synergy.test.ts`。

禁止修改 contracts。简报 D-028 已经定了捕猎、探索、警戒、亲和和 2/3/4 累积。各档百分比、护盾量、治疗量和减伤比例还没定，写在 `docs/06_羁绊.md`。本任务不要把这些待定数字写进代码。`evaluate` 只接收场上标签，不能另加“是否选中”的参数。在数字定下来之前，无论标签是什么，都返回空数组。

导出 `createSynergyTable(definitions: readonly SynergyDefinition[]): SynergyTable`。本阶段无论定义和标签是什么，都返回空数组。

把下面的测试原样写入 `tests/synergy.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/synergy.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { createSynergyTable } from "../scripts/core/synergy/index.ts";

test("synergy table stays empty until thresholds exist", () => {
  const table = createSynergyTable([{ id: "demo-main" }, { id: "demo-aux" }]);
  assert.deepEqual(table.evaluate(["outline-round", "outline-long"]), []);
  assert.deepEqual(createSynergyTable([]).evaluate([]), []);
});
```
