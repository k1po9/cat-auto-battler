/** D-015. Formal board is 2×2. Demo board is 2×3 and stays in demo data. */

import { DEMO_SLOTS_PER_ROW, FORMAL_SLOTS_PER_ROW } from "./ids.ts";

export type RowId = "back" | "front";
export type BoardKind = "formal-2x2" | "demo-2x3";

export interface BoardSlot {
  row: RowId;
  index: number;
}

export interface BoardLayout {
  id: BoardKind;
  rows: readonly RowId[];
  slotsPerRow: number;
  slots: readonly BoardSlot[];
}

export function createBoardLayout(kind: BoardKind): BoardLayout {
  const slotsPerRow = kind === "formal-2x2" ? FORMAL_SLOTS_PER_ROW : DEMO_SLOTS_PER_ROW;
  const rows = ["back", "front"] as const;
  const slots: BoardSlot[] = [];
  for (const row of rows) {
    for (let index = 0; index < slotsPerRow; index += 1) {
      slots.push({ row, index });
    }
  }
  return { id: kind, rows: [...rows], slotsPerRow, slots };
}

export function sameSlot(left: BoardSlot, right: BoardSlot): boolean {
  return left.row === right.row && left.index === right.index;
}
