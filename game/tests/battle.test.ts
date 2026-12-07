import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_FIGHT_WINNERS, createBoardLayout } from "../scripts/core/contracts/index.ts";
import { createDemoBattleResolver, createTurnBattleResolver } from "../scripts/core/battle/index.ts";

const input = {
  fightIndex: 0,
  player: [],
  enemy: [],
  layout: createBoardLayout("demo-2x3"),
};

test("demo resolver plays the frozen winner script", () => {
  const resolver = createDemoBattleResolver();
  assert.deepEqual(resolver.resolve(input), {
    events: [{ type: "end", winner: "player" }],
    winner: "player",
  });
  assert.equal(resolver.resolve({ ...input, fightIndex: 1 }).winner, DEMO_FIGHT_WINNERS[1].winner);
  assert.throws(() => resolver.resolve({ ...input, fightIndex: 2 }), (error: unknown) => {
    return error instanceof Error && error.name === "UnknownFight";
  });
});

test("turn resolver does not invent an action order", () => {
  assert.throws(() => createTurnBattleResolver().resolve(input), (error: unknown) => {
    return error instanceof Error && error.name === "ActionOrderUndecided";
  });
});
