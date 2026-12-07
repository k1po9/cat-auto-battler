/** Identity only. No attack, health, cost, or range. D-016, D-006, D-023, U-010. */

import type { CatId, ChapterId, SynergyId } from "./ids.ts";

export interface CatDefinition {
  id: CatId;
  name: string;
  tags: readonly string[];
  portraitPath: string;
  boardPath: string;
  iconPath: string;
}

export interface ThemeChapterDefinition {
  id: ChapterId;
  kind: "theme";
  mainSynergyId: SynergyId;
  auxiliarySynergyId: SynergyId;
  catIds: readonly CatId[];
  fightCount: number;
}

export interface FreeChapterDefinition {
  id: ChapterId;
  kind: "free";
  catIds: readonly CatId[];
  fightCount: number;
}

export type ChapterDefinition = ThemeChapterDefinition | FreeChapterDefinition;

export interface CatalogFile {
  placeholder?: boolean;
  note?: string;
  cats: readonly CatDefinition[];
  chapters: readonly ChapterDefinition[];
}

export interface ContentCatalog {
  cats: readonly CatDefinition[];
  chapters: readonly ChapterDefinition[];
  getCat(id: CatId): CatDefinition | undefined;
  getChapter(id: ChapterId): ChapterDefinition | undefined;
}
