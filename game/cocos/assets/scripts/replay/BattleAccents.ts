import { Color, Graphics, Node, tween, Tween, UIOpacity } from "cc";
import { uiNode } from "../ui/Nodes";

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
  private readonly whorl: Graphics;
  private readonly shieldLink: Graphics;

  constructor(parent: Node) {
    this.whorl = layer(parent, "WhorlContact");
    this.shieldLink = layer(parent, "ShieldLink");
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
    for (const { node } of [this.whorl, this.shieldLink]) {
      Tween.stopAllByTarget(node.getComponent(UIOpacity));
      node.active = false;
    }
  }
}
