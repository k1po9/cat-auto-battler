import assert from "node:assert/strict";
import test from "node:test";
import { createBoardLayout, createInitialRun } from "../scripts/core/contracts/index.ts";
import { placeUnit } from "../scripts/core/formation/index.ts";

const layout = createBoardLayout("demo-2x3");

function owned() {
  const run = createInitialRun("demo-theme-1");
  run.ownedCatIds = ["demo-cat-a", "demo-cat-b"];
  return run;
}

test("placement checks happen in a fixed order", () => {
  const run = owned();
  assert.equal(placeUnit(layout, run, { catId: "missing", slot: { row: "back", index: 9 } }).ok, false);
  assert.deepEqual(
    placeUnit(layout, run, { catId: "missing", slot: { row: "back", index: 9 } }),
    fail("unknown-slot"),
  );
  assert.deepEqual(placeUnit(layout, run, { catId: "missing", slot: { row: "back", index: 0 } }), fail("cat-not-owned"));
  const placed = placeUnit(layout, run, { catId: "demo-cat-a", slot: { row: "back", index: 0 } });
  assert.equal(placed.ok, true);
  if (!placed.ok) return;
  assert.deepEqual(placeUnit(layout, placed.run, { catId: "demo-cat-a", slot: { row: "front", index: 1 } }), fail("already-placed"));
  assert.deepEqual(placeUnit(layout, placed.run, { catId: "demo-cat-b", slot: { row: "back", index: 0 } }), fail("occupied"));
  assert.deepEqual(run.placements, []);
});

function fail(reason: string) {
  return { ok: false, reason };
}
