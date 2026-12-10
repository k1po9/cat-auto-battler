import { DEMO_SLOTS_PER_ROW, FORMAL_SLOTS_PER_ROW } from "./ids.ts";

export type RowId = "back" | "front";
export type BoardKind = "formal-2x3" | "demo-2x3";

export interface BoardSlot {
  row: RowId;
  index: number;
}

export interface TacticalSlot extends BoardSlot {
  id: number;
  rangeRequired: number;
}

export interface BoardLayout {
  id: BoardKind;
  rows: readonly RowId[];
  slotsPerRow: number;
  slots: readonly TacticalSlot[];
}

export function createBoardLayout(kind: BoardKind): BoardLayout {
  const [core, left, right, ...back] = [
    { id: 0, row: "front", index: 1, rangeRequired: 1 },
    { id: 1, row: "front", index: 0, rangeRequired: 2 },
    { id: 2, row: "front", index: 2, rangeRequired: 2 },
    { id: 3, row: "back", index: 0, rangeRequired: 3 },
    { id: 4, row: "back", index: 1, rangeRequired: 3 },
    { id: 5, row: "back", index: 2, rangeRequired: 3 },
  ] satisfies TacticalSlot[];
  return {
    id: kind,
    rows: ["back", "front"],
    slotsPerRow: kind === "formal-2x3" ? FORMAL_SLOTS_PER_ROW : DEMO_SLOTS_PER_ROW,
    slots: kind === "formal-2x3" ? [core, left, right, ...back] : [...back, left, core, right],
  };
}

export function sameSlot(left: BoardSlot, right: BoardSlot): boolean {
  return left.row === right.row && left.index === right.index;
}
