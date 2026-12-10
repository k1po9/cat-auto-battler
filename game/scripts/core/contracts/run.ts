import type { CatId, ChapterId, SynergyId } from "./ids.ts";

export interface TempBuff {
  id: string;
}

export interface OfferGroup {
  status: "open" | "closed";
  catIds: CatId[];
  refreshCount: number;
}

export interface RunState {
  chapterId: ChapterId;
  board: (CatId | null)[];
  bench: (CatId | null)[];
  phase: "prepare" | "result";
  gold: number;
  shop: OfferGroup;
  selectedSynergyIds: SynergyId[];
  tempBuffs: TempBuff[];
  purchaseCount: number;
  fightIndex: number;
}

export function createInitialRun(chapterId: ChapterId, gold = 0): RunState {
  return {
    chapterId,
    board: Array<CatId | null>(6).fill(null),
    bench: Array<CatId | null>(3).fill(null),
    phase: "prepare",
    gold,
    shop: { status: "open", catIds: [], refreshCount: 0 },
    selectedSynergyIds: [],
    tempBuffs: [],
    purchaseCount: 0,
    fightIndex: 0,
  };
}

export interface RunStore {
  current(): RunState | null;
  replace(state: RunState): void;
  clear(): void;
}
