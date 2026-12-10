/** D-026. Exact fight lookup. A missing fight stays missing. */

import type { BoardLayout, EnemySetup, EnemySource, FormalEnemyFile } from "../contracts/index.ts";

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

export function createFormalEnemySource(data: FormalEnemyFile, layout: BoardLayout): EnemySource {
  const archetypes = new Map(data.archetypes.map((unit) => [unit.id, unit]));
  if (archetypes.size !== data.archetypes.length) throw new Error("Duplicate enemy archetype ID");
  const keys = new Set(data.setups.map(({ chapterId, fightIndex }) => `${chapterId}/${fightIndex}`));
  if (keys.size !== data.setups.length) throw new Error("Duplicate enemy encounter");
  const setups = data.setups.map(({ chapterId, fightIndex, kind, hpMultiplier, atkMultiplier, units }): EnemySetup => {
    const occupied = new Set(units.map(({ slotId }) => slotId));
    if (!occupied.has(0) || occupied.size !== units.length) {
      throw new Error(`Invalid enemy formation: ${chapterId}/${fightIndex}`);
    }
    return {
      chapterId,
      fightIndex,
      kind,
      units: units.map(({ id, slotId }) => {
        const slot = layout.slots.find((entry) => entry.id === slotId);
        if (!slot) throw new Error(`Invalid enemy slot: ${chapterId}/${fightIndex}/${slotId}`);
        const archetype = archetypes.get(id);
        if (!archetype) throw new Error(`Unknown enemy archetype: ${id}`);
        const stats = {
          ...archetype.stats,
          maxHp: Math.round(archetype.stats.maxHp * hpMultiplier),
          atk: Math.round(archetype.stats.atk * atkMultiplier),
        };
        return { id, slot, stats, side: "enemy" };
      }),
    };
  });
  return createFixedEnemySource(setups);
}
