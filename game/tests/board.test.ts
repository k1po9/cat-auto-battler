import assert from "node:assert/strict";
import test from "node:test";
import { createBoardLayout } from "../scripts/core/contracts/index.ts";
import { demoBoard, formalBoard } from "../scripts/core/board/index.ts";

test("board module exposes the formal and demo layouts", () => {
  assert.deepEqual(formalBoard(), createBoardLayout("formal-2x2"));
  assert.deepEqual(demoBoard(), createBoardLayout("demo-2x3"));
});
