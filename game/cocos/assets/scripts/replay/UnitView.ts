import { Color, Graphics, Node, Sprite, tween, Tween, UIOpacity, Vec3 } from "cc";
import type { BattleUnitState } from "../../generated/core/contracts/battle.js";
import type { BattleFeedback, FeedbackName, GameAssets, MotionFrame, UnitArt } from "../BattleAssets";
import { fieldScale, pose, poseFrame } from "../ui/Battlefield";
import { image, text, uiNode } from "../ui/Nodes";
import { attackBeat, type Impact } from "./AttackFeel";
import { SheetPlayer } from "./SheetPlayer";
import { bengalPaths } from "./BengalFrames";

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
  private readonly motion?: SheetPlayer;
  private pounceOffset?: Vec3;
  private rangeEye?: Sprite;
  private bellReady = false;
  private bellReverse = false;
  private sun?: Sprite;
  private down?: Sprite;
  private orangeLeap = false;
  private foldReady = false;
  private foldStrike = false;
  private warmReady = false;
  private warmStrike = false;
  private strikeClip: "swipe" | "leap" | "whirl" | "rise" | "slam" | "shoulder" = "swipe";
  private readonly focusMarkers?: Record<UnitFocus, Node>;

  constructor(
    parent: Node, private readonly unit: BattleUnitState, private readonly art: UnitArt, private readonly assets: GameAssets,
    private readonly feedback: BattleFeedback, x: number, y: number, private readonly artScale: number,
  ) {
    this.root = uiNode(parent, unit.id, x, y);
    const compact = artScale < 1;
    if (compact) this.focusMarkers = this.createFocusMarkers();
    this.body = image(this.root, "Body", art.idle.image, 0, 0, 0, 0);
    const scale = fieldScale("battle", unit.side, unit.slot, art);
    pose(this.body, art, unit.side, scale);
    if (art.motion?.firstPaw) {
      // Keep the three contact frames for 320 ms. A lethal first paw cuts straight to recovery.
      const { firstPaw, singlePaw, withdraw } = art.motion;
      this.motion = new SheetPlayer(this.body, {
        ...art.motion, firstPaw: { ...firstPaw, seconds: .32 },
        finishPaw: { frames: [...singlePaw.frames, ...withdraw.frames], seconds: singlePaw.seconds + withdraw.seconds },
      });
    } else if (art.motion) this.motion = new SheetPlayer(this.body,
      art.skillEffects?.listenBell || art.skillEffects?.starPrep ? { ...art.motion, ...art.skillEffects } : art.motion);

    const barKey = unit.side === "player" ? "feedback/hpPlayer" : "feedback/hpEnemy";
    const barY = Math.round(art.idle.image.rect.height * scale) + 14;
    const [barWidth, barHeight] = compact ? [64, 12] : [94, 16];
    image(this.root, "HealthTrack", assets.sprites.get("feedback/hpBase"), 0, barY, barWidth, barHeight);
    this.hpBar = image(this.root, "HealthFill", assets.sprites.get(barKey), 0, barY, barWidth, barHeight);
    this.hpBar.type = Sprite.Type.FILLED;
    this.hpBar.fillType = Sprite.FillType.HORIZONTAL;
    this.hpBar.fillStart = 0;
    const ink = new Color(55, 34, 22);
    this.hpLabel = text(this.root, "Health", "", 0, compact ? barY : barY + 18, compact ? 24 : 20, compact ? Color.WHITE : ink);
    if (compact) {
      this.hpLabel.enableOutline = true;
      this.hpLabel.outlineColor = ink;
      this.hpLabel.outlineWidth = 2;
    } else {
      text(this.root, "Name", unit.name, 0, -21, 25, ink);
    }
    this.shieldBar = image(this.root, "ShieldFill", assets.sprites.get("feedback/shieldBar"),
      0, barY - 11, barWidth, 8);
    this.shieldBar.type = Sprite.Type.FILLED;
    this.shieldBar.fillType = Sprite.FillType.HORIZONTAL;
    this.shieldBar.fillStart = 0;
    this.shieldLabel = text(this.root, "ShieldAmount", "", barWidth / 2 + 21, barY - 11, compact ? 18 : 17,
      new Color(25, 81, 116));
    if (compact) {
      this.shieldLabel.enableOutline = true;
      this.shieldLabel.outlineColor = new Color(255, 239, 200);
      this.shieldLabel.outlineWidth = 2;
    }
    const markSize = compact ? 24 : 38;
    this.mark = image(this.root, "HuntMark", assets.sprites.get("feedback/huntMark"), -barWidth / 2 - 19,
      barY, markSize, markSize).node;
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
  private warmLabel?: ReturnType<typeof text>;

  reset(state: BattleUnitState): void {
    this.motion?.stop();
    this.pounceOffset = undefined;
    this.orangeLeap = false;
    this.foldReady = this.foldStrike = false;
    this.warmReady = this.warmStrike = false;
    this.clearChime();
    this.setSun(false);
    this.pulling = false;
    this.setUnarmored(false);
    this.setWeakened(false);
    this.strikeClip = "swipe";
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
    if (this.warmLabel) {
      const opacity = this.warmLabel.node.getComponent(UIOpacity);
      Tween.stopAllByTarget(opacity);
      opacity.opacity = 0;
    }
    this.root.active = state.alive;
    this.body.enabled = true;
    this.setFrame(this.art.idle);
    if (state.alive) this.motion?.play("idle");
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

  private pulling = false;
  private unarmored?: Sprite;

  setUnarmored(active: boolean, frame?: Sprite["spriteFrame"]): void {
    if (active && frame && !this.unarmored) {
      const bar = this.hpBar.node.position;
      this.unarmored = image(this.root, "DefenseDown", frame, 62, bar.y - 22, 44, 44);
    }
    if (this.unarmored) this.unarmored.enabled = active;
  }

  tug(target: UnitView, lead: number): number {
    const body = this.body.node, clip = this.art.skillEffects.tug;
    const facing = target.root.position.x < this.root.position.x ? -1 : 1;
    this.pulling = true;
    Tween.stopAllByTarget(body);
    tween(body).delay(lead).call(() => body.setScale(facing, 1, 1))
      .to(clip.seconds, {}, { onUpdate: (_, t) => {
        this.body.spriteFrame = clip.frames[Math.min(clip.frames.length - 1, Math.floor(t * clip.frames.length))];
      }}).start();
    // Start the target's defense change at the pull. The last 16 frames flow into the basic attack.
    return lead + 1.36;
  }

  private reachKnot(target: UnitView): number {
    const body = this.body.node;
    const delta = target.root.position.clone().subtract(this.root.position);
    const side = delta.x < 0 ? -1 : 1;
    const duration = this.pulling ? .22 : this.art.attack[0].seconds;
    this.pulling = false;
    Tween.stopAllByTarget(body);
    body.setScale(this.rest.x * side, 1, 1);
    this.setFrame(this.art.attack[0]);
    delta.x -= 77 * side;
    delta.y -= 4;
    this.pounceOffset = delta;
    tween(body).to(duration, {}, { onUpdate: (_, t) => {
      const f = t * t * (3 - 2 * t);
      body.setPosition(delta.x * f, delta.y * f + 23 * Math.sin(f * Math.PI));
    }}).start();
    return duration;
  }

  private finishKnot(): number {
    const body = this.body.node;
    Tween.stopAllByTarget(body);
    body.setPosition(this.pounceOffset);
    this.pounceOffset = undefined;
    const [, swipe, recover] = this.art.attack;
    this.setFrame(swipe);
    tween(body).delay(swipe.seconds).call(() => this.setFrame(recover))
      .to(.25, { position: new Vec3() }, { easing: "sineInOut" })
      .call(() => { body.setScale(this.rest); this.setFrame(this.art.idle); }).start();
    return .58;
  }


  setWeakened(active: boolean, frame?: Sprite["spriteFrame"]): void {
    if (active && frame && !this.down) {
      const bar = this.hpBar.node.position;
      this.down = image(this.root, "MoonDown", frame, this.artScale < 1 ? 85 : 83, bar.y, 72, 40);
      this.down.node.setScale(.78, .78, 1);
    }
    if (this.down) this.down.enabled = active;
  }

  get chimeContact(): boolean { return Boolean(this.pounceOffset && this.art.skillEffects?.bellSwipe); }

  private clearChime(): void {
    this.bellReady = this.bellReverse = false;
    if (this.rangeEye) {
      Tween.stopAllByTarget(this.rangeEye.node);
      this.rangeEye.enabled = false;
    }
  }

  listenBell(lead: number): number {
    return this.motion.play("listenBell", false, lead);
  }

  applyKite(linked: boolean): number {
    if (!this.rangeEye) {
      this.rangeEye = image(this.root, "RangeKite", this.art.skillEffects.kiteIcon.frames[0],
        -66, this.hpBar.node.position.y, 39, 39);
    }
    this.rangeEye.enabled = true;
    return this.motion.play(linked ? "kiteLook" : "range", !linked);
  }

  applyRange(linked: boolean): number {
    const frame = this.art.skillEffects.eye.frames[0];
    if (!this.rangeEye) {
      this.rangeEye = image(this.root, "RangeEye", frame, -66, this.hpBar.node.position.y, 48, 48);
    }
    const eye = this.rangeEye;
    Tween.stopAllByTarget(eye.node);
    eye.enabled = false;
    eye.node.setScale(.72, .72, 1);
    tween(eye.node).delay(.39).call(() => { eye.enabled = true; })
      .to(.10, { scale: new Vec3(1, 1, 1) }).start();
    const hold = this.motion.play("listenHold", false);
    this.bellReady = linked;
    if (linked) return hold;
    tween(eye.node).delay(hold).call(() => this.motion.play("listenRest")).start();
    return hold + this.art.skillEffects.listenRest.seconds;
  }

  expireRange(): void {
    this.clearChime();
  }

  setSun(active: boolean): void {
    const frame = this.art.skillEffects?.sun?.frames[0];
    if (active && frame && !this.sun) {
      this.sun = image(this.root, "OrangeSun", frame, 56, 121, 64, 64);
    }
    if (this.sun) this.sun.enabled = active;
  }

  stretch(lead = 0): number {
    if (!this.motion) return 0;
    this.strikeClip = "leap";
    this.orangeLeap = true;
    return this.motion.play("stretch", true, lead);
  }

  playPose(name: "neck" | "stare" | "paws" | "guard" | "perch" | "alert" | "ruff" | "shield" | "peek" | "range", lead = 0): number {
    // Hold the preparation pose until the corresponding effect event arrives.
    return this.motion?.play(name, name !== "paws" && name !== "ruff" && name !== "peek", lead) ?? lead;
  }

  beside(target: UnitView, phase: "approach" | "foldLean" | "cling", lead = 0): number {
    const dx = target.root.position.x - this.root.position.x;
    const body = this.body.node;
    if (phase === "approach") {
      const dy = target.root.position.y - this.root.position.y;
      tween(body).delay(lead + .19).to(.36, {
        position: new Vec3(Math.sign(dx) * Math.min(33, Math.abs(dx) * .22), Math.max(-45, Math.min(0, dy))),
      }, { easing: "sineInOut" }).start();
    } else {
      this.foldReady = phase === "foldLean";
      if (!this.foldReady) tween(body).delay(.4).to(.25, { position: new Vec3() }, { easing: "quadOut" }).start();
    }
    return this.motion.play(phase, phase === "cling", lead, dx < 0);
  }

  warmAlly(target: UnitView, phase: "warmApproach" | "warmLean", lead = 0, linked = true): number {
    const body = this.body.node;
    const delta = target.root.position.clone().subtract(this.root.position);
    if (phase === "warmApproach") {
      const offset = delta.multiplyScalar(Math.min(.3, 44 / Math.max(1, delta.length())));
      tween(body).delay(lead + .14).to(.41, { position: offset }, { easing: "sineInOut" }).start();
    } else {
      this.warmReady = linked;
      if (!linked) tween(body).delay(.3).to(.26, { position: new Vec3() }).start();
    }
    return this.motion.play(phase, !linked, lead, delta.x < 0);
  }

  protectAlly(target: UnitView, phase: "approach" | "cling"): number {
    const dx = target.root.position.x - this.root.position.x;
    const reverse = this.unit.side === "player" ? dx < 0 : dx > 0;
    return this.motion?.play(phase, phase === "cling", 0, reverse) ?? 0;
  }

  celebrate(): number {
    return this.motion?.play("cheer") ?? 0;
  }

  bengal(target: UnitView, clip: keyof typeof bengalPaths, lead = 0): number {
    const path = bengalPaths[clip];
    const delta = target.root.position.clone().subtract(this.root.position);
    const left = delta.x < 0;
    // Keep the approved arc for the centre slots. Adjust reach to the actual pair,
    // retaining the height of the arc and moving only the body, never the HP bar.
    const end = clip === "starLand" || clip === "starSoft";
    return this.motion.play(clip, end, lead, left, index => {
      const [x, y] = path[index];
      const reach = Math.min(1, y / 134);
      const dx = x + (Math.abs(delta.x) - 129) * reach;
      this.body.node.setPosition(left ? -dx : dx, y + (delta.y - 135) * reach);
    });
  }

  get movingBody(): Node { return this.body.node; }

  prepareTilt(target: UnitView, lead: number): number {
    if (!this.motion) return this.prepareAttack(target, "calico.tilt");
    const offset = target.root.position.clone().subtract(this.root.position);
    const reverse = offset.x < 0;
    const duration = this.motion.play("tilt", false, lead, reverse);
    offset.x += reverse ? 83 : -83;
    offset.y -= 10;
    const body = this.body.node;
    Tween.stopAllByTarget(body);
    tween(body).delay(duration - .28).to(.28, {}, { onUpdate: (_, t) => {
      const arc = Math.sin(t * Math.PI);
      body.setPosition(offset.x * t + (reverse ? -100 : 100) * arc, offset.y * t + 22 * arc);
    }}).start();
    return duration;
  }

  tiltHit(target: UnitView, second: boolean, followup: boolean): number {
    if (!this.motion) return this.strike(target, .025, followup, false);
    const body = this.body.node;
    Tween.stopAllByTarget(body);
    const offset = target.root.position.clone().subtract(this.root.position);
    const reverse = offset.x < 0;
    offset.x += reverse ? 83 : -83;
    offset.y -= 10;
    body.setPosition(offset);
    if (followup) {
      offset.x += reverse ? -12 : 12;
      tween(body).delay(.14).to(.18, { position: offset }, { easing: "sineInOut" }).start();
      return this.motion.play("firstPaw", false, 0, reverse);
    }
    if (second) body.setPosition(offset.x + (reverse ? -12 : 12), offset.y);
    tween(body).delay(second ? .09 : .048).to(second ? .47 : .422, { position: new Vec3() }, { easing: "sineInOut" }).start();
    return Math.max(second ? .8 : .48, this.motion.play(second ? "slam" : "finishPaw", true, 0, reverse));
  }

  preparePine(target: UnitView, lead: number): number {
    if (!this.motion) return this.prepareAttack(target, "norwegian.rise");
    this.strikeClip = "slam";
    const offset = target.root.position.clone().subtract(this.root.position);
    const reverse = offset.x < 0;
    const duration = this.motion.play("lift", false, lead, reverse);
    offset.x += reverse ? 75 : -75;
    offset.y -= 6;
    this.pounceOffset = offset;
    tween(this.body.node).delay(duration - .24).to(.24, { position: offset }, { easing: "sineInOut" }).start();
    return duration;
  }

  prepareShoulder(target: UnitView, lead: number): number {
    if (!this.motion) return this.prepareAttack(target, "british.shoulder");
    this.strikeClip = "shoulder";
    const duration = this.motion.play("brace", false, lead);
    const offset = target.root.position.clone().subtract(this.root.position);
    offset.x -= 78;
    offset.y -= 29;
    this.pounceOffset = offset;
    tween(this.body.node).delay(lead + .06)
      .to(.24, { position: new Vec3(-19, 0, 0) }, { easing: "sineInOut" })
      .delay(.06).to(.24, { position: offset }, { easing: "sineInOut" }).start();
    return duration;
  }

  prepareWhorl(target: UnitView, lead: number): number {
    if (!this.motion) return this.prepareAttack(target, "american.bullseye");
    this.strikeClip = "whirl";
    const prep = this.motion.play(lead ? "listenCoil" : "coil", false);
    this.pounceOffset = this.offsetToward(target, 54 / this.artScale);
    tween(this.body.node).delay(prep - .12).to(.12, { position: this.pounceOffset }, { easing: "quadIn" }).start();
    return prep;
  }

  preparePounce(target: UnitView, lead: number): number {
    if (!this.motion) return this.prepareAttack(target, "lihua.crouch_pounce");
    this.strikeClip = "leap";
    const prep = this.motion.play("crouch", false, lead);
    const offset = target.root.position.clone().subtract(this.root.position);
    // The sprite faces right. Place its extended paw at the target, leaving the board slot and HP bar fixed.
    offset.x -= 67;
    offset.y -= 16;
    this.pounceOffset = offset;
    tween(this.body.node).delay(prep - .08).to(.32, { position: offset }, { easing: "quadIn" }).start();
    return prep + .24;
  }

  prepareAttack(target: UnitView, skill?: string, featured = false): number {
    if (this.unit.definitionId === "tortoiseshell" && !skill) return this.reachKnot(target);
    if (this.motion) {
      if (!skill && this.art.skillEffects?.kiteIcon) {
        const offset = target.root.position.clone().subtract(this.root.position);
        const reverse = offset.x < 0;
        const prep = this.motion.play("windup", false, 0, reverse);
        offset.x += reverse ? 63 : -63;
        offset.y -= 36;
        this.pounceOffset = offset;
        tween(this.body.node).delay(prep - .32).to(.32, { position: offset }, { easing: "sineInOut" }).start();
        return prep;
      }
      if (!skill && this.unit.definitionId === "siberian" && this.art.skillEffects) {
        const prep = this.motion.play("windup", false);
        const offset = target.root.position.clone().subtract(this.root.position);
        offset.x -= 75;
        offset.y -= 38;
        this.pounceOffset = offset;
        tween(this.body.node).delay(prep - .30).to(.30, { position: offset }, { easing: "sineInOut" }).start();
        return prep;
      }
      if ((this.foldReady || this.warmReady) && !skill) {
        this.foldStrike = this.foldReady;
        this.warmStrike = this.warmReady;
        this.foldReady = this.warmReady = false;
        const offset = target.root.position.clone().subtract(this.root.position);
        offset.x -= Math.sign(offset.x) * Math.min(63, Math.abs(offset.x));
        offset.y -= 4;
        this.pounceOffset = offset;
        const prep = this.motion.play(this.warmStrike ? "warmReach" : "foldReach", false, 0, offset.x < 0);
        tween(this.body.node).to(prep, { position: offset }, { easing: "sineInOut" }).start();
        return prep;
      }
      if (this.bellReady && !skill) {
        this.bellReady = false;
        const dx = target.root.position.x - this.root.position.x;
        this.bellReverse = dx < 0;
        const offset = target.root.position.clone().subtract(this.root.position);
        offset.x -= Math.sign(dx) * Math.min(94, Math.abs(dx) * .78);
        offset.y -= 42;
        this.pounceOffset = offset;
        const prep = this.motion.play("bellReach", false, 0, this.bellReverse);
        tween(this.body.node).to(prep, { position: offset }, { easing: "quadIn" }).start();
        return prep;
      }
      if (this.orangeLeap) {
        this.orangeLeap = false;
        const prep = this.motion.play("crouch", false);
        const reach = this.offsetToward(target, 80);
        tween(this.body.node).delay(prep - .20).to(.20, { position: reach }, { easing: "quadIn" }).start();
        this.pounceOffset = reach;
        return prep;
      }
      if (skill === "lihua.crouch_pounce") this.strikeClip = "leap";
      if (skill === "american.bullseye") this.strikeClip = "whirl";
      if (skill === "bengal.spot_leap") this.strikeClip = "rise";
      if (skill === "norwegian.rise") this.strikeClip = "slam";
      if (skill === "british.shoulder") this.strikeClip = "shoulder";
      const prep = { swipe: "windup", leap: "crouch", whirl: "coil", rise: "crouch", slam: "lift", shoulder: "brace" };
      return this.motion.play(prep[this.strikeClip], false);
    }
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
    if (this.unit.definitionId === "tortoiseshell" && this.pounceOffset) return this.finishKnot();
    if (this.motion) {
      const clip = secondLeap ? "slam" : this.strikeClip;
      this.strikeClip = "swipe";
      if (this.pounceOffset) {
        const body = this.body.node;
        Tween.stopAllByTarget(body);
        body.setPosition(this.pounceOffset);
        this.pounceOffset = undefined;
        if (this.art.skillEffects?.kiteIcon) {
          tween(body).delay(.05).to(.45, { position: new Vec3() }, { easing: "sineInOut" }).start();
          return this.motion.play("swipe", true, 0, target.root.position.x < this.root.position.x);
        }
        if (this.unit.definitionId === "siberian") {
          tween(body).delay(.055).to(.435, { position: new Vec3() }, { easing: "sineInOut" }).start();
          return this.motion.play("swipe");
        }
        if (this.foldStrike || this.warmStrike) {
          const swipe = this.warmStrike ? "warmSwipe" : "swipe";
          this.foldStrike = this.warmStrike = false;
          tween(body).delay(.046).to(.304, { position: new Vec3() }, { easing: "sineInOut" }).start();
          return this.motion.play(swipe, true, 0, target.root.position.x < this.root.position.x);
        }
        if (this.art.skillEffects?.bellSwipe) {
          tween(body).delay(.07).to(.22, { position: new Vec3() }, { easing: "quadOut" }).start();
          return this.motion.play("bellSwipe", true, 0, this.bellReverse);
        }
        if (clip === "slam" && this.unit.definitionId === "norwegian") {
          tween(body).delay(.08).to(.36, { position: new Vec3() }, { easing: "sineInOut" }).start();
          return this.motion.play("slam", true, 0, target.root.position.x < this.root.position.x);
        }
        if (clip === "shoulder") {
          tween(body).delay(.06).to(.58, { position: new Vec3() }, { easing: "sineInOut" }).start();
          return this.motion.play(clip) + .16;
        }
        if (clip === "whirl") {
          tween(body).delay(stop + .18).to(.29, { position: new Vec3() }, { easing: "quadOut" }).start();
          return this.motion.play(clip, true, stop) + .15;
        }
        const hold = Math.max(.11, stop);
        tween(body).delay(hold + .12).to(.34, { position: new Vec3() }, { easing: "quadOut" }).start();
        return this.motion.play("leap", true, hold) + .15;
      }
      if (clip === "rise") {
        if (followup) return this.motion.play("rise", false, stop);
        return this.motion.play("shortLeap", true, stop) + .15;
      }
      return this.motion.play(clip, true, stop) + .15;
    }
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

  showAbsorption(amount: number, { featured = false, multipleSources = false, toll = false } = {}): void {
    Tween.stopAllByTarget(this.absorptionOpacity);
    this.absorption.node.active = amount > 0;
    if (amount <= 0) return;
    this.absorption.node.setPosition(toll ? 0 : this.focusMarkers ? -78 : -123,
      toll ? this.hpBar.node.position.y + 99 : this.focusMarkers ? 63 : 85);
    this.absorption.enableOutline = toll;
    if (toll) {
      this.absorption.outlineColor = new Color(255, 249, 220);
      this.absorption.outlineWidth = 3;
    }
    const prefix = multipleSources ? "共挡" : featured ? "挡下" : "吸收";
    this.absorption.string = `${prefix} ${battleNumber(amount)}`;
    this.absorption.fontSize = toll ? 24 : this.focusMarkers ? (featured ? 23 : 19) : (featured ? 27 : 21);
    this.absorption.lineHeight = this.absorption.fontSize + 6;
    this.absorptionOpacity.opacity = 255;
    tween(this.absorptionOpacity).delay(featured ? 0.62 : 0.35).to(0.2, { opacity: 0 })
      .call(() => { this.absorption.node.active = false; }).start();
  }

  hit(attacker: UnitView, amount: number, hpAfter: number, impact: Impact | undefined, stop: number, followup: boolean, toll = false): void {
    this.setHp(hpAfter);
    if (!impact) {
      this.amounts[0].string = "";
      return;
    }
    this.floatAmount(amount, false, impact, followup, false, toll);
    this.showImpact(impact);
    if (this.motion) {
      this.motion.play("hit", true, stop);
      return;
    }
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

  heal(amount: number, hpAfter: number, garden = false): number {
    this.setHp(hpAfter);
    this.floatAmount(amount, true, undefined, false, garden);
    if (garden) return .40;
    return this.playEffect("heal");
  }

  showWarmShield(amount: number): void {
    if (!this.warmLabel) {
      this.warmLabel = text(this.root, "WarmShield", "", 0, this.hpBar.node.position.y + 46, 28,
        new Color(255, 242, 169));
      this.warmLabel.enableOutline = true;
      this.warmLabel.outlineWidth = 3;
      this.warmLabel.outlineColor = new Color(106, 55, 69);
      this.warmLabel.node.addComponent(UIOpacity);
    }
    this.warmLabel.string = `护盾 +${battleNumber(amount)}`;
    const opacity = this.warmLabel.node.getComponent(UIOpacity);
    Tween.stopAllByTarget(opacity);
    opacity.opacity = 0;
    tween(opacity).to(.08, { opacity: 255 }).delay(.32).to(.14, { opacity: 0 }).start();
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
    this.setUnarmored(false);
    this.clearChime();
    this.setSun(false);
    this.setWeakened(false);
    this.motion?.stop();
    this.body.enabled = false;
    return this.playEffect("retire", () => { this.root.active = false; });
  }

  private setHp(hp: number): void {
    this.hpBar.fillRange = hp / this.unit.stats.maxHp;
    this.hpLabel.string = `${battleNumber(hp)} / ${battleNumber(this.unit.stats.maxHp)}`;
  }

  private floatAmount(amount: number, healing: boolean, impact?: Impact, followup = false, garden = false, toll = false): void {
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
    const hold = garden ? .40 : impact?.hold ?? .20;
    const fade = garden ? .12 : impact?.fade ?? .18;
    const x = garden || toll ? 0 : (this.focusMarkers ? 65 : 86) * (followup ? -1 : 1);
    const y = garden || toll ? this.hpBar.node.position.y + 40 : this.focusMarkers ? 54 : 72;
    node.setPosition(x, y);
    node.setScale(size, size, 1);
    opacity.opacity = garden ? 0 : 255;
    tween(node).to(garden ? .08 : hold + fade, {
      position: new Vec3(x, y + (garden || toll ? 10 : (impact?.rise ?? 42) * this.artScale), 0),
    }, { easing: "quadOut" }).start();
    tween(node).to(.065, { scale: new Vec3(peak, peak, 1) }, { easing: "quadOut" })
      .to(.095, { scale: new Vec3(size, size, 1) }).start();
    if (garden) tween(opacity).to(.08, { opacity: 255 }).delay(.32).to(fade, { opacity: 0 }).start();
    else tween(opacity).delay(hold).to(fade, { opacity: 0 }).start();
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
