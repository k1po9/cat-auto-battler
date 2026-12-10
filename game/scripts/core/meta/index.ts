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

interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SAVE_KEY = "cat-auto-battler.progress.v1";

function readProgress(storage: ProgressStorage): MetaState | undefined {
  try {
    const saved = storage.getItem(SAVE_KEY);
    if (saved === null) return;
    const state = JSON.parse(saved) as Partial<MetaState> | null;
    const isIdList = (value: unknown): value is string[] =>
      Array.isArray(value) && value.every((id) => typeof id === "string");
    if (isIdList(state?.unlockedCatIds) && isIdList(state?.clearedChapterIds)) {
      return {
        unlockedCatIds: Array.from(new Set(state.unlockedCatIds)),
        clearedChapterIds: Array.from(new Set(state.clearedChapterIds)),
      };
    }
  } catch {
    return undefined;
  }
}

export function createPersistentMetaStore(storage: ProgressStorage): MetaStore {
  const memory = createMetaStore(readProgress(storage));
  return {
    load: () => memory.load(),
    save(state) {
      try {
        storage.setItem(SAVE_KEY, JSON.stringify(state));
      } catch (cause) {
        const error = new Error(`Permanent progress could not be saved: ${String(cause)}`);
        error.name = "ProgressSaveFailed";
        throw error;
      }
      memory.save(state);
    },
  };
}
