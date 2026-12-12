import assert from "node:assert/strict";
import test from "node:test";
import { attackBeat, damageImpact } from "../cocos/assets/scripts/replay/AttackFeel.ts";

test("actual HP loss promotes at each threshold and ignores full blocks", () => {
  assert.equal(damageImpact(0, 100), undefined);
  for (const [amount, tier] of [[.1, 0], [4.99, 0], [5, 5], [14.99, 5], [15, 15],
    [24.99, 15], [25, 25], [39.99, 25], [40, 40], [100, 40]]) {
    assert.equal(damageImpact(amount * 2, 200).min, tier);
  }
  assert.equal(damageImpact(4, 128).min, 0);
  assert.equal(damageImpact(18, 90).min, 15);
});

test("ordinary contact and action timing, heavy and leap overrides", () => {
  const b = attackBeat(.11);
  const contact = b.cue + b.load + b.rush;
  assert.equal(Math.round(contact * 1000), 350);
  assert.equal(Math.round((contact + damageImpact(12, 108).stop + b.recoil + b.settle + b.gap) * 1000), 805);
  assert.ok(attackBeat(.10).load < b.load && b.load < attackBeat(.14).load);
  assert.equal(attackBeat(.10, "king.heavy_strike").load, .32);
  assert.equal(attackBeat(.11, "bengal.spot_leap", true).reach, 18);
});
