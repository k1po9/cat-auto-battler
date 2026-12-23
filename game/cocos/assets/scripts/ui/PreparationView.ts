import { BlockInputEvents, Button, Color, Graphics, Label, Node, UITransform } from "cc";
import type { ChapterFlow, FormationCommand, SynergyProgress, TacticalSlot, TurnBattleRecord } from "../../generated/core/contracts/index.js";
import type { GameAssets } from "../BattleAssets";
import { chapterTitle, synergyEffects, synergyNames } from "./ChapterLabels";
import { FormationView } from "./FormationView";
import { button, clickTarget, fitPortrait, image, INK, leftText, LIGHT, text, uiNode } from "./Nodes";
import { ShopPanel, type Replacement } from "./ShopPanel";

const slotNames = ["核心", "中左", "中右", "后左", "后中", "后右"];
const ACTIVE_SYNERGY = new Color(28, 102, 71);

const catRoles: Readonly<Record<string, string>> = {
  lihua: "近身突击，用一次蓄力扑击打出高伤害。",
  orange: "前排斗士，施放「橘力全开」强化自己的攻击。",
  american: "中近程输出，用「银纹卷风」重击射程内的单个敌人。",
  russian: "远程支援，削弱敌人的攻击，低血量时护住自己。",
  siamese: "中远程输出，临时伸长射程去够更远的敌人。",
  bengal: "突击手，开场先护住自己，再发动两段扑击。",
  sphynx: "后排护盾支援，会给生命比例最低的受伤队友套盾。",
  fold: "近身治疗，给受伤最重的队友回血。",
  british: "前排护卫，用肩撞重击近处的敌人。",
  siberian: "抗打的前排，用护盾帮自己扛住攻击。",
  tuxedo: "近身探路，放飞纸鸢时能攻击更远的敌人。",
  tortoiseshell: "近身拆甲，降低敌人的防御后再普攻。",
  calico: "追扑同一目标两次，首击击倒就收爪。",
  norwegian: "耐打的中近程输出，用重掌打出高伤害。",
};

function describeSkill(skill: GameAssets["data"]["skills"][number]): string {
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const duration = "rounds" in skill ? `，持续 ${skill.rounds} 回合` : "";
  switch (skill.kind) {
    case "damage": return `造成 ${skill.multipliers.map(percent).join(" + ")} 攻击力的伤害`;
    case "def-change": return `目标防御 −${percent(Math.abs(skill.percent))}${duration}，随后普攻`;
    case "atk-change": return `${skill.target === "self" ? "自身" : "目标"}攻击 ${skill.percent > 0 ? "+" : "−"}${percent(Math.abs(skill.percent))}${duration}`;
    case "range": return `自身射程 +${skill.bonus}${duration}`;
    case "shield": return `为${skill.target === "self" ? "自己" : "生命比例最低的受伤队友"}提供 ${skill.amount} 点护盾${duration}`;
    case "heal": return `治疗生命比例最低的受伤友军，回复其最大生命的 ${percent(skill.hpPercent)}`;
    case "opening-shield": return `开场获得自身最大生命 ${percent(skill.hpPercent)} 的护盾${duration}`;
    case "low-hp-shield": return `行动时生命 ≤ ${percent(skill.threshold)}，获得最大生命 ${percent(skill.hpPercent)} 的盾${duration}`;
  }
}

export class PreparationView {
  private readonly cats: Map<string, GameAssets["data"]["catalog"]["cats"][number]>;
  private readonly formation: FormationView;
  private readonly shop: ShopPanel;
  private readonly enemyPanel: Node;
  private readonly detail: Node;
  private readonly detailTitle: Label;
  private readonly detailStats: Label;
  private readonly synergyBar: Node;
  private readonly synergyTitle: Label;
  private readonly synergyRows = new Map<string, { status: Label; count: Label; effect: Label }>();
  private readonly message: Label;
  private readonly enemyButton: ReturnType<typeof button>;
  private readonly shopButton: ReturnType<typeof button>;
  private readonly battleButton: ReturnType<typeof button>;
  private mode: "shop" | "formation" | "enemy" = "shop";
  private recentCatId: string | null = null;
  private activeModal?: Node;
  private replacement: Replacement | null = null;
  private battleLoading = false;

  constructor(private readonly root: Node, private readonly assets: GameAssets, slots: readonly TacticalSlot[],
    private readonly flow: ChapterFlow<TurnBattleRecord>, startBattle: () => void,
    private readonly onRecruit: (id: string, replaced?: string) => void) {
    this.cats = new Map(assets.data.catalog.cats.map((cat) => [cat.id, cat]));
    const { run } = flow.preparation();
    const chapter = assets.data.catalog.chapters.find(({ id }) => id === run.chapterId);
    const enemy = flow.previewEnemies();
    this.formation = new FormationView(root, assets, slots, enemy, (id) => this.showCat(id, false), (command) => {
      if (this.battleLoading) return;
      const answer = this.flow.place(command);
      if (answer.ok) {
        if (!answer.run.bench.includes(this.recentCatId)) this.recentCatId = null;
        this.message.string = "";
      }
      this.render();
    }, (command) => this.renderSynergies(command));

    image(root, "ChapterBar", assets.sprites.get("ui/header"), 0, 565, 672, 86);
    text(root, "Chapter", chapterTitle(assets.data.catalog.chapters, chapter), -192, 565, 27, LIGHT);
    text(root, "Fight", `第 ${run.fightIndex + 1} / ${chapter.fightCount} 场`, 238, 565, 22, LIGHT);
    image(root, "EncounterKind", assets.sprites.get(`ui/icon/${enemy.kind ?? "normal"}`), 111, 477, 37, 37);
    this.enemyButton = button(root, assets, "EnemyPreview", "查看敌方", 226, 478, "secondary", 205, 56);
    this.enemyButton.control.node.on(Button.EventType.CLICK, () => {
      this.setMode(this.mode === "enemy" ? "formation" : "enemy");
    });
    this.message = text(root, "PrepareMessage", "", -106, 477, 21, INK);
    this.message.enableOutline = true;
    this.message.outlineColor = LIGHT;
    this.message.outlineWidth = 3;
    const policies = run.selectedSynergyIds.map((id) => synergyNames[id]);
    const buffs = run.tempBuffs.map(({ id }) => assets.data.rewards.enhancements.find((item) => item.id === id)?.name);
    const status = [policies.length ? `选系 ${policies.join(" / ")}` : "", buffs.length ? `强化 ${buffs.join(" / ")}` : ""].filter(Boolean);
    if (status.length) {
      const bonuses = text(root, "ChapterBonuses", status.join("　·　"), 0, 429, 19, INK);
      bonuses.enableOutline = true;
      bonuses.outlineColor = LIGHT;
      bonuses.outlineWidth = 3;
    }

    this.detail = uiNode(root, "CatDetails", 0, -296);
    image(this.detail, "Paper", assets.sprites.get("ui/panel"), 0, 0, 672, 86);
    this.detailTitle = text(this.detail, "Name", "", 0, 16, 27, INK);
    this.detailStats = text(this.detail, "Stats", "", 0, -17, 22, INK);

    this.synergyBar = uiNode(root, "SynergyBar", 0, -133);
    image(this.synergyBar, "Paper", assets.sprites.get("ui/panel"), 0, 0, 672, 218);
    this.synergyTitle = leftText(this.synergyBar, "Heading", "羁绊", -302, 78, 604, 23, INK);
    Object.entries(synergyNames).forEach(([id, name], index) => {
      const cell = uiNode(this.synergyBar, `Synergy:${id}`, -154 + (index % 2) * 308, 35 - Math.floor(index / 2) * 80);
      cell.addComponent(UITransform).setContentSize(292, 80);
      image(cell, "Icon", assets.sprites.get(`ui/icon/${id}`), -124, 17, 26, 26);
      leftText(cell, "Name", name, -103, 17, 74, 22, INK);
      const status = leftText(cell, "Status", "", -26, 17, 151, 18, INK);
      const count = leftText(cell, "Count", "", -103, -5, 237, 20, INK);
      const effect = leftText(cell, "Effect", "", -103, -27, 237, 20, INK);
      this.synergyRows.set(id, { status, count, effect });
      clickTarget(cell, () => this.showSynergy(id));
    });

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
    this.battleButton.control.node.on(Button.EventType.CLICK, () => {
      if (!this.activeModal && !this.battleLoading && this.replacement === null) startBattle();
    });
    this.render();
  }

  showError(message: string): void {
    this.message.string = message;
  }

  setBattleLoading(loading: boolean): void {
    this.battleLoading = loading;
    this.formation.pauseForBattle(loading);
    this.formation.setInputEnabled(!loading && this.mode === "formation");
    this.battleButton.caption.string = loading ? "载入战斗动作…" : "开战";
    this.battleButton.caption.color = loading ? INK : LIGHT;
    this.battleButton.control.interactable = !loading && this.replacement === null && this.flow.preparation().canFight;
    if (loading) this.message.string = "";
  }

  private setMode(mode: PreparationView["mode"]): void {
    if (this.battleLoading) return;
    this.mode = mode;
    this.replacement = null;
    this.message.string = "";
    this.render();
  }

  private purchase(id: string, replace?: string): void {
    if (this.battleLoading) return;
    const firstPurchase = this.flow.preparation().run.purchaseCount === 0;
    const answer = this.flow.take(id, replace);
    if (answer.ok === true) {
      this.onRecruit(id, replace);
      this.replacement = null;
      if (firstPurchase && !replace) {
        this.mode = "formation";
        this.recentCatId = id;
      }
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

  private openModal(name: string, height: number): { modal: Node; close: () => void } {
    const modal = uiNode(this.root, name, 0, 0);
    this.activeModal = modal;
    modal.addComponent(UITransform).setContentSize(720, 1280);
    modal.addComponent(BlockInputEvents);
    const dim = modal.addComponent(Graphics);
    dim.fillColor = new Color(31, 23, 11, 135);
    dim.rect(-360, -640, 720, 1280);
    dim.fill();
    image(modal, "Paper", this.assets.sprites.get("ui/report"), 0, 0, 672, height);
    const close = () => {
      modal.active = false;
      modal.destroy();
      this.activeModal = undefined;
    };
    return { modal, close };
  }

  private showCat(id: string, recruit: boolean): void {
    if (this.activeModal || this.battleLoading) return;
    const cat = this.cats.get(id);
    const { assets } = this;
    const { modal, close } = this.openModal("CatDetailModal", 570);
    const portrait = assets.portraits.get(id);
    fitPortrait(image(modal, "Portrait", portrait, -230, 177, 0, 0), portrait, 112, 106);
    leftText(modal, "Name", cat.name, -157, 198, 440, 35, INK);
    const role = leftText(modal, "Role", catRoles[id] ?? "查看技能和羁绊，决定它在队伍里的位置。", -157, 149, 460, 22, INK);
    role.enableWrapText = true;
    role.node.getComponent(UITransform).setContentSize(460, 60);
    leftText(modal, "Skills", "技能", -275, 93, 550, 25, INK);
    assets.data.skills.filter((skill) => skill.id === cat.activeSkillId || skill.id === cat.passiveSkillId)
      .forEach((skill, index) => {
        const cooldown = "cooldownRounds" in skill ? `　冷却 ${skill.cooldownRounds} 回合` : "　被动";
        const line = leftText(modal, `Skill:${index}`, `${skill.name} · ${describeSkill(skill)}${cooldown}`, -275, 48 - index * 60, 550, 22, INK);
        line.enableWrapText = true;
        line.node.getComponent(UITransform).setContentSize(550, 56);
      });
    leftText(modal, "Synergies", `羁绊　${cat.tags.map((tag) => synergyNames[tag]).join(" / ")}`, -275, -62, 550, 25, INK);
    const { maxHp, atk, def, spd, range } = cat.stats;
    leftText(modal, "Stats", `基础属性　生命 ${maxHp}　攻击 ${atk}　防御 ${def}　速度 ${spd}　射程 ${range}`,
      -275, -110, 550, 23, INK);

    const back = button(modal, assets, "CloseCatDetail", recruit ? "返回比较" : "关闭", recruit ? -152 : 0, -205, "secondary", 220);
    back.control.node.on(Button.EventType.CLICK, close);
    if (!recruit) return;
    const { run, shop } = this.flow.preparation();
    const price = shop.purchasePrice;
    const confirm = button(modal, assets, "ConfirmRecruit", price === 0 ? "免费招募" : `招募 · ${price} 金币`,
      147, -205, "primary", 275);
    confirm.control.interactable = run.gold >= price;
    if (!confirm.control.interactable) text(modal, "PurchaseReason", "金币不足", 147, -251, 19, INK);
    confirm.control.node.on(Button.EventType.CLICK, () => {
      close();
      this.purchase(id);
    });
  }

  private renderSynergies(command: FormationCommand | null = null): void {
    this.synergyTitle.string = command ? "羁绊 · 落位预览" : "羁绊";
    for (const item of this.flow.previewSynergies(command ?? undefined)) {
      const cell = this.synergyRows.get(item.synergyId);
      if (!cell) continue;
      const { count, tier, nextTier } = item;
      cell.status.string = tier ? `${tier} 档已激活` : "未激活";
      cell.status.color = tier ? ACTIVE_SYNERGY : INK;
      cell.count.string = nextTier ? `${count}/${nextTier} · 差 ${nextTier - count} 只` : `${count} 只 · 满档`;
      cell.effect.string = synergyEffects(item.synergyId, this.assets.data.rules.synergy, true)[(tier ?? 2) - 2];
      cell.effect.color = tier ? ACTIVE_SYNERGY : INK;
    }
  }

  private showSynergy(id: string): void {
    if (this.activeModal || this.battleLoading) return;
    const item: SynergyProgress = this.flow.previewSynergies().find(({ synergyId }) => synergyId === id);
    if (!item) return;
    const { assets } = this;
    const { modal, close } = this.openModal("SynergyDetails", 485);
    image(modal, "Icon", assets.sprites.get(`ui/icon/${id}`), -135, 158, 46, 46);
    text(modal, "Title", synergyNames[id], -53, 158, 34, INK);
    const next = item.nextTier ? ` · 还差 ${item.nextTier - item.count} 只${item.tier ? "升至 " + item.nextTier + " 档" : "激活"}` : " · 已达最高档";
    leftText(modal, "Progress", `已上阵 ${item.count} 只${next}`, -269, 96, 538, 25, INK);
    synergyEffects(id, assets.data.rules.synergy).forEach((effect, index) => {
      const tier = index + 2;
      const active = item.count >= tier;
      leftText(modal, `Tier:${tier}`, `${tier} 只 · ${effect}${active ? " · 已激活" : ""}`,
        -269, 42 - index * 50, 538, 23, active ? ACTIVE_SYNERGY : INK);
    });
    const back = button(modal, assets, "CloseSynergy", "关闭", 0, -165, "secondary", 220);
    back.control.node.on(Button.EventType.CLICK, close);
  }

  private render(): void {
    const state = this.flow.preparation();
    const ready = this.mode === "formation";
    this.formation.render(state.run, ready && !this.battleLoading, this.recentCatId);
    this.detail.active = ready;
    this.synergyBar.active = ready;
    this.enemyPanel.active = this.mode === "enemy";
    this.enemyButton.caption.string = this.enemyPanel.active ? "关闭预览" : "查看敌方";
    this.enemyButton.control.interactable = this.replacement === null;
    this.shop.root.active = this.mode === "shop";
    this.shopButton.caption.string = this.mode === "shop" ? "布阵" : "招募";
    this.shopButton.control.interactable = this.replacement === null;
    this.battleButton.control.interactable = !this.battleLoading && state.canFight && this.replacement === null;

    if (ready) {
      this.renderSynergies();
      this.detailTitle.string = "调整阵容";
      this.detailStats.string = state.canFight ? "点击看猫，拖动摆阵" : "请至少安排一只猫上场";
    }
    if (this.mode !== "shop") return;
    if (this.replacement) {
      const replacement = this.replacement;
      this.shop.renderReplacement(state.run, replacement,
        (id) => { replacement.selectedId = id; this.render(); },
        () => this.purchase(replacement.incomingId, replacement.selectedId),
        () => { this.replacement = null; this.render(); });
    } else {
      this.shop.render(state, (id) => this.showCat(id, true), () => {
        if (this.battleLoading) return;
        this.flow.refresh();
        this.message.string = "";
        this.render();
      });
    }
  }
}
