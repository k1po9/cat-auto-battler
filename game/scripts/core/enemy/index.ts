/** D-026. Exact fight lookup. A missing fight stays missing. */

import { readFileSync } from "node:fs";
import type { EnemyFile, EnemySetup, EnemySource } from "../contracts/index.ts";

export function createFixedEnemySource(setups: readonly EnemySetup[]): EnemySource {
  return {
    get(chapterId, fightIndex) {
      return (
        setups.find((setup) => setup.chapterId === chapterId && setup.fightIndex === fightIndex) ??
        null
      );
    },
  };
}

function readEnemySource(relativePath: string): EnemySource {
  const fileUrl = new URL(relativePath, import.meta.url);
  const data = JSON.parse(readFileSync(fileUrl, "utf8")) as EnemyFile;
  return createFixedEnemySource(data.setups);
}

export function readDemoEnemies(): EnemySource {
  return readEnemySource("../../../data/demo/enemies.json");
}

export function readFormalEnemies(): EnemySource {
  return readEnemySource("../../../data/formal/enemies.json");
}
