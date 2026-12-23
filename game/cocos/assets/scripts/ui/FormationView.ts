import { EventTouch, Node, Sprite, UITransform, Vec2 } from "cc";
import { SheetPlayer } from "../replay/SheetPlayer";
import type { EnemySetup, FormationCommand, FormationSlot, RunState, TacticalSlot } from "../../generated/core/contracts/index.js";
import type { GameAssets } from "../BattleAssets";
import { drawField, fieldScale, pose, slotPosition } from "./Battlefield";
import { fitPortrait, image, LIGHT, text, uiNode } from "./Nodes";

interface Target {
  location: FormationSlot;
  hitArea: UITransform;
  artworkHitArea?: UITransform;
  slot?: TacticalSlot;
  tile: Sprite;
  portrait: Sprite;
  motion?: SheetPlayer;
}

interface Gesture {
  id: number;
  source: Target;
  start: Vec2;
  dragging: boolean;
  destination?: Target;
}

const DRAG_THRESHOLD = 14;

export class FormationView {
  private readonly targets: Target[] = [];
  private readonly input: Node;
  private readonly overlay: Node;
  private readonly movingCat: Sprite;
  private readonly swapPreview: Sprite;
  private state: RunState;
  private recentCatId: string | null = null;
  private gesture?: Gesture;
  private battleLoading = false;

  constructor(root: Node, private readonly assets: GameAssets, slots: readonly TacticalSlot[],
    enemy: EnemySetup, inspect: (id: string) => void, place: (command: FormationCommand) => void,
    private readonly preview: (command: FormationCommand | null) => void) {
    const enemies = enemy.units.map(unit => ({
      unit, side: "enemy" as const,
      slot: slots.find(cell => cell.row === unit.slot.row && cell.index === unit.slot.index),
    }));
    const tiles = drawField(root, assets, slots, "prepare", enemies);
    const slotFrame = assets.sprites.get("field/slot");
    const cats = new Map<number, Sprite>();
    enemies.sort((a, b) => slotPosition("prepare", "enemy", b.slot)[1] - slotPosition("prepare", "enemy", a.slot)[1]);
    for (const { unit, slot } of enemies) {
      const [x, y] = slotPosition("prepare", "enemy", slot);
      const pictured = image(root, `Enemy:${slot.id}`, slotFrame, x, y, 0, 0);
      const art = assets.poses.get(unit.id);
      pose(pictured, art, "enemy", fieldScale("prepare", "enemy", slot, art));
    }
    const drawingOrder = [...slots].sort((a, b) => slotPosition("prepare", "player", b)[1] - slotPosition("prepare", "player", a)[1]);
    for (const slot of drawingOrder) {
      const [x, y] = slotPosition("prepare", "player", slot);
      cats.set(slot.id, image(root, `Deployment:${slot.id}`, slotFrame, x, y, 0, 0));
    }
    for (const slot of drawingOrder) {
      const [x, y] = slotPosition("prepare", "player", slot);
      const target = uiNode(root, `BoardSlot:${slot.id}`, x, y + 16);
      const hitArea = target.addComponent(UITransform);
      hitArea.setContentSize(148, 88);
      const portrait = cats.get(slot.id);
      const artworkHitArea = uiNode(portrait.node, "ArtworkHitArea", 0, 0).addComponent(UITransform);
      this.targets.push({ location: { zone: "board", slotId: slot.id }, slot, hitArea, artworkHitArea, tile: tiles.get(slot.id), portrait });
    }

    image(root, "Bench", assets.sprites.get("ui/header"), 0, -461, 672, 86);
    text(root, "BenchTitle", "候补席", -263, -461, 24, LIGHT);
    for (let slotId = 0; slotId < 3; slotId++) {
      const cell = image(root, `BenchSlot:${slotId}`, assets.sprites.get("ui/bench"), -44 + slotId * 122, -461, 100, 68);
      const portrait = image(cell.node, "Portrait", slotFrame, 0, 1, 0, 0);
      this.targets.push({ location: { zone: "bench", slotId }, hitArea: cell.node.getComponent(UITransform), tile: cell, portrait });
    }

    // Use one touch owner for the artwork above the board, the drop slots and the bench.
    this.input = uiNode(root, "FormationInput", 0, -108);
    this.input.addComponent(UITransform).setContentSize(672, 828);
    this.overlay = uiNode(root, "FormationDrag", 0, 0);
    this.swapPreview = image(this.overlay, "SwapPreview", slotFrame, 0, 0, 0, 0);
    this.movingCat = image(this.overlay, "MovingCat", slotFrame, 0, 0, 0, 0);
    this.overlay.active = false;

    this.input.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
      if (this.gesture) return;
      const source = this.pickupAt(event);
      if (source && this.catAt(source)) {
        if (this.interruptible(this.catAt(source))) source.motion?.play("idle");
        this.gesture = { id: event.getID(), source, start: event.getUILocation(), dragging: false };
      }
    });
    this.input.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => this.move(event));
    this.input.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
      if (this.gesture?.id !== event.getID()) return;
      this.move(event);
      const { source, dragging, destination } = this.gesture;
      this.clearGesture();
      if (dragging && destination) place({ from: source.location, to: destination.location });
      if (!dragging && this.pickupAt(event) === source) inspect(this.catAt(source));
    });
    this.input.on(Node.EventType.TOUCH_CANCEL, (event: EventTouch) => {
      if (this.gesture?.id === event.getID()) this.clearGesture();
    });
  }

  render(run: RunState, enabled: boolean, recentCatId: string | null): void {
    this.setInputEnabled(enabled);
    this.state = run;
    this.recentCatId = recentCatId;
    for (const target of this.targets) {
      const id = this.catAt(target);
      target.motion?.stop();
      target.motion = undefined;
      if (!id) continue;
      if (target.artworkHitArea) {
        const art = this.assets.poses.get(id);
        pose(target.portrait, art, "player", fieldScale("prepare", "player", target.slot, art));
        if (art.motion) {
          const initial = target.motion = new SheetPlayer(target.portrait, art.motion);
          initial.play("idle");
          art.formationMotion?.().then(clips => {
            if (target.motion !== initial || !target.portrait.isValid) return;
            initial.stop();
            target.motion = new SheetPlayer(target.portrait, clips);
            if (this.battleLoading && this.interruptible(id)) return;
            target.motion.play("idle");
          }).catch(error => console.warn("布阵动作加载失败，保留待机", error));
        }
        const { rect, originalSize, offset } = art.idle.image;
        const { width, height, anchorX, anchorY } = target.portrait.node.getComponent(UITransform);
        const scaleX = width / originalSize.width;
        const scaleY = height / originalSize.height;
        target.artworkHitArea.setContentSize(rect.width * scaleX, rect.height * scaleY);
        target.artworkHitArea.node.setPosition(
          (0.5 - anchorX) * width + offset.x * scaleX,
          (0.5 - anchorY) * height + offset.y * scaleY,
        );
      } else {
        fitPortrait(target.portrait, this.assets.portraits.get(id), 82, 60);
      }
    }
    this.renderSlots();
  }

  setInputEnabled(enabled: boolean): void {
    this.clearGesture();
    this.input.active = enabled;
  }

  pauseForBattle(loading: boolean): void {
    this.battleLoading = loading;
    for (const target of this.targets) {
      const id = this.catAt(target);
      if (!target.motion || !this.interruptible(id)) continue;
      if (loading) {
        target.motion.stop();
        const art = this.assets.poses.get(id);
        pose(target.portrait, art, "player", fieldScale("prepare", "player", target.slot, art));
      } else target.motion.play("idle");
    }
  }

  private interruptible(id: string | null): boolean {
    return ["russian", "siamese", "bengal", "sphynx", "fold", "siberian", "tuxedo", "norwegian", "british", "calico"].includes(id);
  }

  private catAt(target: Target): string | null {
    const { zone, slotId } = target.location;
    return this.state[zone][slotId];
  }

  private targetAt(event: EventTouch): Target | undefined {
    const point = event.getLocation();
    return this.targets.find(({ hitArea }) => hitArea.hitTest(point, event.windowId));
  }

  private pickupAt(event: EventTouch): Target | undefined {
    return this.artworkAt(event) ?? this.targetAt(event);
  }

  private artworkAt(event: EventTouch, excluded?: Target): Target | undefined {
    const point = event.getLocation();
    // The sprites drawn last overlap the others, so give their visible bounds priority.
    for (let index = this.targets.length - 1; index >= 0; index--) {
      const target = this.targets[index];
      if (target !== excluded && target.artworkHitArea && this.catAt(target) && target.artworkHitArea.hitTest(point, event.windowId)) {
        return target;
      }
    }
  }

  private move(event: EventTouch): void {
    const gesture = this.gesture;
    if (gesture?.id !== event.getID()) return;
    const point = event.getUILocation();
    const dx = point.x - gesture.start.x;
    const dy = point.y - gesture.start.y;
    if (!gesture.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    const target = this.artworkAt(event, gesture.source) ?? this.targetAt(event);
    const destination = target === gesture.source ? undefined : target;
    const sourcePosition = gesture.source.hitArea.node.position;
    const destinationId = destination && this.catAt(destination);
    if (!gesture.dragging) {
      gesture.dragging = true;
      this.overlay.setSiblingIndex(this.overlay.parent.children.length - 1);
      this.overlay.active = true;
      fitPortrait(this.movingCat, this.assets.portraits.get(this.catAt(gesture.source)), 112, 96);
    }
    if (destination !== gesture.destination) {
      gesture.destination = destination;
      this.preview(destination ? { from: gesture.source.location, to: destination.location } : null);
    }
    if (destinationId) {
      const position = destination.hitArea.node.position;
      this.movingCat.node.setPosition(position.x, position.y + 10);
      fitPortrait(this.swapPreview, this.assets.portraits.get(destinationId), 100, 80);
      this.swapPreview.node.setPosition(sourcePosition.x, sourcePosition.y + 10);
    } else {
      this.movingCat.node.setPosition(sourcePosition.x + dx, sourcePosition.y + dy + 34);
    }
    this.swapPreview.node.active = Boolean(destinationId);
    this.renderSlots();
  }

  private clearGesture(): void {
    if (!this.gesture) return;
    const { dragging } = this.gesture;
    this.gesture = undefined;
    if (dragging) {
      this.overlay.active = false;
      this.renderSlots();
      this.preview(null);
    }
  }

  private renderSlots(): void {
    const drag = this.gesture?.dragging ? this.gesture : undefined;
    for (const target of this.targets) {
      const id = this.catAt(target);
      const isDestination = target === drag?.destination;
      const idleFrame = target.location.zone === "board" ? "field/slot" : "ui/bench";
      const style = target === drag?.source || isDestination || (id && id === this.recentCatId)
        ? "field/selected"
        : drag ? (id ? "field/swap" : "field/vacant") : idleFrame;
      target.tile.spriteFrame = this.assets.sprites.get(style);
      if (target.location.zone === "board") {
        target.tile.enabled = style !== idleFrame;
        target.tile.node.getChildByName("Paw").active = !target.tile.enabled;
      }
      target.portrait.node.active = Boolean(id && target !== drag?.source && !isDestination);
    }
  }
}
