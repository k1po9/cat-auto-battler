import { Button, Color, Node } from "cc";
import type { ChapterAvailability, ChapterDefinition } from "../../generated/core/contracts/index.js";
import type { GameAssets } from "../BattleAssets";
import { chapterTitle, synergyNames } from "./ChapterLabels";
import { button, clickTarget, image, INK, leftText, LIGHT, text } from "./Nodes";

function frame(root: Node, assets: GameAssets, title: string): void {
  image(root, "Background", assets.sprites.get("field/background"), 0, 0, 720, 1280);
  image(root, "Header", assets.sprites.get("ui/header"), 0, 556, 672, 86);
  text(root, "Heading", title, 0, 557, 34, LIGHT);
}

export function drawChapters(
  root: Node, assets: GameAssets, chapters: readonly ChapterAvailability[], select: (chapter: ChapterDefinition) => void,
): void {
  frame(root, assets, "章节选择");
  const definitions = assets.data.catalog.chapters;
  chapters.forEach(({ chapter, unlocked, cleared }, index) => {
    const y = 365 - index * 225;
    const card = image(root, `Chapter:${chapter.id}`, assets.sprites.get("ui/chapter/card"), 0, y, 636, 170).node;
    const theme = chapter.kind === "free" ? "free" : chapter.mainSynergyId;
    image(card, "ChapterBadge", assets.sprites.get(`ui/chapter/${theme}`), -244, 5, 84, 84);
    leftText(card, "ChapterTitle", chapterTitle(definitions, chapter), -176, 27, 408, 30, INK);
    leftText(card, "Availability", cleared ? "已通关 · 可重玩" : unlocked ? "可挑战" : "待解锁", -176, -32, 235, 22, INK);
    if (unlocked) {
      clickTarget(card, () => select(chapter));
      for (let fight = 0; fight < chapter.fightCount; fight++) {
        const marker = cleared ? "fightComplete" : fight === 0 ? "fightNext" : "fightPending";
        image(card, `Fight:${fight + 1}`, assets.sprites.get(`ui/chapter/${marker}`), 74 + fight * 43, -31, 30, 30);
      }
    } else {
      image(card, "Locked", assets.sprites.get("ui/icon/locked"), 244, -9, 52, 52);
    }
  });
}

export function drawFreeChapter(
  root: Node, assets: GameAssets, chapter: ChapterDefinition, available: readonly string[],
  enter: (ids: readonly string[]) => void, back: () => void,
): void {
  frame(root, assets, chapterTitle(assets.data.catalog.chapters, chapter));
  image(root, "SelectionPanel", assets.sprites.get("ui/chapter/selection"), 0, 30, 672, 600);
  text(root, "SelectionHeading", "选择 1～3 个羁绊", 0, 251, 36, INK);
  text(root, "SelectionHint", "所选羁绊影响本章招募概率", 0, 198, 23, INK);
  const selected = new Set<string>();
  const enterButton = button(root, assets, "EnterFreeChapter", "进入自由章", 0, -188, "primary", 330);
  enterButton.control.node.on(Button.EventType.CLICK, () => enter(Array.from(selected)));
  const backButton = button(root, assets, "BackToChapters", "返回章节选择", 0, -356, "secondary", 272);
  backButton.control.node.on(Button.EventType.CLICK, back);
  const tiles = Object.entries(synergyNames).map(([id, name], index) => {
    const x = index % 2 ? 152 : -152;
    const y = index < 2 ? 97 : -23;
    const tile = image(root, `Synergy:${id}`, assets.sprites.get("ui/chapter/synergyAvailable"), x, y, 270, 90);
    image(tile.node, "SynergyIcon", assets.sprites.get(`ui/icon/${id}`), -90, 0, 50, 50);
    const caption = text(tile.node, "SynergyName", name, -9, 0, 29, INK);
    const control = clickTarget(tile.node, () => {
      if (selected.has(id)) selected.delete(id);
      else if (selected.size < 3) selected.add(id);
      render();
    });
    return { id, tile, caption, control, available: available.includes(id) };
  });
  function render(): void {
    enterButton.control.interactable = selected.size > 0;
    for (const { id, tile, caption, control, available: allowed } of tiles) {
      const active = selected.has(id);
      const style = !allowed ? "synergyLocked" : active ? "synergySelected" : "synergyAvailable";
      tile.spriteFrame = assets.sprites.get(`ui/chapter/${style}`);
      caption.color = active ? LIGHT : allowed ? INK : new Color(109, 92, 70);
      control.interactable = allowed && (active || selected.size < 3);
    }
  }
  render();
}
