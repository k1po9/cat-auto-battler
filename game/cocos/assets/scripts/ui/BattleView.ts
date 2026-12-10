import { Button, Label, Node, UITransform } from "cc";
import type { BattleEvent, BattleUnitState, TurnBattleRecord } from "../../generated/core/contracts/battle.js";
import type { TacticalSlot } from "../../generated/core/contracts/board.js";
import type { BattleFeedback, GameAssets, UnitArt } from "../BattleAssets";
import { battleNumber, UnitView } from "../replay/UnitView";
import { drawField, slotPosition } from "./Battlefield";
import { synergyNames } from "./ChapterLabels";
import { button, image, INK, LIGHT, text, uiNode } from "./Nodes";

export class BattleView {
  private readonly actors = new Map<string, UnitView>();
  private readonly units: Map<string, BattleUnitState>;
  private readonly roundLabel: Label;
  private readonly status: Label;
  private readonly detail: Label;
  private readonly playButton: ReturnType<typeof button>;
  private readonly otherButton: ReturnType<typeof button>;
  private readonly resultButton?: ReturnType<typeof button>;
  private readonly report: Node;
  private readonly reportText: Label;
  private recovery = 0;
  private resultVisible = false;

  constructor(
    root: Node, assets: GameAssets, art: ReadonlyMap<string, UnitArt>, feedback: BattleFeedback,
    slots: readonly TacticalSlot[], record: TurnBattleRecord, title: string, showResult?: () => void,
  ) {
    this.units = new Map(record.initial.map((unit) => [unit.id, unit]));
    drawField(root, assets, slots, "battle");
    const position = (unit: BattleUnitState) => slotPosition("battle", unit.side, unit.slot);
    for (const unit of [...record.initial].sort((a, b) => position(b)[1] - position(a)[1])) {
      const [x, y] = position(unit);
      this.actors.set(unit.id, new UnitView(root, unit, art.get(unit.definitionId), assets, feedback, x, y, record.initial.length > 4));
    }

    image(root, "ChapterBar", assets.sprites.get("ui/header"), 0, 544, 672, 86);
    text(root, "Chapter", title, -145, 544, 28, LIGHT);
    text(root, "Fight", `第 ${record.fightIndex + 1} 场`, 228, 544, 22, LIGHT);
    this.roundLabel = text(root, "Round", "准备", 0, 462, 26, INK);

    image(root, "BattleStatus", assets.sprites.get("ui/panel"), 0, -397, 672, 128);
    this.status = text(root, "Action", "战斗开始", 0, -369, 29, INK);
    this.detail = text(root, "Detail", "", 0, -420, 23, INK);
    this.playButton = button(root, assets, "Play", "重播", showResult ? -215 : -116, -514, "secondary");
    this.otherButton = button(root, assets, "SkipOrReport", "跳过", showResult ? 0 : 116, -514, "secondary");
    this.otherButton.control.interactable = false;
    if (showResult) {
      this.resultButton = button(root, assets, "OpenResult", "结算", 215, -514, "primary");
      this.resultButton.control.node.on(Button.EventType.CLICK, showResult);
      this.resultButton.control.node.active = false;
    }

    this.report = uiNode(root, "BattleReport", 0, 26);
    image(this.report, "ReportPanel", assets.sprites.get("ui/report"), 0, 0, 672, 700);
    text(this.report, "ReportTitle", "战报", 0, 282, 38, INK);
    this.reportText = text(this.report, "ReportDetails", "", 0, -14, 23, INK);
    this.reportText.lineHeight = 38;
    this.reportText.overflow = Label.Overflow.SHRINK;
    this.reportText.horizontalAlign = Label.HorizontalAlign.LEFT;
    this.reportText.verticalAlign = Label.VerticalAlign.TOP;
    this.reportText.node.getComponent(UITransform).setContentSize(608, 466);
    this.report.active = false;
  }

  bind(play: () => void, skip: () => void): void {
    this.playButton.control.node.on(Button.EventType.CLICK, play);
    this.otherButton.control.node.on(Button.EventType.CLICK, () => {
      if (!this.resultVisible) skip();
      else this.showReport(!this.report.active);
    });
  }

  showReport(open = true): void {
    this.report.active = open;
    this.otherButton.caption.string = open ? "关闭战报" : "战报";
  }

  initial(units: readonly BattleUnitState[]): void {
    for (const unit of units) this.actors.get(unit.id).reset(unit);
    this.resultVisible = false;
    this.recovery = 0;
    this.report.active = false;
    this.roundLabel.string = "开战";
    this.status.string = "战斗进行中";
    this.detail.string = "";
    this.playButton.control.interactable = false;
    if (this.resultButton) this.resultButton.control.node.active = false;
    this.otherButton.control.interactable = true;
    this.otherButton.caption.string = "跳过";
  }

  event(event: BattleEvent): number {
    switch (event.type) {
      case "round-start":
        this.roundLabel.string = `第 ${event.round} 回合`;
        return 0;
      case "skill":
      case "attack": {
        const actor = this.units.get(event.actorId);
        const view = this.actors.get(actor.id);
        this.status.string = `${actor.name} · ${event.type === "skill" ? event.skillName : "普攻"}`;
        this.detail.string = "";
        if (event.type === "skill") {
          const effect = view.playEffect(event.skillId === "king.heavy_strike" ? "heavyStrike" : "skill");
          if (!event.attacking) return effect;
        }
        const motion = view.attack();
        this.recovery = motion.recovery;
        return motion.lead;
      }
      case "damage": {
        const target = this.units.get(event.targetId);
        const segment = event.skillId === "bengal.spot_leap" ? `第 ${event.hit} 段 · ` : "";
        const result = event.amount > 0 ? `-${battleNumber(event.amount)} HP` : "伤害被全数吸收";
        const absorbed = event.absorbed > 0 ? `（盾 ${battleNumber(event.absorbed)}）` : "";
        this.detail.string = `${segment}${target.name} ${result}${absorbed}`;
        const hitLength = this.actors.get(target.id).hit(event.amount, event.hpAfter);
        const delay = Math.max(this.recovery, hitLength) + 0.12;
        this.recovery = 0;
        return delay;
      }
      case "shield": {
        const view = this.actors.get(event.targetId);
        view.setShield(event.shieldAfter);
        if (event.change === "expire") return 0;
        this.detail.string = `${this.units.get(event.targetId).name} · 护盾 ${battleNumber(event.shieldAfter)}`;
        return view.playEffect("shield");
      }
      case "absorb": {
        const view = this.actors.get(event.targetId);
        view.setShield(event.shieldAfter);
        view.playEffect("absorb");
        return 0;
      }
      case "heal": {
        const target = this.units.get(event.targetId);
        this.detail.string = `${target.name} +${battleNumber(event.amount)} HP`;
        return this.actors.get(target.id).heal(event.amount, event.hpAfter);
      }
      case "mark":
        if (event.previousTargetId) this.actors.get(event.previousTargetId).setMarked(false);
        if (event.targetId) this.actors.get(event.targetId).setMarked(true);
        return 0;
      case "death":
        return this.actors.get(event.unitId).retire();
      default:
        return 0;
    }
  }

  final(record: TurnBattleRecord): void {
    for (const unit of record.final) this.actors.get(unit.id).reset(unit);
    this.roundLabel.string = `第 ${record.roundCount} 回合 · 战斗结束`;
    this.status.string = record.winner === "player" ? "战斗胜利" : record.winner === "enemy" ? "挑战失败" : "战斗平局";
    const finalHp = record.final.map((unit) => {
      const shield = unit.shield > 0 ? `（盾 ${battleNumber(unit.shield)}）` : "";
      return `${unit.name} ${battleNumber(unit.hp)}/${battleNumber(unit.stats.maxHp)}${shield}`;
    });
    const players = record.final.filter(({ side }) => side === "player");
    this.detail.string = finalHp.length === 2 ? finalHp.join("　·　") : `己方存活 ${players.filter(({ alive }) => alive).length} / ${players.length}`;
    this.playButton.caption.string = "重播";
    this.playButton.control.interactable = true;
    if (this.resultButton) this.resultButton.control.node.active = true;
    this.otherButton.caption.string = "战报";
    this.resultVisible = true;

    const rounds = new Map<number, string[]>();
    for (const event of record.events) {
      const entry = this.reportEntry(event);
      if (!entry) continue;
      const entries = rounds.get(event.round) ?? [];
      entries.push(entry);
      rounds.set(event.round, entries);
    }
    const lines = Array.from(rounds, ([round, entries]) => `${round === 0 ? "开场" : `第 ${round} 回合`}　${entries.join("　")}`);
    const synergies = record.synergies.map(({ synergyId, tier }) => `${synergyNames[synergyId]} ${tier}`).join("　");
    this.reportText.string = [
      this.status.string, synergies, ...lines, finalHp.join("　"),
    ].filter(Boolean).join("\n");
  }

  private reportEntry(event: BattleEvent): string | undefined {
    switch (event.type) {
      case "skill":
        return event.skillName;
      case "damage": {
        const target = this.units.get(event.targetId).name;
        const hit = event.skillId === "bengal.spot_leap" ? `${event.hit} 段 ` : "";
        const absorbed = event.absorbed > 0 ? `（吸收 ${battleNumber(event.absorbed)}）` : "";
        return `${hit}${target} -${battleNumber(event.amount)}${absorbed}`;
      }
      case "shield":
        return event.change === "expire" ? undefined : `${this.units.get(event.targetId).name} 盾 ${battleNumber(event.amount)}`;
      case "heal":
        return `${this.units.get(event.targetId).name} 治疗 +${battleNumber(event.amount)}`;
      case "mark":
        return event.targetId ? `标记 ${this.units.get(event.targetId).name}` : undefined;
      case "death":
        return `${this.units.get(event.unitId).name} 退场`;
    }
  }
}
