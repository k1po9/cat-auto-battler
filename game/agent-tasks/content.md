# 代理任务：content

只能创建或修改 `scripts/core/content/**` 和 `tests/content.test.ts`。

禁止修改 contracts、data json、其他模块、flow 和 bootstrap。用 `node:fs` 的 `readFileSync` 与 `JSON.parse` 读取 json，路径相对 `import.meta.url`。不要 import 其他玩法模块。

导出：

- `createCatalog(data: CatalogFile): ContentCatalog`
- `readDemoCatalog(): ContentCatalog`
- `readFormalCatalog(): ContentCatalog`

`createCatalog` 校验失败时抛出 `Error`，并设置 `error.name`：

- 猫 id 重复：`DuplicateCatId`
- 章节 id 重复：`DuplicateChapterId`
- 主题章节缺少主羁绊或辅助羁绊，空字符串也算缺少：`ThemeSynergyMissing`
- 章节引用了目录里没有的猫：`UnknownCatId`
- `fightCount` 不是正整数：`InvalidFightCount`
- 猫缺少名字、标签数组或任意一张图路径：`InvalidCat`

`readDemoCatalog` 在上述校验之后，还要核对 `DEMO_CAT_IDS`、`DEMO_CHAPTER_ID`、`DEMO_MAIN_SYNERGY_ID`、`DEMO_AUX_SYNERGY_ID` 和 `DEMO_FIGHT_COUNT`。不一致时 `error.name` 为 `DemoCatalogMismatch`。

把下面的测试原样写入 `tests/content.test.ts`，不要改断言。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/content.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import {
  DEMO_AUX_SYNERGY_ID,
  DEMO_CAT_IDS,
  DEMO_CHAPTER_ID,
  DEMO_FIGHT_COUNT,
  DEMO_MAIN_SYNERGY_ID,
} from "../scripts/core/contracts/index.ts";
import { createCatalog, readDemoCatalog, readFormalCatalog } from "../scripts/core/content/index.ts";
import type { CatalogFile } from "../scripts/core/contracts/index.ts";

const cat = {
  id: "demo-cat-a",
  name: "占位甲",
  tags: ["outline-round"],
  portraitPath: "art/cats/demo-cat-a/portrait.png",
  boardPath: "art/cats/demo-cat-a/board.png",
  iconPath: "art/cats/demo-cat-a/icon.png",
};

function file(overrides: Partial<CatalogFile> = {}): CatalogFile {
  return {
    cats: [cat],
    chapters: [
      {
        id: "demo-theme-1",
        kind: "theme",
        mainSynergyId: "demo-main",
        auxiliarySynergyId: "demo-aux",
        catIds: ["demo-cat-a"],
        fightCount: 2,
      },
    ],
    ...overrides,
  };
}

test("demo file matches the frozen placeholder ids", () => {
  const catalog = readDemoCatalog();
  assert.deepEqual(catalog.cats.map((entry) => entry.id), [...DEMO_CAT_IDS]);
  assert.deepEqual(catalog.cats.map((entry) => entry.tags[0]), ["outline-round", "outline-long", "outline-tall"]);
  const chapter = catalog.getChapter(DEMO_CHAPTER_ID);
  assert.equal(chapter?.kind, "theme");
  if (chapter?.kind !== "theme") return;
  assert.equal(chapter.mainSynergyId, DEMO_MAIN_SYNERGY_ID);
  assert.equal(chapter.auxiliarySynergyId, DEMO_AUX_SYNERGY_ID);
  assert.equal(chapter.fightCount, DEMO_FIGHT_COUNT);
  assert.deepEqual(chapter.catIds, [...DEMO_CAT_IDS]);
});

test("formal catalog stays empty until the roster is chosen", () => {
  const catalog = readFormalCatalog();
  assert.deepEqual(catalog.cats, []);
  assert.deepEqual(catalog.chapters, []);
});

test("catalog rejects broken identity data", () => {
  assert.equal(thrown(file({ cats: [cat, cat] })), "DuplicateCatId");
  const chapter = file().chapters[0];
  assert.ok(chapter);
  assert.equal(thrown(file({ chapters: [chapter, chapter] })), "DuplicateChapterId");
  assert.equal(thrown(file({
    chapters: [{
      id: "demo-theme-1",
      kind: "theme",
      mainSynergyId: "",
      auxiliarySynergyId: "demo-aux",
      catIds: ["demo-cat-a"],
      fightCount: 2,
    }],
  })), "ThemeSynergyMissing");
  assert.equal(thrown(file({
    chapters: [{
      id: "demo-theme-1",
      kind: "theme",
      mainSynergyId: "demo-main",
      auxiliarySynergyId: "demo-aux",
      catIds: ["missing"],
      fightCount: 2,
    }],
  })), "UnknownCatId");
  assert.equal(thrown(file({
    chapters: [{
      id: "demo-theme-1",
      kind: "theme",
      mainSynergyId: "demo-main",
      auxiliarySynergyId: "demo-aux",
      catIds: ["demo-cat-a"],
      fightCount: 0,
    }],
  })), "InvalidFightCount");
  assert.equal(thrown(file({ cats: [{ ...cat, iconPath: "" }] })), "InvalidCat");
});

function thrown(data: CatalogFile): string {
  try {
    createCatalog(data);
  } catch (error) {
    return error instanceof Error ? error.name : "";
  }
  return "";
}
```
