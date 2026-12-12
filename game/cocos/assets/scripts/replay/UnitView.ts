import { Color, Graphics, Node, Sprite, tween, Tween, UIOpacity, Vec3 } from "cc";
import type { BattleUnitState } from "../../generated/core/contracts/battle.js";
import type { BattleFeedback, FeedbackName, GameAssets, MotionFrame, UnitArt } from "../BattleAssets";
import { pose, poseFrame } from "../ui/Battlefield";
import { image, text, uiNode } from "../ui/Nodes";
import { attackBeat, type Impact } from "./AttackFeel";

export function battleNumber(value: number): string {
  return String(Number(value.toFixed(1)));
}

type UnitFocus = "actor" | "target";

export class UnitView {
  private readonly root: Node;
  private readonly body: Sprite;
  private readonly hpBar: Sprite;
  private readonly hpLabel;
  private readonly shieldBar: Sprite;
  private readonly shieldLabel;
  private readonly mark: Node;
  private readonly effect: Sprite;
  private readonly amounts: ReturnType<typeof text>[] = [];
  private readonly burst: Graphics;
  private readonly rest: Vec3;
  private beat = attackBeat(.11);
  private readonly focusMarkers?: Record<UnitFocus, Node>;

  constructor(
    parent: Node, private readonly unit: BattleUnitState, private readonly art: UnitArt, private readonly assets: GameAssets,
    private readonly feedback: BattleFeedback, x: number, y: number, private readonly artScale: number,
  ) {
    this.root = uiNode(parent, unit.id, x, y);
    const compact = artScale < 1;
    if (compact) this.focusMarkers = this.createFocusMarkers();
    this.body = image(this.root, "Body", art.idle.image, 0, 0, 0, 0);
    pose(this.body, art, unit.side, 0.43 * artScale);

    const barKey = unit.side === "player" ? "feedback/hpPlayer" : "feedback/hpEnemy";
    const [barY, barWidth, barHeight] = compact ? [124, 120, 20] : [184, 144, 24];
    image(this.root, "HealthTrack", assets.sprites.get("feedback/hpBase"), 0, barY, barWidth, barHeight);
    this.hpBar = image(this.root, "HealthFill", assets.sprites.get(barKey), 0, barY, barWidth, barHeight);
    this.hpBar.type = Sprite.Type.FILLED;
    this.hpBar.fillType = Sprite.FillType.HORIZONTAL;
    this.hpBar.fillStart = 0;
    const ink = new Color(55, 34, 22);
    this.hpLabel = text(this.root, "Health", "", 0, compact ? barY : 202, compact ? 24 : 20, compact ? Color.WHITE : ink);
    if (compact) {
      this.hpLabel.enableOutline = true;
      this.hpLabel.outlineColor = ink;
      this.hpLabel.outlineWidth = 2;
    } else {
      text(this.root, "Name", unit.name, 0, -21, 25, ink);
    }
    this.shieldBar = image(this.root, "ShieldFill", assets.sprites.get("feedback/shieldBar"),
      compact ? -8 : 0, compact ? 109 : 168, compact ? 104 : 144, compact ? 10 : 16);
    this.shieldBar.type = Sprite.Type.FILLED;
    this.shieldBar.fillType = Sprite.FillType.HORIZONTAL;
    this.shieldBar.fillStart = 0;
    this.shieldLabel = text(this.root, "ShieldAmount", "", compact ? 73 : 82, compact ? 112 : 167, compact ? 18 : 17,
      new Color(25, 81, 116));
    if (compact) {
      this.shieldLabel.enableOutline = true;
      this.shieldLabel.outlineColor = new Color(255, 239, 200);
      this.shieldLabel.outlineWidth = 2;
    }
    const markSize = compact ? 24 : 38;
    this.mark = image(this.root, "HuntMark", assets.sprites.get("feedback/huntMark"), compact ? -77 : -82,
      compact ? 126 : 150, markSize, markSize).node;
    this.effect = image(this.root, "Effect", feedback.effects.get("skill")[0], 0, 98 * artScale, 156 * artScale, 156 * artScale);
    this.rest = this.body.node.scale.clone();
    this.burst = uiNode(this.root, "Impact", 0, 76 * artScale).addComponent(Graphics);
    for (const name of ["FloatingAmount", "PreviousAmount"]) {
      const label = text(this.root, name, "", 0, 0, compact ? 24 : 31, Color.WHITE);
      label.useSystemFont = false;
      label.node.addComponent(UIOpacity);
      this.amounts.push(label);
    }
    const iconSize = compact ? 25 : 37;
    this.synergyIcon = image(this.root, "SynergyTrigger", assets.sprites.get("ui/icon/hunt"), -77,
      compact ? 99 : 126, iconSize, iconSize);
    this.synergyOpacity = this.synergyIcon.node.addComponent(UIOpacity);
    this.absorption = text(this.root, "Absorbed", "", compact ? -78 : -123, compact ? 63 : 85, 21, new Color(23, 75, 112));
    this.absorptionOpacity = this.absorption.node.addComponent(UIOpacity);
    this.reset(unit);
  }

  private readonly synergyIcon: Sprite;
  private readonly synergyOpacity: UIOpacity;
  private readonly absorption;
  private readonly absorptionOpacity: UIOpacity;

  reset(state: BattleUnitState): void {
    Tween.stopAllByTarget(this.body.node);
    Tween.stopAllByTarget(this.effect.node);
    for (const label of this.amounts) {
      Tween.stopAllByTarget(label.node);
      Tween.stopAllByTarget(label.node.getComponent(UIOpacity));
      label.string = "";
    }
    Tween.stopAllByTarget(this.burst.node);
    this.burst.clear();
    this.body.node.setScale(this.rest);
    Tween.stopAllByTarget(this.synergyOpacity);
    Tween.stopAllByTarget(this.absorptionOpacity);
    this.body.node.setPosition(0, 0, 0);
    this.effect.node.active = false;
    this.synergyIcon.node.active = false;
    this.absorption.node.active = false;
    this.root.active = state.alive;
    this.body.enabled = true;
    this.setFrame(this.art.idle);
    this.setHp(state.hp);
    this.setShield(state.shield);
    this.setMarked(state.marked);
    this.setFocus();
  }

  setFocus(role?: UnitFocus): void {
    if (!this.focusMarkers) return;
    this.hpLabel.node.active = Boolean(role);
    this.shieldLabel.node.active = Boolean(role);
    this.focusMarkers.actor.active = role === "actor";
    this.focusMarkers.target.active = role === "target";
  }

  prepareAttack(target: UnitView, skill?: string, featured = false): number {
    const [windup] = this.art.attack;
    const beat = this.beat = attackBeat(windup.seconds, skill, featured);
    const body = this.body.node;
    Tween.stopAllByTarget(body);
    body.setPosition(0, 0, 0);
    body.setScale(this.rest);
    tween(body).delay(beat.cue)
      .call(() => this.setFrame(windup))
      .to(beat.load, {
        position: this.offsetToward(target, -beat.pull),
        scale: new Vec3(this.rest.x * 1.04, .94, 1),
      }, { easing: "quadIn" })
      .to(beat.rush, { position: this.offsetToward(target, beat.reach), scale: this.rest.clone() }, { easing: "quadIn" })
      .start();
    return beat.cue + beat.load + beat.rush;
  }

  strike(target: UnitView, stop: number, followup: boolean, secondLeap: boolean): number {
    const [windup, contact, recovery] = this.art.attack;
    const body = this.body.node;
    const beat = this.beat;
    // Replay events own contact, even if the last tween tick was skipped.
    Tween.stopAllByTarget(body);
    body.setScale(this.rest);
    body.setPosition(this.offsetToward(target, secondLeap ? 36 : beat.reach));
    this.setFrame(contact);
    const motion = tween(body).delay(stop);
    if (followup) {
      motion.call(() => this.setFrame(windup))
        .to(.10, { position: this.offsetToward(target, -4) }, { easing: "quadOut" })
        .to(.06, { position: this.offsetToward(target, 36) }, { easing: "quadIn" }).start();
      return stop + .16;
    }
    motion.call(() => this.setFrame(recovery))
      .to(beat.recoil, { position: this.offsetToward(target, 5) }, { easing: "quadOut" })
      .to(beat.settle, { position: new Vec3() }, { easing: "quadOut" })
      .call(() => this.setFrame(this.art.idle)).start();
    return stop + beat.recoil + beat.settle + beat.gap;
  }

  leanToward(target: UnitView, settleAt = 0.32): number {
    const offset = this.offsetToward(target, 18);
    if (target === this) offset.y = 10 * this.artScale;
    const approach = 0.16;
    const settle = 0.14;
    Tween.stopAllByTarget(this.body.node);
    tween(this.body.node).to(approach, { position: offset }, { easing: "quadOut" }).delay(settleAt - approach)
      .to(settle, { position: new Vec3() }, { easing: "quadOut" }).start();
    return settleAt + settle;
  }

  flashSynergy(id: string): void {
    const icon = this.assets.sprites.get(`ui/icon/${id}`);
    if (!icon) return;
    this.synergyIcon.spriteFrame = icon;
    this.synergyIcon.node.active = true;
    Tween.stopAllByTarget(this.synergyOpacity);
    this.synergyOpacity.opacity = 255;
    tween(this.synergyOpacity).delay(0.26).to(0.24, { opacity: 0 })
      .call(() => { this.synergyIcon.node.active = false; }).start();
  }

  showAbsorption(amount: number, { featured = false, multipleSources = false } = {}): void {
    Tween.stopAllByTarget(this.absorptionOpacity);
    this.absorption.node.active = amount > 0;
    if (amount <= 0) return;
    const prefix = multipleSources ? "共挡" : featured ? "挡下" : "吸收";
    this.absorption.string = `${prefix} ${battleNumber(amount)}`;
    this.absorption.fontSize = this.focusMarkers ? (featured ? 23 : 19) : (featured ? 27 : 21);
    this.absorption.lineHeight = this.absorption.fontSize + 6;
    this.absorptionOpacity.opacity = 255;
    tween(this.absorptionOpacity).delay(featured ? 0.62 : 0.35).to(0.2, { opacity: 0 })
      .call(() => { this.absorption.node.active = false; }).start();
  }

  hit(attacker: UnitView, amount: number, hpAfter: number, impact: Impact | undefined, stop: number, followup: boolean): void {
    this.setHp(hpAfter);
    if (!impact) {
      this.amounts[0].string = "";
      return;
    }
    this.floatAmount(amount, false, impact, followup);
    this.showImpact(impact);
    const body = this.body.node;
    Tween.stopAllByTarget(body);
    body.setPosition(0, 0, 0);
    this.setFrame(this.art.hit[0]);
    const squash = (impact.push / 180);
    body.setScale(this.rest.x * (1 + squash), 1 - squash, 1);
    tween(body).delay(stop)
      .to(.055, { position: this.offsetToward(attacker, -impact.push) }, { easing: "quadOut" })
      .call(() => this.setFrame(this.art.hit[1]))
      .to(followup ? .075 : .18, { position: new Vec3(), scale: this.rest.clone() }, { easing: "quadOut" })
      .call(() => this.setFrame(this.art.idle)).start();
  }

  heal(amount: number, hpAfter: number): number {
    this.setHp(hpAfter);
    this.floatAmount(amount, true);
    return this.playEffect("heal");
  }

  setShield(shield: number): void {
    this.shieldBar.node.active = shield > 0;
    this.shieldBar.fillRange = Math.min(1, shield / this.unit.stats.maxHp);
    this.shieldLabel.string = shield > 0 ? battleNumber(shield) : "";
  }

  setMarked(marked: boolean): void {
    this.mark.active = marked;
  }

  playEffect(key: FeedbackName, finish?: () => void): number {
    const [first, ...frames] = this.feedback.effects.get(key);
    Tween.stopAllByTarget(this.effect.node);
    this.effect.spriteFrame = first;
    this.effect.node.active = true;
    const animation = tween(this.effect.node).delay(0.06);
    for (const frame of frames) animation.call(() => { this.effect.spriteFrame = frame; }).delay(0.06);
    animation.call(() => {
      this.effect.node.active = false;
      finish?.();
    }).start();
    return (frames.length + 1) * 0.06;
  }

  retire(): number {
    this.body.enabled = false;
    return this.playEffect("retire", () => { this.root.active = false; });
  }

  private setHp(hp: number): void {
    this.hpBar.fillRange = hp / this.unit.stats.maxHp;
    this.hpLabel.string = `${battleNumber(hp)} / ${battleNumber(this.unit.stats.maxHp)}`;
  }

  private floatAmount(amount: number, healing: boolean, impact?: Impact, followup = false): void {
    // Alternate two slots so the preceding number can finish fading.
    const label = this.amounts.reverse()[0];
    this.amounts[1].node.name = "PreviousAmount";
    const node = label.node;
    node.name = "FloatingAmount";
    const opacity = node.getComponent(UIOpacity);
    Tween.stopAllByTarget(node);
    Tween.stopAllByTarget(opacity);
    label.font = healing ? this.feedback.healFont : this.feedback.damageFont;
    label.string = (healing ? "+" : "-") + battleNumber(amount);
    const tint = impact?.tint ?? 0xffffff;
    label.color = new Color(tint >> 16, (tint >> 8) & 255, tint & 255);
    const size = impact?.size ?? 1;
    const peak = size * (impact?.peak ?? 1);
    const hold = impact?.hold ?? .20;
    const fade = impact?.fade ?? .18;
    const x = (this.focusMarkers ? 65 : 86) * (followup ? -1 : 1);
    const y = this.focusMarkers ? 54 : 130;
    node.setPosition(x, y);
    node.setScale(size, size, 1);
    opacity.opacity = 255;
    tween(node).to(hold + fade, {
      position: new Vec3(x, y + (impact?.rise ?? 42) * this.artScale, 0),
    }, { easing: "quadOut" }).start();
    tween(node).to(.065, { scale: new Vec3(peak, peak, 1) }, { easing: "quadOut" })
      .to(.095, { scale: new Vec3(size, size, 1) }).start();
    tween(opacity).delay(hold).to(fade, { opacity: 0 }).start();
  }

  private showImpact(impact: Impact): void {
    const g = this.burst;
    Tween.stopAllByTarget(g.node);
    g.clear();
    if (!impact.sparks) return;
    g.fillColor = new Color(255, 247, 211, 125);
    g.circle(0, 0, 25 * this.artScale);
    g.fill();
    tween(g.node).delay(impact.flash).call(() => {
      g.clear();
      g.strokeColor = new Color(255, 206, 86);
      g.lineWidth = 4 * this.artScale;
      for (let i = 0; i < impact.sparks; i++) {
        const angle = i * Math.PI * 2 / impact.sparks + .4;
        const x = Math.cos(angle) * this.artScale;
        const y = Math.sin(angle) * this.artScale;
        const radius = 42 + impact.push + (i % 2) * 10;
        g.moveTo(x * 28, y * 28);
        g.lineTo(x * radius, y * radius);
      }
      g.stroke();
    }).delay(.09).call(() => g.clear()).start();
  }

  private offsetToward(target: UnitView, distance: number): Vec3 {
    return target.root.position.clone().subtract(this.root.position).normalize().multiplyScalar(distance * this.artScale);
  }

  private setFrame(frame: MotionFrame): void {
    poseFrame(this.body, this.art, frame);
  }

  private createFocusMarkers(): Record<UnitFocus, Node> {
    const actor = uiNode(this.root, "ActorFocus", 0, -3).addComponent(Graphics);
    actor.fillColor = new Color(255, 207, 102, 88);
    actor.strokeColor = new Color(156, 83, 32);
    actor.lineWidth = 5;
    actor.ellipse(0, 0, 72, 20);
    actor.fill();
    actor.ellipse(0, 0, 72, 20);
    actor.stroke();

    const target = uiNode(this.root, "TargetFocus", 0, -3).addComponent(Graphics);
    target.strokeColor = new Color(32, 92, 109);
    target.lineWidth = 5;
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        target.moveTo(x * 55, y * 19);
        target.lineTo(x * 74, y * 19);
        target.lineTo(x * 74, y * 7);
      }
    }
    target.stroke();
    return { actor: actor.node, target: target.node };
  }
}
