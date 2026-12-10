import assert from "node:assert/strict";
import test from "node:test";
import { emptyMeta } from "../scripts/core/contracts/index.ts";
import * as stores from "../scripts/core/meta/index.ts";

test("meta store keeps an isolated copy", () => {
  const store = stores.createMetaStore();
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

test("persistent progress reloads from storage and ignores malformed data", () => {
  assert.equal(typeof stores.createPersistentMetaStore, "function");
  let saved: string | null = '{"clearedChapterIds":"broken"}';
  const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } };
  assert.deepEqual(stores.createPersistentMetaStore(storage).load(), emptyMeta());
  const store = stores.createPersistentMetaStore(storage);
  store.save({ clearedChapterIds: ["chapter-1"], unlockedCatIds: ["american", "orange"] });
  assert.deepEqual(stores.createPersistentMetaStore(storage).load(), {
    clearedChapterIds: ["chapter-1"], unlockedCatIds: ["american", "orange"],
  });
});

test("a failed durable write does not publish the attempted unlock in memory", () => {
  const store = stores.createPersistentMetaStore({
    getItem: () => null,
    setItem: () => { throw new Error("write denied"); },
  });
  assert.throws(() => store.save({ clearedChapterIds: ["chapter-1"], unlockedCatIds: ["american"] }), {
    name: "ProgressSaveFailed",
  });
  assert.deepEqual(store.load(), emptyMeta());
});
