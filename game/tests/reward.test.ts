import assert from "node:assert/strict";
import test from "node:test";
import { createInitialRun } from "../scripts/core/contracts/index.ts";
import { createEmptyRewardPolicy } from "../scripts/core/reward/index.ts";

test("empty reward keeps the run unchanged", () => {
  const run = createInitialRun("demo-theme-1");
  run.tempBuffs = [{ id: "existing" }];
  const record = { events: [{ type: "end" as const, winner: "player" as const }], winner: "player" as const };
  const next = createEmptyRewardPolicy().apply(record, run);
  next.tempBuffs.push({ id: "new" });
  assert.deepEqual(run.tempBuffs, [{ id: "existing" }]);
  assert.equal(next.purchaseCount, 0);
  assert.deepEqual(next.tempBuffs, [{ id: "existing" }, { id: "new" }]);
});
