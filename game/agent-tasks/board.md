# 代理任务：board

只能创建或修改 `scripts/core/board/**` 和 `tests/board.test.ts`。

禁止修改 contracts。格子算法已经在 `createBoardLayout`。本模块只按名称取出两份布局，不要重算格数。

导出：

- `formalBoard(): BoardLayout`
- `demoBoard(): BoardLayout`

把下面的测试原样写入 `tests/board.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/board.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { createBoardLayout } from "../scripts/core/contracts/index.ts";
import { demoBoard, formalBoard } from "../scripts/core/board/index.ts";

test("board module exposes the formal and demo layouts", () => {
  assert.deepEqual(formalBoard(), createBoardLayout("formal-2x2"));
  assert.deepEqual(demoBoard(), createBoardLayout("demo-2x3"));
});
```
