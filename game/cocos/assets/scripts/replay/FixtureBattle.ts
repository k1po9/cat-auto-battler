import { createTurnBattleResolver } from "../../generated/core/battle/index.js";
import type { BoardLayout } from "../../generated/core/contracts/board.js";
import { createSynergyTable } from "../../generated/core/synergy/index.js";
import type { BattleFixture, GameAssets } from "../BattleAssets";

export function resolveFixture(fixture: BattleFixture, data: GameAssets["data"], layout: BoardLayout) {
  const player = fixture.players.map((id, index) => ({ id, slot: layout.slots[index], side: "player" as const }));
  const enemy = fixture.enemies.map(({ id, rangeRequired, slotId }, index) => {
    const slot = layout.slots[slotId ?? index];
    return { id, slot: rangeRequired === undefined ? slot : { ...slot, rangeRequired }, side: "enemy" as const };
  });
  const overrides = new Map(fixture.enemies.map(({ id, stats }) => [id, stats]));
  const synergy = createSynergyTable(Object.keys(data.rules.synergy).map((id) => ({ id })));
  const tags = fixture.players.map((id) => data.catalog.cats.find((cat) => cat.id === id).tags);
  return createTurnBattleResolver({
    configVersion: data.catalog.configVersion,
    player: data.catalog.cats,
    enemy: data.enemies.archetypes.map((unit) => ({ ...unit, stats: { ...unit.stats, ...overrides.get(unit.id) } })),
    skills: data.skills,
    rules: data.rules,
  }).resolve({
    player, enemy, fightIndex: 0,
    // The resolver normalizes placements against the board. Scope synthetic distances to this fixture.
    layout: { ...layout, slots: layout.slots.map((slot, i) => enemy.find(unit => unit.slot.id === i)?.slot ?? slot) },
    synergies: synergy.evaluate(tags),
    enhancementIds: fixture.enhancements,
  });
}
