/** D-026 fixed configuration. Which enemy goes in which fight is U-009. */

import type { BattleUnitSnapshot } from "./battle.ts";
import type { ChapterId } from "./ids.ts";

export interface EnemySetup {
  chapterId: ChapterId;
  fightIndex: number;
  units: readonly BattleUnitSnapshot[];
}

export interface EnemyFile {
  placeholder?: boolean;
  note?: string;
  setups: readonly EnemySetup[];
}

export interface EnemySource {
  get(chapterId: ChapterId, fightIndex: number): EnemySetup | null;
}
