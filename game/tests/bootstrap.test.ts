import assert from "node:assert/strict";
import test from "node:test";
import { createDemoApp, createFormalApp } from "../scripts/core/bootstrap.ts";

test("demo app can recruit from the placeholder chapter", () => {
  const app = createDemoApp();
  app.start("demo-theme-1");
  assert.deepEqual(app.offer(), ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.equal(app.take("demo-cat-a").ok, true);
});

test("formal app has no roster and its battle does not invent a winner", () => {
  const app = createFormalApp();
  assert.throws(() => app.start("demo-theme-1"), (error: unknown) => {
    return error instanceof Error && error.name === "ChapterNotFound";
  });
});
