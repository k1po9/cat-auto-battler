import { Color, Graphics, Node, Sprite, tween, UITransform, Vec3 } from "cc";
import type { Side } from "../../generated/core/contracts/battle.js";
import type { TacticalSlot } from "../../generated/core/contracts/board.js";
import type { GameAssets, MotionFrame, UnitPose } from "../BattleAssets";
import { image, uiNode } from "./Nodes";

// Reference canvas 1199 × 1312. Foot centres, ordered by tactical ID, not draw order.
type FieldMode = "prepare" | "battle";
const feet = {
  player: [[575, 658], [250, 738], [840, 805], [180, 1014], [490, 1126], [855, 1073]],
  enemy: [[790, 432], [620, 264], [987, 318], [380, 444], [610, 168], [888, 166]],
};
const fieldWidth = 720;
const fieldHeight = 788;
const battleCenter = 5;

export function slotPosition(mode: FieldMode, side: Side, slot: TacticalSlot): [number, number] {
  const [px, py] = feet[side][slot.id];
  const x = Math.round((px / 1199 - .5) * fieldWidth);
  const y = Math.round(battleCenter + (.5 - py / 1312) * fieldHeight);
  // Leave the lower part of preparation free for synergies, details and bench.
  return [x, mode === "prepare" ? Math.round(188 + .62 * y) : y];
}

// Fit the visible idle silhouette once. All motion frames retain its scale and ground line.
export function fieldScale(mode: FieldMode, side: Side, slot: TacticalSlot, art: UnitPose): number {
  const { width, height } = art.idle.image.rect;
  const back = slot.row === "back";
  const [w, h] = mode === "prepare"
    ? (side === "enemy" ? [90, 72] : [115, 80])
    : side === "enemy" ? [106, 91] : back ? [140, 116] : [122, 102];
  return Math.min(w / width, h / height);
}

function meadow(root: Node, x: number, y: number, seed: number) {
  const g = uiNode(root, "Meadow", x + seed * 13 % 43 - 21, y).addComponent(Graphics);
  for (let i = -3; i <= 3; i++) {
    g.fillColor = i % 2 ? new Color(135, 144, 56, 195) : new Color(183, 176, 66, 205);
    g.moveTo(i * 4 - 3, 0);
    g.quadraticCurveTo(i * 6, 12, i * 10, 10 + (seed + i * i) % 12);
    g.lineTo(i * 4 + 3, 0);
    g.close();
    g.fill();
  }
  if (seed % 2) {
    g.fillColor = new Color(255, 244, 195);
    for (let i = 0; i < 5; i++) g.circle(9 + 4 * Math.cos(i * 1.257), 17 + 4 * Math.sin(i * 1.257), 3);
    g.fill();
    g.fillColor = new Color(236, 164, 45);
    g.circle(9, 17, 3);
    g.fill();
  }
  // Original tuft spans 60 × 24. Keep the entire cluster smaller than a paw.
  const size = [.48, .56, .64][seed % 3];
  g.node.setScale(size, .01, 1);
  tween(g.node).to(.35, { scale: new Vec3(size, size, 1) }, { easing: "quadOut" }).start();
}

export function drawField(root: Node, assets: GameAssets, slots: readonly TacticalSlot[], mode: FieldMode,
  occupied: readonly { side: Side; slot: TacticalSlot }[]) {
  const base = uiNode(root, "Parchment", 0, 0).addComponent(Graphics);
  base.fillColor = new Color(239, 211, 161);
  base.rect(-360, -640, 720, 1280);
  base.fill();
  image(root, "Battlefield", assets.sprites.get("field/courtyard"), 0, mode === "battle" ? battleCenter : 194, fieldWidth, fieldHeight);
  const playerTiles = new Map<number, Sprite>();
  for (const side of ["enemy", "player"] as const) {
    for (const slot of slots) {
      const [x, y] = slotPosition(mode, side, slot);
      if (mode === "battle" || side === "enemy") {
        if ((side === "player" || slot.row === "front") && !occupied.some(u => u.side === side && u.slot.id === slot.id)) {
          meadow(root, x, y, slot.id + (side === "enemy" ? 7 : 0));
        }
        continue;
      }
      const tile = image(root, `player tile ${slot.id}`, assets.sprites.get("field/slot"), x, y - 6, 155, 56);
      const paw = uiNode(tile.node, "Paw", 0, -6).addComponent(Graphics);
      paw.node.setScale(.72, .72, 1);
      paw.fillColor = new Color(255, 230, 172, 165);
      paw.ellipse(0, 0, 39, 17);
      paw.fill();
      paw.fillColor = new Color(120, 70, 38, 192);
      paw.ellipse(0, -5, 13, 7);
      for (const dx of [-20, -7, 7, 20]) paw.ellipse(dx, Math.abs(dx) > 10 ? 3 : 8, 5, 4);
      paw.fill();
      playerTiles.set(slot.id, tile);
    }
  }
  return playerTiles;
}

export function pose(sprite: Sprite, art: UnitPose, side: Side, scale: number): void {
  sprite.trim = false;
  const facing = side === "player" ? "right" : "left";
  sprite.node.setScale(art.facing === facing ? 1 : -1, 1, 1);
  sprite.node.getComponent(UITransform).setContentSize(art.canvas[0] * scale, art.canvas[1] * scale);
  poseFrame(sprite, art, art.idle);
}

export function poseFrame(sprite: Sprite, art: UnitPose, frame: MotionFrame): void {
  sprite.spriteFrame = frame.image;
  sprite.node.getComponent(UITransform).setAnchorPoint(0.5, 1 - frame.groundY / art.canvas[1]);
}
