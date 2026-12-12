import { absorbDamage, grantShield } from "./effects.ts";
import { hasTag, type BattleContext, type Combatant } from "./state.ts";
import { lowestHp } from "./targeting.ts";

export function createStrike({ units, tiers, enhancements, rules, emit }: BattleContext) {
  const huntTier = tiers.get("hunt") ?? 0;
  const guardTier = tiers.get("guard") ?? 0;
  const core = units.find(({ side, slot }) => side === "player" && slot.id === 0);
  let marker: Combatant | undefined;
  let marked: Combatant | undefined;

  function moveMark(actor: Combatant, target?: Combatant): void {
    const previousTargetId = marked?.id;
    if (marked) marked.marked = false;
    marked = target;
    if (target) target.marked = true;
    emit({ type: "mark", actorId: actor.id, targetId: target?.id ?? null, previousTargetId });
  }

  return (actor: Combatant, target: Combatant, multiplier: number, hit = 1, skillId?: string): void => {
    if (!target.alive || target.slot.rangeRequired > actor.stats.range) return;
    if (actor.stats.atk * multiplier <= 0) return;

    if (huntTier >= 3 && !marker && hasTag(actor, "hunt")) {
      marker = actor;
      moveMark(actor, target);
    }
    if (guardTier >= 3 && hasTag(target, "guard") && !target.guardShieldUsed) {
      target.guardShieldUsed = true;
      grantShield(target, { type: "synergy", id: "guard" }, target.stats.maxHp * rules.synergy.guard.firstHitShield, emit);
    }

    const bonus = marked === target && marker !== actor && hasTag(actor, "hunt") ? rules.synergy.hunt.markDamage : 0;
    const reduction = guardTier >= 4 && core?.alive && target !== core && target.side === "player"
      ? rules.synergy.guard.coreReduction : 0;
    const mitigated = actor.stats.atk * (multiplier * 100) / (100 + Math.max(0, target.stats.def));
    const damage = Math.max(1, Math.floor(mitigated * (1 + bonus) * (1 - Math.max(0, Math.min(0.8, reduction)))));
    const remaining = absorbDamage(target, damage, emit);
    const amount = Math.min(target.hp, remaining);
    target.hp -= amount;
    const synergyTriggers: string[] = [];
    if (bonus > 0) synergyTriggers.push("hunt");
    if (reduction > 0) synergyTriggers.push("guard");
    emit({
      type: "damage", actorId: actor.id, targetId: target.id, skillId, hit, amount, absorbed: damage - remaining, hpAfter: target.hp,
      ...(synergyTriggers.length ? { synergyTriggers } : {}),
    });

    if (target.hp === 0) {
      target.alive = false;
      emit({ type: "death", unitId: target.id });
      if (target === marked && marker) moveMark(marker, huntTier >= 4 ? lowestHp(units, target.side) : undefined);
      return;
    }

    const lowHp = rules.enhancements.lowHpShield;
    if (amount > 0 && target.side === "player" && enhancements.has("lowHpShield") &&
        !target.lowHpShieldUsed && target.hp / target.stats.maxHp <= lowHp.threshold) {
      target.lowHpShieldUsed = true;
      grantShield(target, { type: "enhancement", id: "lowHpShield" }, target.stats.maxHp * lowHp.hpPercent, emit);
    }
  };
}

export type Strike = ReturnType<typeof createStrike>;
