import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_CAT_IDS,
  REFRESH_PRICE,
  purchaseCost,
  type SynergyWeighting,
  type TaggedCat,
} from "../scripts/core/contracts/index.ts";
import {
  createDemoRecruitPolicy,
  createFormalRecruitPolicy,
  uniformWeighting,
} from "../scripts/core/recruit/index.ts";

const cats: TaggedCat[] = [
  { id: "demo-cat-a", tags: ["outline-round"] },
  { id: "demo-cat-b", tags: ["outline-long"] },
  { id: "demo-cat-c", tags: ["outline-tall"] },
];

const ctx = {
  eligible: cats,
  selectedSynergyIds: ["demo-main"],
  random: () => 0,
};

test("formal offer keeps every eligible cat and previews the decided prices", () => {
  const seen: string[] = [];
  const weighting: SynergyWeighting = {
    weightFor(cat, selected) {
      seen.push(`${cat.id}:${selected.join(",")}`);
      return 1;
    },
  };
  const policy = createFormalRecruitPolicy(weighting);
  assert.deepEqual(policy.offer(ctx, weighting), ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.deepEqual(seen, ["demo-cat-a:demo-main", "demo-cat-b:demo-main", "demo-cat-c:demo-main"]);
  assert.equal(policy.previewPurchase(0), purchaseCost(0));
  assert.equal(policy.previewPurchase(1), purchaseCost(1));
  assert.deepEqual(policy.previewRefresh(), REFRESH_PRICE);
  assert.equal(uniformWeighting.weightFor(cats[0], []), 1);
  assert.throws(() => createFormalRecruitPolicy({ weightFor: () => 0 }).offer(ctx, { weightFor: () => 0 }));
});

test("demo offer is scripted and does not charge", () => {
  const policy = createDemoRecruitPolicy();
  assert.deepEqual(policy.offer(ctx, uniformWeighting), [...DEMO_CAT_IDS]);
  assert.equal(policy.previewPurchase(0), null);
  assert.equal(policy.previewRefresh(), null);
});
