import assert from "node:assert/strict";
import test from "node:test";
import { createChapterFlow } from "../scripts/core/flow/index.ts";
import { demoBoard, formalBoard } from "../scripts/core/board/index.ts";
import { readDemoCatalog, readDemoEnemies, readFormalData } from "./fixtures.ts";
import { createMetaStore, createPersistentMetaStore } from "../scripts/core/meta/index.ts";
import { createRunStore } from "../scripts/core/run/index.ts";
import { createEmptyRewardPolicy, createRewardPolicy } from "../scripts/core/reward/index.ts";
import { createDemoRecruitPolicy, createFormalRecruitPolicy } from "../scripts/core/recruit/index.ts";
import { placeUnit } from "../scripts/core/formation/index.ts";
import { createSynergyTable } from "../scripts/core/synergy/index.ts";
import { createInitialRun } from "../scripts/core/contracts/index.ts";
import type { BattleResolver, BattleWinner, MetaState, MetaStore } from "../scripts/core/contracts/index.ts";
import { createCatalog } from "../scripts/core/content/index.ts";
import { createFormalEnemySource } from "../scripts/core/enemy/index.ts";
import { createFormalApp } from "../scripts/core/bootstrap.ts";

function flowWith(battle: BattleResolver) {
  return createChapterFlow({
    catalog: readDemoCatalog(),
    meta: createMetaStore(),
    runs: createRunStore(),
    layout: demoBoard(),
    recruit: createDemoRecruitPolicy(),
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
  assert.equal(flow.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 0 } }).ok, true);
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
    place: placeUnit,
    battle: playerWins,
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: readDemoEnemies(),
    random: () => 0,
  });
  flow.start("demo-theme-1");
  flow.take(flow.offer()[0] ?? "");
  flow.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 0 } });
  const first = flow.fight();
  assert.equal(first.outcome.chapterCleared, false);
  assert.equal(first.outcome.run?.fightIndex, 1);
  assert.throws(() => flow.fight(), (error: unknown) => error instanceof Error && error.name === "NotPreparing");
  flow.ackResult(first.fightId);
  assert.deepEqual(flow.nextPreparation(first.fightId)?.shop.catIds, ["demo-cat-b", "demo-cat-c"]);
  const second = flow.fight();
  assert.equal(second.outcome.chapterCleared, true);
  assert.equal(second.outcome.run, null);
  assert.deepEqual(second.outcome.meta.unlockedCatIds, ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.deepEqual(meta.load().clearedChapterIds, ["demo-theme-1"]);
  assert.equal(runs.current(), null);
});

function formalFlow(winners: BattleWinner[], options: { meta?: MetaStore; initial?: MetaState; random?: () => number } = {}) {
  const data = readFormalData();
  const layout = formalBoard();
  const seenBuffs: string[][] = [];
  const flow = createChapterFlow({
    catalog: createCatalog(data.catalog),
    meta: options.meta ?? createMetaStore(options.initial),
    runs: createRunStore(),
    layout,
    recruit: createFormalRecruitPolicy(data.economy),
    startingGold: 5,
    place: placeUnit,
    battle: { resolve(input) {
      seenBuffs.push([...(input.enhancementIds ?? [])]);
      const winner = winners[input.fightIndex];
      return { winner, events: [{ type: "end", winner }] };
    } },
    synergy: createSynergyTable([]),
    reward: createRewardPolicy(data.rewards),
    enemies: createFormalEnemySource(data.enemies, layout),
    random: options.random ?? (() => 0),
  });
  return { flow, seenBuffs, data };
}

test("a chapter grants four unique choices and four gold awards, then saves the Boss unlock once", () => {
  let stored: string | null = null;
  let writes = 0;
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { writes++; stored = value; } };
  const { flow, seenBuffs, data } = formalFlow(Array(5).fill("player"), { meta: createPersistentMetaStore(storage) });
  assert.deepEqual(flow.chapters().map(({ unlocked }) => unlocked), [true, false, false, false]);
  assert.throws(() => flow.start("chapter-2"), { name: "ChapterLocked" });
  const start = flow.start("chapter-1");
  assert.equal(start.gold, 5);
  assert.equal(flow.take(flow.offer()[0]).ok, true);
  assert.equal(flow.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 1 } }).ok, true);
  const choices: string[] = [];
  for (let index = 0; index < 4; index++) {
    const result = flow.fight();
    assert.equal(result.fightIndex, index);
    assert.equal(result.goldAwarded, 2);
    assert.equal(result.outcome.run?.gold, 7 + index * 2);
    assert.equal(result.enhancementChoices.length, 3);
    assert.equal(new Set(result.enhancementChoices.map(({ id }) => id)).size, 3);
    const choice = result.enhancementChoices[0].id;
    assert.equal(choices.includes(choice), false);
    assert.equal(flow.chooseEnhancement(result.fightId, choice).ok, false);
    assert.throws(() => flow.fight(), { name: "NotPreparing" });
    assert.deepEqual(flow.ackResult(result.fightId), result);
    assert.deepEqual(flow.ackResult(result.fightId), result);
    assert.equal(flow.nextPreparation(result.fightId), null);
    assert.equal(flow.chooseEnhancement(result.fightId, "not-offered").ok, false);
    choices.push(choice);
    const selected = flow.chooseEnhancement(result.fightId, choice);
    assert.ok(selected.ok);
    assert.deepEqual(selected.run.tempBuffs.map(({ id }) => id), choices);
    assert.equal(selected.run.fightIndex, index + 1);
    assert.equal(selected.run.purchaseCount, 1);
    assert.deepEqual(selected.run.board.slice(0, 2), ["american", "lihua"]);
    assert.equal(flow.chooseEnhancement(result.fightId, choice).ok, false);
    assert.equal(flow.ackResult(result.fightId), null);
  }
  const last = flow.fight();
  assert.equal(last.outcome.chapterCleared, true);
  assert.equal(last.goldAwarded, 0);
  assert.deepEqual(last.enhancementChoices, []);
  assert.deepEqual(last.newlyUnlockedCatIds, data.catalog.chapters[0].catIds);
  assert.deepEqual(seenBuffs[4], choices);
  assert.deepEqual(flow.ackResult(last.fightId), last);
  assert.deepEqual(flow.ackResult(last.fightId), last);
  assert.equal(writes, 1);

  const reloaded = createFormalApp(data, { meta: createPersistentMetaStore(storage), random: () => 0 });
  assert.deepEqual(reloaded.chapters().map(({ unlocked, cleared }) => [unlocked, cleared]), [
    [true, true], [true, false], [false, false], [false, false],
  ]);
  const second = reloaded.start("chapter-2");
  assert.equal(second.board[0], "siberian");
  assert.equal(second.purchaseCount, 0);
  assert.ok(reloaded.offer().some((id) => last.newlyUnlockedCatIds.includes(id)));
});

test("mid-chapter defeat or round-limit draw clears purchases, gold and buffs before retry", () => {
  for (const loss of ["enemy", "draw"] as const) {
    const initial = { unlockedCatIds: ["american"], clearedChapterIds: [] };
    const { flow } = formalFlow(["player", loss], { initial });
    flow.start("chapter-1");
    flow.take(flow.offer()[0]);
    flow.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 1 } });
    const first = flow.fight();
    flow.ackResult(first.fightId);
    assert.equal(flow.chooseEnhancement(first.fightId, first.enhancementChoices[0].id).ok, true);
    const defeat = flow.fight();
    assert.equal(defeat.record.winner, loss);
    assert.deepEqual(defeat.outcome, { meta: initial, run: null, chapterCleared: false });
    assert.equal(defeat.goldAwarded, 0);
    assert.deepEqual(defeat.enhancementChoices, []);
    assert.equal(flow.restartChapter(defeat.fightId), null);
    flow.ackResult(defeat.fightId);
    const retry = flow.restartChapter(defeat.fightId);
    assert.ok(retry);
    assert.deepEqual(retry.board, ["american", null, null, null, null, null]);
    assert.deepEqual(retry.bench, [null, null, null]);
    assert.deepEqual(retry.tempBuffs, []);
    assert.equal(retry.gold, 5);
    assert.equal(retry.fightIndex, 0);
    assert.equal(retry.purchaseCount, 0);
    assert.equal(retry.shop.refreshCount, 0);
    assert.equal(flow.restartChapter(defeat.fightId), null);
  }
});

test("free chapter accepts a permanently unlocked secondary tag and preserves picks only on direct retry", () => {
  const { flow } = formalFlow(["draw"], {
    initial: { unlockedCatIds: ["american"], clearedChapterIds: ["chapter-1", "chapter-2", "chapter-3"] },
  });
  assert.deepEqual(flow.availableSynergies(), ["hunt", "explore"]);
  for (const selected of [[], ["guard"], ["hunt", "hunt"], ["hunt", "explore", "guard", "affinity"]]) {
    assert.throws(() => flow.start("chapter-4", selected), { name: "InvalidSynergySelection" });
  }
  assert.equal(flow.start("chapter-4", ["explore"]).board[0], "russian");
  const loss = flow.fight();
  flow.ackResult(loss.fightId);
  assert.deepEqual(flow.restartChapter(loss.fightId)?.selectedSynergyIds, ["explore"]);
  flow.returnToChapters();
  assert.deepEqual(flow.start("chapter-4", ["hunt"]).selectedSynergyIds, ["hunt"]);
});

test("replaying a previous chapter adds later permanently unlocked cats to its offers", () => {
  let rolls = 0;
  const { flow } = formalFlow(["player"], {
    initial: { unlockedCatIds: ["norwegian"], clearedChapterIds: ["chapter-1", "chapter-2", "chapter-3"] },
    random: () => rolls++ % 2 === 0 ? 0 : 0.99,
  });
  flow.start("chapter-1");
  assert.ok(flow.offer().includes("norwegian"));
});

test("taking a cat that was not offered does not change the run", () => {
  const flow = flowWith(playerWins);
  flow.start("demo-theme-1");
  flow.offer();
  assert.deepEqual(flow.take("other"), { ok: false, reason: "not-offered" });
  assert.deepEqual(flow.take("demo-cat-a").ok, true);
  assert.deepEqual(flow.take("demo-cat-a"), { ok: false, reason: "not-offered" });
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
    place: placeUnit,
    battle: playerWins,
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: readDemoEnemies(),
    random: () => 0,
  });
  assert.throws(() => bare.fight(), (error: unknown) => error instanceof Error && error.name === "EnemyConfigMissing");
});
