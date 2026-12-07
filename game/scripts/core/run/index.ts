/** D-014. Holds a copy of the run. This module does not decide wins or losses. */

import type { RunState, RunStore } from "../contracts/index.ts";

function copyRun(state: RunState): RunState {
  return structuredClone(state);
}

export function createRunStore(initial?: RunState | null): RunStore {
  let stored: RunState | null = initial == null ? null : copyRun(initial);

  return {
    current() {
      return stored === null ? null : copyRun(stored);
    },
    replace(state) {
      stored = copyRun(state);
    },
    clear() {
      stored = null;
    },
  };
}
