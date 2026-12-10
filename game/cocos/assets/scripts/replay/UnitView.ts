import { Color, Node, Sprite, tween, Tween, UIOpacity, Vec3 } from "cc";
import type { BattleUnitState } from "../../generated/core/contracts/battle.js";
import type { BattleFeedback, FeedbackName, GameAssets, MotionFrame, UnitArt } from "../BattleAssets";
import { pose, poseFrame } from "../ui/Battlefield";
import { image, text, uiNode } from "../ui/Nodes";

export function battleNumber(value: number): string {
  return String(Number(value.toFixed(1)));
}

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

  constructor(
    parent: Node, private readonly unit: BattleUnitState, private readonly art: UnitArt, assets: GameAssets,
    private readonly feedback: BattleFeedback, x: number, y: number, compact: boolean,
  ) {
    this.root = uiNode(parent, unit.id, x, y);
    if (compact) this.root.setScale(0.68, 0.68, 1);
    this.body = image(this.root, "Body", art.idle.image, 0, 0, 0, 0);
    pose(this.body, art, unit.side, 0.43);

    const barKey = unit.side === "player" ? "feedback/hpPlayer" : "feedback/hpEnemy";
    image(this.root, "HealthTrack", assets.sprites.get("feedback/hpBase"), 0, 184, 144, 24);
    this.hpBar = image(this.root, "HealthFill", assets.sprites.get(barKey), 0, 184, 144, 24);
    this.hpBar.type = Sprite.Type.FILLED;
    this.hpBar.fillType = Sprite.FillType.HORIZONTAL;
    this.hpBar.fillStart = 0;
    this.hpLabel = text(this.root, "Health", "", 0, 202, 20, new Color(55, 34, 22));
    text(this.root, "Name", unit.name, 0, -21, 25, new Color(55, 34, 22));
    this.shieldBar = image(this.root, "ShieldFill", assets.sprites.get("feedback/shieldBar"), 0, 168, 144, 16);
    this.shieldBar.type = Sprite.Type.FILLED;
    this.shieldBar.fillType = Sprite.FillType.HORIZONTAL;
    this.shieldBar.fillStart = 0;
    this.shieldLabel = text(this.root, "ShieldAmount", "", 82, 167, 17, new Color(25, 81, 116));
    this.mark = image(this.root, "HuntMark", assets.sprites.get("feedback/huntMark"), -82, 150, 38, 38).node;
    this.effect = image(this.root, "Effect", feedback.effects.get("skill")[0], 0, 98, 156, 156);
    this.floatingLabel = text(this.root, "FloatingAmount", "", 86, 130, 31, Color.WHITE);
    this.floatingLabel.useSystemFont = false;
    this.floatingOpacity = this.floatingLabel.node.addComponent(UIOpacity);
    this.reset(unit);
  }

  reset(state: BattleUnitState): void {
    Tween.stopAllByTarget(this.body.node);
    Tween.stopAllByTarget(this.effect.node);
    Tween.stopAllByTarget(this.floatingLabel.node);
    Tween.stopAllByTarget(this.floatingOpacity);
    this.floatingLabel.string = "";
    this.effect.node.active = false;
    this.root.active = state.alive;
    this.body.enabled = true;
    this.setFrame(this.art.idle);
    this.setHp(state.hp);
    this.setShield(state.shield);
    this.setMarked(state.marked);
  }

  attack(): { lead: number; recovery: number } {
    this.animate(this.art.attack);
    const [windup, ...recovery] = this.art.attack;
    return { lead: windup.seconds, recovery: recovery.reduce((time, frame) => time + frame.seconds, 0) };
  }

  hit(amount: number, hpAfter: number): number {
    this.setHp(hpAfter);
    this.animate(this.art.hit);
    if (amount > 0) this.floatAmount(amount, false);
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
    const frames = this.feedback.effects.get(key);
    Tween.stopAllByTarget(this.effect.node);
    this.effect.node.active = true;
    const animation = tween(this.effect.node);
    for (const frame of frames) animation.call(() => { this.effect.spriteFrame = frame; }).delay(0.06);
    animation.call(() => {
      this.effect.node.active = false;
      finish?.();
    }).start();
    return frames.length * 0.06;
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
    this.floatingLabel.node.setPosition(86, 130);
    this.floatingOpacity.opacity = 255;
    tween(this.floatingLabel.node).to(0.38, { position: new Vec3(86, 172, 0) }).start();
    tween(this.floatingOpacity).delay(0.2).to(0.18, { opacity: 0 }).start();
  }

  private animate(frames: readonly MotionFrame[]): void {
    Tween.stopAllByTarget(this.body.node);
    const motion = tween(this.body.node);
    for (const frame of frames) motion.call(() => this.setFrame(frame)).delay(frame.seconds);
    motion.call(() => this.setFrame(this.art.idle)).start();
  }

  private setFrame(frame: MotionFrame): void {
    poseFrame(this.body, this.art, frame);
  }
}
