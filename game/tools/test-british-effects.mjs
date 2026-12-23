import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startLocalServer } from "./serve-local.mjs";

const server = await startLocalServer(0);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
async function check(fixture, tier, expected) {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + fixture + "-" + tier + "-" + name + ".png" });
  };
  try {
    const query = tier ? "&britishTier=" + tier : "";
    page.setDefaultTimeout(65000); await page.goto("http://127.0.0.1:" + server.address().port + "/?battleTest=" + fixture + query);
    await page.waitForFunction(() => {
      try {
        const cc = window.System.get(window.System.resolve("cc"));
        const root = cc.director.getScene().getChildByName("Canvas").getChildByName("Combat");
        if (!root?.getChildByName("BengalSpirit")) return false;
        window.part = name => root.getChildByName(name);
        window.fx = k => (part("Signature-" + k) || part("BengalSpirit").getChildByName("Signature-" + k))?.getComponent(cc.Sprite);
        window.pose = () => part("player:0")?.getChildByName("Body").getComponent(cc.Sprite).spriteFrame.name.split("-")[0];
        window.labelOf = k => part(k).getComponent(cc.Label).string;
        window.skip = () => part("SkipOrReport").emit("click");
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("一肩鸣钟"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    await page.waitForFunction(() => labelOf("Action").includes("一肩鸣钟") && fx("tag")?.enabled);
    await page.waitForTimeout(500);
    if (!tier) await shot("tag");
    await page.waitForFunction(() => pose()==="brace" && fx("ginkgo")?.enabled);
    assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
    await page.waitForFunction(n=>pose()==="shoulder" && fx("chimeFront"+n)?.enabled && fx("chimeBack"+n)?.enabled,n);
    const detail=await page.evaluate(()=>labelOf("Detail"));
    console.log(fixture,n,detail);
    assert.ok(detail.includes(expected),detail);
    if(fixture==="british-break")assert.ok(detail.includes("吸收 5"));
    if(fixture==="british-block")assert.ok(detail.includes("吸收 21"));
    await page.waitForTimeout(160);
    await shot("hit");
    await page.waitForFunction(n=>pose()==="idle" && !fx("chimeFront"+n).enabled && !fx("chimeBack"+n).enabled,n);
    if(fixture==="british-repeat"){
      await page.waitForFunction(()=>pose()==="swipe");
      assert.equal(await page.evaluate(()=>fx("chimeFront3").enabled || fx("ginkgo").enabled),false);
      await shot("basic");
      await page.waitForFunction(()=>labelOf("Action").includes("一肩鸣钟"),null,{timeout:150000});
      assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
      await page.waitForFunction(()=>fx("chimeFront3").enabled);
      await shot("repeat");
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","ginkgo","chimeFront"+n,"chimeBack"+n].every(k=>!fx(k)?.enabled),n);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("一肩鸣钟"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  const jobs=[["six",0,"-21 HP"],["six",1,"-21 HP"],["six",2,"-21 HP"],["ko",3,"-8 HP"],["block",3,"全数吸收"],["break",3,"-16 HP"],["repeat",3,"-21 HP"]];
  const ids=process.argv.length===2?jobs.map((_,i)=>i):process.argv.slice(2).map(Number);
  for (const idx of ids){
    const [key,tier,expected]=jobs[idx];
    await check("british-"+key,tier,expected);
    console.log("OK",key,tier);
  }
} finally { await browser.close(); server.close(); }
