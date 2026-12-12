import type { ChapterDefinition } from "../../generated/core/contracts/index.js";
import type { BattleRules } from "../../generated/core/contracts/battle.js";

export const synergyNames: Readonly<Record<string, string>> = {
  hunt: "捕猎", explore: "探索", guard: "警戒", affinity: "亲和",
};

export function synergyEffects(id: string, rules: BattleRules["synergy"], compact = false): readonly string[] {
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  switch (id) {
    case "hunt": return [
      `成员攻击 +${percent(rules.hunt.atkPercent)}`,
      compact ? "标记敌人并增伤" : `首次有效攻击标记敌人，其他成员对其伤害 +${percent(rules.hunt.markDamage)}`,
      compact ? "标记随击倒转移" : "标记目标退场后，标记转给剩余敌人中生命比例最低者",
    ];
    case "explore": return [
      `成员速度 +${rules.explore.speed}`,
      compact ? `成员射程 +${rules.explore.range}` : `成员有效射程 +${rules.explore.range}，最高 3`,
      compact ? "普攻优先打后排" : "成员普攻优先攻击够得到的最后排敌人",
    ];
    case "guard": return [
      `成员防御 +${rules.guard.defense}`,
      compact ? "首次受击获得护盾" : `每名成员首次受击前获得相当于最大生命 ${percent(rules.guard.firstHitShield)} 的护盾`,
      compact ? "核心保护其他友军" : `前排核心存活时，其余友军受到的伤害减少 ${percent(rules.guard.coreReduction)}`,
    ];
    case "affinity": return [
      `成员最大生命 +${percent(rules.affinity.hpPercent)}`,
      compact ? "回合末治疗友军" : `每回合末为生命比例最低的友军回复其最大生命的 ${percent(rules.affinity.healPercent)}`,
      compact ? "治疗时附加护盾" : `为该友军附加实际治疗量 ${percent(rules.affinity.shieldFromHeal)} 的护盾`,
    ];
    default: return [];
  }
}

const CHAPTER_NUMERALS = ["一", "二", "三", "四"];

export function chapterOrdinal(chapters: readonly ChapterDefinition[], id: string): string {
  const index = chapters.findIndex((chapter) => chapter.id === id);
  return `第${CHAPTER_NUMERALS[index] ?? index + 1}章`;
}

export function chapterTitle(chapters: readonly ChapterDefinition[], chapter: ChapterDefinition): string {
  const theme = chapter.kind === "free" ? "自由章" : synergyNames[chapter.mainSynergyId];
  return `${chapterOrdinal(chapters, chapter.id)} · ${theme}`;
}
