/** Placement only. Swapping seats is U-004 and has no command yet. */

import type { BoardLayout, BoardSlot } from "./board.ts";
import type { CatId } from "./ids.ts";
import type { RunState } from "./run.ts";

export interface FormationCommand {
  catId: CatId;
  slot: BoardSlot;
}

export type FormationFailure = "unknown-slot" | "cat-not-owned" | "already-placed" | "occupied";

export type FormationResult =
  | { ok: true; run: RunState }
  | { ok: false; reason: FormationFailure };

export type PlaceUnit = (
  layout: BoardLayout,
  run: RunState,
  command: FormationCommand,
) => FormationResult;
