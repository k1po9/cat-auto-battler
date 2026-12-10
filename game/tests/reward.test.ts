import assert from "node:assert/strict";
import test from "node:test";
import * as rewards from "../scripts/core/reward/index.ts";
import { createBoardLayout, type RewardConfig } from "../scripts/core/contracts/index.ts";
import { readData } from "./fixtures.ts";

test("empty reward awards no gold or choices", () => {
  const next = rewards.createEmptyRewardPolicy().victory({ deployed: [], acquiredIds: [], random: () => 0 });
  assert.deepEqual(next, { gold: 0, choices: [] });
});

const layout = createBoardLayout("formal-2x3");
const deployed = [{ slot: layout.slots[0], tags: ["hunt", "explore"] }];

test("reward draws a general, a matching deployed tag or position, and a distinct any item", () => {
  assert.equal(typeof rewards.createRewardPolicy, "function");
  const config = readData<RewardConfig>("formal/rewards");
  assert.equal(config.enhancements.length, 16);
  const result = rewards.createRewardPolicy(config).victory({
    deployed, acquiredIds: ["teamHp", "coreHp"], random: () => 0,
  });
  assert.equal(result.gold, 2);
  assert.deepEqual(result.choices.map(({ id }) => id), ["teamAtk", "huntAtk", "teamDef"]);
});

test("missing classes fall back to the remaining pool and exhausted pools award only gold", () => {
  assert.equal(typeof rewards.createRewardPolicy, "function");
  const config: RewardConfig = {
    victoryGold: 2,
    enhancements: [
      { id: "middleAtk", name: "中层", category: "position", depth: 2 },
      { id: "roundHeal", name: "治疗", category: "tactical" },
    ],
  };
  const policy = rewards.createRewardPolicy(config);
  assert.deepEqual(policy.victory({ deployed, acquiredIds: [], random: () => 0.9 }).choices.map(({ id }) => id),
    ["roundHeal", "middleAtk"]);
  assert.deepEqual(policy.victory({ deployed, acquiredIds: ["middleAtk", "roundHeal"], random: () => 0 }), {
    gold: 2, choices: [],
  });
});
