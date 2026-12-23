import { Rect, resources, Size, Sprite, SpriteFrame, Texture2D, tween, Tween } from "cc";

export interface SheetSpec {
  width: number;
  height: number;
  columns: number;
  frameMs: number;
  sheets: { image: string; ranges: Record<string, [number, number]> }[];
}

export type MotionLibrary = Record<string, { frames: SpriteFrame[]; seconds: number }>;

// Each cell covers the entire logical canvas. Keep the size and foot anchor set by pose().
export async function loadMotion(spec: SheetSpec, phase: "idle" | "formation" | "battle"): Promise<MotionLibrary> {
  const clips: MotionLibrary = {};
  const { width, height, columns, frameMs } = spec;
  const selected = spec.sheets.filter(({ ranges }) =>
    (ranges.idle ? "idle" : ranges.listen ? "formation" : "battle") === phase);
  await Promise.all(selected.map(async sheet => {
    const texture = await new Promise<Texture2D>((resolve, reject) => {
      resources.load("generated/" + sheet.image + "/texture", Texture2D, (err, asset) => err ? reject(err) : resolve(asset));
    });
    for (const [name, [start, count]] of Object.entries(sheet.ranges)) {
      const frames = Array.from({ length: count }, (_, index) => {
        const cell = start + index;
        const rect = new Rect(cell % columns * width, Math.floor(cell / columns) * height, width, height);
        const frame = new SpriteFrame();
        frame.reset({ texture, rect, originalSize: new Size(width, height) });
        frame.packable = false;
        frame.name = name + "-" + index;
        return frame;
      });
      clips[name] = { frames, seconds: count * frameMs / 1000 };
    }
  }));
  return clips;
}

export class SheetPlayer {
  private animation?: Tween;
  private restoreFacing?: number;
  constructor(private readonly sprite: Sprite, private readonly clips: MotionLibrary) {}

  stop(): void {
    this.animation?.stop();
    this.animation = undefined;
    if (this.restoreFacing !== undefined) {
      this.sprite.node.setScale(this.restoreFacing, 1, 1);
      this.restoreFacing = undefined;
    }
  }

  play(name: string, returnToIdle = true, hold = 0, reverse = false, onFrame?: (frame: number) => void): number {
    this.stop();
    const { frames, seconds } = this.clips[name];
    const node = this.sprite.node;
    if (reverse) {
      this.restoreFacing = node.scale.x;
      node.setScale(-this.restoreFacing, 1, 1);
    }
    this.sprite.spriteFrame = frames[0];
    onFrame?.(0);
    const action = tween(node);
    if (hold > 0) action.delay(hold);
    action.to(seconds, {}, {
      onUpdate: (_, ratio) => {
        const index = Math.min(frames.length - 1, Math.floor(ratio * frames.length));
        const frame = frames[index];
        onFrame?.(index);
        if (frame !== this.sprite.spriteFrame) this.sprite.spriteFrame = frame;
      },
    });
    // RepeatForever needs to be the top-level action, not nested in a delayed sequence.
    if (name === "idle") action.repeatForever();
    else if (returnToIdle) action.call(() => {
      if (onFrame) node.setPosition(0, 0);
      this.play("idle");
    });
    this.animation = action.start();
    return seconds + hold;
  }
}
