/** D-007 persistence shape. Unlock rules live in settleFight, not in the store. */

import type { CatId, ChapterId } from "./ids.ts";

export interface MetaState {
  unlockedCatIds: CatId[];
  clearedChapterIds: ChapterId[];
}

export function emptyMeta(): MetaState {
  return { unlockedCatIds: [], clearedChapterIds: [] };
}

export interface MetaStore {
  load(): MetaState;
  save(state: MetaState): void;
}
