import { createDemoBattleResolver, createTurnBattleResolver } from "./battle/index.ts";
import { demoBoard, formalBoard } from "./board/index.ts";
import type { BattleRules, BattleSkillDefinition, CatalogFile, EconomyConfig, EnemyFile, FormalEnemyFile, MetaState, MetaStore, RandomSource, RewardConfig } from "./contracts/index.ts";
import type { FormalCatDefinition } from "./contracts/catalog.ts";
import { createCatalog } from "./content/index.ts";
import { createFixedEnemySource, createFormalEnemySource } from "./enemy/index.ts";
import { createChapterFlow } from "./flow/index.ts";
import { placeUnit } from "./formation/index.ts";
import { createMetaStore } from "./meta/index.ts";
import { createDemoRecruitPolicy, createFormalRecruitPolicy } from "./recruit/index.ts";
import { createEmptyRewardPolicy, createRewardPolicy } from "./reward/index.ts";
import { createRunStore } from "./run/index.ts";
import { createSynergyTable } from "./synergy/index.ts";

export interface FormalGameData {
  catalog: CatalogFile<FormalCatDefinition> & { configVersion: string };
  enemies: FormalEnemyFile;
  skills: readonly BattleSkillDefinition[];
  rules: BattleRules;
  economy: EconomyConfig;
  rewards: RewardConfig;
}

interface FormalAppOptions {
  profile?: keyof EconomyConfig["startingGold"];
  initialMeta?: MetaState;
  meta?: MetaStore;
  random?: RandomSource;
}

export function createDemoApp(catalog: CatalogFile, enemies: EnemyFile) {
  return createChapterFlow({
    catalog: createCatalog(catalog),
    meta: createMetaStore(),
    runs: createRunStore(),
    layout: demoBoard(),
    recruit: createDemoRecruitPolicy(),
    place: placeUnit,
    battle: createDemoBattleResolver(),
    synergy: createSynergyTable([]),
    reward: createEmptyRewardPolicy(),
    enemies: createFixedEnemySource(enemies.setups),
    random: () => 0,
  });
}

export function createFormalApp(data: FormalGameData, options: FormalAppOptions = {}) {
  const layout = formalBoard();
  const catalog = createCatalog(data.catalog);
  const enemies = createFormalEnemySource(data.enemies, layout);
  for (const chapter of catalog.chapters) {
    for (let index = 0; index < chapter.fightCount; index++) {
      if (!enemies.get(chapter.id, index)) throw new Error(`Missing encounter: ${chapter.id}/${index}`);
    }
  }
  return createChapterFlow({
    catalog,
    meta: options.meta ?? createMetaStore(options.initialMeta),
    runs: createRunStore(),
    layout,
    recruit: createFormalRecruitPolicy(data.economy),
    startingGold: data.economy.startingGold[options.profile ?? "formal"],
    place: placeUnit,
    battle: createTurnBattleResolver({
      configVersion: data.catalog.configVersion,
      player: data.catalog.cats,
      enemy: data.enemies.archetypes,
      skills: data.skills,
      rules: data.rules,
    }),
    synergy: createSynergyTable(Object.keys(data.rules.synergy).map((id) => ({ id }))),
    reward: createRewardPolicy(data.rewards),
    enemies,
    random: options.random ?? Math.random,
  });
}
