import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_FIGHT_WINNERS, createBoardLayout, type BattleInput } from "../scripts/core/contracts/index.ts";
import { createDemoBattleResolver, createTurnBattleResolver } from "../scripts/core/battle/index.ts";
import type { BattleRules, BattleSkillDefinition, BattleUnitDefinition } from "../scripts/core/contracts/battle.ts";
import { readData } from "./fixtures.ts";

const input = {
  fightIndex: 0,
  player: [],
  enemy: [],
  layout: createBoardLayout("demo-2x3"),
};

test("demo resolver plays the frozen winner script", () => {
  const resolver = createDemoBattleResolver();
  assert.deepEqual(resolver.resolve(input), {
    events: [{ type: "end", winner: "player" }],
    winner: "player",
  });
  assert.equal(resolver.resolve({ ...input, fightIndex: 1 }).winner, DEMO_FIGHT_WINNERS[1].winner);
  assert.throws(() => resolver.resolve({ ...input, fightIndex: 2 }), (error: unknown) => {
    return error instanceof Error && error.name === "UnknownFight";
  });
});

const stats = { maxHp: 50, atk: 9, def: 0, spd: 8, range: 1 };
const turnResolver = () => createTurnBattleResolver({
  configVersion: "test",
  player: [{ id: "cat", name: "猫", stats }],
  enemy: [{ id: "mouse", name: "鼠", stats }],
  skills: [],
  rules,
});

function duel(playerSlotId: number, enemySlotId: number): BattleInput {
  const layout = createBoardLayout("formal-2x3");
  return {
    fightIndex: 0,
    layout,
    player: [{ id: "cat", slot: layout.slots[playerSlotId], side: "player" }],
    enemy: [{ id: "mouse", slot: layout.slots[enemySlotId], side: "enemy" }],
  };
}

test("same speed and slot alternate initiative by round", () => {
  const record = turnResolver().resolve(duel(0, 0));
  const attacks = record.events.filter((event) => event.type === "attack");
  assert.deepEqual(attacks.slice(0, 4).map((event) => event.actorId), [
    "player:0", "enemy:0", "enemy:0", "player:0",
  ]);
});

test("an unreachable target stays alive until the round limit", () => {
  const record = turnResolver().resolve(duel(1, 3));
  assert.equal(record.winner, "draw");
  assert.equal(record.endReason, "round-limit");
  assert.equal(record.roundCount, 25);
  assert.equal(record.lastRoundComplete, true);
  assert.equal(record.events.some((event) => event.type === "damage"), false);
});

const rules = readData<BattleRules>("formal/battle-rules");

const cats = readData<{ cats: BattleUnitDefinition[] }>("formal/catalog").cats;
const mice = readData<{ archetypes: BattleUnitDefinition[] }>("formal/enemies").archetypes;
const skills = readData<BattleSkillDefinition[]>("formal/skills");
const cat = (id: string) => cats.find((unit) => unit.id === id)!;
const mouse = (id: string) => mice.find((unit) => unit.id === id)!;

function unit(id: string, hp: number, atk: number, spd: number, range = 1): BattleUnitDefinition {
  return { id, name: id, stats: { maxHp: hp, atk, def: 0, spd, range } };
}

function fixedFight(
  player: BattleUnitDefinition[], enemy: BattleUnitDefinition[],
  options: Pick<BattleInput, "synergies" | "enhancementIds"> = {},
  fixtureSkills: BattleSkillDefinition[] = skills,
) {
  const layout = createBoardLayout("formal-2x3");
  const resolver = createTurnBattleResolver({ configVersion: "test", player, enemy, skills: fixtureSkills, rules });
  return resolver.resolve({
    ...options, fightIndex: 0, layout,
    player: player.map(({ id }, i) => ({ id, slot: layout.slots[i], side: "player" })),
    enemy: enemy.map(({ id }, i) => ({ id, slot: layout.slots[i], side: "enemy" })),
  });
}

test("风铃探远 extends reach before one separate basic attack and expires after round two", () => {
  const layout = createBoardLayout("formal-2x3");
  const resolver = createTurnBattleResolver({
    configVersion: "test", player: [cat("siamese")], enemy: [unit("far", 500, 1, 1)], skills, rules,
  });
  const { events } = resolver.resolve({
    fightIndex: 0, layout, player: [{ id: "siamese", slot: layout.slots[0], side: "player" }],
    enemy: [{ id: "far", slot: layout.slots[3], side: "enemy" }],
  });
  const casts = events.filter(e => e.type === "skill").filter(e => e.skillId === "siamese.neck");
  assert.deepEqual(casts.slice(0, 2).map(e => [e.round, e.skillName]), [[1, "风铃探远"], [5, "风铃探远"]]);
  const changes = events.filter(e => e.type === "stats").filter(e => e.source.id === "siamese.neck");
  assert.deepEqual(changes.slice(0, 2).map(e => [e.round, e.change, e.stats.range]), [[1, "apply", 3], [2, "expire", 2]]);
  assert.equal(events[changes[0].sequence].type, "attack");
  const hits = events.filter(e => e.type === "damage").filter(e => e.actorId === "player:0" && e.round <= 5);
  assert.deepEqual(hits.map(e => e.round), [1, 2, 5]);
  assert.ok(hits.every(e => !e.skillId));
});

test("月瞳凝视 applies one debuff before a separate attack and expires after two rounds", () => {
  const { events } = fixedFight([cat("russian")], [unit("enemy", 200, 10, 1)]);
  const casts = events.filter(e => e.type === "skill").filter(e => e.skillId === "russian.stare");
  assert.deepEqual(casts.slice(0, 2).map(e => [e.round, e.skillName]), [[1, "月瞳凝视"], [5, "月瞳凝视"]]);
  const changes = events.filter(e => e.type === "stats").filter(e => e.source.id === "russian.stare");
  assert.deepEqual(changes.slice(0, 2).map(e => [e.round, e.change, e.targetId, e.stats.atk]),
    [[1, "apply", "enemy:0", 8], [2, "expire", "enemy:0", 10]]);
  const attack = events.find(e => e.type === "attack" && e.actorId === "player:0");
  const hits = events.filter(e => e.type === "damage").filter(e => e.actorId === "player:0" && e.round === 1);
  assert.equal(hits.length, 1);
  assert.ok(attack && casts[0].sequence < changes[0].sequence && changes[0].sequence < attack.sequence &&
    attack.sequence < hits[0].sequence && !hits[0].skillId);
});

test("Bengal's opening passive precedes the opening enhancement and absorbs first", () => {
  const record = fixedFight([cat("bengal")], [unit("enemy", 100, 17, 20)], { enhancementIds: ["openingShield"] });
  const shields = record.events.filter((event) => event.type === "shield").filter(({ round }) => round === 0);
  assert.deepEqual(shields.map(({ source, amount }) => [source.id, Number(amount.toFixed(2))]), [
    ["bengal.perch", 10.8], ["openingShield", 7.2],
  ]);
  const absorbed = record.events.filter((event) => event.type === "absorb").filter(({ round }) => round === 1);
  assert.deepEqual(absorbed.map(({ source }) => source.id), ["bengal.perch", "openingShield"]);
  assert.equal(record.events.filter((event) => event.type === "damage").find(({ actorId }) => actorId === "enemy:0")?.amount, 0);
});

test("refreshing a same-source shield keeps its priority and replaces its remaining amount", () => {
  const ward = { id: "ward", name: "Ward", kind: "shield", target: "self", amount: 10, rounds: 2, cooldownRounds: 0 } as const;
  const defender = { ...unit("defender", 100, 0, 1), activeSkillId: ward.id };
  const record = fixedFight([defender], [unit("enemy", 100, 3, 2)], { enhancementIds: ["openingShield"] }, [ward]);
  // The two casts supply 10, then replace it with 10. Order remains enhancement, ward.
  const applied = record.events.filter((event) => event.type === "shield").filter(({ source, round }) => source.id === "ward" && round <= 2);
  assert.deepEqual(applied.map(({ change, amount, shieldAfter }) => [change, amount, shieldAfter]), [
    ["gain", 10, 15], ["refresh", 10, 12],
  ]);
  const hits = record.events.filter((event) => event.type === "absorb").filter(({ round }) => round === 3);
  assert.deepEqual(hits.map(({ source, amount }) => [source.id, amount]), [["openingShield", 2], ["ward", 1]]);
});

test("a fully absorbed hit consumes guard's first-hit shield trigger and still marks", () => {
  const member = { ...unit("member", 100, 20, 20), tags: ["guard", "hunt"] };
  const villain = { ...unit("enemy", 300, 5, 19), passiveSkillId: "ward" };
  const record = fixedFight([member], [villain], {
    synergies: [{ synergyId: "hunt", tier: 3 }, { synergyId: "guard", tier: 3 }],
  }, [{ id: "ward", name: "Ward", kind: "opening-shield", hpPercent: 1, rounds: 2 }]);
  const mark = record.events.find((event) => event.type === "mark");
  const guardShields = record.events.filter((event) => event.type === "shield").filter(({ source }) => source.id === "guard");
  const first = record.events.find((event) => event.type === "damage");
  assert.equal(mark?.targetId, "enemy:0");
  assert.equal(first?.amount, 0);
  assert.equal(guardShields.length, 1);
  assert.equal(guardShields[0].amount, 25);
  assert.equal(record.events.filter((event) => event.type === "damage").find(({ actorId }) => actorId === "enemy:0")?.amount, 0);
});

test("low-HP enhancement starts absorbing after the triggering segment", () => {
  const record = fixedFight([unit("defender", 20, 0, 1)], [cat("bengal")], { enhancementIds: ["lowHpShield"] });
  const firstTwo = record.events.filter((event) => event.type === "damage").slice(0, 2);
  assert.deepEqual(firstTwo.map(({ hit, amount, absorbed, hpAfter }) => [hit, amount, absorbed, hpAfter]), [
    [1, 11, 0, 9], [2, 9, 2, 0],
  ]);
  const shield = record.events.find((event) => event.type === "shield" && event.source.id === "lowHpShield");
  assert.ok(shield && shield.sequence > firstTwo[0].sequence && shield.sequence < firstTwo[1].sequence);
});

test("Bengal stops after a killing first segment, and otherwise records both hits of one cast", () => {
  for (const [hp, expected] of [[10, [10]], [35, [11, 24]]] as const) {
    const record = fixedFight([cat("bengal")], [unit("target", hp, 1, 1)]);
    const cast = record.events.filter((event) => event.type === "skill" && event.skillId === "bengal.spot_leap");
    assert.equal(cast.length, 1);
    assert.deepEqual(record.events.filter((event) => event.type === "damage").map(({ amount }) => amount), expected);
    assert.equal(record.lastRoundComplete, false);
    assert.ok(record.final[0].shield > 10);
    assert.deepEqual(record.final.map(({ alive }) => alive), [true, false]);
  }
});

test("affinity converts only actual healing before the separate second-round tactic", () => {
  const record = fixedFight([unit("defender", 100, 0, 2)], [unit("enemy", 100, 1, 1)], {
    synergies: [{ synergyId: "affinity", tier: 4 }], enhancementIds: ["roundHeal"],
  });
  const effects = record.events.filter((event) => event.round === 1 || event.round === 2);
  assert.deepEqual(effects.flatMap((event) =>
    event.type === "heal" || event.type === "shield" ? [[event.round, event.type, event.source.id, event.amount]] : []
  ), [
    [1, "heal", "affinity", 1],
    [1, "shield", "affinity", 0.5],
    [2, "heal", "affinity", 0.5],
    [2, "shield", "affinity", 0.25],
  ]);
  const another = fixedFight([unit("defender", 100, 0, 2)], [unit("enemy", 100, 15, 1)], {
    synergies: [{ synergyId: "affinity", tier: 4 }], enhancementIds: ["roundHeal"],
  });
  assert.deepEqual(another.events.filter((event) => event.type === "heal").filter(({ round }) => round === 2)
    .map(({ source, amount }) => [source.id, amount]), [["affinity", 5], ["roundHeal", 17.5]]);
});

test("explore prioritizes the farthest target for basic attacks even after a range skill", () => {
  const record = fixedFight([cat("siamese")], ["core", "middle", "right", "back"].map((id) => unit(id, 100, 0, 1)), {
    synergies: [{ synergyId: "explore", tier: 4 }],
  });
  assert.equal(record.initial[0].stats.spd, 14);
  assert.equal(record.initial[0].stats.range, 3);
  assert.equal(record.events.find((event) => event.type === "attack")?.targetId, "enemy:3");
  assert.deepEqual(record.events.find((event) => event.type === "attack")?.synergyTriggers, ["explore"]);
  const oneFoe = fixedFight([cat("siamese")], [unit("core", 100, 0, 1)], {
    synergies: [{ synergyId: "explore", tier: 4 }],
  });
  assert.equal(oneFoe.events.find((event) => event.type === "attack")?.synergyTriggers, undefined);
  const sniper = fixedFight([cat("american")], ["core", "middle", "right", "back"].map((id) => unit(id, 100, 0, 1)), {
    synergies: [{ synergyId: "explore", tier: 4 }],
  });
  assert.equal(sniper.events.find((event) => event.type === "skill")?.targetId, "enemy:0");
  assert.equal(sniper.events.filter((event) => event.type === "attack").find(({ actorId }) => actorId === "player:0")?.targetId, "enemy:3");
});

test("rat archetypes use opening shield, conditional heal, back targeting and heavy strikes", () => {
  assert.ok(["elite", "medic", "sling", "king"].every((id) => mouse(id)), "missing rat archetypes");
  const record = fixedFight(
    ["core", "middle", "right", "back"].map((id) => unit(id, 500, 20, 20, 3)),
    [mouse("elite"), mouse("medic"), mouse("sling"), mouse("king")],
  );
  const opening = record.events.filter((event) => event.type === "shield").find(({ round }) => round === 0);
  assert.equal(opening?.amount, 22.5);
  const heal = record.events.find((event) => event.type === "heal");
  assert.equal(heal?.actorId, "enemy:1");
  assert.equal(heal?.targetId, "enemy:0");
  assert.ok(heal && Math.abs(heal.amount - 21) < 1e-9);
  assert.ok(!record.events.some((event) => event.type === "attack" && event.actorId === "enemy:1" && event.round === 1));
  assert.equal(record.events.filter((event) => event.type === "attack").find(({ actorId }) => actorId === "enemy:2")?.targetId, "player:3");
  assert.deepEqual(record.events.filter((event) => event.type === "skill").filter(({ actorId }) => actorId === "enemy:3")
    .slice(0, 2).map(({ round, targetId }) => [round, targetId]), [[1, "player:0"], [4, "player:0"]]);
});

test("hunt transfers a first-hit kill, excludes its marker, and retains its tier after casualties", () => {
  const hunter = (id: string, speed: number, range = 2) => ({ ...unit(id, 100, 20, speed, range), tags: ["hunt"] });
  const record = fixedFight([hunter("marker", 22), hunter("hunter", 21)], [
    unit("core", 24, 0, 1), unit("middle", 100, 50, 1), unit("right", 50, 0, 1),
  ], { synergies: [{ synergyId: "hunt", tier: 4 }] });
  const marks = record.events.filter((event) => event.type === "mark");
  assert.deepEqual(marks.slice(0, 2).map(({ targetId }) => targetId), ["enemy:0", "enemy:1"]);
  const hits = record.events.filter((event) => event.type === "damage").filter(({ actorId, targetId }) =>
    actorId.startsWith("player") && targetId === "enemy:1",
  );
  assert.deepEqual(hits.slice(0, 2).map(({ actorId, amount }) => [actorId, amount]), [["player:1", 30], ["player:0", 24]]);
  assert.deepEqual(hits.slice(0, 2).map(({ synergyTriggers }) => synergyTriggers), [["hunt"], undefined]);
  const death = record.events.find((event) => event.type === "death" && event.unitId === "player:0");
  assert.ok(death && record.events.some((event) => event.type === "damage" && event.sequence > death.sequence &&
    event.actorId === "player:1" && event.targetId === "enemy:2" && event.amount === 30));
});

test("a marked damage segment floors after defense and bonus are applied", () => {
  const record = fixedFight([cat("bengal"), cat("american"), cat("orange")], [mouse("sling")], {
    synergies: [{ synergyId: "hunt", tier: 3 }],
  });
  const bullseye = record.events.filter((event) => event.type === "damage").find(({ skillId }) => skillId === "american.bullseye");
  assert.equal(bullseye?.amount, 38);
  const boosted = fixedFight([cat("bengal"), cat("american"), cat("orange")], [mouse("king")], {
    synergies: [{ synergyId: "hunt", tier: 3 }], enhancementIds: ["teamAtk"],
  });
  assert.equal(boosted.events.filter((event) => event.type === "damage").find(({ skillId }) =>
    skillId === "american.bullseye",
  )?.amount, 38);
});

test("duplicate skill IDs are rejected before they can change a unit's cast", () => {
  assert.throws(() => fixedFight([cat("american")], [mouse("guard")], {}, [...skills, skills[2]]), /Duplicate battle skill ID/);
});

test("guard protects other allies only while the deployed core lives", () => {
  const core = unit("core", 10, 0, 1);
  const other = unit("other", 100, 0, 1);
  const record = fixedFight([core, other], [
    { ...unit("back-first", 100, 20, 12, 2), basicTargeting: "back-first" },
    unit("assassin", 100, 20, 11, 2),
  ], { synergies: [{ synergyId: "guard", tier: 4 }] });
  const hits = record.events.filter((event) => event.type === "damage");
  assert.deepEqual(hits.slice(0, 3).map(({ targetId, amount }) => [targetId, amount]), [
    ["player:1", 17], ["player:0", 10], ["player:1", 20],
  ]);
  assert.deepEqual(hits.slice(0, 3).map(({ synergyTriggers }) => synergyTriggers), [["guard"], undefined, undefined]);
});

test("range buffs reopen targeting, and additive attack modifiers expire at round end", () => {
  const target = unit("target", 400, 0, 1);
  const layout = createBoardLayout("formal-2x3");
  const resolver = createTurnBattleResolver({
    configVersion: "test", player: [cat("siamese"), cat("orange")], enemy: [target], skills, rules,
  });
  const record = resolver.resolve({
    fightIndex: 0, layout, player: [{ side: "player", id: "siamese", slot: layout.slots[0] }],
    enemy: [{ side: "enemy", id: "target", slot: layout.slots[3] }],
  });
  assert.deepEqual(record.events.filter((event) => event.type === "attack").filter(({ actorId }) => actorId === "player:0")
    .slice(0, 4).map(({ round }) => round), [1, 2, 5, 6]);
  const boosted = fixedFight([cat("orange")], [target], {
    synergies: [{ synergyId: "hunt", tier: 2 }], enhancementIds: ["teamAtk", "earlyOffense"],
  });
  assert.deepEqual(boosted.events.filter((event) => event.type === "damage").slice(0, 5).map(({ amount }) => amount),
    [28, 28, 20, 20, 24]);
});

test("Russian's action-start shield is independent of the immediate low-HP enhancement", () => {
  const record = fixedFight([cat("russian")], [unit("enemy", 500, 54, 30)], { enhancementIds: ["lowHpShield"] });
  const shields = record.events.filter((event) => event.type === "shield");
  assert.deepEqual(shields.map(({ source, round }) => [source.id, round]), [["lowHpShield", 1], ["russian.paws", 1]]);
  const firstDamage = record.events.find((event) => event.type === "damage");
  const russianAction = record.events.find((event) => event.type === "action-start" && event.actorId === "player:0");
  assert.ok(firstDamage && russianAction && firstDamage.sequence < shields[0].sequence &&
    shields[0].sequence < russianAction.sequence && russianAction.sequence < shields[1].sequence);
});

test("ally support skips full allies without spending a cast and picks by HP ratio", () => {
  const guard = { ...unit("back-first", 500, 12, 10, 3), basicTargeting: "back-first" as const };
  const record = fixedFight([cat("sphynx"), cat("fold"), unit("middle", 100, 0, 1), unit("ally", 50, 0, 1)], [guard]);
  const casts = record.events.filter((event) => event.type === "skill");
  assert.deepEqual(casts.slice(0, 2).map(({ actorId, targetId, round }) => [actorId, targetId, round]), [
    ["player:1", "player:3", 1], ["player:0", "player:3", 2],
  ]);
  assert.equal(record.events.find((event) => event.type === "heal")?.amount, 8);
});
