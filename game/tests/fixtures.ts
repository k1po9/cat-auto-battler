import { readFileSync } from "node:fs";
import type { CatalogFile, EnemyFile } from "../scripts/core/contracts/index.ts";
import { createCatalog } from "../scripts/core/content/index.ts";
import { createFixedEnemySource } from "../scripts/core/enemy/index.ts";
import type { FormalGameData } from "../scripts/core/bootstrap.ts";

export function readData<T>(path: string): T {
  return JSON.parse(readFileSync(new URL(`../data/${path}.json`, import.meta.url), "utf8")) as T;
}

export const readDemoCatalog = () => createCatalog(readData<CatalogFile>("demo/catalog"));
export const readDemoEnemies = () => createFixedEnemySource(readData<EnemyFile>("demo/enemies").setups);

export function readFormalData(): FormalGameData {
  return {
    catalog: readData("formal/catalog"), enemies: readData("formal/enemies"), skills: readData("formal/skills"),
    economy: readData("formal/economy"), rules: readData("formal/battle-rules"), rewards: readData("formal/rewards"),
  };
}
