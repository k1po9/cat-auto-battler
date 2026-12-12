/** Chapter flow. Depends on contracts only; implementations arrive as arguments. */

import {
  createInitialRun,
  settleFight,
  type BattleRecord,
  type ChapterAvailability,
  type ChapterDefinition,
  type ChapterFlow,
  type ChapterId,
  type ChapterFlowDeps,
  type FightResult,
  type FormationResult,
  type RunState,
  type RecruitContext,
  type ShopResult,
  type SynergyId,
  type TakeResult,
} from "../contracts/index.ts";

function named(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

export function createChapterFlow<Record extends BattleRecord>(deps: ChapterFlowDeps<Record>): ChapterFlow<Record> {
  let fightId = 0;
  let pending: { result: FightResult<Record>; selectedSynergyIds: readonly SynergyId[]; acknowledged: boolean } | null = null;

  function requireRun(): RunState {
    const run = deps.runs.current();
    if (!run) throw named("RunMissing");
    return run;
  }

  function requireChapter(chapterId: ChapterId) {
    const chapter = deps.catalog.getChapter(chapterId);
    if (!chapter) throw named("ChapterNotFound");
    return chapter;
  }

  function context(run: RunState): RecruitContext {
    return {
      run,
      chapter: requireChapter(run.chapterId),
      roster: deps.catalog.cats,
      unlockedCatIds: deps.meta.load().unlockedCatIds,
      random: deps.random,
    };
  }

  function beginPreparation(run: RunState): RunState {
    const ready: RunState = { ...run, phase: "prepare", shop: deps.recruit.open(context(run)) };
    deps.runs.replace(ready);
    return requireRun();
  }

  function chapters(): ChapterAvailability[] {
    const clearedIds = new Set(deps.meta.load().clearedChapterIds);
    return deps.catalog.chapters.map((chapter, index, all) => {
      const cleared = clearedIds.has(chapter.id);
      const unlocked = cleared || index === 0 || clearedIds.has(all[index - 1].id);
      return { chapter, cleared, unlocked };
    });
  }

  function availableSynergies(): SynergyId[] {
    const unlocked = new Set(deps.meta.load().unlockedCatIds);
    return Array.from(new Set(deps.catalog.cats.filter(({ id }) => unlocked.has(id)).flatMap(({ tags }) => tags)));
  }

  function enterChapter(chapter: ChapterDefinition, selected: readonly SynergyId[]): RunState {
    const run = createInitialRun(chapter.id, deps.startingGold);
    run.board[0] = chapter.giftCatId ?? null;
    run.selectedSynergyIds = [...selected];
    return continueChapter(run);
  }

  function readyResult(id: number): FightResult<Record> | null {
    return pending?.acknowledged && pending.result.fightId === id ? pending.result : null;
  }

  function continueChapter(run: RunState): RunState {
    const ready = beginPreparation(run);
    pending = null;
    return ready;
  }

  function commit<Reason extends string>(result: ShopResult<Reason>): ShopResult<Reason> {
    if (!result.ok) return result;
    deps.runs.replace(result.run);
    return { ok: true, run: requireRun() };
  }

  return {
    chapters,
    availableSynergies,
    start(chapterId, selectedSynergyIds = []) {
      const chapter = requireChapter(chapterId);
      if (!chapters().find((entry) => entry.chapter.id === chapterId)?.unlocked) throw named("ChapterLocked");
      if (chapter.kind === "theme") return enterChapter(chapter, []);
      const available = availableSynergies();
      if (selectedSynergyIds.length < 1 || selectedSynergyIds.length > 3 ||
          new Set(selectedSynergyIds).size !== selectedSynergyIds.length ||
          selectedSynergyIds.some((id) => !available.includes(id))) {
        throw named("InvalidSynergySelection");
      }
      return enterChapter(chapter, selectedSynergyIds);
    },
    returnToChapters() {
      deps.runs.clear();
      pending = null;
    },
    ackResult(id) {
      if (!pending || pending.result.fightId !== id) return null;
      pending.acknowledged = true;
      return pending.result;
    },
    restartChapter(id) {
      const result = readyResult(id);
      if (!result || result.record.winner === "player" || !pending) return null;
      return enterChapter(requireChapter(result.chapterId), pending.selectedSynergyIds);
    },
    nextPreparation(id) {
      const result = readyResult(id);
      if (!result?.outcome.run || result.enhancementChoices.length) return null;
      return continueChapter(requireRun());
    },
    chooseEnhancement(id, enhancementId) {
      const result = readyResult(id);
      if (!result?.outcome.run) return { ok: false, reason: "result-unavailable" };
      if (!result.enhancementChoices.some((item) => item.id === enhancementId)) return { ok: false, reason: "not-offered" };
      const run = requireRun();
      return { ok: true, run: continueChapter({ ...run, tempBuffs: [...run.tempBuffs, { id: enhancementId }] }) };
    },
    preparation() {
      const run = requireRun();
      return { run, shop: deps.recruit.inspect(context(run)), canFight: run.phase === "prepare" && run.board.some(Boolean) };
    },
    previewSynergies(placement) {
      const run = requireRun();
      const placed = placement ? deps.place(run, placement) : undefined;
      const board = placed?.ok ? placed.run.board : run.board;
      return deps.synergy.progress(board.flatMap((id) => id === null ? [] : [deps.catalog.getCat(id)?.tags ?? []]));
    },
    previewEnemies() {
      const run = requireRun();
      return deps.enemies.get(run.chapterId, run.fightIndex);
    },
    offer() {
      return requireRun().shop.catIds;
    },
    refresh() {
      return commit(deps.recruit.refresh(context(requireRun())));
    },
    take(catId, replaceCatId): TakeResult {
      return commit(deps.recruit.buy(requireRun(), catId, replaceCatId));
    },

    place(command): FormationResult {
      return commit(deps.place(requireRun(), command));
    },

    fight(): FightResult<Record> {
      const run = requireRun();
      if (run.phase !== "prepare") throw named("NotPreparing");
      const setup = deps.enemies.get(run.chapterId, run.fightIndex);
      if (!setup) throw named("EnemyConfigMissing");
      if (run.board.every((catId) => catId === null)) throw named("EmptyFormation");
      const chapter = requireChapter(run.chapterId);
      const player = deps.layout.slots.flatMap((slot) => {
        const id = run.board[slot.id];
        return id === null ? [] : [{ id, slot, side: "player" as const }];
      });
      const deployed = player.map(({ id, slot }) => ({ slot, tags: deps.catalog.getCat(id)?.tags ?? [] }));
      const synergies = deps.synergy.evaluate(deployed.map(({ tags }) => tags));
      const record = deps.battle.resolve({
        fightIndex: run.fightIndex,
        player,
        enemy: setup.units,
        layout: deps.layout,
        synergies,
        enhancementIds: run.tempBuffs.map(({ id }) => id),
      });
      const reward = record.winner === "player" && run.fightIndex + 1 < chapter.fightCount
        ? deps.reward.victory({ deployed, acquiredIds: run.tempBuffs.map(({ id }) => id), random: deps.random })
        : { gold: 0, choices: [] };
      const meta = deps.meta.load();
      const outcome = settleFight({
        meta,
        run: { ...run, phase: "result", gold: run.gold + reward.gold },
        winner: record.winner,
        fightCount: chapter.fightCount,
        chapterCatIds: chapter.catIds,
        chapterId: run.chapterId,
      });
      if (outcome.meta.clearedChapterIds.length > meta.clearedChapterIds.length ||
          outcome.meta.unlockedCatIds.length > meta.unlockedCatIds.length) deps.meta.save(outcome.meta);
      if (outcome.run === null) {
        deps.runs.clear();
      } else {
        deps.runs.replace(outcome.run);
      }
      const result: FightResult<Record> = {
        fightId: ++fightId, chapterId: chapter.id, fightIndex: run.fightIndex, outcome, record,
        enhancementChoices: reward.choices, goldAwarded: reward.gold,
        newlyUnlockedCatIds: outcome.meta.unlockedCatIds.filter((id) => !meta.unlockedCatIds.includes(id)),
      };
      pending = { result, selectedSynergyIds: run.selectedSynergyIds, acknowledged: false };
      return result;
    },
  };
}
