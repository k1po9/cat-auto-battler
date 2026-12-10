import type { BattleEffectSource } from "../contracts/battle.ts";
import { effectiveStats } from "./attributes.ts";
import type { BattleContext, Combatant, Emit } from "./state.ts";
import { lowestHp } from "./targeting.ts";

function totalShield(unit: Combatant): number {
  return unit.shields.reduce((sum, layer) => sum + layer.amount, 0);
}

export function grantShield(
  target: Combatant, source: BattleEffectSource, amount: number, emit: Emit, expiresAfter?: number,
): void {
  const index = target.shields.findIndex((layer) =>
    layer.source.type === source.type && layer.source.id === source.id && layer.source.actorId === source.actorId,
  );
  const layer = { amount, source, expiresAfter };
  if (index < 0) target.shields.push(layer);
  else target.shields[index] = layer;
  target.shield = totalShield(target);
  emit({ type: "shield", targetId: target.id, source, amount, change: index < 0 ? "gain" : "refresh", shieldAfter: target.shield });
}

export function absorbDamage(target: Combatant, damage: number, emit: Emit): number {
  let remaining = damage;
  while (remaining > 0 && target.shields.length > 0) {
    const layer = target.shields[0];
    const amount = Math.min(remaining, layer.amount);
    remaining -= amount;
    layer.amount -= amount;
    if (layer.amount === 0) target.shields.shift();
    target.shield = totalShield(target);
    emit({ type: "absorb", targetId: target.id, source: layer.source, amount, shieldAfter: target.shield });
  }
  return remaining;
}

export function heal(target: Combatant, percent: number, source: BattleEffectSource, emit: Emit): number {
  const missing = target.stats.maxHp - target.hp;
  const amount = Math.min(missing, target.stats.maxHp * percent);
  if (amount <= 0) return 0;
  target.hp = amount === missing ? target.stats.maxHp : target.hp + amount;
  emit({ type: "heal", actorId: source.actorId, targetId: target.id, source, amount, hpAfter: target.hp });
  return amount;
}

export function endRound({ units, tiers, enhancements, rules, emit }: BattleContext, round: number): void {
  const affinityTier = tiers.get("affinity") ?? 0;
  if (affinityTier >= 3) {
    const target = lowestHp(units, "player", { wounded: true });
    if (target) {
      const source = { type: "synergy", id: "affinity" } as const;
      const affinity = rules.synergy.affinity;
      const amount = heal(target, affinity.healPercent, source, emit);
      if (affinityTier >= 4 && amount > 0) grantShield(target, source, amount * affinity.shieldFromHeal, emit, round + 1);
    }
  }
  const tactic = rules.enhancements.roundHeal;
  if (enhancements.has("roundHeal") && round === tactic.round) {
    const target = lowestHp(units, "player", { wounded: true });
    if (target) heal(target, tactic.hpPercent, { type: "enhancement", id: "roundHeal" }, emit);
  }

  for (const unit of units) {
    if (!unit.alive) continue;
    for (const layer of unit.shields.filter(({ expiresAfter }) => expiresAfter === round)) {
      unit.shields.splice(unit.shields.indexOf(layer), 1);
      unit.shield = totalShield(unit);
      emit({
        type: "shield", targetId: unit.id, source: layer.source, amount: layer.amount,
        change: "expire", shieldAfter: unit.shield,
      });
    }
    const expired = unit.modifiers.filter(({ expiresAfter }) => expiresAfter === round);
    if (expired.length === 0) continue;
    unit.modifiers = unit.modifiers.filter(({ expiresAfter }) => expiresAfter !== round);
    unit.stats = effectiveStats(unit);
    for (const { source } of expired) {
      if (source) emit({ type: "stats", targetId: unit.id, source, stats: unit.stats, change: "expire" });
    }
  }
}
