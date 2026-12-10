/** Frozen ids. Demo values are placeholders, not the formal roster. D-025, U-012. */

export type CatId = string;
export type ChapterId = string;
export type SynergyId = string;

export const DEMO_CAT_IDS = ["demo-cat-a", "demo-cat-b", "demo-cat-c"] as const;
export const DEMO_CHAPTER_ID = "demo-theme-1";
export const DEMO_MAIN_SYNERGY_ID = "demo-main";
export const DEMO_AUX_SYNERGY_ID = "demo-aux";
export const DEMO_ENEMY_ID = "demo-enemy";

export const DEMO_FIGHT_COUNT = 2;
export const FORMAL_FIGHT_COUNT = 5;
export const FORMAL_SLOTS_PER_ROW = 3;
export const DEMO_SLOTS_PER_ROW = 3;
export const FORMAL_ROSTER_TARGET = 12;
export const THEME_CHAPTERS_BEFORE_FREE = 3;
export const SHOP_OFFER_SIZE = 3;

export const DEMO_FIGHT_WINNERS = [
  { fightIndex: 0, winner: "player" },
  { fightIndex: 1, winner: "enemy" },
] as const;
