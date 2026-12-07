/** Chapter flow. Depends on contracts only; implementations arrive as arguments. */

import {
  addOwnedCat,
  createInitialRun,
  recordPurchase,
  settleFight,
  type CatId,
  type ChapterFlow,
  type ChapterFlowDeps,
  type FightResult,
  type FormationResult,
  type RunState,
  type TakeResult,
} from "../contracts/index.ts";

function named(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

export function createChapterFlow(deps: ChapterFlowDeps): ChapterFlow {
  let offered: CatId[] = [];

  function requireRun(): RunState {
    const run = deps.runs.current();
    if (!run) throw named("RunMissing");
    return run;
  }

  function candidateCats(chapterCatIds: readonly CatId[], unlockedCatIds: readonly CatId[]) {
    const ids: CatId[] = [];
    const seen = new Set<string>();
    for (const id of chapterCatIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    for (const id of unlockedCatIds) {
      if (seen.has(id) || !deps.catalog.getCat(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    return ids.map((id) => ({
      id,
      tags: deps.catalog.getCat(id)?.tags ?? [],
    }));
  }

  return {
    start(chapterId) {
      if (!deps.catalog.getChapter(chapterId)) throw named("ChapterNotFound");
      offered = [];
      deps.runs.replace(createInitialRun(chapterId));
      return requireRun();
    },

    offer() {
      const run = requireRun();
      const chapter = deps.catalog.getChapter(run.chapterId);
      if (!chapter) throw named("ChapterNotFound");
      const picked = deps.recruit.offer(
        {
          eligible: candidateCats(chapter.catIds, deps.meta.load().unlockedCatIds),
          selectedSynergyIds: run.selectedSynergyIds,
          random: deps.random,
        },
        deps.weighting,
      );
      offered = [...picked];
      return [...offered];
    },

    take(catId): TakeResult {
      if (!offered.includes(catId)) return { ok: false, reason: "not-offered" };
      const added = addOwnedCat(requireRun(), catId);
      if (!added.ok) return { ok: false, reason: "duplicate-undecided" };
      deps.runs.replace(recordPurchase(added.run));
      return { ok: true, run: requireRun() };
    },

    place(command): FormationResult {
      const placed = deps.place(deps.layout, requireRun(), command);
      if (!placed.ok) return placed;
      deps.runs.replace(placed.run);
      return { ok: true, run: requireRun() };
    },

    fight(): FightResult {
      const run = requireRun();
      const setup = deps.enemies.get(run.chapterId, run.fightIndex);
      if (!setup) throw named("EnemyConfigMissing");
      const chapter = deps.catalog.getChapter(run.chapterId);
      if (!chapter) throw named("ChapterNotFound");
      const record = deps.battle.resolve({
        fightIndex: run.fightIndex,
        player: run.placements.map((placement) => ({
          id: placement.catId,
          slot: placement.slot,
          side: "player",
        })),
        enemy: setup.units,
        layout: deps.layout,
      });
      const rewarded = deps.reward.apply(record, run);
      const boardTags: string[] = [];
      for (const placement of rewarded.placements) {
        const cat = deps.catalog.getCat(placement.catId);
        if (cat) boardTags.push(...cat.tags);
      }
      deps.synergy.evaluate(boardTags);
      const outcome = settleFight({
        meta: deps.meta.load(),
        run: rewarded,
        winner: record.winner,
        fightCount: chapter.fightCount,
        chapterCatIds: chapter.catIds,
        chapterId: run.chapterId,
      });
      deps.meta.save(outcome.meta);
      if (outcome.run === null) {
        offered = [];
        deps.runs.clear();
      } else {
        deps.runs.replace(outcome.run);
      }
      return { outcome, record };
    },
  };
}
