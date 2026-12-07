/** Commands the later view may send. The view is not part of the parallel core. */

import type { BoardSlot } from "./board.ts";
import type { CatId } from "./ids.ts";

export type PlayerCommand =
  | { type: "recruit"; catId: CatId }
  | { type: "place"; catId: CatId; slot: BoardSlot }
  | { type: "start-fight" }
  | { type: "ack-result" };
