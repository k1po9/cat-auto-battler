# 代理任务：recruit

只能创建或修改 `scripts/core/recruit/**` 和 `tests/recruit.test.ts`。

本任务书记录核心骨架阶段。该阶段冻结 contracts，价格只做预览，抽选使用 `pickWeighted` 和 `SHOP_OFFER_SIZE`。正式扣费、刷新累计和分层抽样见 [商店与招募改造清单](../RULEMAP.md#商店与招募改造清单)。

导出：

- `uniformWeighting: SynergyWeighting`，对任何猫返回 `1`
- `createFormalRecruitPolicy(weighting?: SynergyWeighting): RecruitPolicy`
- `createDemoRecruitPolicy(scripted?: readonly CatId[]): RecruitPolicy`

正式策略的 `offer` 对每只候选猫调用权重，再交给 `pickWeighted`。缺省权重是 `uniformWeighting`。`previewPurchase` 返回 `purchaseCost`。`previewRefresh` 返回 `REFRESH_PRICE`。

Demo 策略忽略上下文和权重，按传入顺序返回脚本候选。缺省脚本是 `DEMO_CAT_IDS`。两个 preview 都返回 `null`。

`index.ts` 再导出这三项。

把下面的测试原样写入 `tests/recruit.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/recruit.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_CAT_IDS,
  REFRESH_PRICE,
  purchaseCost,
  type SynergyWeighting,
  type TaggedCat,
} from "../scripts/core/contracts/index.ts";
import {
  createDemoRecruitPolicy,
  createFormalRecruitPolicy,
  uniformWeighting,
} from "../scripts/core/recruit/index.ts";

const cats: TaggedCat[] = [
  { id: "demo-cat-a", tags: ["outline-round"] },
  { id: "demo-cat-b", tags: ["outline-long"] },
  { id: "demo-cat-c", tags: ["outline-tall"] },
];

const ctx = {
  eligible: cats,
  selectedSynergyIds: ["demo-main"],
  random: () => 0,
};

test("formal offer keeps every eligible cat and previews the decided prices", () => {
  const seen: string[] = [];
  const weighting: SynergyWeighting = {
    weightFor(cat, selected) {
      seen.push(`${cat.id}:${selected.join(",")}`);
      return 1;
    },
  };
  const policy = createFormalRecruitPolicy(weighting);
  assert.deepEqual(policy.offer(ctx, weighting), ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.deepEqual(seen, ["demo-cat-a:demo-main", "demo-cat-b:demo-main", "demo-cat-c:demo-main"]);
  assert.equal(policy.previewPurchase(0), purchaseCost(0));
  assert.equal(policy.previewPurchase(1), purchaseCost(1));
  assert.deepEqual(policy.previewRefresh(), REFRESH_PRICE);
  assert.equal(uniformWeighting.weightFor(cats[0], []), 1);
  assert.throws(() => createFormalRecruitPolicy({ weightFor: () => 0 }).offer(ctx, { weightFor: () => 0 }));
});

test("demo offer is scripted and does not charge", () => {
  const policy = createDemoRecruitPolicy();
  assert.deepEqual(policy.offer(ctx, uniformWeighting), [...DEMO_CAT_IDS]);
  assert.equal(policy.previewPurchase(0), null);
  assert.equal(policy.previewRefresh(), null);
});
```

正式策略必须使用调用方传入的 `weighting` 参数，不要忽略它。
