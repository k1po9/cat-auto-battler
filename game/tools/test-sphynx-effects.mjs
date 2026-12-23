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
    const query = tier ? "&sphynxTier=" + tier : "";
    page.setDefaultTimeout(65000); await page.goto("http://127.0.0.1:" + server.address().port + "/?battleTest=" + fixture + query);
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
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("借你一暖"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    await page.waitForFunction(() => labelOf("Action") === "斯芬克斯猫 · 普攻");
    assert.equal(await page.evaluate(() => !!fx("knitFront3") || pose() === "warm"), false);
    await page.waitForFunction(() => labelOf("Action").includes("借你一暖") && fx("tag")?.enabled);
    await page.waitForTimeout(600);
    if (!tier) await shot("tag");
    await page.waitForFunction(n => fx("knitFront"+n)?.enabled && fx("knitBack"+n)?.enabled, n);
    await page.waitForTimeout(210);
    assert.equal(await page.evaluate(()=>pose()),"warm");
    assert.match(await page.evaluate(()=>labelOf("Detail")),/18/);
    await shot("shield"+n);
    await page.waitForFunction(()=>pose()==="warm" && labelOf("Action").includes("普攻"));
    await page.waitForFunction(()=>pose()==="idle");
    await page.waitForFunction(n=>fx("blockFront"+n)?.enabled && fx("blockBack"+n)?.enabled,n);
    await page.waitForTimeout(130);
    await shot("block"+n);
    await page.waitForFunction(n=>!fx("blockFront"+n).enabled,n);
    if (replay) {
      await page.waitForFunction(()=>labelOf("Action").includes("借你一暖"),null,{timeout:130000});
      assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
      await page.waitForFunction(()=>fx("knitFront3").enabled);
      await shot("repeat");
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","knitFront"+n,"knitBack"+n,"blockFront"+n,"blockBack"+n].every(k=>!fx(k)?.enabled),n);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("借你一暖"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  for (const tier of process.argv.slice(2).map(Number).concat(process.argv.length===2?[0,1,2,3]:[])) {
    await check(tier===3?"sphynx-repeat":"sphynx-six",tier,tier===3);
    console.log("sphynx",tier,"OK");
  }
} finally { await browser.close(); server.close(); }
