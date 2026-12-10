import type { BattleRules } from "./battle.ts";
import type { TacticalSlot } from "./board.ts";
import type { SynergyId } from "./ids.ts";
import type { RandomSource } from "./recruit.ts";

export type EnhancementId = keyof BattleRules["enhancements"];

export type EnhancementDefinition = { id: EnhancementId; name: string } & (
  | { category: "general" | "tactical" }
  | { category: "position"; depth: number }
  | { category: "synergy"; tag: SynergyId }
);

export interface RewardConfig {
  victoryGold: number;
  enhancements: readonly EnhancementDefinition[];
}

export interface RewardContext {
  deployed: readonly { slot: TacticalSlot; tags: readonly string[] }[];
  acquiredIds: readonly string[];
  random: RandomSource;
}

export interface VictoryReward {
  gold: number;
  choices: readonly EnhancementDefinition[];
}

export interface RewardPolicy {
  victory(context: RewardContext): VictoryReward;
}
