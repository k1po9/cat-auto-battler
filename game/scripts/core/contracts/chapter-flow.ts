/** Flow orchestration types. The implementation is written once, after the parallel modules exist. */

import type { BattleRecord, BattleResolver } from "./battle.ts";
import type { BoardLayout } from "./board.ts";
import type { ChapterDefinition, ContentCatalog } from "./catalog.ts";
import type { EnemySetup, EnemySource } from "./enemy.ts";
import type { FormationCommand, FormationResult, PlaceUnit } from "./formation.ts";
import type { CatId, ChapterId, SynergyId } from "./ids.ts";
import type { MetaStore } from "./meta.ts";
import type { RandomSource, RecruitPolicy, RefreshFailure, ShopResult, ShopView, TakeFailure } from "./recruit.ts";
import type { EnhancementDefinition, RewardPolicy } from "./reward.ts";
import type { RunState, RunStore } from "./run.ts";
import type { FightOutcome } from "./settle.ts";
import type { SynergyProgress, SynergyTable } from "./synergy.ts";

export interface ChapterFlowDeps<Record extends BattleRecord = BattleRecord> {
  catalog: ContentCatalog;
  meta: MetaStore;
  runs: RunStore;
  layout: BoardLayout;
  recruit: RecruitPolicy;
  startingGold?: number;
  place: PlaceUnit;
  battle: BattleResolver<Record>;
  synergy: SynergyTable;
  reward: RewardPolicy;
  enemies: EnemySource;
  random: RandomSource;
}

export type TakeResult = ShopResult<TakeFailure>;

export interface PreparationState {
  run: RunState;
  shop: ShopView;
  canFight: boolean;
}

export interface FightResult<Record extends BattleRecord = BattleRecord> {
  fightId: number;
  chapterId: ChapterId;
  fightIndex: number;
  goldAwarded: number;
  enhancementChoices: readonly EnhancementDefinition[];
  newlyUnlockedCatIds: readonly CatId[];
  outcome: FightOutcome;
  record: Record;
}

export interface ChapterAvailability {
  chapter: ChapterDefinition;
  unlocked: boolean;
  cleared: boolean;
}

export interface ChapterFlow<Record extends BattleRecord = BattleRecord> {
  chapters(): ChapterAvailability[];
  availableSynergies(): SynergyId[];
  start(chapterId: ChapterId, selectedSynergyIds?: readonly SynergyId[]): RunState;
  returnToChapters(): void;
  restartChapter(fightId: number): RunState | null;
  nextPreparation(fightId: number): RunState | null;
  ackResult(fightId: number): FightResult<Record> | null;
  chooseEnhancement(fightId: number, id: string): ShopResult<"result-unavailable" | "not-offered">;
  preparation(): PreparationState;
  previewEnemies(): EnemySetup | null;
  previewSynergies(placement?: FormationCommand): SynergyProgress[];
  offer(): CatId[];
  refresh(): ShopResult<RefreshFailure>;
  take(catId: CatId, replaceCatId?: CatId): TakeResult;
  place(command: FormationCommand): FormationResult;
  fight(): FightResult<Record>;
}
