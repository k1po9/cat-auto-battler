import { BlockInputEvents, Button, Color, Graphics, Label, Mask, Node, ScrollBar, ScrollView, UITransform } from "cc";
import type { GameAssets } from "../BattleAssets";
import { BATTLE_BUTTON_HIT_HEIGHT, button, image, INK, text, uiNode } from "./Nodes";

const VIEW_WIDTH = 600;
const VIEW_HEIGHT = 754;
const BODY_SIZE = 32;

interface ReportSection {
  key: number | "final";
  title: string;
  entries: readonly string[];
}

export interface BattleReportData {
  outcome: string;
  summary: string;
  sections: readonly ReportSection[];
}

export class BattleReport {
  private readonly root: Node;
  private readonly outcome: Label;
  private readonly summary: Label;
  private readonly content: Node;
  private readonly scroll: ScrollView;
  private populated = false;

  constructor(parent: Node, assets: GameAssets, private readonly getData: () => BattleReportData) {
    this.root = uiNode(parent, "BattleReport", 0, 0);
    this.root.active = false;
    this.root.addComponent(UITransform).setContentSize(720, 1280);
    this.root.addComponent(BlockInputEvents);
    const dim = this.root.addComponent(Graphics);
    dim.fillColor = new Color(31, 23, 11, 120);
    dim.rect(-360, -640, 720, 1280);
    dim.fill();

    image(this.root, "ReportPanel", assets.sprites.get("ui/report"), 0, 0, 672, 1112);
    text(this.root, "ReportTitle", "战报", 0, 502, 44, INK);
    this.outcome = text(this.root, "Outcome", "", 0, 442, 37, new Color(36, 76, 59));
    this.summary = text(this.root, "Summary", "", 0, 393, BODY_SIZE, INK);

    const viewport = uiNode(this.root, "ReportScroll", -9, -24);
    viewport.addComponent(UITransform).setContentSize(VIEW_WIDTH, VIEW_HEIGHT);
    viewport.addComponent(Mask);
    this.content = uiNode(viewport, "Content", 0, VIEW_HEIGHT / 2);
    const contentSize = this.content.addComponent(UITransform);
    contentSize.setAnchorPoint(0.5, 1);
    contentSize.setContentSize(VIEW_WIDTH, VIEW_HEIGHT);
    this.scroll = viewport.addComponent(ScrollView);
    this.scroll.horizontal = false;
    this.scroll.elastic = false;
    this.scroll.content = this.content;

    const rail = uiNode(this.root, "ScrollTrack", 304, -24);
    rail.addComponent(UITransform).setContentSize(10, VIEW_HEIGHT);
    const railArt = rail.addComponent(Graphics);
    railArt.fillColor = new Color(185, 152, 100);
    railArt.roundRect(-3, -VIEW_HEIGHT / 2, 6, VIEW_HEIGHT, 3);
    railArt.fill();
    const scrollBar = rail.addComponent(ScrollBar);
    scrollBar.direction = ScrollBar.Direction.VERTICAL;
    scrollBar.handle = image(rail, "Thumb", assets.sprites.get("feedback/hpBase"), 0, 0, 10, 80);
    this.scroll.verticalScrollBar = scrollBar;

    button(this.root, assets, "CloseReport", "关闭战报", 0, -479, "primary", 224, 64, BATTLE_BUTTON_HIT_HEIGHT)
      .control.node.on(Button.EventType.CLICK, () => this.close());
  }

  open(): void {
    this.root.active = true;
    if (!this.populated) {
      this.populate(this.getData());
      this.populated = true;
    }
    this.scroll.stopAutoScroll();
    this.scroll.scrollToTop();
  }

  close(): void {
    this.scroll.stopAutoScroll();
    this.root.active = false;
  }

  private populate({ outcome, summary, sections }: BattleReportData): void {
    this.outcome.string = outcome;
    this.summary.string = summary;
    let y = -8;
    for (const { key, title, entries } of sections) {
      y -= this.row(`Round:${key}`, title, y, 35, new Color(36, 76, 59)) + 6;
      y -= this.row(`Entries:${key}`, entries.join("\n"), y, BODY_SIZE, INK) + 25;
    }
    this.content.getComponent(UITransform).height = Math.max(VIEW_HEIGHT, -y);
  }

  private row(name: string, value: string, y: number, size: number, color: Color): number {
    const label = text(this.content, name, value, 0, y, size, color);
    label.cacheMode = Label.CacheMode.CHAR;
    label.horizontalAlign = Label.HorizontalAlign.LEFT;
    label.verticalAlign = Label.VerticalAlign.TOP;
    label.overflow = Label.Overflow.RESIZE_HEIGHT;
    label.enableWrapText = true;
    label.lineHeight = size + 12;
    const box = label.node.getComponent(UITransform);
    box.setAnchorPoint(0.5, 1);
    box.setContentSize(VIEW_WIDTH - 22, size + 12);
    label.updateRenderData(true);
    return box.height;
  }
}
