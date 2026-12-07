import { emptyMeta, type MetaState, type MetaStore } from "../contracts/index.ts";

function copyState(state: MetaState): MetaState {
  return {
    unlockedCatIds: [...state.unlockedCatIds],
    clearedChapterIds: [...state.clearedChapterIds],
  };
}

/** Saves MetaState only. Unlock rules stay in settleFight. */
export function createMetaStore(initial?: MetaState): MetaStore {
  let state = copyState(initial ?? emptyMeta());
  return {
    load() {
      return copyState(state);
    },
    save(next) {
      state = copyState(next);
    },
  };
}
