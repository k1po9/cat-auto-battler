import type { ActiveSkillDefinition, PassiveSkillDefinition } from "../contracts/battle.ts";
import { effectiveStats } from "./attributes.ts";
import type { Strike } from "./damage.ts";
import { grantShield, heal } from "./effects.ts";
import type { Combatant, Emit, StatModifier } from "./state.ts";
import { lowestHp, selectTarget } from "./targeting.ts";

function useSkill(actor: Combatant, target: Combatant, skill: ActiveSkillDefinition | PassiveSkillDefinition, emit: Emit) {
  emit({
    type: "skill", actorId: actor.id, targetId: target.id, skillId: skill.id,
    skillName: skill.name, attacking: skill.kind === "damage",
  });
  return { type: "skill", id: skill.id, actorId: actor.id } as const;
}

export function openingPassive(actor: Combatant, emit: Emit): void {
  const skill = actor.passive;
  if (skill?.kind !== "opening-shield") return;
  const source = useSkill(actor, actor, skill, emit);
  grantShield(actor, source, actor.stats.maxHp * skill.hpPercent, emit, skill.rounds);
}

export function actionPassive(actor: Combatant, round: number, emit: Emit): void {
  const skill = actor.passive;
  if (skill?.kind !== "low-hp-shield" || actor.passiveUsed || actor.hp / actor.stats.maxHp > skill.threshold) return;
  actor.passiveUsed = true;
  const source = useSkill(actor, actor, skill, emit);
  grantShield(actor, source, actor.stats.maxHp * skill.hpPercent, emit, round + skill.rounds - 1);
}

function skillTarget(actor: Combatant, skill: ActiveSkillDefinition, units: readonly Combatant[]): Combatant | undefined {
  switch (skill.kind) {
    case "def-change":
    case "damage":
      return selectTarget(actor, units);
    case "atk-change":
      return skill.target === "self" ? actor : selectTarget(actor, units);
    case "range":
      return actor;
    case "shield":
      return skill.target === "self" ? actor : lowestHp(units, actor.side, { wounded: true, exclude: actor });
    case "heal":
      return lowestHp(units, actor.side, { wounded: true, exclude: skill.includeSelf ? undefined : actor });
  }
}

/** Returns whether the cast replaces the unit's basic attack. */
export function activeSkill(
  actor: Combatant, units: readonly Combatant[], round: number, strike: Strike, emit: Emit,
): boolean {
  const skill = actor.active;
  if (!skill || round < actor.nextSkillRound) return false;
  const target = skillTarget(actor, skill, units);
  if (!target) return false;

  const source = useSkill(actor, target, skill, emit);
  actor.nextSkillRound = round + skill.cooldownRounds + 1;
  switch (skill.kind) {
    case "damage":
      for (const [index, multiplier] of skill.multipliers.entries()) {
        if (!target.alive) break;
        strike(actor, target, multiplier, index + 1, skill.id);
      }
      return true;
    case "heal":
      heal(target, skill.hpPercent, source, emit);
      return skill.replacesAttack;
    case "shield":
      grantShield(target, source, skill.amount, emit, round + skill.rounds - 1);
      return false;
    case "def-change":
    case "atk-change":
    case "range": {
      const modifier: StatModifier = skill.kind === "range"
        ? { stat: "range", flat: skill.bonus } : { stat: skill.kind === "def-change" ? "def" : "atk", percent: skill.percent };
      target.modifiers.push({ ...modifier, source, expiresAfter: round + skill.rounds - 1 });
      target.stats = effectiveStats(target);
      emit({ type: "stats", targetId: target.id, source, stats: target.stats, change: "apply" });
      return false;
    }
  }
}
