import assert from "node:assert/strict";
import test from "node:test";
import { createSynergyTable } from "../scripts/core/synergy/index.ts";

test("synergy table ignores unrelated labels", () => {
  const table = createSynergyTable([{ id: "demo-main" }, { id: "demo-aux" }]);
  assert.deepEqual(table.evaluate([["outline-round"], ["outline-long"]]), []);
  assert.deepEqual(createSynergyTable([]).evaluate([]), []);
});

test("a deployed cat counts once per tag and tiers cap at four", () => {
  const table = createSynergyTable([{ id: "hunt" }, { id: "explore" }, { id: "guard" }, { id: "affinity" }]);
  assert.deepEqual(table.evaluate([
    ["hunt", "hunt", "explore"], ["hunt", "explore", "guard"], ["hunt", "explore", "affinity"],
    ["hunt", "guard"], ["hunt"], ["guard"],
  ]), [
    { synergyId: "hunt", tier: 4 }, { synergyId: "explore", tier: 3 }, { synergyId: "guard", tier: 3 },
  ]);
  assert.deepEqual(table.evaluate([["hunt"], ["hunt", "explore"]]), [{ synergyId: "hunt", tier: 2 }]);
});
