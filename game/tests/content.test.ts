import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_AUX_SYNERGY_ID,
  DEMO_CAT_IDS,
  DEMO_CHAPTER_ID,
  DEMO_FIGHT_COUNT,
  DEMO_MAIN_SYNERGY_ID,
} from "../scripts/core/contracts/index.ts";
import { createCatalog, readDemoCatalog, readFormalCatalog } from "../scripts/core/content/index.ts";
import type { CatalogFile } from "../scripts/core/contracts/index.ts";

const cat = {
  id: "demo-cat-a",
  name: "占位甲",
  tags: ["outline-round"],
  portraitPath: "art/cats/demo-cat-a/portrait.png",
  boardPath: "art/cats/demo-cat-a/board.png",
  iconPath: "art/cats/demo-cat-a/icon.png",
};

function file(overrides: Partial<CatalogFile> = {}): CatalogFile {
  return {
    cats: [cat],
    chapters: [
      {
        id: "demo-theme-1",
        kind: "theme",
        mainSynergyId: "demo-main",
        auxiliarySynergyId: "demo-aux",
        catIds: ["demo-cat-a"],
        fightCount: 2,
      },
    ],
    ...overrides,
  };
}

test("demo file matches the frozen placeholder ids", () => {
  const catalog = readDemoCatalog();
  assert.deepEqual(catalog.cats.map((entry) => entry.id), [...DEMO_CAT_IDS]);
  assert.deepEqual(catalog.cats.map((entry) => entry.tags[0]), ["outline-round", "outline-long", "outline-tall"]);
  const chapter = catalog.getChapter(DEMO_CHAPTER_ID);
  assert.equal(chapter?.kind, "theme");
  if (chapter?.kind !== "theme") return;
  assert.equal(chapter.mainSynergyId, DEMO_MAIN_SYNERGY_ID);
  assert.equal(chapter.auxiliarySynergyId, DEMO_AUX_SYNERGY_ID);
  assert.equal(chapter.fightCount, DEMO_FIGHT_COUNT);
  assert.deepEqual(chapter.catIds, [...DEMO_CAT_IDS]);
});

test("formal catalog stays empty until the roster is chosen", () => {
  const catalog = readFormalCatalog();
  assert.deepEqual(catalog.cats, []);
  assert.deepEqual(catalog.chapters, []);
});

test("catalog rejects broken identity data", () => {
  assert.equal(thrown(file({ cats: [cat, cat] })), "DuplicateCatId");
  const chapter = file().chapters[0];
  assert.ok(chapter);
  assert.equal(thrown(file({ chapters: [chapter, chapter] })), "DuplicateChapterId");
  assert.equal(thrown(file({
    chapters: [{
      id: "demo-theme-1",
      kind: "theme",
      mainSynergyId: "",
      auxiliarySynergyId: "demo-aux",
      catIds: ["demo-cat-a"],
      fightCount: 2,
    }],
  })), "ThemeSynergyMissing");
  assert.equal(thrown(file({
    chapters: [{
      id: "demo-theme-1",
      kind: "theme",
      mainSynergyId: "demo-main",
      auxiliarySynergyId: "demo-aux",
      catIds: ["missing"],
      fightCount: 2,
    }],
  })), "UnknownCatId");
  assert.equal(thrown(file({
    chapters: [{
      id: "demo-theme-1",
      kind: "theme",
      mainSynergyId: "demo-main",
      auxiliarySynergyId: "demo-aux",
      catIds: ["demo-cat-a"],
      fightCount: 0,
    }],
  })), "InvalidFightCount");
  assert.equal(thrown(file({ cats: [{ ...cat, iconPath: "" }] })), "InvalidCat");
});

function thrown(data: CatalogFile): string {
  try {
    createCatalog(data);
  } catch (error) {
    return error instanceof Error ? error.name : "";
  }
  return "";
}
