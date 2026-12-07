import { sameSlot } from "../contracts/board.ts";
import type { PlaceUnit } from "../contracts/formation.ts";

export const placeUnit: PlaceUnit = (layout, run, command) => {
  const slotKnown = layout.slots.some((slot) => sameSlot(slot, command.slot));
  if (!slotKnown) {
    return { ok: false, reason: "unknown-slot" };
  }
  if (!run.ownedCatIds.includes(command.catId)) {
    return { ok: false, reason: "cat-not-owned" };
  }
  if (run.placements.some((placement) => placement.catId === command.catId)) {
    return { ok: false, reason: "already-placed" };
  }
  if (run.placements.some((placement) => sameSlot(placement.slot, command.slot))) {
    return { ok: false, reason: "occupied" };
  }
  return {
    ok: true,
    run: {
      ...run,
      placements: [
        ...run.placements,
        { catId: command.catId, slot: { row: command.slot.row, index: command.slot.index } },
      ],
    },
  };
};
