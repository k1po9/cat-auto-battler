/** D-003 discrete turns. D-015 targeting principle. Order and priority are U-016. Damage is U-010. */

import type { BoardLayout, BoardSlot } from "./board.ts";
import type { CatId } from "./ids.ts";

export type Side = "player" | "enemy";
export type BattleWinner = "player" | "enemy";

export interface BattleUnitSnapshot {
  id: CatId;
  slot: BoardSlot;
  side: Side;
}

export type BattleEvent =
  | { type: "attack"; actorId: CatId; targetId: CatId }
  | { type: "end"; winner: BattleWinner };

export interface BattleRecord {
  events: BattleEvent[];
  winner: BattleWinner;
}

export interface BattleInput {
  fightIndex: number;
  player: readonly BattleUnitSnapshot[];
  enemy: readonly BattleUnitSnapshot[];
  layout: BoardLayout;
}

export interface BattleResolver {
  resolve(input: BattleInput): BattleRecord;
}

export interface ActionOrder {
  sort(units: readonly BattleUnitSnapshot[]): BattleUnitSnapshot[];
}

export interface Targeting {
  select(
    actor: BattleUnitSnapshot,
    candidates: readonly BattleUnitSnapshot[],
    attackRange: number | undefined,
  ): BattleUnitSnapshot | null;
}

export function actionOrderUndecided(): Error {
  const error = new Error("U-016 action order is not decided");
  error.name = "ActionOrderUndecided";
  return error;
}

export function selectTargetByRange(
  _actor: BattleUnitSnapshot,
  _candidates: readonly BattleUnitSnapshot[],
  attackRange: number | undefined,
): BattleUnitSnapshot | null {
  if (attackRange === undefined) {
    return null;
  }
  return null;
}
