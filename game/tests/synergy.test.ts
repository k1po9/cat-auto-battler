import assert from "node:assert/strict";
import test from "node:test";
import { createSynergyTable } from "../scripts/core/synergy/index.ts";

test("synergy table stays empty until thresholds exist", () => {
  const table = createSynergyTable([{ id: "demo-main" }, { id: "demo-aux" }]);
  assert.deepEqual(table.evaluate(["outline-round", "outline-long"]), []);
  assert.deepEqual(createSynergyTable([]).evaluate([]), []);
});
