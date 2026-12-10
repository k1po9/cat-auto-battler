import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_CAT_IDS, createInitialRun, type CatDefinition, type EconomyConfig, type RecruitContext,
} from "../scripts/core/contracts/index.ts";
import { createDemoRecruitPolicy, createFormalRecruitPolicy } from "../scripts/core/recruit/index.ts";
import { readData } from "./fixtures.ts";

const cats: CatDefinition[] = [
  { id: "dual", name: "双标签", tags: ["hunt", "affinity"], rarity: "common" },
  { id: "plain", name: "其他", tags: [], rarity: "common" },
  { id: "rare", name: "稀有", tags: [], rarity: "rare" },
  { id: "precious", name: "珍贵", tags: [], rarity: "precious" },
];
const policy = createFormalRecruitPolicy(readData<EconomyConfig>("formal/economy"));

function context(roster = cats, random = () => 0.99): RecruitContext {
  return {
    roster, random, unlockedCatIds: [], run: createInitialRun("chapter", 5),
    chapter: { id: "chapter", kind: "theme", catIds: roster.map(({ id }) => id), mainSynergyId: "hunt", auxiliarySynergyId: "affinity", fightCount: 5 },
  };
}

test("rarity is drawn first, exhausted tiers are removed, and zero-probability tiers stay locked", () => {
  const ctx = context();
  assert.deepEqual(policy.open(ctx).catIds, ["rare", "plain", "dual"]);
  ctx.run.fightIndex = 2;
  assert.deepEqual(policy.open(ctx).catIds, ["precious", "rare", "plain"]);
});

test("dual match uses the larger multiplier and unmatched cats stay eligible", () => {
  const ctx = context(cats.slice(0, 2), () => 0.61);
  assert.deepEqual(policy.open(ctx).catIds, ["plain", "dual"]);
});

test("refresh rejects a group covering the pool, and an exhausted pool, without changing the run", () => {
  const ctx = context(cats.slice(0, 2));
  ctx.run.shop = policy.open(ctx);
  const initial = structuredClone(ctx.run);
  assert.deepEqual(policy.refresh(ctx), { ok: false, reason: "no-new-candidates" });
  assert.deepEqual(ctx.run, initial);
  ctx.run.board[0] = "dual";
  ctx.run.bench[0] = "plain";
  assert.deepEqual(policy.open(ctx).catIds, []);
  assert.deepEqual(policy.refresh(ctx), { ok: false, reason: "no-candidates" });
});

test("demo offer is scripted and does not charge", () => {
  const demo = createDemoRecruitPolicy();
  const ctx = context(DEMO_CAT_IDS.map((id) => ({ id, name: id, tags: [] })));
  assert.deepEqual(demo.open(ctx).catIds, [...DEMO_CAT_IDS]);
  assert.equal(demo.inspect(ctx).purchasePrice, 0);
  assert.equal(demo.inspect(ctx).refreshPrice, 0);
});
