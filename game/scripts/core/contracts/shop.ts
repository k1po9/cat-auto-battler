/** D-022. The +1 on refresh has no schedule yet. U-003. */

export interface RefreshPrice {
  readonly base: 1;
  readonly increment: 1;
}

export const REFRESH_PRICE: RefreshPrice = { base: 1, increment: 1 };

export function purchaseCost(priorPurchaseCount: number): number {
  if (!Number.isInteger(priorPurchaseCount) || priorPurchaseCount < 0) {
    throw new Error("purchase count must be a non-negative integer");
  }
  return priorPurchaseCount === 0 ? 0 : 2;
}
