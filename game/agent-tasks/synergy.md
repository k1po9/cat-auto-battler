# 代理任务：synergy

只能创建或修改 `scripts/core/synergy/**` 和 `tests/synergy.test.ts`。

禁止修改 contracts。本任务书对应工程骨架阶段。`evaluate` 接收平铺的场上标签，返回空数组。正式规则见 D-028、D-029 和 [羁绊](../../docs/06_羁绊.md)，V0.1 参数用于首轮平衡测试。正式接入需按实际部署单位计数并在开战时锁档。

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
