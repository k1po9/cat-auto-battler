import type { BoardLayout, BoardSlot, TacticalSlot } from "./board.ts";
import type { SynergyId } from "./ids.ts";
import type { SynergyEffect } from "./synergy.ts";

export type Side = "player" | "enemy";
export type BattleWinner = Side | "draw";
export type BattleEndReason = "elimination" | "double-elimination" | "round-limit";

export interface BattleStats {
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  range: number;
}

export interface BattleUnitDefinition {
  id: string;
  name: string;
  stats: BattleStats;
  tags?: readonly string[];
  basicTargeting?: "back-first";
  activeSkillId?: string;
  passiveSkillId?: string;
}

interface SkillIdentity {
  id: string;
  name: string;
}

export type ActiveSkillDefinition = SkillIdentity & {
  cooldownRounds: number;
} & (
  | { kind: "damage"; multipliers: readonly number[] }
  | { kind: "def-change"; target: "enemy"; percent: number; rounds: number }
  | { kind: "atk-change"; target: "self" | "enemy"; percent: number; rounds: number }
  | { kind: "range"; bonus: number; rounds: number }
  | { kind: "shield"; target: "self" | "ally"; amount: number; rounds: number }
  | { kind: "heal"; hpPercent: number; includeSelf: boolean; replacesAttack: boolean }
);

export type PassiveSkillDefinition = SkillIdentity & {
  hpPercent: number;
  rounds: number;
} & (
  | { kind: "opening-shield" }
  | { kind: "low-hp-shield"; threshold: number }
);

export type BattleSkillDefinition = ActiveSkillDefinition | PassiveSkillDefinition;

export interface BattleRules {
  synergy: {
    hunt: { atkPercent: number; markDamage: number };
    explore: { speed: number; range: number };
    guard: { defense: number; firstHitShield: number; coreReduction: number };
    affinity: { hpPercent: number; healPercent: number; shieldFromHeal: number };
  };
  enhancements: {
    teamHp: number;
    teamAtk: number;
    teamDef: number;
    openingShield: number;
    coreHp: number;
    middleAtk: number;
    backAtk: number;
    backDef: number;
    huntAtk: number;
    exploreOffense: { speed: number; atkPercent: number };
    guardDef: number;
    affinityHp: number;
    earlyOffense: { rounds: number; atkPercent: number };
    roundHeal: { round: number; hpPercent: number };
    lowHpShield: { threshold: number; hpPercent: number };
    highestBaseAtk: number;
  };
}

export interface BattleUnitPlacement {
  id: string;
  slot: BoardSlot;
  side: Side;
  stats?: BattleStats;
}

export interface BattleUnitState {
  id: string;
  definitionId: string;
  name: string;
  side: Side;
  slot: TacticalSlot;
  stats: BattleStats;
  hp: number;
  shield: number;
  marked: boolean;
  alive: boolean;
}

export interface BattleEffectSource {
  type: "skill" | "synergy" | "enhancement";
  id: string;
  actorId?: string;
}

export type BattleEventDetail =
  | { type: "start" | "round-start" | "round-end" }
  | { type: "action-start"; actorId: string }
  | { type: "skill"; actorId: string; targetId: string; skillId: string; skillName: string; attacking: boolean }
  | { type: "attack"; actorId: string; targetId: string; synergyTriggers?: readonly SynergyId[] }
  | { type: "damage"; actorId: string; targetId: string; skillId?: string; hit: number; amount: number; absorbed: number; hpAfter: number;
      synergyTriggers?: readonly SynergyId[] }
  | { type: "shield"; targetId: string; source: BattleEffectSource; change: "gain" | "refresh" | "expire"; amount: number; shieldAfter: number }
  | { type: "absorb"; targetId: string; source: BattleEffectSource; amount: number; shieldAfter: number }
  | { type: "heal"; actorId?: string; targetId: string; source: BattleEffectSource; amount: number; hpAfter: number }
  | { type: "stats"; targetId: string; source: BattleEffectSource; stats: BattleStats; change: "apply" | "expire" }
  | { type: "synergy"; effect: SynergyEffect }
  | { type: "mark"; actorId: string; targetId: string | null; previousTargetId?: string }
  | { type: "death"; unitId: string }
  | { type: "end"; winner: BattleWinner; reason: BattleEndReason };

export type BattleEvent = BattleEventDetail & { sequence: number; round: number };

export interface TurnBattleRecord {
  configVersion: string;
  fightIndex: number;
  synergies: readonly SynergyEffect[];
  enhancementIds: readonly string[];
  initial: readonly BattleUnitState[];
  events: readonly BattleEvent[];
  winner: BattleWinner;
  endReason: BattleEndReason;
  roundCount: number;
  lastRoundComplete: boolean;
  final: readonly BattleUnitState[];
}

export interface ScriptedBattleRecord {
  winner: BattleWinner;
  events: readonly (
    | { type: "attack"; actorId: string; targetId: string }
    | { type: "end"; winner: BattleWinner }
  )[];
}

export type BattleRecord = TurnBattleRecord | ScriptedBattleRecord;

export interface BattleInput {
  fightIndex: number;
  player: readonly BattleUnitPlacement[];
  enemy: readonly BattleUnitPlacement[];
  layout: BoardLayout;
  synergies?: readonly SynergyEffect[];
  enhancementIds?: readonly string[];
}

export interface BattleResolver<Record extends BattleRecord = BattleRecord> {
  resolve(input: BattleInput): Record;
}
