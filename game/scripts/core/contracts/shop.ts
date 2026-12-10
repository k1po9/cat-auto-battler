import type { Rarity } from "./catalog.ts";

export interface ShopPrices {
  firstPurchasePrice: number;
  purchasePrice: number;
  refresh: { base: number; increment: number };
}

export interface EconomyConfig extends ShopPrices {
  startingGold: { formal: number; trial: number };
  offerSize: number;
  rarityByFight: readonly Record<Rarity, number>[];
  synergyWeight: { main: number; auxiliary: number; free: number };
}
