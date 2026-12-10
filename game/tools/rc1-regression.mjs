import { readFile } from "node:fs/promises";
import { createFormalApp } from "../scripts/core/bootstrap.ts";
import { createTurnBattleResolver } from "../scripts/core/battle/index.ts";
import { formalBoard } from "../scripts/core/board/index.ts";
import { createFormalEnemySource } from "../scripts/core/enemy/index.ts";
import { createSynergyTable } from "../scripts/core/synergy/index.ts";

const read = async (name) => JSON.parse(await readFile(new URL(`../data/formal/${name}.json`, import.meta.url), "utf8"));
const [catalog, enemies, skills, rules, economy, rewards] = await Promise.all(
  ["catalog", "enemies", "skills", "battle-rules", "economy", "rewards"].map(read),
);
const data = { catalog, enemies, skills, rules, economy, rewards };
const unlocked = { unlockedCatIds: catalog.cats.map(({ id }) => id), clearedChapterIds: catalog.chapters.slice(0, 3).map(({ id }) => id) };
const catById = new Map(catalog.cats.map((cat) => [cat.id, cat]));

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function resultSummary({ winner, roundCount, endReason, final }) {
  return { winner, roundCount, endReason, survivors: final.filter(({ alive }) => alive).map(({ definitionId, hp }) => [definitionId, hp]) };
}

const rosterPriority = ["russian", "sphynx", "bengal", "orange", "siamese", "lihua", "fold"];
const buffPriority = ["highestBaseAtk", "earlyOffense", "coreHp", "huntAtk", "middleAtk", "backAtk", "teamAtk",
  "lowHpShield", "teamHp", "teamDef", "exploreOffense", "roundHeal", "openingShield", "affinityHp", "backDef", "guardDef"];
function preferred(ids, priority) {
  return priority.find((id) => ids.includes(id)) ?? ids[0];
}

function recruit(app, catId) {
  if (!catId || !app.take(catId).ok) return false;
  const slotId = app.preparation().run.board.indexOf(null);
  if (slotId !== -1) app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId } });
  return true;
}

function chapterOne(profile, random, useOpeningRefreshBudget = false) {
  const app = createFormalApp(data, { profile, random });
  app.start("chapter-1");
  const fights = [];
  for (let index = 0; index < 5; index++) {
    const offers = [app.offer()];
    const bought = [];
    const buy = () => {
      const id = preferred(app.offer(), rosterPriority);
      if (recruit(app, id)) bought.push(id);
    };
    buy();
    // Spend the same opening refresh budget policy with both profiles.
    if (index === 0 && useOpeningRefreshBudget) {
      for (let refresh = 0; refresh < 2; refresh++) {
        if (!app.refresh().ok) break;
        offers.push(app.offer());
      }
      buy();
    }
    const { board, gold } = app.preparation().run;
    const orange = board.indexOf("orange");
    if (orange > 0) app.place({ from: { zone: "board", slotId: orange }, to: { zone: "board", slotId: 0 } });
    const result = app.fight();
    const choices = result.enhancementChoices.map(({ id }) => id);
    const chosen = preferred(choices, buffPriority);
    fights.push({
      offers, bought, gold, choices, chosen,
      deployed: result.record.initial.filter(({ side }) => side === "player").map(({ definitionId }) => definitionId),
      ...resultSummary(result.record),
    });
    if (!result.outcome.run) return { cleared: result.outcome.chapterCleared, fights };
    app.ackResult(result.fightId);
    if (chosen) app.chooseEnhancement(result.fightId, chosen);
    else app.nextPreparation(result.fightId);
  }
}

function pairedOpenings(count) {
  const totals = { formal: { clears: 0, openingSecondBuy: 0 }, trial: { clears: 0, openingSecondBuy: 0 } };
  for (let index = 1; index <= count; index++) {
    const seed = 0x735d91e3 ^ Math.imul(index, 0x9e3779b9);
    for (const profile of ["formal", "trial"]) {
      const outcome = chapterOne(profile, seeded(seed), true);
      totals[profile].clears += Number(outcome.cleared);
      totals[profile].openingSecondBuy += Number(outcome.fights[0].bought.length === 2);
    }
  }
  return { pairedSeeds: count, totals };
}

function bossFight(chapterId, ids, reduction) {
  const layout = formalBoard();
  const setup = createFormalEnemySource(enemies, layout).get(chapterId, 4);
  const synergy = createSynergyTable(Object.keys(rules.synergy).map((id) => ({ id })));
  const appliedRules = { ...rules, synergy: { ...rules.synergy, guard: { ...rules.synergy.guard, coreReduction: reduction } } };
  const resolver = createTurnBattleResolver({
    configVersion: catalog.configVersion, player: catalog.cats, enemy: enemies.archetypes, skills, rules: appliedRules,
  });
  const record = resolver.resolve({
    layout, fightIndex: 4, synergies: synergy.evaluate(ids.map((id) => catById.get(id).tags)),
    player: ids.map((id, index) => ({ id, side: "player", slot: layout.slots[index] })),
    enemy: setup.units, enhancementIds: ["coreHp", "teamAtk", "guardDef", "openingShield"],
  });
  const backEnemy = record.initial.find(({ side, slot }) => side === "enemy" && slot.rangeRequired === 3);
  const backHits = record.events.filter((event) => event.type === "damage" && event.targetId === backEnemy.id).length;
  const alive = record.final.filter((unit) => unit.alive);
  const canReach = (side) => alive.some((actor) => actor.side === side &&
    alive.some((target) => target.side !== side && target.slot.rangeRequired <= actor.stats.range));
  return { ...resultSummary(record), backHits, playerCanReach: canReach("player"), enemyCanReach: canReach("enemy") };
}

function guardRegression(chapterId) {
  const core = ["british", "orange", "siberian", "bengal"];
  const partners = catalog.cats.filter(({ id }) => !core.includes(id)).map(({ id }) => id);
  const outcomes = { "0.15": { wins: 0, losses: 0, timeouts: 0, untouchedBack: 0 }, "0.08": { wins: 0, losses: 0, timeouts: 0, untouchedBack: 0 } };
  for (const reduction of [0.15, 0.08]) {
    for (let left = 0; left < partners.length; left++) {
      for (const right of partners.slice(left + 1)) {
        const outcome = bossFight(chapterId, [...core, partners[left], right], reduction);
        const total = outcomes[reduction];
        total[outcome.winner === "player" ? "wins" : outcome.winner === "enemy" ? "losses" : "timeouts"]++;
        total.untouchedBack += Number(outcome.backHits === 0);
      }
    }
  }
  return {
    outcomes,
    withRange3: bossFight(chapterId, [...core, "russian", "sphynx"], 0.15),
    withoutRange3: bossFight(chapterId, [...core, "lihua", "fold"], 0.15),
  };
}

const solo = createFormalApp(data, { random: () => 0 });
solo.start("chapter-1");
let draws = 0;
const replayOld = createFormalApp(data, { initialMeta: unlocked, random: () => draws++ % 2 === 0 ? 0 : 0.99 });
replayOld.start("chapter-1");
console.log(JSON.stringify({
  soloFirstFight: resultSummary(solo.fight().record),
  fixedChapterOne: chapterOne("trial", () => 0),
  replayedChapterOneOffer: replayOld.offer(),
  startingGold: pairedOpenings(128),
  guardRegression: { "chapter-3": guardRegression("chapter-3"), "chapter-4": guardRegression("chapter-4") },
}, null, 2));
