import { BlockInputEvents, Button, Node, UITransform } from "cc";
import type { FormalGameData } from "../../generated/core/bootstrap.js";
import type { PreparationState, RefreshFailure } from "../../generated/core/contracts/index.js";
import type { GameAssets } from "../BattleAssets";
import { button, clickTarget, fitPortrait, image, INK, text, uiNode } from "./Nodes";

type Cats = ReadonlyMap<string, FormalGameData["catalog"]["cats"][number]>;
export type Replacement = { incomingId: string; selectedId: string | null };

const refreshMessages: Record<RefreshFailure, string> = {
  "no-candidates": "当前没有可招募的猫",
  "no-new-candidates": "候选已覆盖当前可招募的猫",
  "insufficient-gold": "金币不足",
  "not-preparing": "战斗已开始",
};

export class ShopPanel {
  readonly root: Node;
  private readonly content: Node;
  private readonly gold;
  private readonly background;
  private readonly title;

  constructor(parent: Node, private readonly assets: GameAssets, private readonly cats: Cats) {
    this.root = uiNode(parent, "RecruitPanel", 0, -181);
    this.root.addComponent(UITransform).setContentSize(680, 430);
    this.root.addComponent(BlockInputEvents);
    this.background = image(this.root, "Paper", assets.sprites.get("ui/shop"), 0, 0, 680, 430);
    this.title = text(this.root, "RecruitTitle", "招募", -187, 169, 31, INK);
    image(this.root, "Coin", assets.sprites.get("ui/icon/gold"), 198, 168, 36, 36);
    this.gold = text(this.root, "Gold", "", 250, 168, 28, INK);
    this.content = uiNode(this.root, "Candidates", 0, 0);
  }

  render(state: PreparationState, inspect: (id: string) => void, refresh: () => void): void {
    const { run, shop } = state;
    const offer = run.shop.catIds;
    const affordable = run.gold >= shop.purchasePrice;
    this.reset(run.gold, offer.length ? "ui/shop" : "ui/shopStatus");
    if (offer.length) {
      this.title.string = offer.length === 3 ? "招募 · 三选一" : `招募 · ${offer.length} 名候选`;
      offer.forEach((id, index) => this.card(id, (index - (offer.length - 1) / 2) * 215, shop.purchasePrice, inspect));
    } else {
      const message = run.shop.status === "closed" ? "本组招募已完成" : "当前没有可招募的猫";
      text(this.content, "ShopStatus", message, 0, 0, 26, INK);
    }
    const refreshButton = button(this.content, this.assets, "Refresh", `刷新 · ${shop.refreshPrice} 金币`, 173, -172, "secondary", 242, 55);
    refreshButton.control.interactable = shop.refreshFailure === null;
    refreshButton.control.node.on(Button.EventType.CLICK, refresh);
    const notice = shop.refreshFailure ? refreshMessages[shop.refreshFailure] : offer.length && !affordable ? "金币不足以招募" : "";
    if (notice) text(this.content, "RefreshReason", notice, -154, -172, 18, INK);
  }

  renderReplacement(run: PreparationState["run"], replacement: Replacement,
    select: (id: string) => void, confirm: () => void, cancel: () => void): void {
    this.reset(run.gold, "ui/shopStatus");
    text(this.content, "ReplaceHint", `为${this.cats.get(replacement.incomingId).name}腾出一个位置`, 0, 116, 24, INK);
    const owned = [...run.board, ...run.bench];
    owned.forEach((id, index) => {
      if (id === null) return;
      const selected = id === replacement.selectedId;
      const face = image(this.content, `Replace:${id}`, this.assets.sprites.get(selected ? "field/selected" : "ui/bench"),
        -242 + (index % 5) * 121, 44 - Math.floor(index / 5) * 94, 96, 74);
      const portrait = image(face.node, "Portrait", this.assets.portraits.get(id), 0, 4, 0, 0);
      fitPortrait(portrait, this.assets.portraits.get(id), 82, 64);
      clickTarget(face.node, () => select(id));
    });
    const abandon = button(this.content, this.assets, "CancelReplacement", "放弃招募", -166, -165, "secondary", 232, 57);
    abandon.control.node.on(Button.EventType.CLICK, cancel);
    const apply = button(this.content, this.assets, "ConfirmReplacement", "确认替换", 166, -165, "primary", 236, 57);
    apply.control.interactable = replacement.selectedId !== null;
    apply.control.node.on(Button.EventType.CLICK, confirm);
  }

  private reset(gold: number, frame: "ui/shop" | "ui/shopStatus"): void {
    this.background.spriteFrame = this.assets.sprites.get(frame);
    this.title.string = "招募";
    this.gold.string = String(gold);
    for (const child of [...this.content.children]) {
      child.removeFromParent();
      child.destroy();
    }
  }

  private card(id: string, x: number, price: number, inspect: (id: string) => void): void {
    const cat = this.cats.get(id);
    const card = image(this.content, `Offer:${id}`, this.assets.sprites.get(`ui/card/${cat.rarity}`), x, -1, 196, 276);
    const picture = this.assets.portraits.get(id);
    fitPortrait(image(card.node, "Portrait", picture, 0, 50, 0, 0), picture, 146, 126);
    text(card.node, "CatName", cat.name, 0, -44, 23, INK);
    const icons = { hunt: "ui/icon/hunt", guard: "ui/icon/guard", explore: "ui/icon/explore", affinity: "ui/icon/affinity" } as const;
    cat.tags.forEach((tag, i) => image(card.node, `Tag:${tag}`, this.assets.sprites.get(icons[tag]), -68 + i * 29, -92, 24, 24));
    text(card.node, "Price", price === 0 ? "首购免费" : `${price} 金币`, 39, -92, 20, INK);
    clickTarget(card.node, () => inspect(id));
  }
}
