import assert from "node:assert/strict";
import test from "node:test";
import { createBoardLayout } from "../scripts/core/contracts/index.ts";
import { demoBoard, formalBoard } from "../scripts/core/board/index.ts";

test("board module exposes the formal and demo layouts", () => {
  assert.deepEqual(formalBoard().slots.map(({ id, row, index, rangeRequired }) => [id, row, index, rangeRequired]), [
    [0, "front", 1, 1],
    [1, "front", 0, 2],
    [2, "front", 2, 2],
    [3, "back", 0, 3],
    [4, "back", 1, 3],
    [5, "back", 2, 3],
  ]);
  assert.deepEqual(demoBoard(), createBoardLayout("demo-2x3"));
});
