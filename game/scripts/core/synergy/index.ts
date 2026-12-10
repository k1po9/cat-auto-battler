import type { SynergyDefinition, SynergyEffect, SynergyTable } from "../contracts/index.ts";

export function createSynergyTable(
  definitions: readonly SynergyDefinition[],
): SynergyTable {
  return {
    evaluate(deployedTags): SynergyEffect[] {
      return definitions.flatMap(({ id }) => {
        const count = deployedTags.filter((tags) => tags.includes(id)).length;
        if (count < 2) return [];
        return [{ synergyId: id, tier: count >= 4 ? 4 : count === 3 ? 3 : 2 }];
      });
    },
  };
}
