import type { BattleUnitDefinition, BattleUnitPlacement } from "./battle.ts";
import type { ChapterId } from "./ids.ts";

export type EncounterKind = "normal" | "elite" | "boss";

export interface EnemySetup {
  chapterId: ChapterId;
  fightIndex: number;
  kind?: EncounterKind;
  units: readonly BattleUnitPlacement[];
}

export interface EnemyFile {
  placeholder?: boolean;
  note?: string;
  setups: readonly EnemySetup[];
}

export interface FormalEnemyFile {
  archetypes: readonly (BattleUnitDefinition & { role: string })[];
  setups: readonly {
    chapterId: ChapterId;
    fightIndex: number;
    kind: EncounterKind;
    hpMultiplier: number;
    atkMultiplier: number;
    units: readonly { id: string; slotId: number }[];
  }[];
}

export interface EnemySource {
  get(chapterId: ChapterId, fightIndex: number): EnemySetup | null;
}
