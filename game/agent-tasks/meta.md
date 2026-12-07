# 代理任务：meta

只能创建或修改 `scripts/core/meta/**` 和 `tests/meta.test.ts`。

禁止修改 contracts 和其他模块。不要在存储里写解锁规则；解锁由 `settleFight` 计算，这里只保存 `MetaState`。

导出 `createMetaStore(initial?: MetaState): MetaStore`。缺省状态等于 `emptyMeta()`。`save` 和 `load` 都使用副本，调用方事后修改数组不能串改存储。

把下面的测试原样写入 `tests/meta.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/meta.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { emptyMeta } from "../scripts/core/contracts/index.ts";
import { createMetaStore } from "../scripts/core/meta/index.ts";

test("meta store keeps an isolated copy", () => {
  const store = createMetaStore();
  assert.deepEqual(store.load(), emptyMeta());
  const next = store.load();
  next.unlockedCatIds.push("demo-cat-a");
  assert.deepEqual(store.load().unlockedCatIds, []);
  store.save({ unlockedCatIds: ["demo-cat-a"], clearedChapterIds: ["demo-theme-1"] });
  const loaded = store.load();
  loaded.clearedChapterIds.push("other");
  assert.deepEqual(store.load(), {
    unlockedCatIds: ["demo-cat-a"],
    clearedChapterIds: ["demo-theme-1"],
  });
});
```
