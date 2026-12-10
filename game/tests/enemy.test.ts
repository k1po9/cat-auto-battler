import assert from "node:assert/strict";
import test from "node:test";
import { createBoardLayout, DEMO_CHAPTER_ID, DEMO_ENEMY_ID } from "../scripts/core/contracts/index.ts";
import { createFixedEnemySource, createFormalEnemySource } from "../scripts/core/enemy/index.ts";
import { readData, readDemoEnemies } from "./fixtures.ts";

test("fixed source returns only an exact fight", () => {
  const source = createFixedEnemySource([
    {
      chapterId: "demo-theme-1",
      fightIndex: 0,
      units: [{ id: "demo-enemy", slot: { row: "back", index: 0 }, side: "enemy" }],
    },
  ]);
  assert.equal(source.get("demo-theme-1", 1), null);
  assert.equal(source.get("other", 0), null);
  assert.equal(source.get("demo-theme-1", 0)?.units[0]?.id, "demo-enemy");
});

test("demo enemies cover the two scripted fights", () => {
  const demo = readDemoEnemies();
  assert.equal(demo.get(DEMO_CHAPTER_ID, 0)?.units[0]?.id, DEMO_ENEMY_ID);
  assert.equal(demo.get(DEMO_CHAPTER_ID, 1)?.units.length, 1);
  assert.equal(demo.get(DEMO_CHAPTER_ID, 2), null);
});

test("four chapters define twenty fights with the documented special formations", () => {
  const layout = createBoardLayout("formal-2x3");
  const data = readData<Parameters<typeof createFormalEnemySource>[0]>("formal/enemies");
  const source = createFormalEnemySource(data, layout);
  assert.equal(data.setups.length, 20);
  for (const chapter of [1, 2, 3, 4]) {
    const setups = Array.from({ length: 5 }, (_, fight) => source.get(`chapter-${chapter}`, fight));
    assert.deepEqual(setups.map((setup) => setup?.kind), ["normal", "normal", "normal", "elite", "boss"]);
    assert.deepEqual(setups.slice(0, 3).map((setup) => setup?.units.map(({ id }) => id)), [
      ["guard"], ["guard", "thug"], ["guard", "thug", "sling"],
    ]);
    const special = setups.slice(3);
    assert.deepEqual(special.map((setup) => setup?.units.map(({ id }) => id)), chapter === 2
      ? [["elite", "thug", "sling"], ["king", "sling", "medic"]]
      : [["elite", "thug", "medic", "sling"], ["king", "thug", "medic", "sling"]]);
    assert.deepEqual(special.map((setup) => setup?.units.map(({ slot }) => slot)), [
      layout.slots.slice(0, chapter === 2 ? 3 : 4), layout.slots.slice(0, chapter === 2 ? 3 : 4),
    ]);
  }
});

test("enemy preview applies independent half-up HP and ATK scaling per fight", () => {
  const data = readData<Parameters<typeof createFormalEnemySource>[0]>("formal/enemies");
  const base = data.archetypes.map(({ stats }) => ({ ...stats }));
  const source = createFormalEnemySource(data, createBoardLayout("formal-2x3"));
  const boss = source.get("chapter-1", 4);
  assert.deepEqual(boss?.units.map(({ stats }) => stats?.atk), [38, 34, 21, 30]);
  assert.deepEqual(boss?.units.map(({ stats }) => stats?.maxHp), [310, 155, 143, 127]);
  assert.equal(source.get("chapter-1", 2)?.units[2].stats?.maxHp, 94);
  assert.equal(source.get("chapter-1", 0)?.units[0].stats?.maxHp, 120);
  assert.deepEqual(data.archetypes.map(({ stats }) => stats), base);
});

test("formal encounters reject a duplicate slot or an empty core at load time", () => {
  const data = readData<Parameters<typeof createFormalEnemySource>[0]>("formal/enemies");
  const layout = createBoardLayout("formal-2x3");
  for (const [first, second] of [[0, 0], [1, 2]]) {
    const setups = [{ ...data.setups[1], units: [{ id: "guard", slotId: first }, { id: "thug", slotId: second }] }];
    assert.throws(() => createFormalEnemySource({ ...data, setups }, layout), /Invalid enemy formation/);
  }
});
