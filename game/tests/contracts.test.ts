import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_FIGHT_COUNT,
  DEMO_SLOTS_PER_ROW,
  FORMAL_FIGHT_COUNT,
  FORMAL_SLOTS_PER_ROW,
  REFRESH_PRICE,
  SHOP_OFFER_SIZE,
  addOwnedCat,
  createBoardLayout,
  createInitialRun,
  emptyMeta,
  pickWeighted,
  purchaseCost,
  recordPurchase,
  selectTargetByRange,
  settleFight,
} from "../scripts/core/contracts/index.ts";

test("purchase cost is free once, then 2 gold", () => {
  assert.equal(purchaseCost(0), 0);
  assert.equal(purchaseCost(1), 2);
  assert.equal(purchaseCost(4), 2);
  assert.throws(() => purchaseCost(-1));
  assert.throws(() => purchaseCost(1.5));
});

test("refresh price keeps the decided base and increment only", () => {
  assert.deepEqual(REFRESH_PRICE, { base: 1, increment: 1 });
});

test("formal board is 2 by 2 and demo board is 2 by 3", () => {
  const formal = createBoardLayout("formal-2x2");
  const demo = createBoardLayout("demo-2x3");
  assert.equal(formal.slotsPerRow, FORMAL_SLOTS_PER_ROW);
  assert.equal(formal.slots.length, 4);
  assert.equal(demo.slotsPerRow, DEMO_SLOTS_PER_ROW);
  assert.equal(demo.slots.length, 6);
  assert.deepEqual(formal.rows, ["back", "front"]);
  assert.deepEqual(
    formal.slots.map((slot) => `${slot.row}:${slot.index}`),
    ["back:0", "back:1", "front:0", "front:1"],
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

test("a missing attack range selects nobody", () => {
  const actor = { id: "a", slot: { row: "back" as const, index: 0 }, side: "player" as const };
  const target = { id: "b", slot: { row: "front" as const, index: 0 }, side: "enemy" as const };
  assert.equal(selectTargetByRange(actor, [target], undefined), null);
  assert.equal(selectTargetByRange(actor, [target], 1), null);
});

test("failure clears the run and keeps the unlocks", () => {
  const meta = { unlockedCatIds: ["kept"], clearedChapterIds: ["old"] };
  const run = createInitialRun("chapter");
  run.ownedCatIds = ["owned"];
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
  assert.deepEqual(run.ownedCatIds, ["owned"]);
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

test("owning the same cat twice is rejected without a merge", () => {
  const first = addOwnedCat(createInitialRun("chapter"), "demo-cat-a");
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const second = addOwnedCat(first.run, "demo-cat-a");
  assert.deepEqual(second, { ok: false, reason: "duplicate-undecided" });
  assert.equal(recordPurchase(first.run).purchaseCount, 1);
  assert.deepEqual(first.run.ownedCatIds, ["demo-cat-a"]);
});
