# 代理任务：enemy

只能创建或修改 `scripts/core/enemy/**` 和 `tests/enemy.test.ts`。

禁止修改 contracts 和 data json。用 `node:fs` 读取已有的 `enemies.json`。找不到场次时返回 `null`，不要就近借用另一场，也不要生成敌人。

导出：

- `createFixedEnemySource(setups: readonly EnemySetup[]): EnemySource`
- `readDemoEnemies(): EnemySource`
- `readFormalEnemies(): EnemySource`

把下面的测试原样写入 `tests/enemy.test.ts`。在 `game/` 运行：

```bash
node --experimental-strip-types --test tests/enemy.test.ts
```

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_CHAPTER_ID, DEMO_ENEMY_ID } from "../scripts/core/contracts/index.ts";
import { createFixedEnemySource, readDemoEnemies, readFormalEnemies } from "../scripts/core/enemy/index.ts";

test("fixed source returns only an exact fight", () => {
  const source = createFixedEnemySource([
    {
      chapterId: "demo-theme-1",
      fightIndex: 0,
      units: [{ id: "demo-enemy", slot: { row: "back", index: 0 }, side: "enemy" }],
    },
  ]);
  assert.equal(source.get("demo-theme-1", 1), null);
  assert.equal(source.get("other", 0), null);
  assert.equal(source.get("demo-theme-1", 0)?.units[0]?.id, "demo-enemy");
});

test("demo enemies are placeholders and formal enemies are unassigned", () => {
  const demo = readDemoEnemies();
  assert.equal(demo.get(DEMO_CHAPTER_ID, 0)?.units[0]?.id, DEMO_ENEMY_ID);
  assert.equal(demo.get(DEMO_CHAPTER_ID, 1)?.units.length, 1);
  assert.equal(demo.get(DEMO_CHAPTER_ID, 2), null);
  assert.equal(readFormalEnemies().get(DEMO_CHAPTER_ID, 0), null);
});
```
