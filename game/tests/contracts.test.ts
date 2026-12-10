import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_FIGHT_COUNT,
  DEMO_SLOTS_PER_ROW,
  FORMAL_FIGHT_COUNT,
  FORMAL_SLOTS_PER_ROW,
  SHOP_OFFER_SIZE,
  createBoardLayout,
  createInitialRun,
  emptyMeta,
  pickWeighted,
  settleFight,
} from "../scripts/core/contracts/index.ts";

test("both boards expose six slots with distinct grid coordinates", () => {
  const formal = createBoardLayout("formal-2x3");
  const demo = createBoardLayout("demo-2x3");
  assert.equal(formal.slotsPerRow, FORMAL_SLOTS_PER_ROW);
  assert.equal(formal.slots.length, 6);
  assert.equal(demo.slotsPerRow, DEMO_SLOTS_PER_ROW);
  assert.equal(demo.slots.length, 6);
  assert.deepEqual(formal.rows, ["back", "front"]);
  assert.deepEqual(
    formal.slots.map((slot) => `${slot.row}:${slot.index}`),
    ["front:1", "front:0", "front:2", "back:0", "back:1", "back:2"],
  );
});

test("weighted pick keeps every positive-weight cat reachable", () => {
  const items = [
    { id: "a", weight: 1 },
    { id: "b", weight: 1 },
    { id: "c", weight: 1 },
  ];
  assert.deepEqual(pickWeighted(items, SHOP_OFFER_SIZE, () => 0), ["a", "b", "c"]);
  assert.throws(() => pickWeighted([{ id: "a", weight: 0 }], 1, () => 0));
  assert.throws(() => pickWeighted(items, 1, () => 1));
});

test("failure clears the run and keeps the unlocks", () => {
  const meta = { unlockedCatIds: ["kept"], clearedChapterIds: ["old"] };
  const run = createInitialRun("chapter");
  run.bench[0] = "owned";
  run.tempBuffs = [{ id: "buff" }];
  const outcome = settleFight({
    meta,
    run,
    winner: "enemy",
    fightCount: DEMO_FIGHT_COUNT,
    chapterCatIds: ["demo-cat-a"],
    chapterId: "chapter",
  });
  assert.equal(outcome.run, null);
  assert.equal(outcome.chapterCleared, false);
  assert.deepEqual(outcome.meta, meta);
  assert.equal(run.bench[0], "owned");
});

test("a win before the last fight advances the index", () => {
  const outcome = settleFight({
    meta: emptyMeta(),
    run: createInitialRun("chapter"),
    winner: "player",
    fightCount: FORMAL_FIGHT_COUNT,
    chapterCatIds: ["demo-cat-a"],
    chapterId: "chapter",
  });
  assert.equal(outcome.chapterCleared, false);
  assert.equal(outcome.run?.fightIndex, 1);
  assert.deepEqual(outcome.meta.unlockedCatIds, []);
});

test("clearing the last fight unlocks the chapter cats once", () => {
  const run = createInitialRun("chapter");
  run.fightIndex = 1;
  const outcome = settleFight({
    meta: { unlockedCatIds: ["demo-cat-a"], clearedChapterIds: [] },
    run,
    winner: "player",
    fightCount: DEMO_FIGHT_COUNT,
    chapterCatIds: ["demo-cat-a", "demo-cat-b"],
    chapterId: "chapter",
  });
  assert.equal(outcome.run, null);
  assert.equal(outcome.chapterCleared, true);
  assert.deepEqual(outcome.meta.unlockedCatIds, ["demo-cat-a", "demo-cat-b"]);
  assert.deepEqual(outcome.meta.clearedChapterIds, ["chapter"]);
});
