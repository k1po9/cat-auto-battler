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
    const query = tier ? "&norwegianTier=" + tier : "";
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
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("松涛落掌"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    if(fixture==="norwegian-rest"){
      await page.waitForFunction(()=>labelOf("Round")==="第 2 回合");
      assert.equal(await page.evaluate(()=>!!fx("pineFront3")),false);
      await shot("rest");
      await page.evaluate(()=>skip());
      assert.deepEqual(errors,[]);
      return;
    }
    await page.waitForFunction(() => labelOf("Action").includes("松涛落掌") && fx("tag")?.enabled);
    await page.waitForTimeout(500);
    if (!tier) await shot("tag");
    await page.waitForFunction(() => pose()==="lift" && !fx("tag")?.enabled);
    assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
    await page.waitForFunction(n=>pose()==="slam" && fx("pineFront"+n)?.enabled && fx("pineBack"+n)?.enabled,n);
    const detail=await page.evaluate(()=>labelOf("Detail"));
    console.log(fixture,n,detail);
    assert.ok(detail.includes(expected),detail);
    if(fixture==="norwegian-break")assert.ok(detail.includes("吸收 14"));
    if(fixture==="norwegian-block")assert.ok(detail.includes("吸收 26"));
    const id=fixture.endsWith("far")?"enemy:3":fixture.endsWith("middle")?"enemy:1":"enemy:0";
    assert.ok(await page.evaluate(([n,id])=>{
      const pos=part(id).position, effect=fx("pineFront"+n).node.position;
      return Math.abs(pos.x-effect.x)<1 && Math.abs(pos.y+56-effect.y)<1;
    },[n,id]));
    await page.waitForTimeout(210);
    await shot("hit");
    await page.waitForFunction(n=>pose()==="idle" && !fx("pineFront"+n).enabled && !fx("pineBack"+n).enabled,n);
    if(fixture==="norwegian-repeat"){
      await page.waitForFunction(()=>pose()==="swipe");
      assert.equal(await page.evaluate(()=>fx("pineFront3").enabled),false);
      await shot("basic");
      await page.waitForFunction(()=>labelOf("Action").includes("松涛落掌"),null,{timeout:150000});
      assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
      await page.waitForFunction(()=>fx("pineFront3").enabled);
      await shot("repeat");
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","pineFront"+n,"pineBack"+n].every(k=>!fx(k)?.enabled),n);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("松涛落掌"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  const jobs=[["six",0,"-26 HP"],["six",1,"-26 HP"],["six",2,"-26 HP"],["ko",3,"-15 HP"],["block",3,"全数吸收"],["break",3,"-12 HP"],["repeat",3,"-26 HP"],["middle",3,"-26 HP"],["explore",3,"侍卫 -30 HP"],["far",3,"侍卫 -30 HP"],["solo",3,"-26 HP"],["rest",3,""]];
  const ids=process.argv.length===2?jobs.map((_,i)=>i):process.argv.slice(2).map(Number);
  for (const idx of ids){
    const [key,tier,expected]=jobs[idx];
    await check("norwegian-"+key,tier,expected);
    console.log("OK",key,tier);
  }
} finally { await browser.close(); server.close(); }
