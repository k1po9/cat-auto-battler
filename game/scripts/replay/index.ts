import type { BattleEvent, BattleUnitState, TurnBattleRecord } from "../core/contracts/battle.ts";

interface ReplayView {
  initial(units: readonly BattleUnitState[]): void;
  event(event: BattleEvent): number;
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
      this.nextEventIn += this.view.event(event);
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
