import {
  DEMO_CAT_IDS,
  REFRESH_PRICE,
  SHOP_OFFER_SIZE,
  pickWeighted,
  purchaseCost,
  type CatId,
  type RecruitPolicy,
  type SynergyWeighting,
} from "../contracts/index.ts";
import { uniformWeighting } from "./weights.ts";

export function createFormalRecruitPolicy(
  weighting: SynergyWeighting = uniformWeighting,
): RecruitPolicy {
  return {
    offer(ctx, callerWeighting = weighting) {
      const items = ctx.eligible.map((cat) => ({
        id: cat.id,
        weight: callerWeighting.weightFor(cat, ctx.selectedSynergyIds),
      }));
      return pickWeighted(items, SHOP_OFFER_SIZE, ctx.random);
    },
    previewPurchase(priorPurchaseCount) {
      return purchaseCost(priorPurchaseCount);
    },
    previewRefresh() {
      return REFRESH_PRICE;
    },
  };
}

export function createDemoRecruitPolicy(scripted: readonly CatId[] = DEMO_CAT_IDS): RecruitPolicy {
  return {
    offer() {
      return [...scripted];
    },
    previewPurchase() {
      return null;
    },
    previewRefresh() {
      return null;
    },
  };
}
