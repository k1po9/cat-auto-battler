import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_CHAPTER_ID, DEMO_ENEMY_ID } from "../scripts/core/contracts/index.ts";
import { createFixedEnemySource, readDemoEnemies, readFormalEnemies } from "../scripts/core/enemy/index.ts";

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

test("demo enemies are placeholders and formal enemies are unassigned", () => {
  const demo = readDemoEnemies();
  assert.equal(demo.get(DEMO_CHAPTER_ID, 0)?.units[0]?.id, DEMO_ENEMY_ID);
  assert.equal(demo.get(DEMO_CHAPTER_ID, 1)?.units.length, 1);
  assert.equal(demo.get(DEMO_CHAPTER_ID, 2), null);
  assert.equal(readFormalEnemies().get(DEMO_CHAPTER_ID, 0), null);
});
