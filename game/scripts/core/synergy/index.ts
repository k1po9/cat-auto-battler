import type { SynergyDefinition, SynergyProgress, SynergyTable } from "../contracts/index.ts";

const tiers = [2, 3, 4] as const;

export function createSynergyTable(
  definitions: readonly SynergyDefinition[],
): SynergyTable {
  function progress(deployedTags: readonly (readonly string[])[]): SynergyProgress[] {
    return definitions.map(({ id }) => {
      const count = deployedTags.filter((tags) => tags.includes(id)).length;
      const nextTier = tiers.find((threshold) => threshold > count) ?? null;
      const tier = nextTier === 2 ? null : nextTier === 3 ? 2 : nextTier === 4 ? 3 : 4;
      return { synergyId: id, count, tier, nextTier };
    });
  }
  return {
    progress,
    evaluate(deployedTags) {
      return progress(deployedTags).flatMap(({ synergyId, tier }) => tier ? [{ synergyId, tier }] : []);
    },
  };
}
