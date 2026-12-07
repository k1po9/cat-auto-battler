# 代理任务：synergy

只能创建或修改 `scripts/core/synergy/**` 和 `tests/synergy.test.ts`。

禁止修改 contracts。不要写人数门槛、层数或效果数值。`evaluate` 只接收场上标签，不能另加“是否选中”的参数。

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
