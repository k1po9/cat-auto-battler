/** D-024 reserves temporary buffs. Kinds, numbers, and post-battle rewards are open. */

import type { BattleRecord } from "./battle.ts";
import type { RunState } from "./run.ts";

export interface RewardPolicy {
  apply(record: BattleRecord, run: RunState): RunState;
}
