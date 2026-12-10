import assert from "node:assert/strict";
import test from "node:test";
import { createInitialRun, type FormationSlot } from "../scripts/core/contracts/index.ts";
import { placeUnit } from "../scripts/core/formation/index.ts";

const board = (slotId: number): FormationSlot => ({ zone: "board", slotId });
const bench = (slotId: number): FormationSlot => ({ zone: "bench", slotId });

test("movement and swapping use logical locations across board and bench", () => {
  const run = createInitialRun("chapter");
  run.board[0] = "demo-cat-a";
  run.board[2] = "demo-cat-c";
  run.bench[0] = "demo-cat-b";
  assert.deepEqual(placeUnit(run, { from: board(0), to: bench(3) }), { ok: false, reason: "unknown-slot" });
  assert.deepEqual(placeUnit(run, { from: board(5), to: bench(1) }), { ok: false, reason: "empty-source" });
  const swapped = placeUnit(run, { from: board(0), to: bench(0) });
  assert.ok(swapped.ok);
  assert.equal(swapped.run.board[0], "demo-cat-b");
  assert.equal(swapped.run.bench[0], "demo-cat-a");
  const exchanged = placeUnit(swapped.run, { from: board(2), to: board(0) });
  assert.ok(exchanged.ok);
  assert.equal(exchanged.run.board[0], "demo-cat-c");
  const benched = placeUnit(exchanged.run, { from: board(0), to: bench(1) });
  assert.ok(benched.ok);
  assert.equal(benched.run.board[0], null);
  assert.equal(benched.run.bench[1], "demo-cat-c");
  assert.equal(run.board[0], "demo-cat-a");
});
