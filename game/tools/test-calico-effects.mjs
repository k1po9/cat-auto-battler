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
    const query = tier ? "&calicoTier=" + tier : "";
    page.setDefaultTimeout(65000); await page.goto("http://127.0.0.1:" + server.address().port + "/?battleTest=" + fixture + query);
    await page.waitForFunction(() => {
      try {
        const cc = window.System.get(window.System.resolve("cc"));
        const root = cc.director.getScene().getChildByName("Canvas").getChildByName("Combat");
        if (!root?.getChildByName("BengalSpirit")) return false;
        window.part = name => root.getChildByName(name);
        window.fx = k => (part("Signature-" + k) || part("BengalSpirit").getChildByName("Signature-" + k))?.getComponent(cc.Sprite);
        window.pose = () => part("player:4")?.getChildByName("Body").getComponent(cc.Sprite).spriteFrame.name.split("-")[0];
        window.labelOf = k => part(k).getComponent(cc.Label).string;
        window.skip = () => part("SkipOrReport").emit("click");
        window.hasReport = () => part("BattleReport")?.getComponentsInChildren(cc.Label).some(l => l.string.includes("双蝶追花"));
        return true;
      } catch { return false; }
    });
    const n = tier || 3;
    if (fixture.endsWith("rest")) {
      await page.waitForFunction(() => labelOf("Round") === "第 2 回合");
      assert.equal(await page.evaluate(() => !!fx("tapFront3")), false);
      await shot("rest");
      assert.deepEqual(errors, []);
      return;
    }
    await page.waitForFunction(() => labelOf("Action").includes("双蝶追花") && fx("tag")?.enabled);
    if (!tier) {
      await page.waitForTimeout(650);
      await shot("tag");
    }
    await page.waitForFunction(() => pose() === "tilt" && !fx("tag")?.enabled);
    for (const [i, result] of expected.entries()) {
      const hit = i ? "chase" : "tap";
      await page.waitForFunction(([hit,n]) => fx(hit+"Front"+n)?.enabled && fx(hit+"Back"+n)?.enabled, [hit,n]);
      const [detail, dx, dy, frame] = await page.evaluate(([hit,n]) => {
        const target = part("enemy:0").position, effect = fx(hit+"Front"+n).node.position;
        return [labelOf("Detail"), effect.x-target.x, effect.y-target.y, pose()];
      }, [hit,n]);
      console.log(fixture, n, detail, frame);
      assert.ok(detail.includes(result) && detail.includes("第 "+(i+1)+" 段"), detail);
      if (expected.length === 1) assert.match(frame, /^(singlePaw|withdraw)$/);
      else assert.equal(frame, i ? "slam" : "firstPaw");
      assert.deepEqual([dx,dy], [0,48]);
      await page.waitForTimeout(i ? 210 : 115);
      await shot(hit);
    }
    await page.waitForFunction(n => pose()==="idle" && !fx("tapFront"+n)?.enabled && !fx("chaseFront"+n)?.enabled,n);
    if (expected.length===1) assert.equal(await page.evaluate(n=>!!fx("chaseFront"+n),n),false);
    if (fixture.endsWith("repeat")) {
      await page.waitForFunction(()=>pose()==="swipe");
      await shot("basic");
      await page.waitForFunction(()=>labelOf("Action").includes("双蝶追花"),null,{timeout:180000});
      assert.equal(await page.evaluate(()=>fx("tag").enabled),false);
      await page.waitForFunction(()=>fx("chaseFront3").enabled);
      await shot("repeat");
    }
    await page.evaluate(()=>skip());
    await page.waitForFunction(n=>["tag","tapFront"+n,"tapBack"+n,"chaseFront"+n,"chaseBack"+n].every(k=>!fx(k)?.enabled),n);
    if (!tier) {
      await page.evaluate(() => skip());
      await page.waitForFunction(() => hasReport());
      await shot("report");
      await page.evaluate(() => {
        part("BattleReport").getChildByName("CloseReport").emit("click");
        part("Play").emit("click");
      });
      await page.waitForFunction(() => fx("tag").enabled && labelOf("Action").includes("双蝶追花"));
    }
    assert.deepEqual(errors,[]);
  } catch(e){
    console.error(fixture,tier,errors,await page.evaluate(()=>window.labelOf && [labelOf("Action"),labelOf("Detail"),pose()]));
    await shot("failure"+tier);
    throw e;
  } finally { await page.close(); }
}
try {
  const normal=["-10 HP","-17 HP"];
  const jobs=[["six",0,normal],["six",1,normal],["six",2,normal],["ko",3,["-6 HP"]],
    ["finish",3,["-10 HP","-8 HP"]],["block",3,["全数吸收","全数吸收"]],
    ["break",3,["全数吸收","-11 HP"]],["early",3,["-4 HP","-16 HP"]],
    ["hunt",3,["-12 HP","-21 HP"]],["boost",3,["-14 HP","-24 HP"]],
    ["transfer",3,["-6 HP"]],["solo",3,["-8 HP","-14 HP"]],["rest",3,[]],["repeat",3,normal]];
  const ids=process.argv.length===2?jobs.map((_,i)=>i):process.argv.slice(2).map(Number);
  for (let i=0; i<ids.length; i+=2) await Promise.all(ids.slice(i,i+2).map(async idx=>{
    const [key,tier,expected]=jobs[idx];
    await check("calico-"+key,tier,expected);
    console.log("OK",key,tier);
  }));
} finally { await browser.close(); server.close(); }
