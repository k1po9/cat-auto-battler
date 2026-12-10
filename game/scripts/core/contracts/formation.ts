import type { RunState } from "./run.ts";

export interface FormationSlot {
  zone: "board" | "bench";
  slotId: number;
}

export interface FormationCommand {
  from: FormationSlot;
  to: FormationSlot;
}

export type FormationFailure = "unknown-slot" | "empty-source" | "not-preparing";
export type RecruitPlacementFailure = "bench-full" | "replacement-required" | "invalid-replacement";

export type FormationResult =
  | { ok: true; run: RunState }
  | { ok: false; reason: FormationFailure };

export type PlaceUnit = (run: RunState, command: FormationCommand) => FormationResult;
