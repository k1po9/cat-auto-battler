import { BlockInputEvents, Button, Label, Node, UITransform } from "cc";
import type { ChapterFlow, FormationSlot, TacticalSlot, TurnBattleRecord } from "../../generated/core/contracts/index.js";
import type { GameAssets } from "../BattleAssets";
import { chapterTitle, synergyNames } from "./ChapterLabels";
import { FormationView } from "./FormationView";
import { button, fitPortrait, image, INK, LIGHT, text, uiNode } from "./Nodes";
import { ShopPanel, type Replacement } from "./ShopPanel";

const slotNames = ["核心", "中左", "中右", "后左", "后中", "后右"];

export class PreparationView {
  private readonly cats: Map<string, GameAssets["data"]["catalog"]["cats"][number]>;
  private readonly formation: FormationView;
  private readonly shop: ShopPanel;
  private readonly enemyPanel: Node;
  private readonly detail: Node;
  private readonly detailTitle: Label;
  private readonly detailStats: Label;
  private readonly message: Label;
  private readonly enemyButton: ReturnType<typeof button>;
  private readonly shopButton: ReturnType<typeof button>;
  private readonly battleButton: ReturnType<typeof button>;
  private mode: "shop" | "formation" | "enemy" = "shop";
  private selected: FormationSlot | null = null;
  private inspectedId: string | null = null;
  private replacement: Replacement | null = null;

  constructor(root: Node, assets: GameAssets, slots: readonly TacticalSlot[],
    private readonly flow: ChapterFlow<TurnBattleRecord>, startBattle: () => void) {
    this.cats = new Map(assets.data.catalog.cats.map((cat) => [cat.id, cat]));
    const { run } = flow.preparation();
    const chapter = assets.data.catalog.chapters.find(({ id }) => id === run.chapterId);
    const enemy = flow.previewEnemies();
    this.formation = new FormationView(root, assets, slots, enemy, (location) => this.selectSlot(location));

    image(root, "ChapterBar", assets.sprites.get("ui/header"), 0, 565, 672, 86);
    text(root, "Chapter", chapterTitle(assets.data.catalog.chapters, chapter), -192, 565, 27, LIGHT);
    text(root, "Fight", `第 ${run.fightIndex + 1} / ${chapter.fightCount} 场`, 238, 565, 22, LIGHT);
    image(root, "EncounterKind", assets.sprites.get(`ui/icon/${enemy.kind ?? "normal"}`), 111, 477, 37, 37);
    this.enemyButton = button(root, assets, "EnemyPreview", "查看敌方", 226, 478, "secondary", 205, 56);
    this.enemyButton.control.node.on(Button.EventType.CLICK, () => {
      this.setMode(this.mode === "enemy" ? "formation" : "enemy");
    });
    this.message = text(root, "PrepareMessage", "", -106, 477, 21, INK);
    const policies = run.selectedSynergyIds.map((id) => synergyNames[id]);
    const buffs = run.tempBuffs.map(({ id }) => assets.data.rewards.enhancements.find((item) => item.id === id)?.name);
    const status = [policies.length ? `选系 ${policies.join(" / ")}` : "", buffs.length ? `强化 ${buffs.join(" / ")}` : ""].filter(Boolean);
    if (status.length) text(root, "ChapterBonuses", status.join("　·　"), 0, 429, 19, INK);

    this.detail = uiNode(root, "CatDetails", 0, -218);
    image(this.detail, "Paper", assets.sprites.get("ui/panel"), 0, 0, 672, 153);
    this.detailTitle = text(this.detail, "Name", "", 0, 22, 28, INK);
    this.detailStats = text(this.detail, "Stats", "", 0, -24, 22, INK);

    this.enemyPanel = uiNode(root, "EnemyDetails", 0, 81);
    const panelHeight = Math.max(322, enemy.units.length * 102 + 100);
    this.enemyPanel.addComponent(UITransform).setContentSize(672, panelHeight);
    this.enemyPanel.addComponent(BlockInputEvents);
    image(this.enemyPanel, "Paper", assets.sprites.get("ui/report"), 0, 0, 672, panelHeight);
    text(this.enemyPanel, "Title", "敌方阵容", 0, panelHeight / 2 - 49, 32, INK);
    enemy.units.forEach((unit, index) => {
      const definition = assets.data.enemies.archetypes.find(({ id }) => id === unit.id);
      const slot = slots.find((cell) => cell.row === unit.slot.row && cell.index === unit.slot.index);
      const y = panelHeight / 2 - 120 - index * 102;
      const portrait = assets.portraits.get(unit.id);
      fitPortrait(image(this.enemyPanel, `EnemyPortrait:${index}`, portrait, -221, y - 7, 0, 0), portrait, 105, 110);
      text(this.enemyPanel, `EnemyName:${index}`, `${definition.name} · ${slotNames[slot.id]} · ${definition.role}`, 64, y + 22, 24, INK);
      const { maxHp, atk, def, range } = unit.stats ?? definition.stats;
      text(this.enemyPanel, `EnemyStats:${index}`, `生命 ${maxHp}　攻击 ${atk}　防御 ${def}　射程 ${range}`, 64, y - 16, 20, INK);
      const skill = assets.data.skills.find(({ id }) => id === (definition.activeSkillId ?? definition.passiveSkillId));
      const method = skill?.name ?? (definition.basicTargeting === "back-first" ? "优先攻击后排" : "普攻");
      text(this.enemyPanel, `EnemySkill:${index}`, method, 64, y - 47, 20, INK);
    });

    this.shop = new ShopPanel(root, assets, this.cats);
    this.shopButton = button(root, assets, "ShopToggle", "布阵", -202, -557, "secondary", 270, 60);
    this.shopButton.control.node.on(Button.EventType.CLICK, () => {
      this.setMode(this.mode === "shop" ? "formation" : "shop");
    });
    this.battleButton = button(root, assets, "StartFight", "开战", 142, -557, "primary", 380, 60);
    this.battleButton.control.node.on(Button.EventType.CLICK, startBattle);
    this.render();
  }

  showError(message: string): void {
    this.message.string = message;
  }

  private setMode(mode: PreparationView["mode"]): void {
    this.mode = mode;
    this.replacement = null;
    this.selected = null;
    this.message.string = "";
    this.render();
  }

  private selectSlot(location: FormationSlot): void {
    if (this.replacement) return;
    const { run } = this.flow.preparation();
    const catId = run[location.zone][location.slotId];
    this.mode = "formation";
    this.message.string = "";
    if (this.selected) {
      const from = this.selected;
      this.selected = null;
      if (from.zone !== location.zone || from.slotId !== location.slotId) {
        this.flow.place({ from, to: location });
      }
    } else if (catId) {
      this.selected = location;
      this.inspectedId = catId;
    }
    this.render();
  }

  private purchase(id: string, replace?: string): void {
    const answer = this.flow.take(id, replace);
    if (answer.ok === true) {
      this.replacement = null;
      this.inspectedId = null;
      this.message.string = replace ? "替换完成" : "招募成功";
    } else if (answer.reason === "replacement-required") {
      this.replacement = { incomingId: id, selectedId: null };
    } else if (answer.reason === "bench-full") {
      this.mode = "formation";
      this.message.string = "候补席已满，请先移一只猫上场";
    } else if (answer.reason === "insufficient-gold") {
      this.message.string = "金币不足";
    }
    this.render();
  }

  private render(): void {
    const state = this.flow.preparation();
    const ready = this.mode === "formation";
    this.formation.render(state.run, this.selected, ready);
    this.detail.active = ready;
    this.enemyPanel.active = this.mode === "enemy";
    this.enemyButton.caption.string = this.enemyPanel.active ? "关闭预览" : "查看敌方";
    this.enemyButton.control.interactable = this.replacement === null;
    this.shop.root.active = this.mode === "shop";
    this.shopButton.caption.string = this.mode === "shop" ? "布阵" : "招募";
    this.shopButton.control.interactable = this.replacement === null;
    this.battleButton.control.interactable = state.canFight && this.replacement === null;

    if (ready) {
      const cat = this.inspectedId ? this.cats.get(this.inspectedId) : undefined;
      this.detailTitle.string = cat?.name ?? "调整阵容";
      if (cat) {
        const { maxHp, atk, range } = cat.stats;
        this.detailStats.string = `${cat.tags.map((tag) => synergyNames[tag]).join(" · ")}　生命 ${maxHp}　攻击 ${atk}　射程 ${range}`;
      } else {
        this.detailStats.string = state.canFight ? "点选猫咪，再点空位或另一只猫" : "请至少安排一只猫上场";
      }
    }
    if (this.mode !== "shop") return;
    if (this.replacement) {
      const replacement = this.replacement;
      this.shop.renderReplacement(state.run, replacement,
        (id) => { replacement.selectedId = id; this.render(); },
        () => this.purchase(replacement.incomingId, replacement.selectedId),
        () => { this.replacement = null; this.render(); });
    } else {
      this.shop.render(state, (id) => this.purchase(id), () => {
        this.flow.refresh();
        this.message.string = "";
        this.render();
      });
    }
  }
}
