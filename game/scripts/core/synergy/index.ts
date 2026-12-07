import type { SynergyDefinition, SynergyEffect, SynergyTable } from "../contracts/index.ts";

export function createSynergyTable(
  definitions: readonly SynergyDefinition[],
): SynergyTable {
  return {
    evaluate(boardTags: readonly string[]): SynergyEffect[] {
      void definitions;
      void boardTags;
      return [];
    },
  };
}
