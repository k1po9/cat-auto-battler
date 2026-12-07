import assert from "node:assert/strict";
import test from "node:test";
import { emptyMeta } from "../scripts/core/contracts/index.ts";
import { createMetaStore } from "../scripts/core/meta/index.ts";

test("meta store keeps an isolated copy", () => {
  const store = createMetaStore();
  assert.deepEqual(store.load(), emptyMeta());
  const next = store.load();
  next.unlockedCatIds.push("demo-cat-a");
  assert.deepEqual(store.load().unlockedCatIds, []);
  store.save({ unlockedCatIds: ["demo-cat-a"], clearedChapterIds: ["demo-theme-1"] });
  const loaded = store.load();
  loaded.clearedChapterIds.push("other");
  assert.deepEqual(store.load(), {
    unlockedCatIds: ["demo-cat-a"],
    clearedChapterIds: ["demo-theme-1"],
  });
});
