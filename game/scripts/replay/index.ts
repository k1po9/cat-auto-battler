import type { BattleEvent, BattleUnitState, TurnBattleRecord } from "../core/contracts/battle.ts";

export interface SkillHighlight {
  actorName: string;
  targetName: string;
  skillName: string;
  kind: "absorb" | "shield" | "heal" | "damage" | "cast";
  amount?: number;
}

export function firstSkillHighlight(record: TurnBattleRecord, featuredSkills: ReadonlyMap<string, string>): SkillHighlight | undefined {
  let cast: Extract<BattleEvent, { type: "skill" }> | undefined;
  for (const [actorId, skillId] of featuredSkills) {
    const event = record.events.find((event) => event.type === "skill" && event.actorId === actorId && event.skillId === skillId);
    if (event?.type === "skill") {
      cast = event;
      break;
    }
  }
  if (!cast) return;
  const actor = record.initial.find(({ id }) => id === cast.actorId);
  const target = record.initial.find(({ id }) => id === cast.targetId);
  if (!actor || !target) return;
  const amounts = { absorb: 0, heal: 0, damage: 0, shield: 0 };
  for (const event of record.events) {
    if (!("targetId" in event) || event.targetId !== cast.targetId) continue;
    if (event.type === "damage" && event.actorId === cast.actorId && event.skillId === cast.skillId) {
      amounts.damage += event.amount;
    }
    if (!("source" in event) || event.source.type !== "skill" || event.source.actorId !== cast.actorId ||
        event.source.id !== cast.skillId) continue;
    if (event.type === "heal" || event.type === "absorb" || (event.type === "shield" && event.change !== "expire")) {
      amounts[event.type] += event.amount;
    }
  }
  const kind = (["absorb", "heal", "damage", "shield"] as const).find((key) => amounts[key] > 0);
  const names = { actorName: actor.name, targetName: target.name, skillName: cast.skillName };
  return kind ? { ...names, kind, amount: amounts[kind] } : { ...names, kind: "cast" };
}

export type ReplayDelay = number | { holdAfterEvent: number };

interface ReplayView {
  initial(units: readonly BattleUnitState[]): void;
  event(event: BattleEvent): ReplayDelay;
  final(record: TurnBattleRecord): void;
}

export class ReplayPlayer {
  private cursor = 0;
  private nextEventIn = 0;
  private active = false;
  private readonly record: TurnBattleRecord;
  private readonly view: ReplayView;

  constructor(record: TurnBattleRecord, view: ReplayView) {
    this.record = record;
    this.view = view;
  }

  get playing(): boolean {
    return this.active;
  }

  play(): void {
    this.cursor = 0;
    this.nextEventIn = 0;
    this.active = true;
    this.view.initial(this.record.initial);
  }

  tick(delta: number): void {
    if (!this.active) return;
    this.nextEventIn -= delta;
    while (this.nextEventIn <= 0 && this.cursor < this.record.events.length) {
      const event = this.record.events[this.cursor++];
      const delay = this.view.event(event);
      if (typeof delay !== "number") {
        this.nextEventIn = delay.holdAfterEvent;
        return;
      }
      this.nextEventIn += delay;
    }
    if (this.nextEventIn <= 0 && this.cursor === this.record.events.length) this.finish();
  }

  skip(): void {
    if (this.active) this.finish();
  }

  private finish(): void {
    this.active = false;
    this.view.final(this.record);
  }
}
