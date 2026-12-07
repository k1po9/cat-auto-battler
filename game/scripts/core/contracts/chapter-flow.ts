/** Flow orchestration types. The implementation is written once, after the parallel modules exist. */

import type { BattleRecord, BattleResolver } from "./battle.ts";
import type { BoardLayout } from "./board.ts";
import type { ContentCatalog } from "./catalog.ts";
import type { EnemySource } from "./enemy.ts";
import type { FormationCommand, FormationResult, PlaceUnit } from "./formation.ts";
import type { CatId, ChapterId } from "./ids.ts";
import type { MetaStore } from "./meta.ts";
import type { RandomSource, RecruitPolicy, SynergyWeighting } from "./recruit.ts";
import type { RewardPolicy } from "./reward.ts";
import type { RunState, RunStore } from "./run.ts";
import type { FightOutcome } from "./settle.ts";
import type { SynergyTable } from "./synergy.ts";

export interface ChapterFlowDeps {
  catalog: ContentCatalog;
  meta: MetaStore;
  runs: RunStore;
  layout: BoardLayout;
  recruit: RecruitPolicy;
  weighting: SynergyWeighting;
  place: PlaceUnit;
  battle: BattleResolver;
  synergy: SynergyTable;
  reward: RewardPolicy;
  enemies: EnemySource;
  random: RandomSource;
}

export type TakeResult =
  | { ok: true; run: RunState }
  | { ok: false; reason: "not-offered" | "duplicate-undecided" };

export interface FightResult {
  outcome: FightOutcome;
  record: BattleRecord;
}

export interface ChapterFlow {
  start(chapterId: ChapterId): RunState;
  offer(): CatId[];
  take(catId: CatId): TakeResult;
  place(command: FormationCommand): FormationResult;
  fight(): FightResult;
}
