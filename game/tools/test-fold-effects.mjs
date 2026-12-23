import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startLocalServer } from "./serve-local.mjs";

const server = await startLocalServer(0);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
async function check(fixture, tier, replay = false) {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + fixture + "-" + name + ".png" });
  };
  try {
    const query = tier ? "&foldTier=" + tier : "";
    await page.goto("http://127.0.0.1:" + server.address().port + "/?battleTest=" + fixture + query);
    await page.waitForFunction(() => {
      try {
        const cc = window.System.get(window.System.resolve("cc"));
        const root = cc.director.getScene().getChildByName("Canvas").getChildByName("Combat");
        if (!root?.getChildByName("BengalSpirit")) return false;
        window.part = name => root.getChildByName(name);
        window.fx = k => (part("Signature-" + k) || part("BengalSpirit").getChildByName("Signature-" + k))?.getComponent(cc.Sprite);
        window.pose = () => part("player:1")?.getChildByName("Body").getComponent(cc.Sprite).spriteFrame.name.split("-")[0];
        window.labelOf = k => part(k).getComponent(cc.Label).string;
        window.skip = () => part("SkipOrReport").emit("click");
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("一枕春芽"));
        return true;
      } catch { return false; }
    });
    if (fixture === "fold-self") {
      await page.waitForFunction(() => labelOf("Action").includes("折耳猫") && labelOf("Action").includes("普攻"));
      assert.equal(await page.evaluate(() => !!fx("tag")), false);
      return;
    }
    if (fixture === "fold-rest") {
      await page.waitForFunction(() => pose() === "windup");
      assert.equal(await page.evaluate(() => !!fx("dew")), false);
    }
    await page.waitForFunction(() => fx("dew") && fx("tag")?.enabled);
    await page.waitForTimeout(670);
    if (!tier) await shot("tag");
    await page.waitForFunction(() => pose() === "approach" && fx("dew")?.enabled);
    const n = tier || 3;
    await page.waitForFunction(n => fx("gardenFront" + n)?.enabled && fx("gardenBack" + n)?.enabled, n);
    await page.waitForTimeout(220);
    const state = await page.evaluate(() => [pose(), labelOf("Action"), labelOf("Detail"), fx("tag").enabled]);
    // The joined clips reuse the original SpriteFrames and their source names.
    assert.equal(state[0], "cling");
    assert.match(state[1], /一枕春芽/);
    assert.match(state[2], /\+.* HP/);
    assert.equal(state[3], false);
    await shot("heal" + n);
    if (fixture !== "fold-rest") {
      await page.waitForFunction(() => pose() === "windup");
      await page.waitForFunction(() => pose() === "swipe");
      if (!tier) await shot("swipe");
    }
    if (replay) {
      await page.waitForFunction(() => pose() === "idle");
      await page.waitForFunction(() => pose() === "windup");
      await page.waitForFunction(() => pose() === "approach", null, { timeout: 60000 });
      assert.equal(await page.evaluate(() => fx("tag").enabled), false);
      await page.waitForFunction(() => fx("gardenFront3").enabled);
    }
    await page.evaluate(() => skip());
    await page.waitForFunction(n => ["tag","dew","gardenFront"+n,"gardenBack"+n].every(k => !fx(k)?.enabled), n);
    if (replay) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => { part("BattleReport").getChildByName("CloseReport").emit("click"); part("Play").emit("click"); });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("一枕春芽"));
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(fixture, tier, errors, await page.evaluate(() => window.labelOf && [labelOf("Action"), labelOf("Detail"), pose()]));
    throw e;
  } finally { await page.close(); }
}
try {
  for (const args of [["fold-six",0],["fold-repeat",0,true],["fold-rest",0],["fold-self",0],["fold-six",1],["fold-six",2]]) {
    await check(...args);
    console.log(...args, "OK");
  }
} finally { await browser.close(); server.close(); }
