import type {
  ActiveSkillDefinition, BattleEffectSource, BattleEventDetail, BattleRules, BattleStats,
  BattleUnitDefinition, BattleUnitState, PassiveSkillDefinition,
} from "../contracts/battle.ts";

export type Emit = (event: BattleEventDetail) => void;

export interface StatModifier {
  stat: keyof BattleStats;
  flat?: number;
  percent?: number;
  expiresAfter?: number;
  source?: BattleEffectSource;
}

export interface ShieldLayer {
  source: BattleEffectSource;
  amount: number;
  expiresAfter?: number;
}

export interface Combatant extends BattleUnitState {
  definition: BattleUnitDefinition;
  active?: ActiveSkillDefinition;
  passive?: PassiveSkillDefinition;
  nextSkillRound: number;
  passiveUsed: boolean;
  guardShieldUsed: boolean;
  lowHpShieldUsed: boolean;
  modifiers: StatModifier[];
  shields: ShieldLayer[];
}

export interface BattleContext {
  units: Combatant[];
  tiers: ReadonlyMap<string, number>;
  enhancements: ReadonlySet<string>;
  rules: BattleRules;
  emit: Emit;
}

export function hasTag(unit: Combatant, tag: string): boolean {
  return unit.side === "player" && (unit.definition.tags?.includes(tag) ?? false);
}

export function snapshot(unit: Combatant): BattleUnitState {
  return {
    id: unit.id, definitionId: unit.definitionId, name: unit.name, side: unit.side, slot: unit.slot,
    stats: { ...unit.stats }, hp: unit.hp, shield: unit.shield, marked: unit.marked, alive: unit.alive,
  };
}
