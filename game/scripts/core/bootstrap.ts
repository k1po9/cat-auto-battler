/** Wires the frozen modules into a chapter flow. Demo and formal stay separate. */

import { createDemoBattleResolver, createTurnBattleResolver } from "./battle/index.ts";
import { demoBoard, formalBoard } from "./board/index.ts";
import type { ChapterFlow } from "./contracts/index.ts";
import { readDemoCatalog, readFormalCatalog } from "./content/index.ts";
import { readDemoEnemies, readFormalEnemies } from "./enemy/index.ts";
import { createChapterFlow } from "./flow/index.ts";
import { placeUnit } from "./formation/index.ts";
import { createMetaStore } from "./meta/index.ts";
import { createDemoRecruitPolicy, createFormalRecruitPolicy, uniformWeighting } from "./recruit/index.ts";
import { createEmptyRewardPolicy } from "./reward/index.ts";
import { createRunStore } from "./run/index.ts";
import { createSynergyTable } from "./synergy/index.ts";

export function createDemoApp(): ChapterFlow {
  return createChapterFlow({
    catalog: readDemoCatalog(),
    meta: createMetaStore(),
    runs: createRunStore(),
    layout: demoBoard(),
    recruit: createDemoRecruitPolicy(),
    weighting: uniformWeighting,
    place: placeUnit,
    battle: createDemoBattleResolver(),
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: readDemoEnemies(),
    random: () => 0,
  });
}

export function createFormalApp(): ChapterFlow {
  return createChapterFlow({
    catalog: readFormalCatalog(),
    meta: createMetaStore(),
    runs: createRunStore(),
    layout: formalBoard(),
    recruit: createFormalRecruitPolicy(),
    weighting: uniformWeighting,
    place: placeUnit,
    battle: createTurnBattleResolver(),
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: readFormalEnemies(),
    random: () => 0,
  });
}
