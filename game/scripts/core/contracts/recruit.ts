import type { CatDefinition, ChapterDefinition } from "./catalog.ts";
import type { RecruitPlacementFailure } from "./formation.ts";
import type { CatId } from "./ids.ts";
import type { OfferGroup, RunState } from "./run.ts";

export type RandomSource = () => number;

export interface RecruitContext {
  run: RunState;
  chapter: ChapterDefinition;
  roster: readonly CatDefinition[];
  unlockedCatIds: readonly CatId[];
  random: RandomSource;
}

export type RefreshFailure = "not-preparing" | "no-candidates" | "no-new-candidates" | "insufficient-gold";
export type TakeFailure = RecruitPlacementFailure | "not-preparing" | "not-offered" | "insufficient-gold";
export type ShopResult<Reason extends string> = { ok: true; run: RunState } | { ok: false; reason: Reason };

export interface ShopView {
  purchasePrice: number;
  refreshPrice: number;
  refreshFailure: RefreshFailure | null;
}

export interface WeightedCat {
  id: CatId;
  weight: number;
}

export interface RecruitPolicy {
  open(ctx: RecruitContext): OfferGroup;
  inspect(ctx: RecruitContext): ShopView;
  refresh(ctx: RecruitContext): ShopResult<RefreshFailure>;
  buy(run: RunState, catId: CatId, replaceCatId?: CatId): ShopResult<TakeFailure>;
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
