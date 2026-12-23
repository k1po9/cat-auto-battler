import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { startLocalServer } from "./serve-local.mjs";

const server = await startLocalServer(0);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
async function check(fixture, tier) {
  const page = await browser.newPage({ viewport: { width: 450, height: 800 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + fixture + "-" + tier + "-" + name + ".png" });
  };
  try {
    const query = tier ? "&tuxedoTier=" + tier : "";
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
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("纸鸢探路"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    const marker = () => page.evaluate(() => part("player:0").getChildByName("RangeKite")?.getComponent(window.System.get(window.System.resolve("cc")).Sprite).enabled);
    await page.waitForFunction(()=>labelOf("Action").includes("纸鸢探路")&&fx("tag")?.enabled);
    if(!tier){await page.waitForTimeout(700);await shot("tag")}
    await page.waitForFunction(()=>pose()==="peek"&&!fx("tag").enabled);
    await page.waitForFunction(n=>fx("kiteBack"+n)?.enabled&&fx("kiteFront"+n)?.enabled&&fx("kiteUp")?.enabled,n);
    await page.waitForTimeout(210);
    assert.ok(await marker());
    await shot("range");
    if(fixture.endsWith("rest")){
      await page.waitForFunction(()=>pose()==="idle"&&!fx("kiteFront3").enabled);
      assert.ok(await marker());
      await shot("idle");
    }else{
      await page.waitForFunction(()=>pose()==="swipe");
      const detail=await page.evaluate(()=>labelOf("Detail"));
      console.log(fixture,n,detail);
      assert.ok(detail.includes(fixture.endsWith("far")?"投石手 -17":"侍卫 -14"));
      assert.ok(await page.evaluate(n=>!fx("kiteFront"+n).enabled&&!fx("kiteUp").enabled,n));
      await shot("swipe");
    }
    if(fixture.endsWith("repeat")){
      await page.waitForFunction(()=>pose()==="idle");
      await page.waitForFunction(()=>pose()==="swipe",null,{timeout:130000});
      assert.ok(await marker());
      await page.waitForFunction(()=>!part("player:0").getChildByName("RangeKite").getComponent(window.System.get(window.System.resolve("cc")).Sprite).enabled,null,{timeout:130000});
      await shot("expired");
      await page.waitForFunction(()=>labelOf("Action").includes("纸鸢探路"),null,{timeout:180000});
      assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
      await page.waitForFunction(()=>fx("kiteFront3").enabled);
      await page.waitForTimeout(240);await shot("repeat");
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","kiteUp","kiteFront"+n,"kiteBack"+n].every(k=>!fx(k)?.enabled),n);
    assert.equal(await marker(),false);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("纸鸢探路"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  const jobs=[["six",0],["six",1],["six",2],["rest",3],["far",3],["repeat",3],["middle",3],["three",3],["solo",3]];
  for(const idx of process.argv.length===2?jobs.keys():process.argv.slice(2).map(Number)){
    const [key,tier]=jobs[idx];
    await check("tuxedo-"+key,tier);
    console.log("OK",key,tier);
  }
}finally{await browser.close();server.close()}