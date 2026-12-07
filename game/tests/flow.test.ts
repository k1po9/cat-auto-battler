import assert from "node:assert/strict";
import test from "node:test";
import { createChapterFlow } from "../scripts/core/flow/index.ts";
import { demoBoard } from "../scripts/core/board/index.ts";
import { readDemoCatalog } from "../scripts/core/content/index.ts";
import { createMetaStore } from "../scripts/core/meta/index.ts";
import { createRunStore } from "../scripts/core/run/index.ts";
import { createEmptyRewardPolicy } from "../scripts/core/reward/index.ts";
import { uniformWeighting, createDemoRecruitPolicy } from "../scripts/core/recruit/index.ts";
import { placeUnit } from "../scripts/core/formation/index.ts";
import { createSynergyTable } from "../scripts/core/synergy/index.ts";
import { readDemoEnemies } from "../scripts/core/enemy/index.ts";
import { createInitialRun } from "../scripts/core/contracts/index.ts";
import type { BattleResolver } from "../scripts/core/contracts/index.ts";

function flowWith(battle: BattleResolver) {
  return createChapterFlow({
    catalog: readDemoCatalog(),
    meta: createMetaStore(),
    runs: createRunStore(),
    layout: demoBoard(),
    recruit: createDemoRecruitPolicy(),
    weighting: uniformWeighting,
    place: placeUnit,
    battle,
    synergy: createSynergyTable([{ id: "demo-main" }]),
    reward: createEmptyRewardPolicy(),
    enemies: readDemoEnemies(),
    random: () => 0,
  });
}

const playerWins: BattleResolver = {
  resolve: () => ({ events: [{ type: "end", winner: "player" }], winner: "player" }),
};

test("losing a fight clears the run and keeps unlocks", () => {
  const flow = flowWith({
    resolve: () => ({ events: [{ type: "end", winner: "enemy" }], winner: "enemy" }),
  });
  flow.start("demo-theme-1");
  assert.deepEqual(flow.offer(), ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.equal(flow.take("demo-cat-a").ok, true);
  assert.equal(flow.place({ catId: "demo-cat-a", slot: { row: "back", index: 0 } }).ok, true);
  const fought = flow.fight();
  assert.equal(fought.outcome.run, null);
  assert.equal(fought.outcome.chapterCleared, false);
  assert.deepEqual(fought.outcome.meta.unlockedCatIds, []);
  assert.throws(() => flow.fight(), (error: unknown) => error instanceof Error && error.name === "RunMissing");
});

test("two player wins unlock the chapter cats and clear the run", () => {
  const meta = createMetaStore();
  const runs = createRunStore();
  const flow = createChapterFlow({
    catalog: readDemoCatalog(),
    meta,
    runs,
    layout: demoBoard(),
    recruit: createDemoRecruitPolicy(),
    weighting: uniformWeighting,
    place: placeUnit,
    battle: playerWins,
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: readDemoEnemies(),
    random: () => 0,
  });
  flow.start("demo-theme-1");
  flow.take(flow.offer()[0] ?? "");
  const first = flow.fight();
  assert.equal(first.outcome.chapterCleared, false);
  assert.equal(first.outcome.run?.fightIndex, 1);
  const second = flow.fight();
  assert.equal(second.outcome.chapterCleared, true);
  assert.equal(second.outcome.run, null);
  assert.deepEqual(second.outcome.meta.unlockedCatIds, ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.deepEqual(meta.load().clearedChapterIds, ["demo-theme-1"]);
  assert.equal(runs.current(), null);
});

test("taking a cat that was not offered does not change the run", () => {
  const flow = flowWith(playerWins);
  flow.start("demo-theme-1");
  flow.offer();
  assert.deepEqual(flow.take("other"), { ok: false, reason: "not-offered" });
  assert.deepEqual(flow.take("demo-cat-a").ok, true);
  assert.deepEqual(flow.take("demo-cat-a"), { ok: false, reason: "duplicate-undecided" });
});

test("missing chapter and missing enemy are explicit", () => {
  const flow = flowWith(playerWins);
  assert.throws(() => flow.start("missing"), (error: unknown) => error instanceof Error && error.name === "ChapterNotFound");
  const bare = createChapterFlow({
    catalog: readDemoCatalog(),
    meta: createMetaStore(),
    runs: createRunStore(Object.assign(createInitialRun("demo-theme-1"), { fightIndex: 4 })),
    layout: demoBoard(),
    recruit: createDemoRecruitPolicy(),
    weighting: uniformWeighting,
    place: placeUnit,
    battle: playerWins,
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: readDemoEnemies(),
    random: () => 0,
  });
  assert.throws(() => bare.fight(), (error: unknown) => error instanceof Error && error.name === "EnemyConfigMissing");
});
