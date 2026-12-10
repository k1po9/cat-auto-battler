import {
  DEMO_CAT_IDS,
  pickWeighted,
  type CatDefinition,
  type CatId,
  type EconomyConfig,
  type Rarity,
  type RecruitContext,
  type RecruitPolicy,
  type ShopPrices,
  type ShopView,
} from "../contracts/index.ts";
import { recruitUnit } from "../formation/index.ts";

const RARITIES: readonly Rarity[] = ["common", "rare", "precious"];

function candidates({ run, roster, chapter, unlockedCatIds }: RecruitContext): CatDefinition[] {
  const eligible = new Set(unlockedCatIds);
  if (chapter.kind === "theme") for (const id of chapter.catIds) eligible.add(id);
  const owned = new Set([...run.board, ...run.bench]);
  return roster.filter(({ id }) => eligible.has(id) && !owned.has(id));
}

interface Picker {
  pool(ctx: RecruitContext): readonly CatDefinition[];
  draw(ctx: RecruitContext, pool: readonly CatDefinition[]): CatId[];
}

function createPolicy(prices: ShopPrices, picker: Picker): RecruitPolicy {
  const purchasePrice = (count: number) => count === 0 ? prices.firstPurchasePrice : prices.purchasePrice;

  function quote({ run }: RecruitContext, pool: readonly CatDefinition[]): ShopView {
    const refreshPrice = prices.refresh.base + prices.refresh.increment * run.shop.refreshCount;
    let refreshFailure: ShopView["refreshFailure"] = null;
    if (run.phase !== "prepare") refreshFailure = "not-preparing";
    else if (!pool.length) refreshFailure = "no-candidates";
    else if (run.shop.status === "open" && pool.every(({ id }) => run.shop.catIds.includes(id))) {
      refreshFailure = "no-new-candidates";
    } else if (run.gold < refreshPrice) refreshFailure = "insufficient-gold";
    return { purchasePrice: purchasePrice(run.purchaseCount), refreshPrice, refreshFailure };
  }

  return {
    open(ctx) {
      return { status: "open", catIds: picker.draw(ctx, picker.pool(ctx)), refreshCount: 0 };
    },
    inspect(ctx) {
      return quote(ctx, picker.pool(ctx));
    },
    refresh(ctx) {
      const pool = picker.pool(ctx);
      const { refreshPrice, refreshFailure } = quote(ctx, pool);
      if (refreshFailure) return { ok: false, reason: refreshFailure };
      return {
        ok: true,
        run: {
          ...ctx.run,
          gold: ctx.run.gold - refreshPrice,
          shop: { status: "open", catIds: picker.draw(ctx, pool), refreshCount: ctx.run.shop.refreshCount + 1 },
        },
      };
    },
    buy(run, catId, replaceCatId) {
      if (run.phase !== "prepare") return { ok: false, reason: "not-preparing" };
      if (run.shop.status !== "open" || !run.shop.catIds.includes(catId)) return { ok: false, reason: "not-offered" };
      const cost = purchasePrice(run.purchaseCount);
      if (run.gold < cost) return { ok: false, reason: "insufficient-gold" };
      const placed = recruitUnit(run, catId, replaceCatId);
      if (!placed.ok) return placed;
      return {
        ok: true,
        run: {
          ...placed.run,
          gold: run.gold - cost,
          purchaseCount: run.purchaseCount + 1,
          shop: { ...run.shop, status: "closed", catIds: [] },
        },
      };
    },
  };
}

export function createFormalRecruitPolicy(economy: EconomyConfig): RecruitPolicy {
  function weight(cat: CatDefinition, { chapter, run }: RecruitContext): number {
    if (chapter.kind === "free") {
      return cat.tags.some((tag) => run.selectedSynergyIds.includes(tag)) ? economy.synergyWeight.free : 1;
    }
    const main = cat.tags.includes(chapter.mainSynergyId) ? economy.synergyWeight.main : 1;
    const auxiliary = cat.tags.includes(chapter.auxiliarySynergyId) ? economy.synergyWeight.auxiliary : 1;
    return Math.max(main, auxiliary);
  }

  return createPolicy(economy, {
    pool(ctx) {
      const odds = economy.rarityByFight[ctx.run.fightIndex];
      return candidates(ctx).filter((cat) => cat.rarity && odds[cat.rarity] > 0);
    },
    draw(ctx, eligible) {
      const odds = economy.rarityByFight[ctx.run.fightIndex];
      const pool = [...eligible];
      const result: CatId[] = [];
      while (pool.length && result.length < economy.offerSize) {
        const tiers = RARITIES.filter((id) => pool.some((cat) => cat.rarity === id));
        const [tier] = pickWeighted(tiers.map((id) => ({ id, weight: odds[id] })), 1, ctx.random);
        const [picked] = pickWeighted(pool.filter((cat) => cat.rarity === tier)
          .map((cat) => ({ id: cat.id, weight: weight(cat, ctx) })), 1, ctx.random);
        result.push(picked);
        pool.splice(pool.findIndex(({ id }) => id === picked), 1);
      }
      return result;
    },
  });
}

export function createDemoRecruitPolicy(scripted: readonly CatId[] = DEMO_CAT_IDS): RecruitPolicy {
  return createPolicy({ firstPurchasePrice: 0, purchasePrice: 0, refresh: { base: 0, increment: 0 } }, {
    pool: (ctx) => candidates(ctx).filter(({ id }) => scripted.includes(id)),
    draw: (_ctx, pool) => scripted.filter((id) => pool.some((cat) => cat.id === id)),
  });
}
