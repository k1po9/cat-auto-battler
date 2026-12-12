import { BlockInputEvents, Button, Color, Graphics, Label, Node, UITransform } from "cc";
import type { FightResult } from "../../generated/core/contracts/index.js";
import type { SkillHighlight } from "../../generated/replay/index.js";
import type { GameAssets } from "../BattleAssets";
import { battleNumber } from "../replay/UnitView";
import { chapterOrdinal } from "./ChapterLabels";
import { enhancementText } from "./EnhancementText";
import { BATTLE_BUTTON_HIT_HEIGHT, button, clickTarget, fitPortrait, image, INK, leftText, LIGHT, text, uiNode } from "./Nodes";

interface ResultActions {
  choose(id: string): void;
  next(): void;
  retry(): void;
  chapters(): void;
  replay(): void;
  report(): void;
}

function highlightText({ actorName, targetName, skillName, kind, amount }: SkillHighlight): string {
  const value = amount === undefined ? "" : battleNumber(amount);
  switch (kind) {
    case "absorb": return `${actorName}替${targetName}共挡下 ${value} 点伤害`;
    case "shield": return `${actorName}为${targetName}提供了 ${value} 点护盾`;
    case "heal": return `${actorName}为${targetName}回复了 ${value} 点生命`;
    case "damage": return `${actorName}用「${skillName}」对${targetName}造成 ${value} 点伤害`;
    case "cast": return `${actorName}发动了「${skillName}」`;
  }
}

export function drawResult(root: Node, assets: GameAssets, result: FightResult, actions: ResultActions, highlight?: SkillHighlight): void {
  root.addComponent(UITransform).setContentSize(720, 1280);
  root.addComponent(BlockInputEvents);
  const dim = root.addComponent(Graphics);
  dim.fillColor = new Color(31, 23, 11, 95);
  dim.rect(-360, -640, 720, 1280);
  dim.fill();

  const panel = uiNode(root, "ResultPanel", 0, 13);
  image(panel, "Paper", assets.sprites.get("ui/report"), 0, 0, 672, 720);
  const cleared = result.outcome.chapterCleared;
  const won = result.record.winner === "player";
  const chapters = assets.data.catalog.chapters;
  const ordinal = chapterOrdinal(chapters, result.chapterId);
  const title = cleared ? `${ordinal}通关` : won ? "战斗胜利" : result.record.winner === "draw" ? "战斗平局" : "挑战失败";
  const banner = cleared ? "clear" : won ? "victory" : "defeat";
  image(panel, "ResultBanner", assets.sprites.get(`ui/result/${banner}`), 0, 265, 604, 92);
  text(panel, "ResultTitle", title, 0, 268, 39, LIGHT);
  if (highlight) {
    const line = leftText(panel, "BattleHighlight", highlightText(highlight), -290, 206, 580, 25, INK);
    line.horizontalAlign = Label.HorizontalAlign.CENTER;
  }

  function action(name: string, label: string, x: number, y: number, run: () => void, primary = false, width = 212, hitHeight = 53): void {
    const control = button(panel, assets, name, label, x, y, primary ? "primary" : "secondary", width, 53, hitHeight).control;
    control.node.on(Button.EventType.CLICK, run);
  }

  if (cleared) {
    const next = chapters[chapters.findIndex(({ id }) => id === result.chapterId) + 1];
    image(panel, "ClearedIcon", assets.sprites.get("ui/icon/cleared"), 0, 153, 76, 76);
    text(panel, "NextChapter", next ? `${chapterOrdinal(chapters, next.id)} 已开放` : "四章已通关", 0, 83, 26, INK);
    if (result.newlyUnlockedCatIds.length) {
      text(panel, "UnlockedCount", `永久解锁 ${result.newlyUnlockedCatIds.length} 只猫咪`, 0, 30, 23, INK);
      result.newlyUnlockedCatIds.forEach((id, index) => {
        const column = index % 4;
        const x = (column - (Math.min(result.newlyUnlockedCatIds.length, 4) - 1) / 2) * 143;
        const y = -17 - Math.floor(index / 4) * 99;
        const portrait = assets.portraits.get(id);
        fitPortrait(image(panel, `UnlockedCat:${id}`, portrait, x, y, 0, 0), portrait, 64, 64);
        const cat = assets.data.catalog.cats.find((item) => item.id === id);
        text(panel, `UnlockedName:${id}`, cat.name, x, y - 43, 18, INK);
      });
    }
    action("BackToChapters", "返回章节选择", 0, -230, actions.chapters, true, 328);
  } else if (won) {
    image(panel, "GoldIcon", assets.sprites.get("ui/icon/gold"), -272, 173, 40, 40);
    leftText(panel, "GoldAward", `金币 +${result.goldAwarded}`, -239, 172, 230, 29, INK);
    if (result.enhancementChoices.length === 0) {
      action("NextFight", "进入下一场", 0, -40, actions.next, true, 328);
    } else {
      text(panel, "ChooseTitle", "选择一项强化", 199, 174, 24, INK);
      result.enhancementChoices.forEach((offer, index) => {
        const card = image(panel, `Enhancement:${offer.id}`, assets.sprites.get("ui/result/reward"), 0, 72 - index * 125, 606, 103).node;
        const icon = offer.category === "synergy" ? offer.tag : offer.category === "position" ? "guard" : "affinity";
        image(card, "EnhancementIcon", assets.sprites.get(`ui/icon/${icon}`), -253, 1, 52, 52);
        leftText(card, "EnhancementName", offer.name, -198, 20, 470, 29, INK);
        leftText(card, "EnhancementDescription", enhancementText(offer.id, assets.data.rules.enhancements), -198, -20, 470, 21, INK);
        clickTarget(card, () => actions.choose(offer.id));
      });
    }
  } else {
    image(panel, "DefeatIcon", assets.sprites.get("ui/icon/guard"), 0, 120, 96, 96);
    text(panel, "RetryHint", "重试将从本章第 1 场开始", 0, 16, 29, INK);
    action("RetryChapter", "重新挑战", 0, -115, actions.retry, true, 330);
    action("BackToChapters", "返回章节选择", 0, -198, actions.chapters, false, 278);
  }
  action("ReplayFight", "重播", -125, -306, actions.replay, false, 212, BATTLE_BUTTON_HIT_HEIGHT);
  action("ShowReport", "战报", 125, -306, actions.report, false, 212, BATTLE_BUTTON_HIT_HEIGHT);
}
