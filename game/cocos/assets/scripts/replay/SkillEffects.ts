import { knotFrames } from "./KnotFrames";
import { Color, Graphics, Vec3, Node, Sprite, tween, Tween } from "cc";
import { image, uiNode } from "../ui/Nodes";
import { loadMotion, type MotionLibrary } from "./SheetPlayer";
import { bengalSheets } from "./BengalFrames";

export const SPOT_LEAP = "bengal.spot_leap";
export const POUNCE = "lihua.crouch_pounce";
export const STRETCH = "orange.stretch";
export const CHIME = "siamese.neck";
export const STARE = "russian.stare";
export const WHORL = "american.bullseye";
export const BESIDE = "fold.beside";
export const KNOT = "tortoiseshell.turn";
export const TILT = "calico.tilt";
export const RISE = "norwegian.rise";
export const SHOULDER = "british.shoulder";

// No gameplay threshold has been set. Only local fixture pages can override the approved preview.
function previewLevel(id: "fold" | "sphynx" | "british" | "siberian" | "tuxedo" | "norwegian" | "calico" | "tortoiseshell"): number {
  const loc = globalThis.location;
  if (loc && ["localhost", "127.0.0.1", "[::1]"].includes(loc.hostname)) {
    const query = new URLSearchParams(loc.search);
    const tier = Number(query.get(id + "Tier"));
    if (query.get("battleTest")?.startsWith(id + "-") && [1, 2, 3].includes(tier)) return tier;
  }
  return 3;
}
const level = previewLevel("fold");
const wool = previewLevel("sphynx");
const bronze = previewLevel("british");
const knotTier = previewLevel("tortoiseshell");
const flower = previewLevel("calico");
const pine = previewLevel("norwegian");
const kite = previewLevel("tuxedo");
const snow = previewLevel("siberian");

// Only load the sheets of deployed units. Clip names are local to this skill.
const effects = {
  tortoiseshell: {
    skill: KNOT,
    sheets: [
      ["tag", 288, 208, 48], ["tug", 264, 192, 50], ["spool", 288, 256, 47],
      ["loop", 72, 72, 1], ["glint", 60, 60, 1], ["loosened", 48, 48, 1], ["debuff", 208, 60, 16],
      ["knotBack" + knotTier, 352, 304, 24], ["knotFront" + knotTier, 352, 304, 24],
    ],
  },
  calico: {
    skill: TILT,
    sheets: [
      ["tag", 288, 208, 48],
      [`tapBack${flower}`, 352, 304, 12], [`tapFront${flower}`, 352, 304, 12],
      [`chaseBack${flower}`, 352, 304, 20], [`chaseFront${flower}`, 352, 304, 20],
    ],
  },
  norwegian: {
    skill: RISE,
    sheets: [
      ["tag", 288, 208, 48],
      [`pineBack${pine}`, 352, 208, 20], [`pineFront${pine}`, 352, 208, 20],
    ],
  },
  tuxedo: {
    skill: "tuxedo.peek",
    sheets: [
      ["tag", 288, 208, 48], ["kiteIcon", 48, 48, 1], ["kiteUp", 192, 88, 13],
      [`kiteBack${kite}`, 352, 208, 20], [`kiteFront${kite}`, 352, 208, 20],
    ],
  },
  siberian: {
    skill: "siberian.ruff",
    sheets: [
      ["tag", 288, 208, 48],
      [`frostBack${snow}`, 288, 272, 19], [`frostFront${snow}`, 288, 272, 19],
      [`iceBack${snow}`, 288, 272, 15], [`iceFront${snow}`, 288, 272, 15],
    ],
  },
  british: {
    skill: SHOULDER,
    sheets: [
      ["tag", 288, 208, 48], ["ginkgo", 160, 96, 14],
      [`chimeBack${bronze}`, 288, 272, 19], [`chimeFront${bronze}`, 288, 272, 19],
    ],
  },
  sphynx: {
    skill: "sphynx.cling",
    sheets: [
      ["tag", 288, 208, 48], ["warm", 264, 192, 44],
      [`knitBack${wool}`, 240, 224, 18], [`knitFront${wool}`, 240, 224, 18],
      [`blockBack${wool}`, 240, 224, 15], [`blockFront${wool}`, 240, 224, 15],
    ],
  },
  fold: {
    skill: BESIDE,
    sheets: [
      ["tag", 288, 208, 48], ["dew", 64, 64, 6],
      [`gardenBack${level}`, 240, 208, 17], [`gardenFront${level}`, 240, 208, 17],
    ],
  },
  bengal: { skill: SPOT_LEAP, sheets: bengalSheets },
  siamese: {
    skill: CHIME,
    sheets: [
      ["tag", 288, 208, 48],
      ["listenBell", 264, 192, 22],
      ["listenHold", 264, 192, 9],
      ["listenRest", 264, 192, 9],
      ["bellReach", 264, 192, 4],
      ["bellSwipe", 264, 192, 10],
      ["bell", 128, 144, 22],
      ["rings", 256, 112, 22],
      ["extend", 256, 112, 14],
      ["rangeUp", 192, 88, 12],
      ["eye", 48, 48, 1],
      ["tap", 144, 136, 5],
    ],
  },
  russian: {
    skill: STARE,
    sheets: [
      ["tag", 288, 208, 48],
      ["pond", 192, 80, 30],
      ["drop", 64, 64, 12],
      ["ripple", 256, 112, 18],
      ["weaken", 176, 56, 12],
      ["down", 72, 40, 1],
    ],
  },
  american: {
    skill: WHORL,
    sheets: [
      ["tag", 288, 208, 48],
      ["coilWind", 288, 192, 12],
      ["sweep", 272, 176, 9],
      ["whorl", 304, 320, 18],
    ],
  },
  orange: {
    skill: STRETCH,
    sheets: [
      ["tag", 288, 208, 48],
      ["sunlight", 288, 304, 34],
      ["boost", 288, 304, 13],
      ["sun", 64, 64, 1],
    ],
  },
  lihua: {
    skill: POUNCE,
    sheets: [
      ["tag", 288, 208, 48],
      ["charge", 256, 160, 12],
      ["hit", 320, 288, 24],
    ],
  },
} as const;

const cache = new Map<string, Promise<MotionLibrary>>();
export async function loadSkillEffects(id: string): Promise<MotionLibrary | undefined> {
  const spec = effects[id as keyof typeof effects];
  if (!spec) return;
  if (!cache.has(id)) {
    const sheets = spec.sheets.map(([name, width, height, count]) => loadMotion({
      width, height, columns: 6, frameMs: 40,
      sheets: [{ image: `feedback/${id}/${name}`, ranges: { [name]: [0, count] } }],
    }, "battle"));
    cache.set(id, Promise.all(sheets).then(parts => Object.assign({}, ...parts)).catch(error => {
      cache.delete(id);
      console.warn("Missing skill effects", spec.skill, error);
      return undefined;
    }));
  }
  return cache.get(id);
}

type Point = readonly [number, number];

export class SkillEffects {
  private readonly layers = new Map<string, Sprite>();
  private readonly shown = new Set<string>();

  constructor(private readonly root: Node, private readonly behind: Node) {}

  private play(clips: MotionLibrary, name: string, x: number, y: number, scale: number, delay = 0): number {
    const { frames, seconds } = clips[name];
    const first = frames[0];
    let sprite = this.layers.get(name);
    if (!sprite) {
      const layer = /^(tiger|paw|gardenBack|knitBack|blockBack|chimeBack|ginkgo|tapBack|chaseBack|knotBack|pineBack|kiteBack|frostBack|iceBack)/.test(name) ? this.behind : this.root;
      sprite = image(layer, "Signature-" + name, first, x, y, first.rect.width, first.rect.height);
      this.layers.set(name, sprite);
    }
    const node = sprite.node;
    Tween.stopAllByTarget(node);
    node.setPosition(x, y);
    node.setScale(scale, scale, 1);
    sprite.spriteFrame = first;
    sprite.enabled = delay === 0;
    tween(node).delay(delay).call(() => { sprite.enabled = true; })
      .to(seconds, {}, { onUpdate: (_, ratio) => {
        sprite.spriteFrame = frames[Math.min(frames.length - 1, Math.floor(ratio * frames.length))];
      }}).call(() => { sprite.enabled = false; }).start();
    return seconds;
  }

  intro(clips: MotionLibrary, actor: string): number {
    // Reserve the upper-left corner above the enemy health bars.
    const delay = this.shown.has(actor) ? 0 : this.play(clips, "tag", -232, 348, .88);
    this.shown.add(actor);
    return delay;
  }

  beside(clips: MotionLibrary, actor: string, [x, y]: Point, [tx, ty]: Point): number {
    const lead = this.intro(clips, actor);
    const delay = lead + .32;
    this.play(clips, "dew", x, y + 8, 1, delay);
    const drop = this.layers.get("dew").node;
    tween(drop).delay(delay).to(.24, {}, { onUpdate: (_, t) => {
      const u = t * t * (3 - 2 * t);
      drop.setPosition(x + (tx - x) * u, y + 8 + (ty - y - 8) * u + 85 * Math.sin(Math.PI * u));
    }}).start();
    return lead;
  }

  ginkgo(clips: MotionLibrary, actor: string, [x, y]: Point, body: Node): number {
    const lead = this.intro(clips, actor);
    const duration = this.play(clips, "ginkgo", x, y + 16, 1, lead + .12);
    const leaves = this.layers.get("ginkgo").node;
    tween(leaves).delay(lead + .12).to(duration, {}, { onUpdate: () => {
      leaves.setPosition(x + body.position.x, y + body.position.y + 16);
    }}).start();
    return lead;
  }

  toll(clips: MotionLibrary, [x, y]: Point): void {
    for (const layer of ["Back", "Front"]) this.play(clips, "chime" + layer + bronze, x, y + 45, 1);
  }

  garden(clips: MotionLibrary, [x, y]: Point): void {
    for (const layer of ["gardenBack", "gardenFront"]) this.play(clips, layer + level, x, y + 56, 1);
  }

  private thread?: Graphics;

  unravel(clips: MotionLibrary, actor: string, [x, y]: Point, [tx, ty]: Point, size: number): number {
    const lead = Math.max(0, this.intro(clips, actor) - .32);
    const direction = tx < x ? -1 : 1;
    const endY = ty + 23;
    const line = this.thread ??= uiNode(this.root, "GoldenThread", 0, 0).addComponent(Graphics);
    // The loop and the travelling knot animate independently of the target's result layer.
    const pin = (name: string) => {
      if (!this.layers.has(name)) {
        const frame = clips[name].frames[0];
        this.layers.set(name, image(this.root, "Signature-" + name, frame, tx, endY, frame.rect.width, frame.rect.height));
      }
      const sprite = this.layers.get(name);
      sprite.enabled = false;
      return sprite;
    };
    const loop = pin("loop"), spark = pin("glint");
    this.play(clips, "spool", x + direction * 72 * size, y + 94 * size, size, lead);
    this.layers.get("spool").node.setScale(direction * size, size, 1);
    const colors = [new Color(102, 37, 28), new Color(255, 155, 33), new Color(255, 237, 137)];
    let last = -1;
    const draw = (i: number) => {
      if (last === i) return;
      last = i;
      const [px, py, tension, recoil, alpha, progress, flare, wave] = knotFrames[i];
      const ax = x + direction * px * size, ay = y + py * size;
      const mx = ax + (tx - ax) * .43;
      const my = ay + (endY - ay) * .78 + 93 - 30 * tension - 22 * wave;
      const point = (s: number) => {
        const a = (1 - s) ** 2, b = 2 * s * (1 - s);
        return [a * ax + b * mx + s * s * tx, a * ay + b * my + s * s * endY];
      };
      line.clear();
      if (recoil < 1 && alpha > 0) {
        const width = 3 + 1.2 * tension;
        [width + 2.7, width + 1, width * .56].forEach((w, layer) => {
          line.lineWidth = w;
          colors[layer].a = Math.round(255 * alpha);
          line.strokeColor = colors[layer];
          line.moveTo(ax, ay);
          for (let j = 1; j <= 36; j++) {
            const s = j / 36 * (1 - recoil);
            const [a, b] = point(s);
            line.lineTo(a, b - Math.sin(13 * s + i * 40 / 133) * (1 - tension) * 6 * Math.sin(Math.PI * s));
          }
          line.stroke();
        });
      }
      loop.enabled = i >= 3 && recoil < 1;
      const [kx, ky] = point(1 - recoil);
      loop.node.setPosition(kx, ky);
      const scale = recoil ? .6 * (1 - recoil * .7) : (.67 + .09 * tension) * Math.min(1, (i - 1) / 5);
      loop.node.setScale(scale, scale, 1);
      loop.node.angle = recoil ? -340 * recoil : -45;
      spark.enabled = flare > 0;
      const [sx, sy] = point(progress);
      spark.node.setPosition(sx, sy);
      spark.node.setScale(flare, flare, 1);
    };
    Tween.stopAllByTarget(line.node);
    tween(line.node).delay(lead).to(1.88, {}, { onUpdate: (_, t) => draw(Math.min(46, Math.floor(t * 47))) })
      .call(() => { line.clear(); spark.enabled = loop.enabled = false; }).start();
    return lead;
  }

  untie(clips: MotionLibrary, [x, y]: Point): void {
    for (const layer of ["Back", "Front"]) this.play(clips, "knot" + layer + knotTier, x, y + 48, 1);
    this.play(clips, "debuff", x, y + 138, 1);
  }


  butterflies(clips: MotionLibrary, [x, y]: Point, second: boolean): void {
    const hit = second ? "chase" : "tap";
    for (const layer of ["Back", "Front"]) this.play(clips, hit + layer + flower, x, y + 48, 1);
  }

  pineStrike(clips: MotionLibrary, [x, y]: Point): void {
    for (const layer of ["Back", "Front"]) this.play(clips, "pine" + layer + pine, x, y + 56, 1);
  }

  flyKite(clips: MotionLibrary, [x, y]: Point): void {
    for (const layer of ["Back", "Front"]) this.play(clips, "kite" + layer + kite, x, y + 56, 1);
    this.play(clips, "kiteUp", x - 4, y + 157, 1);
  }

  snow(clips: MotionLibrary, [x, y]: Point, kind: "frost" | "ice"): void {
    for (const layer of ["Back", "Front"]) this.play(clips, kind + layer + snow, x, y + 60, 1);
  }

  scarf(clips: MotionLibrary, [x, y]: Point, kind: "knit" | "block"): void {
    for (const layer of ["Back", "Front"]) this.play(clips, kind + layer + wool, x, y + 60, 1);
  }

  watch(clips: MotionLibrary, actor: string, [x, y]: Point, targetX: number): number {
    const lead = this.intro(clips, actor);
    // Keep the eyes clear of the HP label and turn inward at the edge slots.
    const direction = Math.abs(x) > 145 ? Math.sign(x) : targetX < x ? -1 : 1;
    const head = (name: string, delay: number) => {
      this.play(clips, name, x - direction * 126, y + 108, 1, delay);
      this.layers.get(name).node.setScale(direction, 1, 1);
    };
    if (lead) {
      head("tigerWatch", 0);
      head("tigerFade", lead);
    } else head("tigerRepeat", 0);
    this.play(clips, "starCharge", x, y + 1, 1, lead);
    return lead;
  }

  spotHit(clips: MotionLibrary, [x, y]: Point, second: boolean, followup: boolean): void {
    if (second) {
      this.play(clips, "pawDown", x, y + 61, 1);
    } else {
      this.play(clips, "starLift", x - 25, y + 23, 1);
      if (followup) this.play(clips, "pawWind", x, y + 126, 1, .24);
    }
  }

  chime(clips: MotionLibrary, actor: string, [x, y]: Point): number {
    const lead = this.intro(clips, actor);
    this.play(clips, "bell", x + (x < -184 ? 81 : -81), y + 101, 1, lead);
    this.play(clips, "rings", x, y + 7, 1, lead);
    return lead;
  }

  range(clips: MotionLibrary, [x, y]: Point): void {
    this.play(clips, "extend", x, y + 7, 1);
    this.play(clips, "rangeUp", x + (x < -112 ? 134 : -134), y + 149, 1);
  }

  tap(clips: MotionLibrary, [x, y]: Point): void {
    this.play(clips, "tap", x, y + 15, 1);
  }

  stare(clips: MotionLibrary, actor: string, [x, y]: Point, [tx, ty]: Point, scale: number): number {
    const lead = this.intro(clips, actor);
    this.play(clips, "pond", x, y + 6, scale, lead);
    const delay = lead + .30;
    this.play(clips, "drop", x, y + 74 * scale, scale, delay);
    const drop = this.layers.get("drop").node;
    tween(drop).delay(delay).to(.48, { position: new Vec3(tx, ty + 8, 0) }, { easing: "sineInOut" }).start();
    return lead;
  }

  weaken(clips: MotionLibrary, [x, y]: Point, scale: number): number {
    this.play(clips, "ripple", x, y + 5, scale);
    return this.play(clips, "weaken", x, y - (scale < 1 ? 22 : 51), 1);
  }

  windup(clips: MotionLibrary, actor: string, [x, y]: Point, [tx, ty]: Point): number {
    const delay = this.intro(clips, actor);
    this.play(clips, "coilWind", x, y + 50, 1, delay);
    // Align the long axis of the swipe to the actual pair of slots.
    const dx = tx - x, dy = ty - y;
    this.play(clips, "sweep", (x + tx) / 2, (y + ty) / 2 + 46, 1, delay + .22);
    const sweep = this.layers.get("sweep").node;
    sweep.angle = Math.atan2(dy, dx) * 180 / Math.PI;
    sweep.setScale(Math.hypot(dx, dy) / 187, 1, 1);
    return delay;
  }

  whorl(clips: MotionLibrary, [x, y]: Point): number {
    return this.play(clips, "whorl", x, y + 10, 1);
  }

  stretch(clips: MotionLibrary, actor: string, [x, y]: Point): number {
    const delay = this.intro(clips, actor);
    this.play(clips, "sunlight", x, y + 104, 1, delay);
    return delay;
  }

  boost(clips: MotionLibrary, [x, y]: Point): number {
    this.play(clips, "boost", x, y + 104, 1);
    return .30;
  }

  prepare(clips: MotionLibrary, actor: string, [x, y]: Point, scale: number): number {
    const delay = this.intro(clips, actor);
    this.play(clips, "charge", x, y + 10, scale * .75, delay);
    return delay;
  }

  contact(clips: MotionLibrary, [x, y]: Point, scale: number): number {
    return this.play(clips, "hit", x, y + 52 * scale, scale * .8);
  }

  reset(): void {
    this.shown.clear();
    if (this.thread) {
      Tween.stopAllByTarget(this.thread.node);
      this.thread.clear();
    }
    for (const sprite of this.layers.values()) {
      Tween.stopAllByTarget(sprite.node);
      sprite.enabled = false;
    }
  }
}
