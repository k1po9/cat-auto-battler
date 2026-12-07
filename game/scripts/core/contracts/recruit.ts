/** D-004, D-010, D-011, D-022. Numeric tilt stays out. U-008. */

import type { CatId, SynergyId } from "./ids.ts";
import type { RefreshPrice } from "./shop.ts";

export type RandomSource = () => number;

export interface TaggedCat {
  id: CatId;
  tags: readonly string[];
}

export interface RecruitContext {
  eligible: readonly TaggedCat[];
  selectedSynergyIds: readonly SynergyId[];
  random: RandomSource;
}

export interface SynergyWeighting {
  weightFor(cat: TaggedCat, selectedSynergyIds: readonly SynergyId[]): number;
}

export interface WeightedCat {
  id: CatId;
  weight: number;
}

export interface RecruitPolicy {
  offer(ctx: RecruitContext, weighting: SynergyWeighting): CatId[];
  previewPurchase(priorPurchaseCount: number): number | null;
  previewRefresh(): RefreshPrice | null;
}

export function pickWeighted(
  items: readonly WeightedCat[],
  count: number,
  random: RandomSource,
): CatId[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error("count must be a non-negative integer");
  }
  const pool = items.map((item) => ({ ...item }));
  for (const item of pool) {
    if (!(item.weight > 0) || !Number.isFinite(item.weight)) {
      throw new Error("eligible weight must be positive");
    }
  }
  const picks: CatId[] = [];
  const limit = Math.min(count, pool.length);
  for (let pick = 0; pick < limit; pick += 1) {
    const total = pool.reduce((sum, item) => sum + item.weight, 0);
    const roll = random();
    if (!(roll >= 0 && roll < 1)) {
      throw new Error("random source must return [0, 1)");
    }
    let cursor = roll * total;
    let chosen = pool.length - 1;
    for (let index = 0; index < pool.length; index += 1) {
      cursor -= pool[index].weight;
      if (cursor < 0) {
        chosen = index;
        break;
      }
    }
    const picked = pool[chosen];
    if (!picked) {
      throw new Error("weighted pick missed the pool");
    }
    picks.push(picked.id);
    pool.splice(chosen, 1);
  }
  return picks;
}
