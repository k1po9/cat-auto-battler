import { Node, Sprite, UITransform } from "cc";
import type { Side } from "../../generated/core/contracts/battle.js";
import type { TacticalSlot } from "../../generated/core/contracts/board.js";
import type { GameAssets, MotionFrame, UnitPose } from "../BattleAssets";
import { image } from "./Nodes";

const rows = {
  prepare: { enemy: { front: 282, back: 385 }, player: { front: 134, back: 35 } },
  battle: { enemy: { front: 115, back: 280 }, player: { front: -106, back: -271 } },
};

export function slotPosition(mode: keyof typeof rows, side: Side, slot: TacticalSlot): [number, number] {
  return [(slot.index - 1) * 190, rows[mode][side][slot.row]];
}

export function drawField(root: Node, assets: GameAssets, slots: readonly TacticalSlot[], mode: keyof typeof rows) {
  image(root, "Battlefield", assets.sprites.get("field/background"), 0, 0, 720, 1280);
  const playerTiles = new Map<number, Sprite>();
  for (const side of ["enemy", "player"] as const) {
    for (const slot of slots) {
      const [x, y] = slotPosition(mode, side, slot);
      const tile = image(root, `${side} tile ${slot.id}`, assets.sprites.get("field/slot"), x, y - 2, 155, 56);
      if (side === "player") playerTiles.set(slot.id, tile);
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
