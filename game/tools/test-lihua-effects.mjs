import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startLocalServer } from "./serve-local.mjs";

const server = await startLocalServer(0);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(15000);
  const capture = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
  };
  const siamese = process.argv.includes("--siamese");
  const russian = process.argv.includes("--russian");
  const orange = process.argv.includes("--orange");
  const american = process.argv.includes("--american");
  for (const fixture of siamese ? ["siamese-v4", "siamese-six", "siamese-outside", "siamese-repeat"] : russian ? ["russian-v4", "courtyard", "russian-repeat"] : american ? ["american-v4", "courtyard"] : orange ? ["orange-v4", "courtyard"] : ["lihua-v4", "siamese-six"]) {
    await page.goto(`http://127.0.0.1:${server.address().port}/?battleTest=${fixture}`);
    await page.waitForFunction(() => {
      try {
        const cc = window.System.get(window.System.resolve("cc"));
        const combat = cc.director.getScene().getChildByName("Canvas").getChildByName("Combat");
        if (!combat) return false;
        window.part = name => combat.getChildByName(name);
        window.fx = name => window.part("Signature-" + name)?.getComponent(cc.Sprite);
        window.action = () => window.part("Action").getComponent(cc.Label).string;
        window.sun = () => window.part("player:0").getChildByName("OrangeSun")?.getComponent(cc.Sprite).enabled;
        return true;
      } catch { return false; }
    });
    if (siamese) {
      await page.evaluate(id => {
        const cc = window.System.get(window.System.resolve("cc"));
        window.catSprite = name => part(id).getChildByName(name)?.getComponent(cc.Sprite);
        window.eye = () => catSprite("RangeEye")?.enabled;
        window.pose = () => catSprite("Body").spriteFrame.name.split("-")[0];
        window.restored = () => pose() === "idle" && catSprite("Body").node.position.length() < .01;
        window.hp = () => part("enemy:0").getChildByName("HealthFill").getComponent(cc.Sprite).fillRange;
      }, fixture === "siamese-six" ? "player:4" : "player:0");
      await page.waitForFunction(() => action().includes("风铃探远") && fx("tag")?.enabled, null, { timeout: 45000 });
      await page.waitForTimeout(740);
      await capture(fixture + "-tag");
      await page.waitForFunction(() => fx("bell")?.enabled && !fx("tag").enabled && pose() === "listenBell");
      await page.waitForFunction(() => fx("rangeUp")?.enabled && pose() === "listenHold");
      await page.evaluate(() => { window.start = performance.now(); window.before = hp(); });
      await page.waitForTimeout(120);
      await capture(fixture + "-range");
      if (fixture === "siamese-outside") {
        await page.waitForFunction(() => eye() && pose() === "listenRest");
        await capture(fixture + "-rest");
        assert.ok(await page.evaluate(() => hp() === before && !fx("tap")));
      } else {
        await page.waitForFunction(() => pose() === "bellReach" && action().includes("普攻"));
        assert.ok(await page.evaluate(() => hp() === before));
        await page.waitForFunction(() => pose() === "bellSwipe" && eye() && fx("tap")?.enabled);
        console.log(fixture, "apply to contact ms", await page.evaluate(() => Math.round(performance.now() - start)));
        if (fixture !== "siamese-six") assert.ok(await page.evaluate(() => hp() < before));
        await capture(fixture + "-contact");
      }
      await page.waitForFunction(() => restored() && !fx("rangeUp").enabled);
      if (fixture === "siamese-repeat") {
        await page.waitForFunction(() => pose() === "windup");
        await page.waitForFunction(() => pose() === "swipe" && !fx("tap").enabled);
        await page.waitForFunction(() => !eye());
        await page.waitForFunction(() => action().includes("风铃探远") && fx("bell").enabled, null, {timeout:30000});
        assert.equal(await page.evaluate(() => fx("tag").enabled), false);
        await page.waitForFunction(() => fx("rangeUp").enabled);
      }
      await page.evaluate(() => part("SkipOrReport").emit("click"));
      await page.waitForFunction(() => !eye() && ["tag","rings","bell","extend","rangeUp","tap"].every(k => !fx(k)?.enabled));
      if (fixture === "siamese-v4") {
        await page.evaluate(() => part("SkipOrReport").emit("click"));
        await page.waitForFunction(() => {
          const cc = window.System.get(window.System.resolve("cc"));
          return part("BattleReport").getComponentsInChildren(cc.Label).some(l => l.string.includes("风铃探远"));
        });
        await capture("siamese-report");
        await page.evaluate(() => part("BattleReport").getChildByName("CloseReport").emit("click"));
        await page.evaluate(() => part("Play").emit("click"));
        await page.waitForFunction(() => fx("tag").enabled && !eye());
        await page.evaluate(() => part("SkipOrReport").emit("click"));
        await page.waitForFunction(() => !fx("tag").enabled);
      }
      console.log(fixture, "OK");
      continue;
    }
    if (russian) {
      await page.waitForFunction(() => action().includes("月瞳凝视") && fx("tag")?.enabled, null, { timeout: 45000 });
      await page.evaluate(() => {
        const cc = window.System.get(window.System.resolve("cc"));
        window.unitSprite = (id, name) => part(id)?.getChildByName(name)?.getComponent(cc.Sprite);
        window.down = () => [0, 1, 2].filter(i => unitSprite("enemy:" + i, "MoonDown")?.enabled);
        window.hp = () => unitSprite("enemy:0", "HealthFill").fillRange;
        window.before = hp();
        window.body = () => unitSprite("player:0", "Body");
        window.pose = () => body().spriteFrame.name.split("-")[0];
      });
      await page.waitForTimeout(720);
      await capture(fixture + "-moon");
      assert.ok(await page.evaluate(() => fx("tag").enabled && fx("tag").node.position.x < 0 && !down().length));
      await page.waitForFunction(() => fx("drop")?.enabled && fx("pond").enabled && !fx("tag").enabled);
      if (fixture !== "courtyard") assert.equal(await page.evaluate(() => pose()), "stare");
      await page.waitForFunction(() => fx("ripple")?.enabled && down().length === 1);
      await page.waitForTimeout(155);
      await capture(fixture + "-down");
      assert.ok(await page.evaluate(() => hp() === before && fx("weaken").enabled));
      await page.waitForFunction(() => action().includes("普攻") && down().length === 1);
      if (fixture !== "courtyard") {
        await page.waitForFunction(() => hp() < before);
        await page.waitForFunction(() => pose() === "swipe");
        await capture(fixture + "-attack");
        await page.waitForFunction(() => pose() === "idle" && body().node.position.length() < .01);
        await page.waitForFunction(() => !down().length);
      }
      if (fixture === "russian-repeat") {
        await page.waitForFunction(() => action().includes("月瞳凝视"));
        assert.ok(await page.evaluate(() => !fx("tag").enabled && fx("pond").enabled));
        await page.waitForFunction(() => down().length === 1);
      }
      await page.evaluate(() => part("SkipOrReport").emit("click"));
      await page.waitForFunction(() => !down().length && ["tag","pond","drop","ripple","weaken"].every(k => !fx(k).enabled));
      if (fixture === "russian-v4") {
        await page.evaluate(() => part("SkipOrReport").emit("click"));
        await page.waitForFunction(() => {
          const cc = window.System.get(window.System.resolve("cc"));
          return part("BattleReport").getComponentsInChildren(cc.Label)
            .some(label => label.node.activeInHierarchy && label.string.includes("月瞳凝视") && label.node.name !== "Chapter");
        });
        await capture("russian-report");
        await page.evaluate(() => part("BattleReport").getChildByName("CloseReport").emit("click"));
        await page.evaluate(() => part("Play").emit("click"));
        await page.waitForFunction(() => fx("tag").enabled);
        await page.evaluate(() => part("SkipOrReport").emit("click"));
        await page.waitForFunction(() => !fx("tag").enabled && !down().length);
      }
      console.log(fixture, "OK");
      continue;
    }
    if (american) {
      await page.waitForFunction(() => action().includes("银纹卷风") && fx("tag")?.enabled, null, { timeout: 45000 });
      await page.waitForTimeout(780);
      await capture(fixture + "-silver");
      assert.ok(await page.evaluate(() => fx("tag").enabled && !fx("whorl")?.enabled));
      await page.waitForFunction(() => fx("coilWind").enabled && !fx("tag").enabled);
      await page.waitForFunction(() => fx("sweep").enabled);
      await page.waitForFunction(() => fx("whorl")?.enabled);
      await page.waitForTimeout(125);
      await capture(fixture + "-whorl");
      assert.equal(await page.evaluate(() => part("WhorlContact").active), false);
      await page.evaluate(() => part("SkipOrReport").emit("click"));
      await page.waitForFunction(() => ["tag", "coilWind", "sweep", "whorl"].every(k => !fx(k).enabled));
      if (fixture === "american-v4") {
        await page.evaluate(() => part("Play").emit("click"));
        await page.waitForFunction(() => fx("tag").enabled);
        await page.evaluate(() => part("SkipOrReport").emit("click"));
        await page.waitForFunction(() => !fx("tag").enabled);
      }
      console.log(fixture, "OK");
      continue;
    }
    if (orange) {
      await page.waitForFunction(() => fx("tag")?.enabled && action().includes("橘力全开"), null, { timeout: 45000 });
      await page.waitForTimeout(640);
      await capture(fixture);
      assert.ok(await page.evaluate(() => fx("tag").enabled && !sun()));
      await page.waitForFunction(() => !fx("tag").enabled && fx("sunlight").enabled);
      await page.waitForTimeout(770);
      await capture(fixture + "-stretch");
      await page.waitForFunction(() => fx("boost")?.enabled && sun());
      await page.waitForTimeout(155);
      await capture(fixture + "-boost");
      await page.waitForFunction(() => action().includes("普攻") && sun());
      await page.evaluate(() => part("SkipOrReport").emit("click"));
      await page.waitForFunction(() => !sun() && !fx("boost").enabled && !fx("tag").enabled);
      if (fixture === "orange-v4") {
        await page.evaluate(() => part("Play").emit("click"));
        await page.waitForFunction(() => fx("tag").enabled && !sun());
      }
      console.log(fixture, "OK");
      continue;
    }
    await page.waitForFunction(() => fx("tag")?.enabled && action().includes("蹲好再扑") && !fx("charge")?.enabled);
    await page.waitForTimeout(640);
    await capture(fixture);
    assert.ok(await page.evaluate(() => fx("tag").enabled && fx("tag").node.position.x < 0));
    await page.evaluate(() => part("SkipOrReport").emit("click"));
    await page.waitForFunction(() => !fx("tag").enabled && !fx("charge").enabled);
    await page.evaluate(() => part("Play").emit("click"));
    await page.waitForFunction(() => fx("tag").enabled);
    await page.waitForFunction(() => !fx("tag").enabled && fx("charge").enabled);
    await page.waitForFunction(() => fx("hit")?.enabled);
    await page.waitForTimeout(180);
    await capture(fixture + "-hit");
    await page.waitForFunction(() => !fx("hit").enabled);
    console.log(fixture, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
