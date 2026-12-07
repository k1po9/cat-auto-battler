export type { CatId, ChapterId, SynergyId } from "./ids.ts";
export {
  DEMO_AUX_SYNERGY_ID,
  DEMO_CAT_IDS,
  DEMO_CHAPTER_ID,
  DEMO_ENEMY_ID,
  DEMO_FIGHT_COUNT,
  DEMO_FIGHT_WINNERS,
  DEMO_MAIN_SYNERGY_ID,
  DEMO_SLOTS_PER_ROW,
  FORMAL_FIGHT_COUNT,
  FORMAL_ROSTER_TARGET,
  FORMAL_SLOTS_PER_ROW,
  SHOP_OFFER_SIZE,
  THEME_CHAPTERS_BEFORE_FREE,
} from "./ids.ts";

export type {
  CatalogFile,
  CatDefinition,
  ChapterDefinition,
  ContentCatalog,
  FreeChapterDefinition,
  ThemeChapterDefinition,
} from "./catalog.ts";

export type { BoardKind, BoardLayout, BoardSlot, RowId } from "./board.ts";
export { createBoardLayout, sameSlot } from "./board.ts";

export type { MetaState, MetaStore } from "./meta.ts";
export { emptyMeta } from "./meta.ts";

export type { AddOwnedCatResult, Placement, RunState, RunStore, TempBuff } from "./run.ts";
export { addOwnedCat, createInitialRun, recordPurchase } from "./run.ts";

export type { RefreshPrice } from "./shop.ts";
export { REFRESH_PRICE, purchaseCost } from "./shop.ts";

export type {
  RandomSource,
  RecruitContext,
  RecruitPolicy,
  SynergyWeighting,
  TaggedCat,
  WeightedCat,
} from "./recruit.ts";
export { pickWeighted } from "./recruit.ts";

export type {
  ActionOrder,
  BattleEvent,
  BattleInput,
  BattleRecord,
  BattleResolver,
  BattleUnitSnapshot,
  BattleWinner,
  Side,
  Targeting,
} from "./battle.ts";
export { actionOrderUndecided, selectTargetByRange } from "./battle.ts";

export type { FormationCommand, FormationFailure, FormationResult, PlaceUnit } from "./formation.ts";

export type { SynergyDefinition, SynergyEffect, SynergyTable } from "./synergy.ts";

export type { RewardPolicy } from "./reward.ts";

export type { EnemyFile, EnemySetup, EnemySource } from "./enemy.ts";

export type { FightOutcome, SettleFightInput } from "./settle.ts";
export { settleFight } from "./settle.ts";

export type { ChapterFlow, ChapterFlowDeps, FightResult, TakeResult } from "./chapter-flow.ts";

export type { PlayerCommand } from "./commands.ts";
