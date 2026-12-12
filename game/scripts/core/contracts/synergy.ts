import type { SynergyId } from "./ids.ts";

export interface SynergyDefinition {
  id: SynergyId;
}

export interface SynergyEffect {
  synergyId: SynergyId;
  tier: 2 | 3 | 4;
}

export interface SynergyProgress {
  synergyId: SynergyId;
  count: number;
  tier: SynergyEffect["tier"] | null;
  nextTier: SynergyEffect["tier"] | null;
}

export interface SynergyTable {
  evaluate(deployedTags: readonly (readonly string[])[]): SynergyEffect[];
  progress(deployedTags: readonly (readonly string[])[]): SynergyProgress[];
}
