/** D-012 can trigger without being selected. Thresholds and effects are U-007. */

import type { SynergyId } from "./ids.ts";

export interface SynergyDefinition {
  id: SynergyId;
}

export interface SynergyEffect {
  synergyId: SynergyId;
}

export interface SynergyTable {
  evaluate(boardTags: readonly string[]): SynergyEffect[];
}
