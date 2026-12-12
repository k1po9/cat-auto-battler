import { Color, Graphics, Node, Sprite, tween, Tween, UIOpacity, Vec3 } from "cc";
import type { BattleUnitState } from "../../generated/core/contracts/battle.js";
import type { BattleFeedback, FeedbackName, GameAssets, MotionFrame, UnitArt } from "../BattleAssets";
import { pose, poseFrame } from "../ui/Battlefield";
import { image, text, uiNode } from "../ui/Nodes";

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
  private readonly floatingLabel;
  private readonly floatingOpacity: UIOpacity;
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
    this.floatingLabel = text(this.root, "FloatingAmount", "", 0, 0, compact ? 24 : 31, Color.WHITE);
    this.floatingLabel.useSystemFont = false;
    this.floatingOpacity = this.floatingLabel.node.addComponent(UIOpacity);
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
    Tween.stopAllByTarget(this.floatingLabel.node);
    Tween.stopAllByTarget(this.floatingOpacity);
    Tween.stopAllByTarget(this.synergyOpacity);
    Tween.stopAllByTarget(this.absorptionOpacity);
    this.body.node.setPosition(0, 0, 0);
    this.floatingLabel.string = "";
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

  prepareAttack(hold = 0): number {
    const [windup] = this.art.attack;
    Tween.stopAllByTarget(this.body.node);
    this.body.node.setPosition(0, 0, 0);
    this.setFrame(windup);
    return windup.seconds + hold;
  }

  strike(target: UnitView, distance: number, hasFollowup: boolean): number {
    const [windup, contact, recovery] = this.art.attack;
    Tween.stopAllByTarget(this.body.node);
    this.body.node.setPosition(this.offsetToward(target, distance));
    this.setFrame(contact);

    const motion = tween(this.body.node).delay(contact.seconds);
    if (hasFollowup) {
      motion.call(() => this.setFrame(windup))
        .to(recovery.seconds, { position: this.offsetToward(target, -4) }, { easing: "quadOut" });
    } else {
      motion.call(() => this.setFrame(recovery))
        .to(recovery.seconds, { position: new Vec3() }, { easing: "quadOut" })
        .call(() => this.setFrame(this.art.idle));
    }
    motion.start();
    return contact.seconds + recovery.seconds;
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

  hit(amount: number, hpAfter: number): number {
    this.setHp(hpAfter);
    if (amount > 0) {
      this.animate(this.art.hit);
      this.floatAmount(amount, false);
    } else {
      this.floatingLabel.string = "";
    }
    // Keep the impact beat for shield-only hits as well.
    return this.art.hit.reduce((time, frame) => time + frame.seconds, 0);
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

  private floatAmount(amount: number, healing: boolean): void {
    Tween.stopAllByTarget(this.floatingLabel.node);
    Tween.stopAllByTarget(this.floatingOpacity);
    this.floatingLabel.font = healing ? this.feedback.healFont : this.feedback.damageFont;
    this.floatingLabel.string = `${healing ? "+" : "-"}${battleNumber(amount)}`;
    const [x, startY, endY] = this.focusMarkers ? [72, 60, 81] : [86, 130, 172];
    this.floatingLabel.node.setPosition(x, startY);
    this.floatingOpacity.opacity = 255;
    tween(this.floatingLabel.node).to(0.38, { position: new Vec3(x, endY, 0) }).start();
    tween(this.floatingOpacity).delay(0.2).to(0.18, { opacity: 0 }).start();
  }

  private animate([first, ...frames]: readonly MotionFrame[]): void {
    Tween.stopAllByTarget(this.body.node);
    this.body.node.setPosition(0, 0, 0);
    this.setFrame(first);
    const motion = tween(this.body.node).delay(first.seconds);
    for (const frame of frames) motion.call(() => this.setFrame(frame)).delay(frame.seconds);
    motion.call(() => this.setFrame(this.art.idle)).start();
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
