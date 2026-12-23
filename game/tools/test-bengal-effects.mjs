import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startLocalServer } from "./serve-local.mjs";

const server = await startLocalServer(0);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  for (const fixture of ["bengal-two", "bengal-one", "bengal-six", "bengal-repeat"]) {
    const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const capture = async name => {
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + fixture + "-" + name + ".png" });
    };
    await page.goto(`http://127.0.0.1:${server.address().port}/?battleTest=${fixture}`);
    await page.waitForFunction(() => {
      try {
        const cc = window.System.get(window.System.resolve("cc"));
        const root = cc.director.getScene().getChildByName("Canvas").getChildByName("Combat");
        if (!root?.getChildByName("BengalSpirit")) return false;
        window.part = key => root.getChildByName(key);
        window.fx = k => (part("Signature-" + k) || part("BengalSpirit").getChildByName("Signature-" + k))?.getComponent(cc.Sprite);
        window.pose = () => part("player:0").getChildByName("Body").getComponent(cc.Sprite).spriteFrame.name.split("-")[0];
        window.skip = () => part("SkipOrReport").emit("click");
        window.report = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("摘星落桂"));
        return true;
      } catch { return false; }
    });
    await page.waitForFunction(() => fx("tigerWatch")?.enabled && fx("tag")?.enabled);
    await page.waitForTimeout(850);
    await capture("watch");
    await page.waitForFunction(() => pose().startsWith("star") && fx("starLift")?.enabled);
    assert.ok(await page.evaluate(() => !fx("tag").enabled && !fx("tigerWatch").enabled && !fx("tigerFade").enabled));
    await capture("lift");
    if (fixture === "bengal-one") {
      await page.waitForFunction(() => pose() === "idle");
      assert.ok(await page.evaluate(() => !fx("pawWind") && !fx("pawDown")));
    } else {
      await page.waitForFunction(() => fx("pawWind")?.enabled && pose() === "starRise");
      await page.waitForFunction(() => fx("pawDown")?.enabled && pose() === "starLand");
      await capture("paw");
    }
    if (fixture === "bengal-repeat") {
      await page.waitForFunction(() => pose() === "swipe");
      await page.waitForFunction(() => fx("tigerRepeat")?.enabled);
      assert.ok(await page.evaluate(() => !fx("tag").enabled));
      await capture("repeat");
      await page.waitForFunction(() => fx("pawDown").enabled);
    }
    if (fixture === "bengal-one") await page.waitForFunction(() => part("Round").getComponent(window.System.get(window.System.resolve("cc")).Label).string.includes("战斗结束"));
    else await page.evaluate(() => skip());
    await page.waitForFunction(() => ["tag","tigerWatch","tigerFade","tigerRepeat","starLift","starCharge","pawWind","pawDown"].every(k => !fx(k)?.enabled));
    if (fixture === "bengal-two") {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => report());
      await capture("report");
      await page.evaluate(() => { part("BattleReport").getChildByName("CloseReport").emit("click"); part("Play").emit("click"); });
      await page.waitForFunction(() => fx("tag").enabled && fx("tigerWatch").enabled);
    }
    assert.deepEqual(errors, []);
    console.log(fixture, "OK");
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
