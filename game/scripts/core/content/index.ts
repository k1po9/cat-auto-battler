/** Identity catalog. Validates cats and chapters, then reads the demo and formal files. */

import { readFileSync } from "node:fs";
import {
  DEMO_AUX_SYNERGY_ID,
  DEMO_CAT_IDS,
  DEMO_CHAPTER_ID,
  DEMO_FIGHT_COUNT,
  DEMO_MAIN_SYNERGY_ID,
} from "../contracts/ids.ts";
import type { CatalogFile, CatDefinition, ChapterDefinition, ContentCatalog } from "../contracts/catalog.ts";

export function createCatalog(data: CatalogFile): ContentCatalog {
  assertUnique(data.cats.map((cat) => cat.id), "DuplicateCatId");
  assertUnique(data.chapters.map((chapter) => chapter.id), "DuplicateChapterId");
  const knownCats = new Set(data.cats.map((cat) => cat.id));
  for (const chapter of data.chapters) assertChapter(chapter, knownCats);
  for (const cat of data.cats) assertCat(cat);
  return view(data);
}

export function readDemoCatalog(): ContentCatalog {
  const catalog = createCatalog(readCatalogFile("../../../data/demo/catalog.json"));
  assertDemoIdentity(catalog);
  return catalog;
}

export function readFormalCatalog(): ContentCatalog {
  return createCatalog(readCatalogFile("../../../data/formal/catalog.json"));
}

function readCatalogFile(relativePath: string): CatalogFile {
  const json = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  return JSON.parse(json) as CatalogFile;
}

function view(data: CatalogFile): ContentCatalog {
  return {
    cats: data.cats,
    chapters: data.chapters,
    getCat(id) {
      return data.cats.find((cat) => cat.id === id);
    },
    getChapter(id) {
      return data.chapters.find((chapter) => chapter.id === id);
    },
  };
}

function assertDemoIdentity(catalog: ContentCatalog): void {
  const chapter = catalog.getChapter(DEMO_CHAPTER_ID);
  const catIds = catalog.cats.map((cat) => cat.id);
  if (!sameSequence(catIds, DEMO_CAT_IDS)) {
    reject("DemoCatalogMismatch", "demo catalog does not match the frozen ids");
  }
  if (chapter?.kind !== "theme") {
    reject("DemoCatalogMismatch", "demo catalog does not match the frozen ids");
  }
  if (
    chapter.mainSynergyId !== DEMO_MAIN_SYNERGY_ID ||
    chapter.auxiliarySynergyId !== DEMO_AUX_SYNERGY_ID ||
    chapter.fightCount !== DEMO_FIGHT_COUNT ||
    !sameSequence(chapter.catIds, DEMO_CAT_IDS)
  ) {
    reject("DemoCatalogMismatch", "demo catalog does not match the frozen ids");
  }
}

function assertChapter(chapter: ChapterDefinition, knownCats: ReadonlySet<string>): void {
  if (chapter.kind === "theme" && (!present(chapter.mainSynergyId) || !present(chapter.auxiliarySynergyId))) {
    reject("ThemeSynergyMissing", "theme chapter is missing a synergy");
  }
  for (const catId of chapter.catIds) {
    if (!knownCats.has(catId)) reject("UnknownCatId", `unknown cat ${catId}`);
  }
  if (!Number.isInteger(chapter.fightCount) || chapter.fightCount < 1) {
    reject("InvalidFightCount", "fightCount must be a positive integer");
  }
}

function assertCat(cat: CatDefinition): void {
  if (!present(cat.name) || !Array.isArray(cat.tags) || !present(cat.portraitPath) || !present(cat.boardPath) || !present(cat.iconPath)) {
    reject("InvalidCat", "cat is missing a name, tags, or image path");
  }
}

function assertUnique(ids: readonly string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) reject(name, `duplicate id ${id}`);
    seen.add(id);
  }
}

function sameSequence(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function present(value: string): boolean {
  return typeof value === "string" && value.length > 0;
}

function reject(name: string, message: string): never {
  const error = new Error(message);
  error.name = name;
  throw error;
}
