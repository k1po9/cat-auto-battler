/**
 * D-014 run shape.
 * Duplicate recruitment is U-006. This phase rejects a second copy instead of inventing a merge.
 */

import type { BoardSlot } from "./board.ts";
import type { CatId, ChapterId, SynergyId } from "./ids.ts";

export interface TempBuff {
  id: string;
}

export interface Placement {
  catId: CatId;
  slot: BoardSlot;
}

export interface RunState {
  chapterId: ChapterId;
  ownedCatIds: CatId[];
  placements: Placement[];
  selectedSynergyIds: SynergyId[];
  tempBuffs: TempBuff[];
  purchaseCount: number;
  fightIndex: number;
}

export function createInitialRun(chapterId: ChapterId): RunState {
  return {
    chapterId,
    ownedCatIds: [],
    placements: [],
    selectedSynergyIds: [],
    tempBuffs: [],
    purchaseCount: 0,
    fightIndex: 0,
  };
}

export type AddOwnedCatResult =
  | { ok: true; run: RunState }
  | { ok: false; reason: "duplicate-undecided" };

export function addOwnedCat(run: RunState, catId: CatId): AddOwnedCatResult {
  if (run.ownedCatIds.includes(catId)) {
    return { ok: false, reason: "duplicate-undecided" };
  }
  return {
    ok: true,
    run: { ...run, ownedCatIds: [...run.ownedCatIds, catId] },
  };
}

export function recordPurchase(run: RunState): RunState {
  return { ...run, purchaseCount: run.purchaseCount + 1 };
}

export interface RunStore {
  current(): RunState | null;
  replace(state: RunState): void;
  clear(): void;
}
