import assert from "node:assert/strict";
import test from "node:test";
import { createDemoApp, createFormalApp } from "../scripts/core/bootstrap.ts";
import { readData, readFormalData as formalData } from "./fixtures.ts";
import { ReplayPlayer } from "../scripts/replay/index.ts";

test("demo app can recruit from the placeholder chapter", () => {
  const app = createDemoApp(readData("demo/catalog"), readData("demo/enemies"));
  app.start("demo-theme-1");
  assert.deepEqual(app.offer(), ["demo-cat-a", "demo-cat-b", "demo-cat-c"]);
  assert.equal(app.take("demo-cat-a").ok, true);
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
  assert.deepEqual(app.offer(), ["american"]);
  const beforeBenchSwap = app.preparation().run;
  assert.ok(beforeBenchSwap.bench[0]);
  assert.equal(app.take("american", beforeBenchSwap.bench[0]).ok, true);
  assert.equal(app.preparation().run.bench[0], "american");
  assert.deepEqual(app.preparation().run.board, beforeBenchSwap.board);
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
