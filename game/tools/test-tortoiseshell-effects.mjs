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
    const query = tier ? "&tortoiseshellTier=" + tier : "";
    page.setDefaultTimeout(65000); await page.goto("http://127.0.0.1:" + server.address().port + "/?battleTest=" + fixture + query);
    await page.waitForFunction(() => {
      try {
        const cc = window.System.get(window.System.resolve("cc"));
        const root = cc.director.getScene().getChildByName("Canvas").getChildByName("Combat");
        if (!root?.getChildByName("BengalSpirit")) return false;
        window.part = name => root.getChildByName(name);
        window.fx = k => (part("Signature-" + k) || part("BengalSpirit").getChildByName("Signature-" + k))?.getComponent(cc.Sprite);
        window.pose = () => part("player:"+window.slot+"")?.getChildByName("Body").getComponent(cc.Sprite).spriteFrame.name.split("-")[0];
        window.labelOf = k => part(k).getComponent(cc.Label).string;
        window.skip = () => part("SkipOrReport").emit("click");
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("灯下解千结"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    const key = fixture.split("-")[1];
    const slot = /^\d$/.test(key) ? +key : 1;
    await page.evaluate(slot => {
      window.slot = slot;
      const cc = window.System.get(window.System.resolve("cc"));
      window.down = () => part("enemy:0")?.getChildByName("DefenseDown")?.getComponent(cc.Sprite).enabled;
    }, slot);
    if (key === "rest") {
      await page.waitForFunction(() => labelOf("Round") === "第 2 回合");
      assert.equal(await page.evaluate(()=>!!fx("spool")),false);
      await shot("rest");
      assert.deepEqual(errors,[]);
      return;
    }
    await page.waitForFunction(()=>labelOf("Action").includes("灯下解千结") && fx("tag")?.enabled);
    if (!tier) {
      await page.waitForTimeout(630);
      await shot("tag");
    }
    await page.waitForFunction(()=>pose()==="tug" && fx("spool")?.enabled && !fx("tag").enabled);
    await page.waitForTimeout(570);
    await shot("thread");
    await page.waitForFunction(n=>fx("knotFront"+n)?.enabled && fx("knotBack"+n)?.enabled && fx("debuff")?.enabled && down(),n);
    const pos = await page.evaluate(n=>{
      const pt=part("enemy:0").position, k=fx("knotFront"+n).node.position;
      return [k.x-pt.x,k.y-pt.y,pose()];
    },n);
    assert.deepEqual(pos,[0,48,"tug"]);
    await page.waitForTimeout(225);
    await shot("armor");
    await page.waitForFunction(()=>labelOf("Action").includes("玳瑁猫") && labelOf("Action").includes("普攻") && !!labelOf("Detail"));
    const detail = await page.evaluate(()=>labelOf("Detail"));
    assert.ok(detail.includes(expected),detail);
    await shot("hit");
    if (key==="repeat") {
      await page.waitForFunction(()=>labelOf("Round")==="第 2 回合");
      assert.equal(await page.evaluate(()=>down()),true);
      await page.waitForFunction(()=>labelOf("Round")==="第 3 回合");
      assert.equal(await page.evaluate(()=>down()),false);
      await page.waitForFunction(()=>labelOf("Round")==="第 5 回合" && pose()==="tug" && fx("spool").enabled,null,{timeout:165000});
      assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
      await shot("repeat");
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","spool","loop","glint","debuff","knotFront"+n,"knotBack"+n].every(k=>!fx(k)?.enabled),n);
    console.log("OK",key,n,detail);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("灯下解千结"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  const jobs = [["six",0],["six",1],["six",2],["ko",3,"-7 HP"],["block",3,"全数吸收"],["break",3,"-6 HP"],
    ["rest",3],["four",3],["boost",3],["solo",3],["high",3,"-11 HP"],["zero",3,"-17 HP"],["repeat",3],
    ...[0,2,3,4,5].map(id=>[String(id),3])];
  const ids = process.argv.length>2 ? process.argv.slice(2).map(Number) : jobs.map((_,i)=>i);
  for (let i=0;i<ids.length;i+=2) await Promise.all(ids.slice(i,i+2).map(async j=>{
    const [k,n,hit="-15 HP"]=jobs[j];
    await check("tortoiseshell-"+k,n,hit);
    console.log("PASS",j);
  }));
} finally { await browser.close(); server.close(); }
