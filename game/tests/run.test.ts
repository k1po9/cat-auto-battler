import assert from "node:assert/strict";
import test from "node:test";
import { createInitialRun } from "../scripts/core/contracts/index.ts";
import { createRunStore } from "../scripts/core/run/index.ts";

test("run store starts empty and clears without keeping a copy", () => {
  const store = createRunStore();
  assert.equal(store.current(), null);
  const run = createInitialRun("demo-theme-1");
  run.board[0] = "demo-cat-a";
  store.replace(run);
  const loaded = store.current();
  assert.equal(loaded?.board[0], "demo-cat-a");
  loaded?.board.push("demo-cat-b");
  assert.equal(store.current()?.board.length, 6);
  store.clear();
  assert.equal(store.current(), null);
  const seeded = createInitialRun("demo-theme-1");
  seeded.fightIndex = 4;
  const seededStore = createRunStore(seeded);
  seeded.fightIndex = 0;
  assert.equal(seededStore.current()?.fightIndex, 4);
});
