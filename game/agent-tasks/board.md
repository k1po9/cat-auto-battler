# 代理任务：board

简报 D-015 的正式棋盘已经是 2×3，并分前排、战士、远程三种站位。这份任务是已经完成的冻结步骤，测试仍对比 `formal-2x2`。不要按这份测试把正式棋盘改回去，也不要在本任务里改 contracts。新的棋盘实现另开任务。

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
