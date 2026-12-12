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
  Rarity,
  CatalogFile,
  CatDefinition,
  ChapterDefinition,
  ContentCatalog,
  FreeChapterDefinition,
  ThemeChapterDefinition,
} from "./catalog.ts";

export type { BoardKind, BoardLayout, BoardSlot, RowId, TacticalSlot } from "./board.ts";
export { createBoardLayout, sameSlot } from "./board.ts";

export type { MetaState, MetaStore } from "./meta.ts";
export { emptyMeta } from "./meta.ts";

export type { OfferGroup, RunState, RunStore, TempBuff } from "./run.ts";
export { createInitialRun } from "./run.ts";

export type { EconomyConfig, ShopPrices } from "./shop.ts";

export type {
  RandomSource,
  RecruitContext,
  RecruitPolicy,
  RefreshFailure,
  ShopResult,
  ShopView,
  TakeFailure,
  WeightedCat,
} from "./recruit.ts";
export { pickWeighted } from "./recruit.ts";

export type {
  BattleEndReason,
  BattleEvent,
  BattleEventDetail,
  BattleInput,
  BattleRecord,
  BattleResolver,
  BattleStats,
  BattleUnitDefinition,
  BattleUnitPlacement,
  BattleUnitState,
  BattleWinner,
  BattleSkillDefinition,
  BattleRules,
  ScriptedBattleRecord,
  Side,
  TurnBattleRecord,
} from "./battle.ts";

export type { FormationCommand, FormationFailure, FormationResult, FormationSlot, PlaceUnit } from "./formation.ts";

export type { SynergyDefinition, SynergyEffect, SynergyProgress, SynergyTable } from "./synergy.ts";

export type { EnhancementDefinition, EnhancementId, RewardConfig, RewardPolicy } from "./reward.ts";

export type { EncounterKind, EnemyFile, EnemySetup, EnemySource, FormalEnemyFile } from "./enemy.ts";

export type { FightOutcome, SettleFightInput } from "./settle.ts";
export { settleFight } from "./settle.ts";

export type { ChapterAvailability, ChapterFlow, ChapterFlowDeps, FightResult, PreparationState, TakeResult } from "./chapter-flow.ts";

export type { PlayerCommand } from "./commands.ts";
