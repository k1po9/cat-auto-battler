import { Button, Label, Node } from "cc";
import type { BattleEffectSource, BattleEvent, BattleUnitState, TurnBattleRecord } from "../../generated/core/contracts/battle.js";
import type { TacticalSlot } from "../../generated/core/contracts/board.js";
import type { ReplayDelay } from "../../generated/replay/index.js";
import type { BattleFeedback, GameAssets, UnitArt } from "../BattleAssets";
import { BattleAccents } from "../replay/BattleAccents";
import { damageImpact } from "../replay/AttackFeel";
import { battleNumber, UnitView } from "../replay/UnitView";
import { drawField, slotPosition } from "./Battlefield";
import { BattleReport, type BattleReportData } from "./BattleReport";
import { synergyEffects, synergyNames } from "./ChapterLabels";
import { BATTLE_BUTTON_HIT_HEIGHT, button, image, INK, leftText, LIGHT, text, uiNode } from "./Nodes";

const FEATURED_SHIELD_BEAT = 0.8;
const TERMINAL_BOARD_BEAT = 0.22;
const WHORL = "american.bullseye";
const SPOT_LEAP = "bengal.spot_leap";
const CLING = "sphynx.cling";

function isOpeningShieldGrant(event: BattleEvent): event is Extract<BattleEvent, { type: "shield" }> {
  return event.type === "shield" && event.round === 0 && event.change === "gain" &&
    event.source.type === "enhancement" && event.source.id === "openingShield";
}

function hitsWithFollowup(events: readonly BattleEvent[]): ReadonlySet<number> {
  const hits = new Set<number>();
  let lastHit: Extract<BattleEvent, { type: "damage" }> | undefined;
  for (const event of events) {
    if (event.type === "damage") {
      if (lastHit && event.actorId === lastHit.actorId && event.targetId === lastHit.targetId &&
        event.skillId === lastHit.skillId && event.hit === lastHit.hit + 1) {
        hits.add(lastHit.sequence);
      }
      lastHit = event;
    } else if (event.type === "skill" || event.type === "attack" || event.type === "action-start") {
      lastHit = undefined;
    }
  }
  return hits;
}

function outcomeText({ winner }: TurnBattleRecord): string {
  return winner === "player" ? "战斗胜利" : winner === "enemy" ? "挑战失败" : "战斗平局";
}

function unitVitals({ name, hp, shield, stats }: BattleUnitState): string {
  const shieldText = shield > 0 ? `（盾 ${battleNumber(shield)}）` : "";
  return `${name} ${battleNumber(hp)}/${battleNumber(stats.maxHp)}${shieldText}`;
}

export class BattleView {
  private readonly actors = new Map<string, UnitView>();
  private readonly units: Map<string, BattleUnitState>;
  private readonly roundLabel: Label;
  private readonly status: Label;
  private readonly detail: Label;
  private readonly openingSynergies: Node;
  private readonly featuredCasts = new Set<string>();
  private readonly playButton: ReturnType<typeof button>;
  private readonly otherButton: ReturnType<typeof button>;
  private readonly resultButton?: ReturnType<typeof button>;
  private readonly report: BattleReport;
  private readonly accents: BattleAccents;
  private readonly unitScale: number;
  private readonly followups: ReadonlySet<number>;
  private readonly openingShieldBatch?: { count: number; lastSequence: number };
  private focusedActor?: string;
  private focusedTarget?: string;
  private featuredBlock?: Extract<BattleEvent, { type: "absorb" }>;
  private resultVisible = false;

  constructor(
    root: Node, private readonly assets: GameAssets, art: ReadonlyMap<string, UnitArt>, feedback: BattleFeedback,
    slots: readonly TacticalSlot[], private readonly record: TurnBattleRecord, title: string, showResult: (() => void) | undefined,
    private readonly featuredSkills: ReadonlyMap<string, string>,
  ) {
    this.units = new Map(record.initial.map((unit) => [unit.id, unit]));
    this.followups = hitsWithFollowup(record.events);
    const openingShields = record.events.filter(isOpeningShieldGrant);
    if (openingShields.length > 1 && openingShields.every(({ sequence }, index) => sequence === openingShields[0].sequence + index)) {
      this.openingShieldBatch = { count: openingShields.length, lastSequence: openingShields[openingShields.length - 1].sequence };
    }
    this.unitScale = record.initial.length > 4 ? 0.68 : 1;
    drawField(root, assets, slots, "battle");
    const position = (unit: BattleUnitState) => slotPosition("battle", unit.side, unit.slot);
    for (const unit of [...record.initial].sort((a, b) => position(b)[1] - position(a)[1])) {
      const [x, y] = position(unit);
      this.actors.set(unit.id, new UnitView(root, unit, art.get(unit.definitionId), assets, feedback, x, y, this.unitScale));
    }
    this.accents = new BattleAccents(root);

    image(root, "ChapterBar", assets.sprites.get("ui/header"), 0, 544, 672, 86);
    text(root, "Chapter", title, -145, 544, 28, LIGHT);
    text(root, "Fight", `第 ${record.fightIndex + 1} 场`, 228, 544, 22, LIGHT);
    this.roundLabel = text(root, "Round", "准备", 0, 462, 26, INK);

    image(root, "BattleStatus", assets.sprites.get("ui/panel"), 0, -397, 672, 128);
    this.status = text(root, "Action", "战斗开始", 0, -369, 29, INK);
    this.detail = text(root, "Detail", "", 0, -420, 23, INK);
    this.openingSynergies = uiNode(root, "OpeningSynergies", 0, -422);
    const badgeWidth = Math.min(220, 620 / Math.max(1, record.synergies.length));
    record.synergies.forEach(({ synergyId, tier }, index) => {
      const x = (index - (record.synergies.length - 1) / 2) * badgeWidth;
      image(this.openingSynergies, `Icon:${synergyId}`, assets.sprites.get(`ui/icon/${synergyId}`), x - 42, 12, 26, 26);
      text(this.openingSynergies, `Tier:${synergyId}`, `${synergyNames[synergyId]} ${tier} 档`, x + 12, 12, 20, INK);
      const effect = synergyEffects(synergyId, assets.data.rules.synergy, true)[tier - 2];
      const caption = leftText(this.openingSynergies, `Effect:${synergyId}`, effect,
        x - (badgeWidth - 8) / 2, -15, badgeWidth - 8, 20, INK);
      caption.horizontalAlign = Label.HorizontalAlign.CENTER;
    });
    this.openingSynergies.active = false;
    this.playButton = button(root, assets, "Play", "重播", showResult ? -215 : -116, -514, "secondary", 208, 60, BATTLE_BUTTON_HIT_HEIGHT);
    this.otherButton = button(root, assets, "SkipOrReport", "跳过", showResult ? 0 : 116, -514, "secondary", 208, 60, BATTLE_BUTTON_HIT_HEIGHT);
    this.otherButton.control.interactable = false;
    if (showResult) {
      this.resultButton = button(root, assets, "OpenResult", "结算", 215, -514, "primary", 208, 60, BATTLE_BUTTON_HIT_HEIGHT);
      this.resultButton.control.node.on(Button.EventType.CLICK, showResult);
      this.resultButton.control.node.active = false;
    }

    this.report = new BattleReport(root, assets, () => this.reportData(record));
  }

  bind(play: () => void, skip: () => void): void {
    this.playButton.control.node.on(Button.EventType.CLICK, play);
    this.otherButton.control.node.on(Button.EventType.CLICK, () => {
      if (!this.resultVisible) skip();
      else this.showReport();
    });
  }

  showReport(): void {
    this.report.open();
  }

  initial(units: readonly BattleUnitState[]): void {
    this.focus();
    for (const unit of units) this.actors.get(unit.id).reset(unit);
    this.accents.reset();
    this.resultVisible = false;
    this.featuredBlock = undefined;
    this.featuredCasts.clear();
    this.openingSynergies.active = false;
    this.report.close();
    this.roundLabel.string = "开战";
    this.status.string = "战斗进行中";
    this.detail.string = "";
    this.playButton.control.interactable = false;
    if (this.resultButton) this.resultButton.control.node.active = false;
    this.otherButton.control.interactable = true;
    this.otherButton.caption.string = "跳过";
  }

  event(event: BattleEvent): ReplayDelay {
    switch (event.type) {
      case "start":
        if (!this.openingSynergies.children.length) return 0;
        this.status.string = "羁绊已激活";
        this.openingSynergies.active = true;
        // Leave room for the first windup when the opening shields also take a beat.
        return this.openingShieldBatch ? 0.50 : 0.9;
      case "round-start":
        this.focus();
        if (this.openingSynergies.active) {
          this.openingSynergies.active = false;
          this.status.string = "战斗进行中";
        }
        this.roundLabel.string = `第 ${event.round} 回合`;
        return 0;
      case "skill":
      case "attack": {
        const actor = this.units.get(event.actorId);
        const view = this.actors.get(actor.id);
        this.focus(event.actorId, event.targetId);
        this.openingSynergies.active = false;
        this.status.string = `${actor.name} · ${event.type === "skill" ? event.skillName : "普攻"}`;
        this.detail.string = "";
        let featured = false;
        if (event.type === "skill") {
          featured = this.featuredSkills.get(event.actorId) === event.skillId && !this.featuredCasts.has(event.actorId);
          let protectingAlly = false;
          if (featured) {
            this.featuredCasts.add(event.actorId);
            if (event.actorId !== event.targetId) {
              protectingAlly = this.assets.data.skills.some(({ id, kind }) => id === event.skillId && kind === "shield");
              this.detail.string = `${protectingAlly ? "护住" : "目标 · "}${this.units.get(event.targetId).name}`;
            }
          }
          if (event.skillId === CLING) {
            this.detail.string = `护住${this.units.get(event.targetId).name}`;
            const lead = featured ? FEATURED_SHIELD_BEAT : 0.30;
            view.leanToward(this.actors.get(event.targetId), lead);
            return lead;
          }
          const effect = event.skillId === WHORL || event.skillId === SPOT_LEAP
            ? 0 : view.playEffect(event.skillId === "king.heavy_strike" ? "heavyStrike" : "skill");
          if (!event.attacking) {
            if (!featured) return effect;
            const lean = view.leanToward(this.actors.get(event.targetId));
            return Math.max(effect, lean, protectingAlly ? FEATURED_SHIELD_BEAT : 0);
          }
        } else if (event.synergyTriggers?.includes("explore")) {
          view.flashSynergy("explore");
        }
        return view.prepareAttack(this.actors.get(event.targetId), event.type === "skill" ? event.skillId : undefined, featured);
      }
      case "damage": {
        this.focus(event.actorId, event.targetId);
        const target = this.units.get(event.targetId);
        const attacker = this.actors.get(event.actorId);
        const view = this.actors.get(target.id);
        const followup = this.followups.has(event.sequence);
        const impact = damageImpact(event.amount, target.stats.maxHp);
        const stop = followup ? .03 : impact?.stop ?? .025;
        const delay = attacker.strike(view, stop, followup, event.skillId === SPOT_LEAP && event.hit > 1);
        if (event.skillId === WHORL) this.accents.showWhorl(this.accentPosition(target), this.unitScale);
        const block = this.featuredBlock?.targetId === target.id ? this.featuredBlock : undefined;
        this.featuredBlock = undefined;
        if (block) {
          const caster = this.units.get(block.source.actorId);
          this.status.string = `${caster.name}的护盾`;
          const received = event.amount > 0 ? ` · 仍受 ${battleNumber(event.amount)} 点伤害` : " · 全挡";
          this.detail.string = `${target.name} · 挡下 ${battleNumber(block.amount)} 点伤害${received}`;
        } else {
          const segment = event.skillId === SPOT_LEAP ? `第 ${event.hit} 段 · ` : "";
          const result = event.amount > 0 ? `-${battleNumber(event.amount)} HP` : "伤害被全数吸收";
          const absorbed = event.absorbed > 0 ? `（护盾吸收 ${battleNumber(event.absorbed)}）` : "";
          this.detail.string = `${segment}${target.name} ${result}${absorbed}`;
        }
        if (event.synergyTriggers?.includes("hunt")) attacker.flashSynergy("hunt");
        if (event.synergyTriggers?.includes("guard")) view.flashSynergy("guard");
        const multipleSources = Boolean(block && battleNumber(block.amount) !== battleNumber(event.absorbed));
        view.showAbsorption(event.absorbed, { featured: Boolean(block), multipleSources });
        view.hit(attacker, event.amount, event.hpAfter, impact, stop, followup);
        return block && !followup ? Math.max(delay, FEATURED_SHIELD_BEAT) : delay;
      }
      case "shield": {
        const view = this.actors.get(event.targetId);
        view.setShield(event.shieldAfter);
        if (event.change === "expire") return 0;
        if (this.openingShieldBatch && isOpeningShieldGrant(event)) {
          this.focus();
          this.status.string = "开场护盾";
          this.detail.string = `己方 ${this.openingShieldBatch.count} 名单位获得护盾`;
          const effect = view.playEffect("shield");
          return event.sequence === this.openingShieldBatch.lastSequence ? effect : 0;
        }
        const target = this.units.get(event.targetId);
        const caster = this.units.get(event.source.actorId);
        if (event.source.type === "skill") this.focus(caster?.id, target.id);
        if (event.source.type === "synergy") view.flashSynergy(event.source.id);
        const featured = this.isFeaturedAllyShield(event.targetId, event.source);
        if (featured) {
          this.detail.string = `${target.name}获得 ${battleNumber(event.amount)} 点护盾`;
        } else {
          this.detail.string = caster && event.source.actorId !== event.targetId
            ? `${caster.name}为${target.name}套上 ${battleNumber(event.amount)} 点护盾`
            : `${target.name} · 护盾 ${battleNumber(event.shieldAfter)}`;
        }
        if (caster && event.source.type === "skill" && event.source.id === CLING) {
          this.accents.showShieldLink(this.accentPosition(caster), this.accentPosition(target));
        }
        const effect = view.playEffect("shield");
        return featured ? Math.max(effect, FEATURED_SHIELD_BEAT) : effect;
      }
      case "absorb": {
        const view = this.actors.get(event.targetId);
        view.setShield(event.shieldAfter);
        view.playEffect("absorb");
        if (this.isFeaturedAllyShield(event.targetId, event.source)) this.featuredBlock ??= event;
        return 0;
      }
      case "heal": {
        const target = this.units.get(event.targetId);
        this.focus(event.source.actorId, event.targetId);
        this.status.string = this.healingTitle(event.source);
        this.detail.string = `${target.name} +${battleNumber(event.amount)} HP`;
        const view = this.actors.get(target.id);
        if (event.source.type === "synergy") view.flashSynergy(event.source.id);
        return view.heal(event.amount, event.hpAfter);
      }
      case "mark":
        if (event.previousTargetId) this.actors.get(event.previousTargetId).setMarked(false);
        if (event.targetId) {
          this.actors.get(event.targetId).setMarked(true);
          this.actors.get(event.previousTargetId ? event.targetId : event.actorId).flashSynergy("hunt");
        }
        return 0;
      case "death":
        return this.actors.get(event.unitId).retire();
      case "end":
        if (!this.resultButton) return 0;
        // Keep the replay skippable while the terminal board is visible.
        this.showTerminalBoard(this.record);
        return { holdAfterEvent: TERMINAL_BOARD_BEAT };
      default:
        return 0;
    }
  }

  final(record: TurnBattleRecord): void {
    this.showTerminalBoard(record);
    this.playButton.caption.string = "重播";
    this.playButton.control.interactable = true;
    if (this.resultButton) this.resultButton.control.node.active = true;
    this.otherButton.caption.string = "战报";
    this.resultVisible = true;
  }

  private showTerminalBoard(record: TurnBattleRecord): void {
    this.focus();
    for (const unit of record.final) this.actors.get(unit.id).reset(unit);
    this.accents.reset();
    this.featuredBlock = undefined;
    this.openingSynergies.active = false;
    this.roundLabel.string = `第 ${record.roundCount} 回合 · 战斗结束`;
    this.status.string = outcomeText(record);
    const players = record.final.filter(({ side }) => side === "player");
    this.detail.string = record.final.length === 2 ? record.final.map(unitVitals).join("　·　")
      : `己方存活 ${players.filter(({ alive }) => alive).length} / ${players.length}`;
  }

  private reportData(record: TurnBattleRecord): BattleReportData {
    const rounds = Array.from({ length: record.roundCount + 1 }, (): string[] => []);
    if (record.synergies.length) {
      rounds[0].push(record.synergies.map(({ synergyId, tier }) => `${synergyNames[synergyId]} ${tier} 档`).join("　"));
    }
    for (const event of record.events) {
      const entry = this.reportEntry(event);
      if (entry) rounds[event.round].push(entry);
    }
    const countAlive = (side: BattleUnitState["side"]): string => {
      const units = record.final.filter((unit) => unit.side === side);
      return `${units.filter(({ alive }) => alive).length}/${units.length}`;
    };
    return {
      outcome: outcomeText(record),
      summary: `${record.roundCount} 回合　·　己方存活 ${countAlive("player")}　·　敌方 ${countAlive("enemy")}`,
      sections: [
        ...rounds.map((entries, round) => ({ key: round, title: round ? `第 ${round} 回合` : "开场",
          entries: entries.length ? entries : ["本回合无事件"] })).slice(rounds[0].length ? 0 : 1),
        { key: "final", title: "终局状态", entries: record.final.map(unitVitals) },
      ],
    };
  }

  private isFeaturedAllyShield(targetId: string, { type, id, actorId }: BattleEffectSource): boolean {
    return type === "skill" && !!actorId && actorId !== targetId && this.featuredSkills.get(actorId) === id;
  }

  private accentPosition(unit: BattleUnitState): [number, number] {
    const [x, y] = slotPosition("battle", unit.side, unit.slot);
    return [x, y + 86 * this.unitScale];
  }

  private focus(actorId?: string, targetId?: string): void {
    if (this.unitScale === 1) return;
    const otherTarget = targetId === actorId ? undefined : targetId;
    if (this.focusedActor === actorId && this.focusedTarget === otherTarget) return;
    if (this.focusedActor) this.actors.get(this.focusedActor)?.setFocus();
    if (this.focusedTarget) this.actors.get(this.focusedTarget)?.setFocus();
    this.focusedActor = actorId;
    this.focusedTarget = otherTarget;
    if (actorId) this.actors.get(actorId)?.setFocus("actor");
    if (otherTarget) this.actors.get(otherTarget)?.setFocus("target");
  }

  private healingTitle({ type, id, actorId }: BattleEffectSource): string {
    switch (type) {
      case "skill": {
        const caster = actorId ? this.units.get(actorId) : undefined;
        const name = this.assets.data.skills.find((skill) => skill.id === id)?.name ?? "治疗";
        return caster ? `${caster.name} · ${name}` : name;
      }
      case "synergy": {
        const name = synergyNames[id];
        return `${name ? `${name}羁绊` : "羁绊"} · 治疗`;
      }
      case "enhancement": {
        const name = this.assets.data.rewards.enhancements.find((enhancement) => enhancement.id === id)?.name ?? "治疗";
        return `强化 · ${name}`;
      }
    }
  }

  private reportEntry(event: BattleEvent): string | undefined {
    switch (event.type) {
      case "skill":
        return `${this.units.get(event.actorId).name} · ${event.skillName}`;
      case "damage": {
        const target = this.units.get(event.targetId).name;
        const hit = event.skillId === SPOT_LEAP ? `${event.hit} 段 ` : "";
        const absorbed = event.absorbed > 0 ? `（吸收 ${battleNumber(event.absorbed)}）` : "";
        const result = event.amount > 0 ? `-${battleNumber(event.amount)} HP` : "全挡";
        return `${hit}${target} ${result}${absorbed}`;
      }
      case "shield":
        return event.change === "expire" ? undefined : `${this.units.get(event.targetId).name} 盾 ${battleNumber(event.amount)}`;
      case "heal":
        return `${this.healingTitle(event.source)} · ${this.units.get(event.targetId).name} +${battleNumber(event.amount)} HP`;
      case "mark":
        return event.targetId ? `标记 ${this.units.get(event.targetId).name}` : undefined;
      case "death":
        return `${this.units.get(event.unitId).name} 退场`;
    }
  }
}
