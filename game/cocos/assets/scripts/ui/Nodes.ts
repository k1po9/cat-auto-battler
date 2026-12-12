import { Button, Color, Label, Node, Sprite, SpriteFrame, UITransform } from "cc";
import type { GameAssets } from "../BattleAssets";

export const LIGHT = new Color(255, 242, 207);
export const INK = new Color(65, 42, 25);
export const BATTLE_BUTTON_HIT_HEIGHT = 100;

export function uiNode(parent: Node, name: string, x: number, y: number): Node {
  const node = new Node(name);
  node.layer = parent.layer;
  parent.addChild(node);
  node.setPosition(x, y);
  return node;
}

export function image(parent: Node, name: string, frame: SpriteFrame, x: number, y: number, width: number, height: number): Sprite {
  const node = uiNode(parent, name, x, y);
  const sprite = node.addComponent(Sprite);
  sprite.sizeMode = Sprite.SizeMode.CUSTOM;
  sprite.spriteFrame = frame;
  node.getComponent(UITransform).setContentSize(width, height);
  return sprite;
}

export function text(parent: Node, name: string, value: string, x: number, y: number, size: number, color: Color): Label {
  const label = uiNode(parent, name, x, y).addComponent(Label);
  label.fontSize = size;
  label.lineHeight = size + 6;
  label.color = color;
  label.string = value;
  return label;
}

export function leftText(parent: Node, name: string, value: string, left: number, y: number, width: number, size: number, color: Color): Label {
  const label = text(parent, name, value, left + width / 2, y, size, color);
  label.horizontalAlign = Label.HorizontalAlign.LEFT;
  label.enableWrapText = false;
  label.overflow = Label.Overflow.SHRINK;
  label.node.getComponent(UITransform).setContentSize(width, size + 8);
  return label;
}

export function clickTarget(node: Node, click: () => void): Button {
  const control = node.addComponent(Button);
  control.transition = Button.Transition.NONE;
  node.on(Button.EventType.CLICK, click);
  return control;
}

export function button(parent: Node, assets: GameAssets, name: string, label: string, x: number, y: number,
  style: "primary" | "secondary", width = 208, height = 60, hitHeight = height) {
  const normal = assets.sprites.get(`ui/${style}/normal`);
  const hitArea = hitHeight > height ? uiNode(parent, name, x, y) : undefined;
  hitArea?.addComponent(UITransform).setContentSize(width, hitHeight);
  const face = hitArea ? image(hitArea, "Face", normal, 0, 0, width, height) : image(parent, name, normal, x, y, width, height);
  const node = hitArea ?? face.node;
  const control = node.addComponent(Button);
  control.target = face.node;
  control.transition = Button.Transition.SPRITE;
  control.normalSprite = normal;
  control.pressedSprite = assets.sprites.get(`ui/${style}/pressed`);
  control.disabledSprite = assets.sprites.get(`ui/${style}/disabled`);
  const caption = text(node, "Caption", label, 0, 0, 24, style === "primary" ? LIGHT : INK);
  return { control, caption };
}

export function fitPortrait(sprite: Sprite, frame: SpriteFrame, width: number, height: number): void {
  sprite.spriteFrame = frame;
  const original = frame.originalSize;
  const scale = Math.min(width / original.width, height / original.height);
  sprite.node.getComponent(UITransform).setContentSize(original.width * scale, original.height * scale);
}
