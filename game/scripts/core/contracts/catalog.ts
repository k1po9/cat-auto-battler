import type { BattleUnitDefinition } from "./battle.ts";
import type { CatId, ChapterId, SynergyId } from "./ids.ts";

export interface CatDefinition {
  id: CatId;
  name: string;
  tags: readonly string[];
  rarity?: Rarity;
}

export type Rarity = "common" | "rare" | "precious";

export interface FormalCatDefinition extends CatDefinition, BattleUnitDefinition {
  rarity: Rarity;
  tags: readonly string[];
}

export interface ThemeChapterDefinition {
  id: ChapterId;
  kind: "theme";
  mainSynergyId: SynergyId;
  auxiliarySynergyId: SynergyId;
  catIds: readonly CatId[];
  fightCount: number;
  giftCatId?: CatId;
}

export interface FreeChapterDefinition {
  id: ChapterId;
  kind: "free";
  catIds: readonly CatId[];
  fightCount: number;
  giftCatId?: CatId;
}

export type ChapterDefinition = ThemeChapterDefinition | FreeChapterDefinition;

export interface CatalogFile<Cat extends CatDefinition = CatDefinition> {
  placeholder?: boolean;
  note?: string;
  cats: readonly Cat[];
  chapters: readonly ChapterDefinition[];
}

export interface ContentCatalog {
  cats: readonly CatDefinition[];
  chapters: readonly ChapterDefinition[];
  getCat(id: CatId): CatDefinition | undefined;
  getChapter(id: ChapterId): ChapterDefinition | undefined;
}
