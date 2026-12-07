import { actionOrderUndecided, type BattleResolver } from "../contracts/index.ts";

export function createTurnBattleResolver(): BattleResolver {
  return {
    resolve() {
      throw actionOrderUndecided();
    },
  };
}
