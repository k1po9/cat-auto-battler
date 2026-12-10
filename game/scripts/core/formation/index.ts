import type { FormationSlot, PlaceUnit, RecruitPlacementFailure } from "../contracts/formation.ts";
import type { CatId } from "../contracts/ids.ts";
import type { RunState } from "../contracts/run.ts";

function put(run: RunState, { zone, slotId }: FormationSlot, catId: CatId | null): RunState {
  const slots = [...run[zone]];
  slots[slotId] = catId;
  return { ...run, [zone]: slots };
}

export const placeUnit: PlaceUnit = (run, { from, to }) => {
  if (run.phase !== "prepare") return { ok: false, reason: "not-preparing" };
  const source = run[from.zone][from.slotId];
  const destination = run[to.zone][to.slotId];
  if (source === undefined || destination === undefined) return { ok: false, reason: "unknown-slot" };
  if (source === null) return { ok: false, reason: "empty-source" };
  return { ok: true, run: put(put(run, from, destination), to, source) };
};

export function recruitUnit(run: RunState, catId: CatId, replaceCatId?: CatId):
  { ok: true; run: RunState } | { ok: false; reason: RecruitPlacementFailure } {
  const emptyBench = run.bench.indexOf(null);
  const boardHasRoom = run.board.includes(null);
  if (emptyBench >= 0 || boardHasRoom) {
    if (replaceCatId !== undefined) return { ok: false, reason: "invalid-replacement" };
    if (emptyBench < 0) return { ok: false, reason: "bench-full" };
    return { ok: true, run: put(run, { zone: "bench", slotId: emptyBench }, catId) };
  }

  if (replaceCatId === undefined) return { ok: false, reason: "replacement-required" };
  const boardSlot = run.board.indexOf(replaceCatId);
  if (boardSlot >= 0) return { ok: true, run: put(run, { zone: "board", slotId: boardSlot }, catId) };
  const benchSlot = run.bench.indexOf(replaceCatId);
  if (benchSlot >= 0) return { ok: true, run: put(run, { zone: "bench", slotId: benchSlot }, catId) };
  return { ok: false, reason: "invalid-replacement" };
}
