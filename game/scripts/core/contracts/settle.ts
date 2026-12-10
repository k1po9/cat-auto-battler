/** D-007, D-013, D-014. The only win/loss state change. */

import type { BattleWinner } from "./battle.ts";
import type { CatId, ChapterId } from "./ids.ts";
import type { MetaState } from "./meta.ts";
import type { RunState } from "./run.ts";

export interface FightOutcome {
  meta: MetaState;
  run: RunState | null;
  chapterCleared: boolean;
}

export interface SettleFightInput {
  meta: MetaState;
  run: RunState;
  winner: BattleWinner;
  fightCount: number;
  chapterCatIds: readonly CatId[];
  chapterId: ChapterId;
}

function union(left: readonly string[], right: readonly string[]): string[] {
  return Array.from(new Set([...left, ...right]));
}

export function settleFight(input: SettleFightInput): FightOutcome {
  const { meta, run, winner, fightCount, chapterCatIds, chapterId } = input;
  if (!Number.isInteger(fightCount) || fightCount < 1) {
    throw new Error("fight count must be a positive integer");
  }
  if (!Number.isInteger(run.fightIndex) || run.fightIndex < 0 || run.fightIndex >= fightCount) {
    throw new Error("fight index is outside this chapter");
  }
  if (winner !== "player") {
    return { meta, run: null, chapterCleared: false };
  }
  const nextIndex = run.fightIndex + 1;
  if (nextIndex < fightCount) {
    return {
      meta,
      run: { ...run, fightIndex: nextIndex },
      chapterCleared: false,
    };
  }
  return {
    meta: {
      unlockedCatIds: union(meta.unlockedCatIds, chapterCatIds),
      clearedChapterIds: union(meta.clearedChapterIds, [chapterId]),
    },
    run: null,
    chapterCleared: true,
  };
}
