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
    const query = tier ? "&siberianTier=" + tier : "";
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
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("尾藏初雪"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    const guard=fixture==="siberian-guard";
    const shotAt=async (label,ms=140)=>{await page.waitForTimeout(ms);await shot(label)};
    const shield=()=>page.evaluate(()=>part("player:0").getChildByName("ShieldAmount").getComponent(window.System.get(window.System.resolve("cc")).Label).string);
    if(guard){
      await page.waitForFunction(()=>pose()==="guard");
      assert.equal(await page.evaluate(()=>!!fx("frostFront3")||!!fx("iceFront3")),false);
      await shot("guard");
    }
    await page.waitForFunction(()=>labelOf("Action").includes("尾藏初雪")&&fx("tag")?.enabled);
    if(!tier)await shotAt("tag",620);
    await page.waitForFunction(n=>pose()==="shield"&&fx("frostFront"+n)?.enabled&&fx("frostBack"+n)?.enabled,n);
    assert.equal(await shield(),guard?"44.5":"26");
    assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
    await shotAt("shield",260);
    await page.waitForFunction(()=>pose()==="swipe");
    await shot("swipe");
    if(guard){
      await page.waitForFunction(()=>labelOf("Detail").includes("西伯利亚猫")&&labelOf("Detail").includes("吸收 8"));
      assert.equal(await page.evaluate(()=>!!fx("iceFront3")?.enabled),false);
    }
    await page.waitForFunction(n=>fx("iceFront"+n)?.enabled&&fx("iceBack"+n)?.enabled,n);
    const detail=await page.evaluate(()=>labelOf("Detail"));
    console.log(fixture,n,detail,await shield());
    assert.ok(detail.includes("吸收 "+(guard?14:fixture.endsWith("break")?26:8)));
    assert.equal(await shield(),guard?"22.5":fixture.endsWith("break")?"":"18");
    await shotAt("block");
    if(fixture.endsWith("repeat")||!tier){
      await page.waitForFunction(()=>pose()==="swipe");
      assert.equal(await page.evaluate(()=>fx("frostFront3").enabled||fx("tag").enabled),false);
      if(!tier){
        await page.waitForFunction(()=>part("player:0").getChildByName("ShieldAmount").getComponent(window.System.get(window.System.resolve("cc")).Label).string==="");
        assert.equal(await page.evaluate(()=>fx("frostFront3").enabled),false);
      }else{
        await page.waitForFunction(()=>labelOf("Action").includes("尾藏初雪"),null,{timeout:150000});
        assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
        await page.waitForFunction(()=>fx("frostFront3").enabled);
        await shotAt("repeat");
      }
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","frostFront"+n,"frostBack"+n,"iceFront"+n,"iceBack"+n].every(k=>!fx(k)?.enabled),n);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("尾藏初雪"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  const jobs=[["six",0],["six",1],["six",2],["guard",3],["break",3],["repeat",3]];
  for(const idx of process.argv.length===2?jobs.keys():process.argv.slice(2).map(Number)){
    const [key,tier]=jobs[idx];
    await check("siberian-"+key,tier);
    console.log("OK",key,tier);
  }
}finally{await browser.close();server.close()}