import type { BattleUnitState, Side } from "../contracts/battle.ts";

export function actionOrder<T extends BattleUnitState>(units: readonly T[], preferredSide: Side): T[] {
  return units.filter((unit) => unit.alive).sort((a, b) =>
    b.stats.spd - a.stats.spd ||
    a.slot.id - b.slot.id ||
    Number(b.side === preferredSide) - Number(a.side === preferredSide),
  );
}

export function selectTarget<T extends BattleUnitState>(actor: T, unitsBySlot: readonly T[], backFirst = false): T | undefined {
  let target: T | undefined;
  for (const unit of unitsBySlot) {
    if (unit.side === actor.side || !unit.alive || unit.slot.rangeRequired > actor.stats.range) continue;
    if (!backFirst) return unit;
    if (!target || unit.slot.rangeRequired > target.slot.rangeRequired) target = unit;
  }
  return target;
}

export function lowestHp<T extends BattleUnitState>(
  unitsBySlot: readonly T[], side: Side, { wounded = false, exclude }: { wounded?: boolean; exclude?: T } = {},
): T | undefined {
  let target: T | undefined;
  for (const unit of unitsBySlot) {
    if (unit.side !== side || !unit.alive || unit === exclude || (wounded && unit.hp === unit.stats.maxHp)) continue;
    if (!target || unit.hp / unit.stats.maxHp < target.hp / target.stats.maxHp) target = unit;
  }
  return target;
}
