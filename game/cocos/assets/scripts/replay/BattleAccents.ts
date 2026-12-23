import { Color, Graphics, Node, tween, Tween, UIOpacity } from "cc";
import { uiNode } from "../ui/Nodes";
import type { TacticalSlot } from "../../generated/core/contracts/board.js";

type Point = readonly [x: number, y: number];

function layer(parent: Node, name: string): Graphics {
  const node = uiNode(parent, name, 0, 0);
  const graphics = node.addComponent(Graphics);
  node.addComponent(UIOpacity);
  node.active = false;
  return graphics;
}

function show(graphics: Graphics, hold: number, fade: number): void {
  const opacity = graphics.node.getComponent(UIOpacity);
  Tween.stopAllByTarget(opacity);
  opacity.opacity = 255;
  graphics.node.active = true;
  tween(opacity).delay(hold).to(fade, { opacity: 0 })
    .call(() => { graphics.node.active = false; }).start();
}

export class BattleAccents {
  private readonly trail: Graphics;
  private readonly whorl: Graphics;
  private readonly shieldLink: Graphics;

  constructor(parent: Node) {
    this.trail = layer(parent, "AttackTrail");
    this.whorl = layer(parent, "WhorlContact");
    this.shieldLink = layer(parent, "ShieldLink");
  }

  showAttack([x, y]: Point, [tx, ty]: Point, slot: TacticalSlot, player: boolean, duration: number): void {
    const g = this.trail;
    const opacity = g.node.getComponent(UIOpacity);
    Tween.stopAllByTarget(opacity);
    g.clear();
    g.node.active = true;
    opacity.opacity = 255;
    const rear = slot.row === "back";
    const bend = (slot.index - 1) * (rear ? 72 : 48);
    const lift = rear ? 85 : slot.index === 1 ? 12 : 32;
    const point = (t: number): Point => {
      const arc = 4 * t * (1 - t);
      return [x + (tx - x) * t + bend * arc, y + (ty - y) * t + lift * arc];
    };
    const tint = player ? new Color(255, 175, 52, 155) : new Color(205, 99, 65, 160);
    const flight = Math.min(duration, .19);
    tween(opacity).delay(duration - flight).to(flight, { opacity: 254 }, {
      onUpdate: (_, ratio) => {
        g.clear();
        const head = .09 + .91 * ratio;
        const tail = Math.max(.09, head - .55);
        for (const width of [8, 3]) {
          g.strokeColor = width === 8 ? tint : new Color(255, 249, 214);
          g.lineWidth = width;
          g.moveTo(...point(tail));
          for (let i = 1; i <= 14; i++) g.lineTo(...point(tail + (head - tail) * i / 14));
          g.stroke();
        }
        g.fillColor = new Color(255, 251, 223);
        g.circle(...point(head), 5);
        g.fill();
      },
    }).to(.11, { opacity: 0 }).call(() => { g.node.active = false; }).start();
  }

  showWhorl([x, y]: Point, scale: number): void {
    const graphics = this.whorl;
    graphics.clear();
    graphics.lineWidth = 6 * scale;
    graphics.strokeColor = new Color(197, 99, 42);
    const segments = 32;
    for (let index = 0; index <= segments; index++) {
      const progress = index / segments;
      const angle = 0.25 + progress * 9.2;
      const radius = (48 - 42 * progress) * scale;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index === 0) graphics.moveTo(px, py);
      else graphics.lineTo(px, py);
    }
    graphics.stroke();
    graphics.fillColor = new Color(255, 233, 169);
    graphics.circle(x, y, 5 * scale);
    graphics.fill();
    show(graphics, 0.09, 0.17);
  }

  thread([x, y]: Point, [tx, ty]: Point, lead: number): void {
    const g = this.shieldLink;
    const opacity = g.node.getComponent(UIOpacity);
    Tween.stopAllByTarget(opacity);
    g.clear();
    g.node.active = true;
    opacity.opacity = 0;
    tween(opacity).delay(lead + .20).to(.36, { opacity: 255 }, {
      onUpdate: (_, t) => {
        const dx = tx - x;
        const dy = ty - y;
        const head = .32 + .59 * t;
        const point = (u: number): Point => [x + dx * u, y - 22 + dy * u + 90 * u * (1 - u)];
        g.clear();
        for (const width of [7, 4, 2]) {
          g.lineWidth = width;
          g.strokeColor = width === 7 ? new Color(197, 81, 39)
            : width === 4 ? new Color(255, 179, 64) : new Color(255, 245, 173);
          g.moveTo(...point(.29));
          for (let i = 1; i <= 16; i++) g.lineTo(...point(.29 + (head - .29) * i / 16));
          g.stroke();
        }
        g.fillColor = new Color(255, 247, 176);
        g.circle(...point(head), 6);
        g.fill();
      },
    }).delay(.26).to(.29, { opacity: 0 }).call(() => { g.node.active = false; }).start();
  }

  showShieldLink([fromX, fromY]: Point, [toX, toY]: Point): void {
    const graphics = this.shieldLink;
    graphics.clear();
    const dx = toX - fromX;
    const dy = toY - fromY;
    const point = (t: number): Point => [fromX + dx * t + 72 * t * (1 - t), fromY + dy * t];
    graphics.lineWidth = 4;
    graphics.strokeColor = new Color(54, 129, 153);
    graphics.moveTo(...point(0.14));
    for (const t of [0.28, 0.42, 0.56, 0.7, 0.84]) graphics.lineTo(...point(t));
    graphics.stroke();
    graphics.fillColor = new Color(192, 241, 237);
    for (const t of [0.32, 0.52, 0.72]) {
      const [x, y] = point(t);
      graphics.moveTo(x, y + 8);
      graphics.lineTo(x + 6, y);
      graphics.lineTo(x, y - 8);
      graphics.lineTo(x - 6, y);
      graphics.close();
    }
    graphics.fill();
    show(graphics, 0.13, 0.17);
  }

  reset(): void {
    for (const { node } of [this.trail, this.whorl, this.shieldLink]) {
      Tween.stopAllByTarget(node.getComponent(UIOpacity));
      node.active = false;
    }
  }
}
