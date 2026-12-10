import { pickWeighted, type EnhancementDefinition, type RewardConfig, type RewardPolicy } from "../contracts/index.ts";

export function createEmptyRewardPolicy(): RewardPolicy {
  return { victory: () => ({ gold: 0, choices: [] }) };
}

export function createRewardPolicy(config: RewardConfig): RewardPolicy {
  const ids = new Set(config.enhancements.map(({ id }) => id));
  if (ids.size !== config.enhancements.length) throw new Error("Duplicate enhancement ID");

  return {
    victory({ deployed, acquiredIds, random }) {
      const pool = config.enhancements.filter(({ id }) => !acquiredIds.includes(id));
      const choices: EnhancementDefinition[] = [];
      function draw(matches: (item: EnhancementDefinition) => boolean): void {
        if (pool.length === 0) return;
        const eligible = pool.filter(matches);
        const [id] = pickWeighted((eligible.length ? eligible : pool).map(({ id }) => ({ id, weight: 1 })), 1, random);
        const [choice] = pool.splice(pool.findIndex((item) => item.id === id), 1);
        choices.push({ ...choice });
      }
      draw((item) => item.category === "general");
      draw((item) => {
        if (item.category === "position") return deployed.some(({ slot }) => slot.rangeRequired === item.depth);
        if (item.category === "synergy") return deployed.some(({ tags }) => tags.includes(item.tag));
        return false;
      });
      draw(() => true);
      return { gold: config.victoryGold, choices };
    },
  };
}
