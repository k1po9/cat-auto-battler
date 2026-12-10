import type { ChapterDefinition } from "../../generated/core/contracts/index.js";

export const synergyNames: Readonly<Record<string, string>> = {
  hunt: "捕猎", explore: "探索", guard: "警戒", affinity: "亲和",
};

const CHAPTER_NUMERALS = ["一", "二", "三", "四"];

export function chapterOrdinal(chapters: readonly ChapterDefinition[], id: string): string {
  const index = chapters.findIndex((chapter) => chapter.id === id);
  return `第${CHAPTER_NUMERALS[index] ?? index + 1}章`;
}

export function chapterTitle(chapters: readonly ChapterDefinition[], chapter: ChapterDefinition): string {
  const theme = chapter.kind === "free" ? "自由章" : synergyNames[chapter.mainSynergyId];
  return `${chapterOrdinal(chapters, chapter.id)} · ${theme}`;
}
