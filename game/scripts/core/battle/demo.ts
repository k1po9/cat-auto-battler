import {
  DEMO_FIGHT_WINNERS,
  type BattleRecord,
  type BattleResolver,
} from "../contracts/index.ts";

function unknownFight(): Error {
  const error = new Error("fight is not in the demo script");
  error.name = "UnknownFight";
  return error;
}

export function createDemoBattleResolver(): BattleResolver {
  return {
    resolve(input): BattleRecord {
      const script = DEMO_FIGHT_WINNERS.find((entry) => entry.fightIndex === input.fightIndex);
      if (!script) {
        throw unknownFight();
      }
      return {
        events: [{ type: "end", winner: script.winner }],
        winner: script.winner,
      };
    },
  };
}
