import type { BattleStats } from "../contracts/battle.ts";
import { hasTag, type BattleContext, type Combatant } from "./state.ts";

export function effectiveStats(unit: Combatant): BattleStats {
  function effective(stat: keyof BattleStats): number {
    let flat = 0;
    let percent = 0;
    for (const modifier of unit.modifiers) {
      if (modifier.stat !== stat) continue;
      flat += modifier.flat ?? 0;
      percent += modifier.percent ?? 0;
    }
    return (unit.definition.stats[stat] + flat) * (1 + percent);
  }
  return {
    maxHp: effective("maxHp"), atk: effective("atk"), def: effective("def"), spd: effective("spd"),
    range: Math.min(3, Math.max(1, effective("range"))),
  };
}

export function initializeStats({ units, tiers, enhancements, rules }: BattleContext): void {
  const players = units.filter(({ side }) => side === "player");
  const highest = players.reduce<Combatant | undefined>((best, unit) =>
    !best || unit.definition.stats.atk > best.definition.stats.atk ? unit : best, undefined,
  );
  const synergy = rules.synergy;
  const buffs = rules.enhancements;
  for (const unit of players) {
    const hunt = hasTag(unit, "hunt");
    const explore = hasTag(unit, "explore");
    const guard = hasTag(unit, "guard");
    const affinity = hasTag(unit, "affinity");
    const explorationTier = tiers.get("explore") ?? 0;
    const depth = unit.slot.rangeRequired;
    unit.modifiers.push(
      { stat: "atk", percent: hunt && tiers.has("hunt") ? synergy.hunt.atkPercent : 0 },
      { stat: "spd", flat: explore && explorationTier >= 2 ? synergy.explore.speed : 0 },
      { stat: "range", flat: explore && explorationTier >= 3 ? synergy.explore.range : 0 },
      { stat: "def", flat: guard && tiers.has("guard") ? synergy.guard.defense : 0 },
      { stat: "maxHp", percent: affinity && tiers.has("affinity") ? synergy.affinity.hpPercent : 0 },
      { stat: "maxHp", percent: enhancements.has("teamHp") ? buffs.teamHp : 0 },
      { stat: "atk", percent: enhancements.has("teamAtk") ? buffs.teamAtk : 0 },
      { stat: "def", flat: enhancements.has("teamDef") ? buffs.teamDef : 0 },
      { stat: "maxHp", percent: depth === 1 && enhancements.has("coreHp") ? buffs.coreHp : 0 },
      { stat: "atk", percent: depth === 2 && enhancements.has("middleAtk") ? buffs.middleAtk : 0 },
      { stat: "atk", percent: depth === 3 && enhancements.has("backAtk") ? buffs.backAtk : 0 },
      { stat: "def", flat: depth === 3 && enhancements.has("backDef") ? buffs.backDef : 0 },
      { stat: "atk", percent: hunt && enhancements.has("huntAtk") ? buffs.huntAtk : 0 },
      { stat: "def", flat: guard && enhancements.has("guardDef") ? buffs.guardDef : 0 },
      { stat: "maxHp", percent: affinity && enhancements.has("affinityHp") ? buffs.affinityHp : 0 },
      { stat: "atk", percent: unit === highest && enhancements.has("highestBaseAtk") ? buffs.highestBaseAtk : 0 },
    );
    if (explore && enhancements.has("exploreOffense")) {
      unit.modifiers.push(
        { stat: "spd", flat: buffs.exploreOffense.speed },
        { stat: "atk", percent: buffs.exploreOffense.atkPercent },
      );
    }
    if (enhancements.has("earlyOffense")) {
      unit.modifiers.push({
        stat: "atk", percent: buffs.earlyOffense.atkPercent, expiresAfter: buffs.earlyOffense.rounds,
        source: { type: "enhancement", id: "earlyOffense" },
      });
    }
  }
  for (const unit of units) {
    unit.stats = effectiveStats(unit);
    unit.hp = unit.stats.maxHp;
  }
}
