import { Button, Node, Sprite, UITransform } from "cc";
import type { EnemySetup, FormationSlot, RunState, TacticalSlot } from "../../generated/core/contracts/index.js";
import type { GameAssets } from "../BattleAssets";
import { drawField, pose, slotPosition } from "./Battlefield";
import { clickTarget, fitPortrait, image, LIGHT, text, uiNode } from "./Nodes";

export class FormationView {
  private readonly tiles: Map<number, Sprite>;
  private readonly cats = new Map<number, Sprite>();
  private readonly boardInputs: Button[] = [];
  private readonly bench: { cell: Sprite; portrait: Sprite }[] = [];

  constructor(root: Node, private readonly assets: GameAssets, slots: readonly TacticalSlot[],
    enemy: EnemySetup, select: (location: FormationSlot) => void) {
    this.tiles = drawField(root, assets, slots, "prepare");
    const slotFrame = assets.sprites.get("field/slot");
    for (const unit of enemy.units) {
      const slot = slots.find((cell) => cell.row === unit.slot.row && cell.index === unit.slot.index);
      const [x, y] = slotPosition("prepare", "enemy", slot);
      const pictured = image(root, `Enemy:${slot.id}`, slotFrame, x, y, 0, 0);
      pose(pictured, assets.poses.get(unit.id), "enemy", 0.36);
    }
    for (const slot of [...slots].sort((a, b) => slotPosition("prepare", "player", b)[1] - slotPosition("prepare", "player", a)[1])) {
      const [x, y] = slotPosition("prepare", "player", slot);
      this.cats.set(slot.id, image(root, `Deployment:${slot.id}`, slotFrame, x, y, 0, 0));
    }
    for (const slot of slots) {
      const [x, y] = slotPosition("prepare", "player", slot);
      const target = uiNode(root, `BoardSlot:${slot.id}`, x, y + 24);
      target.addComponent(UITransform).setContentSize(160, 92);
      this.boardInputs.push(clickTarget(target, () => select({ zone: "board", slotId: slot.id })));
    }

    image(root, "Bench", assets.sprites.get("ui/header"), 0, -461, 672, 86);
    text(root, "BenchTitle", "候补席", -263, -461, 24, LIGHT);
    for (let slotId = 0; slotId < 3; slotId++) {
      const cell = image(root, `BenchSlot:${slotId}`, assets.sprites.get("ui/bench"), -44 + slotId * 122, -461, 100, 68);
      const portrait = image(cell.node, "Portrait", slotFrame, 0, 1, 0, 0);
      clickTarget(cell.node, () => select({ zone: "bench", slotId }));
      this.bench.push({ cell, portrait });
    }
  }

  render(run: RunState, selected: FormationSlot | null, showBoardInput: boolean): void {
    for (const control of this.boardInputs) control.interactable = showBoardInput;
    run.board.forEach((id, slotId) => {
      const cat = this.cats.get(slotId);
      cat.node.active = id !== null;
      if (id !== null) pose(cat, this.assets.poses.get(id), "player", 0.36);
      const selectedHere = selected?.zone === "board" && selected.slotId === slotId;
      const style = selectedHere ? "selected" : selected ? (id === null ? "vacant" : "swap") : "slot";
      this.tiles.get(slotId).spriteFrame = this.assets.sprites.get(`field/${style}`);
    });
    run.bench.forEach((id, slotId) => {
      const { cell, portrait } = this.bench[slotId];
      const style = selected?.zone === "bench" && selected.slotId === slotId ? "field/selected" : "ui/bench";
      cell.spriteFrame = this.assets.sprites.get(style);
      portrait.node.active = id !== null;
      if (id !== null) fitPortrait(portrait, this.assets.portraits.get(id), 82, 60);
    });
  }
}
