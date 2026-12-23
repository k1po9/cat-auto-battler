import assert from "node:assert/strict";
import test from "node:test";
import { createDemoApp, createFormalApp } from "../scripts/core/bootstrap.ts";
import { readData, readFormalData as formalData } from "./fixtures.ts";
import { firstSkillHighlight, ReplayPlayer } from "../scripts/replay/index.ts";

test("demo app can recruit from the placeholder chapter", () => {
  const app = createDemoApp(readData("demo/catalog"), readData("demo/enemies"));
  app.start("demo-theme-1");
  assert.deepEqual(app.offer(), ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.equal(app.take("demo-cat-a").ok, true);
});

test("chapter one tortoiseshell lowers defense before exactly one basic hit", () => {
  let draw = 0;
  const app = createFormalApp(formalData(), { profile: "trial", random: () => draw++ % 2 ? .999 : 0 });
  app.start("chapter-1");
  assert.ok(app.offer().includes("tortoiseshell"));
  assert.ok(app.take("tortoiseshell").ok);
  assert.ok(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 1 } }).ok);
  const events = app.fight().record.events;
  const index = events.findIndex(e => e.type === "skill" && e.skillId === "tortoiseshell.turn");
  assert.ok(index > 0);
  const [cast, stats, attack, damage] = events.slice(index, index + 4);
  assert.ok(cast.type === "skill" && cast.skillName === "灯下解千结" && !cast.attacking);
  assert.ok(stats.type === "stats" && stats.targetId === "enemy:0" && stats.stats.def === 8.25);
  assert.ok(attack.type === "attack" && attack.targetId === stats.targetId);
  assert.ok(damage.type === "damage" && damage.targetId === stats.targetId && damage.amount === 15);
  assert.equal(events.filter(e => e.round === 1 && e.type === "damage" && e.actorId === "player:1").length, 1);
});

test("chapter one recruits calico and resolves both paws on the same guard", () => {
  const app = createFormalApp(formalData(), { profile: "trial", random: () => .7 });
  app.start("chapter-1");
  assert.ok(app.offer().includes("calico"));
  assert.ok(app.take("calico").ok);
  assert.ok(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 4 } }).ok);
  const events = app.fight().record.events.filter(e => e.round === 1 && "actorId" in e && e.actorId === "player:4");
  const cast = events.find(e => e.type === "skill");
  assert.equal(cast?.skillName, "双蝶追花");
  assert.deepEqual(events.filter(e => e.type === "damage").map(e => [e.skillId, e.targetId, e.hit, e.amount]), [
    ["calico.tilt", "enemy:0", 1, 10], ["calico.tilt", "enemy:0", 2, 17],
  ]);
  assert.ok(!events.some(e => e.type === "attack"));
});

function firstBattle() {
  const app = createFormalApp(formalData());
  const run = app.start("chapter-1");
  return { run, ...app.fight() };
}

test("chapter one resolves the configured American shorthair versus the guard", () => {
  const { run, record, outcome } = firstBattle();
  assert.deepEqual(run.board, ["american", null, null, null, null, null]);
  assert.equal(run.purchaseCount, 0);

  assert.equal(record.configVersion, "V1.0-RC1");
  assert.equal(record.winner, "player");
  assert.equal(record.roundCount, 7);
  assert.equal(record.lastRoundComplete, false);
  assert.deepEqual(record.initial.map(({ definitionId, hp }) => [definitionId, hp]), [["american", 106], ["guard", 120]]);
  assert.deepEqual(record.final.map(({ hp, alive }) => [hp, alive]), [[34, true], [0, false]]);
  assert.deepEqual(record.events.filter((event) => event.type === "skill").map((event) => event.round), [1, 4, 7]);
  assert.deepEqual(record.events.map((event) => event.sequence), record.events.map((_, i) => i + 1));
  assert.equal(outcome.run?.fightIndex, 1);
});

test("prepare draws once, preserves the free purchase, and locks the deployed cats at battle", () => {
  const app = createFormalApp(formalData(), { profile: "trial", random: () => 0 });
  app.start("chapter-1");
  const initial = app.preparation();
  assert.equal(initial.run.gold, 5);
  assert.deepEqual(app.offer(), ["lihua", "orange", "russian"]);
  assert.deepEqual(app.offer(), initial.run.shop.catIds);
  assert.equal(initial.shop.purchasePrice, 0);
  assert.equal(app.take("lihua").ok, true);
  assert.equal(app.preparation().run.gold, 5);
  assert.deepEqual(app.preparation().run.bench, ["lihua", null, null]);
  assert.deepEqual(app.take("orange"), { ok: false, reason: "not-offered" });
  assert.equal(app.refresh().ok, true);
  assert.equal(app.preparation().shop.refreshPrice, 2);
  assert.equal(app.take("orange").ok, true);
  assert.equal(app.preparation().run.gold, 2);
  assert.equal(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 1 } }).ok, true);
  const { record, fightId } = app.fight();
  assert.deepEqual(record.initial.filter(({ side }) => side === "player").map(({ definitionId }) => definitionId), ["american", "lihua"]);
  assert.deepEqual(record.synergies, [{ synergyId: "hunt", tier: 2 }]);
  assert.deepEqual(record.initial.filter(({ side }) => side === "player").map(({ stats }) => stats.atk), [22.8, 21.599999999999998]);
  assert.deepEqual(app.place({ from: { zone: "board", slotId: 0 }, to: { zone: "bench", slotId: 0 } }), { ok: false, reason: "not-preparing" });
  const result = app.ackResult(fightId);
  assert.ok(result);
  const advanced = app.chooseEnhancement(fightId, result.enhancementChoices[0].id);
  assert.ok(advanced.ok);
  const next = advanced.run;
  assert.equal(next.gold, 4);
  assert.equal(next.shop.refreshCount, 0);
  assert.equal(app.preparation().shop.purchasePrice, 2);
  const preview = app.previewEnemies();
  assert.deepEqual(preview?.units.map(({ stats }) => stats?.atk), [14, 20]);
  const second = app.fight().record;
  assert.deepEqual(second.initial.filter(({ side }) => side === "enemy").map(({ stats }) => stats), preview?.units.map(({ stats }) => stats));
});

test("a full bench requires deployment and a full roster allows a paid replacement in place", () => {
  const data = formalData();
  data.economy.startingGold.trial = 100;
  const app = createFormalApp(data, {
    profile: "trial",
    random: () => 0,
    initialMeta: { unlockedCatIds: data.catalog.cats.map(({ id }) => id), clearedChapterIds: [] },
  });
  app.start("chapter-1");
  for (let index = 0; index < 8; index++) {
    if (index > 0) assert.equal(app.refresh().ok, true);
    const candidate = app.offer()[0];
    if (index >= 3) {
      const before = app.preparation();
      assert.deepEqual(app.take(candidate), { ok: false, reason: "bench-full" });
      assert.deepEqual(app.preparation(), before);
      assert.equal(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: index - 2 } }).ok, true);
    }
    assert.equal(app.take(candidate).ok, true);
  }
  assert.equal(app.refresh().ok, true);
  const before = app.preparation();
  const candidate = app.offer()[0];
  assert.deepEqual(app.take(candidate), { ok: false, reason: "replacement-required" });
  assert.deepEqual(app.take(candidate, "missing"), { ok: false, reason: "invalid-replacement" });
  assert.deepEqual(app.preparation(), before);
  assert.equal(app.take(candidate, "american").ok, true);
  assert.equal(app.preparation().run.board[0], candidate);
  assert.equal(app.preparation().run.gold, before.run.gold - 2);
  assert.equal(app.refresh().ok, true);
  assert.deepEqual(app.offer(), ["american", "sphynx", "tuxedo"]);
  const beforeBenchSwap = app.preparation().run;
  assert.ok(beforeBenchSwap.bench[0]);
  assert.equal(app.take("american", beforeBenchSwap.bench[0]).ok, true);
  assert.equal(app.preparation().run.bench[0], "american");
  assert.deepEqual(app.preparation().run.board, beforeBenchSwap.board);
});

test("formation synergy preview counts only the proposed deployed cats and matches the locked battle tiers", () => {
  const app = createFormalApp(formalData(), { profile: "trial", random: () => 0.76 });
  app.start("chapter-1");
  assert.equal(app.take("sphynx").ok, true);
  const deploy = { from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 4 } } as const;
  const affinity = (command?: typeof deploy) => app.previewSynergies(command).find(({ synergyId }) => synergyId === "affinity");
  assert.deepEqual(affinity(), { synergyId: "affinity", count: 0, tier: null, nextTier: 2 });
  assert.deepEqual(affinity(deploy), { synergyId: "affinity", count: 1, tier: null, nextTier: 2 });
  assert.deepEqual(app.preparation().run.bench, ["sphynx", null, null]);
  assert.ok(app.place(deploy).ok);
  assert.equal(affinity()?.count, 1);
  const swap = { from: { zone: "board", slotId: 4 }, to: { zone: "board", slotId: 0 } } as const;
  assert.deepEqual(app.previewSynergies(swap), app.previewSynergies());

  assert.ok(app.refresh().ok);
  const second = app.offer().find((id) => id === "siamese" || id === "russian" || id === "fold");
  assert.ok(second && app.take(second).ok);
  const next = { from: deploy.from, to: { zone: "board", slotId: 5 } } as const;
  const forecast = app.previewSynergies(next);
  assert.deepEqual(forecast.find(({ synergyId }) => synergyId === "affinity"),
    { synergyId: "affinity", count: 2, tier: 2, nextTier: 3 });
  assert.ok(app.place(next).ok);
  assert.deepEqual(app.fight().record.synergies,
    forecast.flatMap(({ synergyId, tier }) => tier ? [{ synergyId, tier }] : []));
});

test("the opening Sphynx highlight credits actual absorption to the caster and American shorthair", () => {
  const app = createFormalApp(formalData(), { profile: "trial", random: () => 0.76 });
  app.start("chapter-1");
  assert.ok(app.take("sphynx").ok);
  assert.ok(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 4 } }).ok);
  const { record } = app.fight();
  const sphynx = record.initial.find(({ definitionId }) => definitionId === "sphynx");
  assert.ok(sphynx);
  assert.equal(record.roundCount, 4);
  assert.deepEqual(record.synergies, []);
  assert.deepEqual(record.events.flatMap((event) => event.type === "absorb" && event.source.actorId === sphynx.id
    ? [[event.round, event.amount]] : []), [[2, 12], [3, 6]]);
  const skills = new Map([[sphynx.id, "sphynx.cling"]]);
  assert.deepEqual(firstSkillHighlight(record, skills), {
    actorName: "斯芬克斯猫", skillName: "借你一暖", targetName: "美国短毛猫", kind: "absorb", amount: 18,
  });
  const noLastBlock = { ...record, events: record.events.filter((event) => event.type !== "absorb" || event.round !== 3) };
  assert.equal(firstSkillHighlight(noLastBlock, skills)?.amount, 12);
  assert.equal(firstSkillHighlight(record, new Map()), undefined);
});

test("the first recruit keeps the result highlight when a later recruit acts first", () => {
  const app = createFormalApp(formalData(), { profile: "trial", random: () => 0.76 });
  app.start("chapter-1");
  assert.ok(app.take("sphynx").ok);
  assert.ok(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 4 } }).ok);
  assert.ok(app.refresh().ok);
  assert.ok(app.take("siamese").ok);
  assert.ok(app.place({ from: { zone: "bench", slotId: 0 }, to: { zone: "board", slotId: 5 } }).ok);
  const { record } = app.fight();
  const skills = new Map([["player:4", "sphynx.cling"], ["player:5", "siamese.neck"]]);
  assert.ok(record.events.some((event) => event.type === "skill" && event.skillId === "siamese.neck" && event.round === 1));
  assert.equal(firstSkillHighlight(record, skills)?.actorName, "斯芬克斯猫");
});

test("replay, skip, and replay again consume the same recorded result", () => {
  const { record } = firstBattle();
  const played: number[] = [];
  const terminal: number[][] = [];
  const replay = new ReplayPlayer(record, {
    initial: () => { played.length = 0; },
    event(event) {
      played.push(event.sequence);
      return event.type === "damage" ? 0.25 : 0;
    },
    final: (result) => terminal.push(result.final.map(({ hp }) => hp)),
  });
  replay.play();
  replay.tick(0.1);
  assert.equal(replay.playing, true);
  assert.ok(played.length < record.events.length);
  replay.skip();
  replay.tick(10);
  assert.equal(replay.playing, false);
  assert.deepEqual(terminal, [[34, 0]]);

  replay.play();
  replay.tick(10);
  assert.equal(replay.playing, false);
  assert.deepEqual(played, record.events.map(({ sequence }) => sequence));
  assert.deepEqual(terminal, [[34, 0], [34, 0]]);
});

test("a terminal hold begins after the end event is presented even on a long frame", () => {
  const { record } = firstBattle();
  const phases: string[] = [];
  const results: (typeof record)[] = [];
  const replay = new ReplayPlayer(record, {
    initial: () => { phases.length = 0; },
    event(event) {
      if (event.type !== "end") return 0.05;
      phases.push("board");
      return { holdAfterEvent: 0.22 };
    },
    final(result) {
      phases.push("result");
      results.push(result);
    },
  });

  replay.play();
  replay.tick(30);
  assert.deepEqual(phases, ["board"]);
  assert.equal(replay.playing, true);
  replay.tick(0.15);
  assert.deepEqual(phases, ["board"]);
  replay.tick(0.08);
  assert.deepEqual(phases, ["board", "result"]);

  replay.play();
  replay.tick(30);
  replay.skip();
  assert.deepEqual(phases, ["board", "result"]);
  assert.deepEqual(results, [record, record]);
});

test("replay and skip use the same terminal snapshot with active shields and a mid-round kill", () => {
  for (const [hp, expectedHits] of [[10, 1], [35, 2]] as const) {
    const data = formalData();
    data.catalog = { ...data.catalog, chapters: data.catalog.chapters.map((entry) => ({ ...entry, giftCatId: "bengal" })) };
    data.enemies = {
      ...data.enemies, archetypes: data.enemies.archetypes.map((entry) =>
        entry.id === "guard" ? { ...entry, stats: { ...entry.stats, maxHp: hp, def: 0 } } : entry
      ),
    };
    const app = createFormalApp(data);
    app.start("chapter-1");
    const { record } = app.fight();
    const finish: typeof record[] = [];
    const hits: number[] = [];
    const replay = new ReplayPlayer(record, {
      initial: () => { hits.length = 0; },
      event: (event) => {
        if (event.type === "damage") hits.push(event.hit);
        return 0.1;
      },
      final: (result) => finish.push(result),
    });
    replay.play();
    replay.skip();
    replay.play();
    replay.tick(30);
    assert.deepEqual(hits, expectedHits === 1 ? [1] : [1, 2]);
    assert.deepEqual(finish.map((result) => [
      result.lastRoundComplete, result.final[0].hp, Math.round(result.final[0].shield), result.final[1].alive,
    ]), [[false, 90, 11, false], [false, 90, 11, false]]);
    assert.strictEqual(finish[0].final, finish[1].final);
  }
});
