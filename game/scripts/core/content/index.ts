import type { CatalogFile, CatDefinition, ChapterDefinition, ContentCatalog } from "../contracts/catalog.ts";

export function createCatalog(data: CatalogFile): ContentCatalog {
  assertUnique(data.cats.map((cat) => cat.id), "DuplicateCatId");
  assertUnique(data.chapters.map((chapter) => chapter.id), "DuplicateChapterId");
  const knownCats = new Set(data.cats.map((cat) => cat.id));
  for (const chapter of data.chapters) assertChapter(chapter, knownCats);
  for (const cat of data.cats) assertCat(cat);
  return view(data);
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

function assertChapter(chapter: ChapterDefinition, knownCats: ReadonlySet<string>): void {
  if (chapter.kind === "theme" && (!present(chapter.mainSynergyId) || !present(chapter.auxiliarySynergyId))) {
    reject("ThemeSynergyMissing", "theme chapter is missing a synergy");
  }
  for (const catId of chapter.catIds) {
    if (!knownCats.has(catId)) reject("UnknownCatId", `unknown cat ${catId}`);
  }
  if (chapter.giftCatId && !knownCats.has(chapter.giftCatId)) {
    reject("UnknownCatId", `unknown gift cat ${chapter.giftCatId}`);
  }
  if (!Number.isInteger(chapter.fightCount) || chapter.fightCount < 1) {
    reject("InvalidFightCount", "fightCount must be a positive integer");
  }
}

function assertCat(cat: CatDefinition): void {
  if (!present(cat.id) || !present(cat.name) || !Array.isArray(cat.tags)) {
    reject("InvalidCat", "cat is missing an id, name, or tags");
  }
}

function assertUnique(ids: readonly string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) reject(name, `duplicate id ${id}`);
    seen.add(id);
  }
}

function present(value: string): boolean {
  return typeof value === "string" && value.length > 0;
}

function reject(name: string, message: string): never {
  const error = new Error(message);
  error.name = name;
  throw error;
}
