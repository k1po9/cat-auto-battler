import { sameSlot } from "../contracts/board.ts";
import type {
  BattleEndReason, BattleEvent, BattleInput, BattleResolver, BattleRules, BattleSkillDefinition,
  BattleUnitDefinition, BattleUnitPlacement, BattleWinner, TurnBattleRecord,
} from "../contracts/battle.ts";
import { initializeStats } from "./attributes.ts";
import { createStrike } from "./damage.ts";
import { endRound, grantShield } from "./effects.ts";
import { actionPassive, activeSkill, openingPassive } from "./skills.ts";
import { hasTag, snapshot, type BattleContext, type Combatant, type Emit } from "./state.ts";
import { actionOrder, selectTarget } from "./targeting.ts";

interface TurnBattleData {
  configVersion: string;
  player: readonly BattleUnitDefinition[];
  enemy: readonly BattleUnitDefinition[];
  skills: readonly BattleSkillDefinition[];
  rules: BattleRules;
}

const ROUND_LIMIT = 25;

function winnerOf(units: readonly Combatant[]): BattleWinner | undefined {
  const playerAlive = units.some((unit) => unit.alive && unit.side === "player");
  const enemyAlive = units.some((unit) => unit.alive && unit.side === "enemy");
  if (playerAlive && enemyAlive) return undefined;
  if (playerAlive) return "player";
  if (enemyAlive) return "enemy";
  return "draw";
}

export function createTurnBattleResolver(data: TurnBattleData): BattleResolver<TurnBattleRecord> {
  const skills = new Map(data.skills.map((skill) => [skill.id, skill]));
  if (skills.size !== data.skills.length) throw new Error("Duplicate battle skill ID");
  const definitions = {
    player: new Map(data.player.map((unit) => [unit.id, unit])),
    enemy: new Map(data.enemy.map((unit) => [unit.id, unit])),
  };
  for (const definition of [...data.player, ...data.enemy]) {
    const { activeSkillId, passiveSkillId } = definition;
    const active = activeSkillId ? skills.get(activeSkillId) : undefined;
    const passive = passiveSkillId ? skills.get(passiveSkillId) : undefined;
    if (activeSkillId && (!active || !("cooldownRounds" in active))) throw new Error(`Invalid active skill: ${activeSkillId}`);
    if (passiveSkillId && (!passive || "cooldownRounds" in passive)) throw new Error(`Invalid passive skill: ${passiveSkillId}`);
  }

  function combatant(placement: BattleUnitPlacement, layout: BattleInput["layout"]): Combatant {
    const base = definitions[placement.side].get(placement.id);
    const slot = layout.slots.find((entry) => sameSlot(entry, placement.slot));
    if (!base || !slot) throw new Error(`Invalid battle placement: ${placement.side}/${placement.id}`);
    const definition = { ...base, stats: placement.stats ?? base.stats };
    const active = definition.activeSkillId ? skills.get(definition.activeSkillId) : undefined;
    const passive = definition.passiveSkillId ? skills.get(definition.passiveSkillId) : undefined;
    return {
      id: `${placement.side}:${slot.id}`, definitionId: definition.id, name: definition.name, side: placement.side,
      slot: { ...slot }, definition, stats: { ...definition.stats }, hp: definition.stats.maxHp,
      shield: 0, marked: false, alive: true, shields: [], modifiers: [],
      active: active && "cooldownRounds" in active ? active : undefined,
      passive: passive && !("cooldownRounds" in passive) ? passive : undefined,
      nextSkillRound: 1, guardShieldUsed: false, lowHpShieldUsed: false, passiveUsed: false,
    };
  }

  return {
    resolve(input) {
      const units = [...input.player, ...input.enemy]
        .map((placement) => combatant(placement, input.layout))
        .sort((a, b) => a.slot.id - b.slot.id);
      const synergies = (input.synergies ?? []).map((effect) => ({ ...effect }));
      const enhancementIds = Array.from(new Set(input.enhancementIds));
      const events: BattleEvent[] = [];
      let round = 0;
      let lastRoundComplete = false;
      const emit: Emit = (detail) => { events.push({ ...detail, round, sequence: events.length + 1 }); };
      const context: BattleContext = {
        units, tiers: new Map(synergies.map(({ synergyId, tier }) => [synergyId, tier])),
        enhancements: new Set(enhancementIds), rules: data.rules, emit,
      };
      initializeStats(context);
      const initial = units.map(snapshot);
      const strike = createStrike(context);

      emit({ type: "start" });
      for (const effect of synergies) emit({ type: "synergy", effect });
      for (const unit of units) openingPassive(unit, emit);
      if (context.enhancements.has("openingShield")) {
        for (const unit of units) {
          if (unit.side === "player") {
            grantShield(unit, { type: "enhancement", id: "openingShield" }, unit.stats.maxHp * data.rules.enhancements.openingShield, emit);
          }
        }
      }

      let winner = winnerOf(units);
      const exploreBackFirst = (context.tiers.get("explore") ?? 0) >= 4;
      while (!winner && round < ROUND_LIMIT) {
        round++;
        lastRoundComplete = false;
        emit({ type: "round-start" });
        const firstSide = (input.fightIndex + round - 1) % 2 === 0 ? "player" : "enemy";
        for (const actor of actionOrder(units, firstSide)) {
          if (!actor.alive) continue;
          emit({ type: "action-start", actorId: actor.id });
          actionPassive(actor, round, emit);
          if (!activeSkill(actor, units, round, strike, emit)) {
            const naturallyBackFirst = actor.definition.basicTargeting === "back-first";
            const explores = exploreBackFirst && hasTag(actor, "explore");
            const target = selectTarget(actor, units, naturallyBackFirst || explores);
            if (target) {
              const redirected = explores && !naturallyBackFirst && target !== selectTarget(actor, units);
              emit({ type: "attack", actorId: actor.id, targetId: target.id,
                ...(redirected ? { synergyTriggers: ["explore"] } : {}) });
              strike(actor, target, 1);
            }
          }
          winner = winnerOf(units);
          if (winner) break;
        }
        if (!winner) {
          endRound(context, round);
          emit({ type: "round-end" });
          lastRoundComplete = true;
        }
      }

      const reason: BattleEndReason = !winner ? "round-limit" : winner === "draw" ? "double-elimination" : "elimination";
      const result = winner ?? "draw";
      emit({ type: "end", winner: result, reason });
      return {
        configVersion: data.configVersion, fightIndex: input.fightIndex, synergies, enhancementIds, initial, events,
        winner: result, endReason: reason, roundCount: round, lastRoundComplete, final: units.map(snapshot),
      };
    },
  };
}
