import type { RewardPolicy, RunState } from "../contracts/index.ts";

/** D-024. Keeps the run and grants no temporary buff, gold, or purchase. */
export function createEmptyRewardPolicy(): RewardPolicy {
  return {
    apply(_record, run): RunState {
      return {
        ...run,
        tempBuffs: run.tempBuffs.map((buff) => ({ ...buff })),
      };
    },
  };
}
