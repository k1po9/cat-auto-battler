import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { startLocalServer } from "./serve-local.mjs";

const chapter = "ChapterSelection/Chapter:chapter-1";
const preparation = "Preparation";
const shop = preparation + "/RecruitPanel";
const catDetails = preparation + "/CatDetailModal";
const synergyBar = preparation + "/SynergyBar";
const affinity = synergyBar + "/Synergy:affinity";
const hunt = synergyBar + "/Synergy:hunt";
const bench = preparation + "/BenchSlot:0";
const front = preparation + "/BoardSlot:0";
const rear = preparation + "/BoardSlot:4";
const deployment = (slot) => preparation + `/Deployment:${slot}`;
const boardCat = (slot) => ({ path: deployment(slot), x: 14, y: 66 });
const dragOverlay = preparation + "/FormationDrag";
const combat = "Combat";
const openingSynergies = combat + "/OpeningSynergies";
const result = combat + "/FightResult/ResultPanel";
const battleReport = combat + "/BattleReport";
const reportScroll = battleReport + "/ReportScroll";
const highlight = "斯芬克斯猫替美国短毛猫共挡下 18 点伤害";

async function openGame(page, origin, { progress = null, roll = 0.76, input = "touch" } = {}) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (!response.ok() && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });

  await page.addInitScript(({ progress, roll }) => {
    Math.random = () => roll;
    if (progress) localStorage.setItem("cat-auto-battler.progress.v1", JSON.stringify(progress));
  }, { progress, roll });
  await page.goto(origin);
  await page.waitForFunction(() => {
    try {
      const system = window.System;
      return Boolean(system?.get(system.resolve("cc"))?.director.getScene()?.getChildByName("Canvas"));
    } catch {
      return false;
    }
  });
  await page.evaluate(async () => {
    const { Button, director, JsonAsset, Label, resources, ScrollView, Sprite, SpriteFrame, Texture2D, UITransform } = await window.System.import("cc");
    const canvas = () => director.getScene()?.getChildByName("Canvas");
    const node = (path) => path.split("/").reduce(
      (parent, part) => parent?.children.find((child) => child.name === part && child.active), canvas());
    const bounds = (path) => node(path)?.getComponent(UITransform)?.getBoundingBoxToWorld();
    window.firstFightTest = {
      visible: (path) => Boolean(node(path)?.activeInHierarchy),
      playingEffect: (path) => Boolean(node(path)?.getComponent(Sprite)?.enabledInHierarchy),
      frameName: path => node(path)?.getComponent(Sprite)?.spriteFrame?.name,
      position(path) {
        const { x, y } = node(path).position;
        return [x, y];
      },
      interactable: (path) => node(path)?.getComponent(Button)?.interactable,
      label: (path) => node(path)?.getComponent(Label)?.string,
      fontSize: (path) => node(path)?.getComponent(Label)?.actualFontSize,
      children: (path, prefix) => node(path)?.children.filter(({ name }) => name.startsWith(prefix)).map(({ name }) => name),
      spriteIs(path, asset) {
        const pose = /^units\/([^/]+)\/(idle|hit)\/1$/.exec(asset);
        const motion = pose && resources.get("generated/presentation", JsonAsset)?.json[pose[1]]?.motion;
        if (motion) {
          const current = node(path)?.getComponent(Sprite)?.spriteFrame;
          const clip = current?.name.split("-")[0];
          const idle = asset.endsWith("idle/1");
          if (idle ? !["idle", "listen"].includes(clip) : clip !== "hit") return false;
          const sheet = motion.sheets.find(({ ranges }) => ranges[clip]);
          return Boolean(sheet && current.texture === resources.get(`generated/${sheet.image}/texture`, Texture2D));
        }
        const frame = resources.get(`generated/${asset}/spriteFrame`, SpriteFrame);
        return Boolean(frame && node(path)?.getComponent(Sprite)?.spriteFrame === frame);
      },
      overlaps(first, second) {
        const a = bounds(first);
        const b = bounds(second);
        return Boolean(a && b && a.intersects(b));
      },
      contains(outer, inner) {
        const a = bounds(outer);
        const b = bounds(inner);
        return Boolean(a && b && b.yMin >= a.yMin - 1 && b.yMax <= a.yMax + 1);
      },
      height(path) { return bounds(path)?.height; },
      scrollPosition(path) {
        const scroll = node(path)?.getComponent(ScrollView);
        return scroll && [scroll.getScrollOffset().y, scroll.getMaxScrollOffset().y];
      },
      point(path, xOffset, yOffset) {
        let target = node(path);
        if (!target?.activeInHierarchy) return null;
        const rect = document.querySelector("#GameCanvas").getBoundingClientRect();
        const scale = Math.min(rect.width / 720, rect.height / 1280);
        let x = rect.x + rect.width / 2 + xOffset * scale;
        let y = rect.y + rect.height / 2 - yOffset * scale;
        for (; target && target !== canvas(); target = target.parent) {
          x += target.position.x * scale;
          y -= target.position.y * scale;
        }
        return { x, y };
      },
    };
  });

  const shown = (path) => page.waitForFunction((name) => window.firstFightTest.visible(name), path);
  const visible = (path) => page.evaluate((name) => window.firstFightTest.visible(name), path);
  const label = (path) => page.evaluate((name) => window.firstFightTest.label(name), path);
  const waitForLabel = (path, text) => page.waitForFunction(
    ({ path, text }) => window.firstFightTest.label(path) === text, { path, text });
  async function fontSize(path) {
    await page.waitForFunction((name) => window.firstFightTest.fontSize(name) > 0, path);
    return page.evaluate((name) => window.firstFightTest.fontSize(name), path);
  }
  const spriteIs = (path, asset) => page.evaluate(({ path, asset }) => window.firstFightTest.spriteIs(path, asset), { path, asset });
  const waitForSprite = (path, asset) => page.waitForFunction(
    ({ path, asset }) => window.firstFightTest.spriteIs(path, asset), { path, asset }, { timeout: 1500 });
  async function point(location) {
    const { path, x = 0, y = 0 } = typeof location === "string" ? { path: location } : location;
    await shown(path);
    const coordinates = await page.evaluate(({ path, x, y }) => window.firstFightTest.point(path, x, y), { path, x, y });
    assert.ok(coordinates, `找不到操作坐标 ${path}`);
    return coordinates;
  }
  async function tap(location) {
    const { x, y } = await point(location);
    if (input === "mouse") await page.mouse.click(x, y);
    else await page.touchscreen.tap(x, y);
  }
  let touch;
  async function drag(source, destination, inspectPreview, releaseAt = destination) {
    const from = await point(source);
    const to = await point(destination);
    const move = input === "mouse"
      ? ({ x, y }) => page.mouse.move(x, y)
      : (point) => touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    if (input === "mouse") {
      await move(from);
      await page.mouse.down();
    } else {
      touch ??= await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    }
    await move({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    await move(to);
    if (inspectPreview) await inspectPreview();
    if (releaseAt !== destination) await move(await point(releaseAt));
    if (input === "mouse") await page.mouse.up();
    else await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  const candidates = () => page.evaluate((path) => window.firstFightTest.children(path, "Offer:"), shop + "/Candidates");
  return { errors, shown, visible, label, waitForLabel, fontSize, spriteIs, waitForSprite, tap, drag, candidates };
}

async function watchBattleSynergies(page) {
  await page.evaluate(({ combat, openingSynergies, result }) => {
    const { visible, children } = window.firstFightTest;
    const observed = { opening: false, trigger: false };
    window.firstFightTest.observedSynergies = observed;
    const sample = () => {
      observed.opening ||= visible(openingSynergies);
      observed.trigger ||= (children(combat, "player:") ?? []).some((id) => visible(`${combat}/${id}/SynergyTrigger`));
      if (!visible(result + "/ResultTitle")) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, { combat, openingSynergies, result });
}

async function watchTerminalBeat(page) {
  await page.evaluate(({ combat, result }) => {
    const { label, visible } = window.firstFightTest;
    const terminal = {};
    window.firstFightTest.terminal = terminal;
    function sample(now) {
      if (visible(result + "/ResultTitle")) {
        terminal.modal = now;
        return;
      }
      if (label(combat + "/Round")?.endsWith("战斗结束") && label(combat + "/Action") === "战斗胜利") {
        terminal.board ??= now;
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, { combat, result });
}

async function watchAttackFrames(page, attacker, attackerArt) {
  await page.evaluate(({ combat, attacker, attackerArt }) => {
    const { label, point, spriteIs, visible } = window.firstFightTest;
    const body = `${combat}/${attacker}/Body`;
    const target = `${combat}/enemy:0`;
    const poses = ["idle/1", "attack/1", "attack/2", "attack/3"];
    const frames = [];
    window.firstFightTest.attackFrames = frames;
    function sample() {
      const round = label(`${combat}/Round`);
      if (round) {
        frames.push({
          round,
          action: label(`${combat}/Action`),
          detail: label(`${combat}/Detail`),
            pose: ["american", "bengal"].includes(attackerArt) ? window.firstFightTest.frameName(body)?.split("-")[0]
            : poses.find((pose) => spriteIs(body, `units/${attackerArt}/${pose}`)),
          offsetY: point(body, 0, 0)?.y - point(`${combat}/${attacker}`, 0, 0)?.y,
          targetHit: spriteIs(`${target}/Body`, "units/guard/hit/1"),
          health: label(`${target}/Health`),
          amount: label(`${target}/FloatingAmount`),
          whorl: window.firstFightTest.playingEffect(`${combat}/Signature-whorl`),
        });
        if (round.endsWith("战斗结束")) return;
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, { combat, attacker, attackerArt });
}

const attackFrames = (page) => page.evaluate(() => window.firstFightTest.attackFrames);

function assertContact(frame, health, amount, message, pose = "attack/2") {
  assert.ok(frame, message);
  assert.equal(frame.pose, pose, `${message}应出现出手姿势`);
  assert.equal(frame.targetHit, true, `${message}应同时启动受击姿势`);
  assert.equal(frame.health, health, `${message}应同时更新血量`);
  assert.equal(frame.amount, amount, `${message}应同时显示飘字`);
}

async function finalSnapshot(page, shown) {
  await shown(result + "/ResultTitle");
  return page.evaluate(({ combat, result }) => {
    const { label, children } = window.firstFightTest;
    return {
      title: label(result + "/ResultTitle"),
      rounds: label(combat + "/Round"),
      survivors: label(combat + "/Detail"),
      health: [label(combat + "/player:0/Health"), label(combat + "/player:4/Health")],
      shields: [label(combat + "/player:0/ShieldAmount"), label(combat + "/player:4/ShieldAmount")],
      highlight: label(result + "/BattleHighlight"),
      gold: label(result + "/GoldAward"),
      rewards: children(result, "Enhancement:"),
    };
  }, { combat, result });
}

async function runFirstFight(page, origin) {
  const { errors, shown, visible, label, waitForLabel, fontSize, spriteIs, waitForSprite, tap, drag, candidates } = await openGame(page, origin);
  await tap(chapter);
  await shown(shop + "/Candidates/Offer:sphynx");
  const originalOffers = await candidates();
  const originalGold = await label(shop + "/Gold");
  assert.equal(originalOffers?.length, 3);
  await tap(shop + "/Candidates/Offer:sphynx");
  await shown(catDetails);
  assert.equal(await label(shop + "/RecruitTitle"), "招募 · 三选一");
  assert.equal(await label(catDetails + "/Name"), "斯芬克斯猫");
  assert.equal(await label(catDetails + "/Role"), "后排护盾支援，会给生命比例最低的受伤队友套盾。");
  assert.match(await label(catDetails + "/Skill:0"), /借你一暖.*18 点护盾/);
  const skillFontSize = await fontSize(catDetails + "/Skill:0");
  assert.ok(skillFontSize >= 20, `技能说明应可在手机上阅读，实际字号为 ${skillFontSize}`);
  assert.match(await label(catDetails + "/Synergies"), /亲和/);
  assert.match(await label(catDetails + "/Stats"), /生命 110.*攻击 16.*防御 8.*速度 12.*射程 3/);
  assert.equal(await label(catDetails + "/ConfirmRecruit/Caption"), "免费招募");
  await tap(catDetails + "/CloseCatDetail");
  await tap(shop + "/Candidates/Offer:siamese");
  await shown(catDetails + "/Name");
  assert.equal(await label(catDetails + "/Name"), "暹罗猫");
  assert.match(await label(catDetails + "/Skill:0"), /风铃探远.*射程 [+]1.*2 回合.*冷却 3 回合/);
  await tap(catDetails + "/CloseCatDetail");
  assert.deepEqual(await candidates(), originalOffers, "返回比较应保留整组候选及其顺序");
  assert.equal(await label(shop + "/Gold"), originalGold, "查看详情不应扣金币");
  assert.equal(await visible(bench + "/Portrait"), false, "确认之前候补席应为空");
  await tap(shop + "/Candidates/Offer:sphynx");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(bench + "/Portrait");
  assert.equal(await visible(shop), false);
  const highlighted = () => spriteIs(bench, "field/selected");
  assert.equal(await highlighted(), true, "首购成功应高亮新猫的候补位");
  await tap(preparation + "/ShopToggle");
  assert.equal(await label(shop + "/Candidates/ShopStatus"), "本组招募已完成");
  assert.deepEqual(await candidates(), []);
  assert.equal(await label(shop + "/Gold"), originalGold);
  await tap(preparation + "/ShopToggle");

  const otherFront = preparation + "/BoardSlot:1";
  await drag(front, otherFront);
  await shown(preparation + "/Deployment:1");
  assert.equal(await highlighted(), true, "调整其他猫的站位时，新猫仍在候补位并应保持高亮");
  await drag(otherFront, front);
  await shown(preparation + "/Deployment:0");
  console.log("招募通过：比较保留原候选，确认后结束本组选购并提示新猫上场。");

  assert.equal(await label(affinity + "/Count"), "0/2 · 差 2 只", "候补猫不计入已上阵人数");
  await drag(bench, rear, async () => {
    assert.equal(await label(synergyBar + "/Heading"), "羁绊 · 落位预览");
    assert.equal(await label(affinity + "/Count"), "1/2 · 差 1 只", "落位预览应提示亲和还差 1 只");
    assert.equal(await label(affinity + "/Status"), "未激活");
  });
  await shown(preparation + "/Deployment:4");
  assert.equal(await visible(bench + "/Portrait"), false);
  assert.equal(await highlighted(), false, "新猫上场后取消候补位高亮");

  for (const [slot, name] of [[0, "美国短毛猫"], [4, "斯芬克斯猫"]]) {
    await tap(boardCat(slot));
    await shown(catDetails);
    assert.equal(await label(catDetails + "/Name"), name, `核对站位 ${slot}`);
    await tap(catDetails + "/CloseCatDetail");
  }
  assert.equal(await label(affinity + "/Count"), "1/2 · 差 1 只", "落位后应提示亲和还差 1 只");
  assert.equal(await label(affinity + "/Effect"), "成员最大生命 +10%");
  const affinityFontSize = await fontSize(affinity + "/Effect");
  assert.ok(affinityFontSize >= 19, `备战羁绊效果应可在手机上阅读，实际字号为 ${affinityFontSize}`);
  await tap(affinity);
  assert.match(await label(preparation + "/SynergyDetails/Progress"), /已上阵 1 只.*差 1 只激活/);
  await tap(preparation + "/SynergyDetails/CloseSynergy");
  console.log("备战通过：美短前排、斯芬克斯后排，亲和 1/2 · 差 1 只。");

  await watchBattleSynergies(page);
  await watchAttackFrames(page, "player:0", "american");
  await watchTerminalBeat(page);
  await tap(preparation + "/StartFight");
  const frontCat = combat + "/player:0";
  await waitForLabel(combat + "/Detail", "美国短毛猫 -12 HP");
  await waitForSprite(frontCat + "/Body", "units/american/hit/1");
  assert.equal(await label(frontCat + "/FloatingAmount"), "-12");
  assert.equal(await label(frontCat + "/Health"), "94 / 106");
  assert.equal(await visible(frontCat + "/Absorbed"), false, "纯扣血没有挡伤浮字");

  await waitForLabel(combat + "/Action", "斯芬克斯猫 · 借你一暖");
  assert.equal(await label(combat + "/Round"), "第 2 回合");
  assert.equal(await label(combat + "/Detail"), "护住美国短毛猫");
  await waitForLabel(combat + "/player:0/ShieldAmount", "18");
  assert.equal(await label(combat + "/Detail"), "美国短毛猫获得 18 点护盾");
  assert.equal(await visible(combat + "/ShieldLink"), true, "护盾生效时应显示施法者到受盾者的连线");
  assert.equal(await label(combat + "/player:4/ShieldAmount"), "", "施法者没有给自己套盾");
  for (const [round, amount] of [[2, 12], [3, 6]]) {
    const blockText = frontCat + "/Absorbed";
    await waitForLabel(blockText, `挡下 ${amount}`);
    assert.equal(await label(combat + "/Round"), `第 ${round} 回合`);
    assert.equal(await label(combat + "/Action"), "斯芬克斯猫的护盾");
    assert.match(await label(combat + "/Detail"), new RegExp(`^美国短毛猫 · 挡下 ${amount} 点伤害`));
    assert.ok(await fontSize(blockText) >= 24, "接盾猫身边应清楚显示当次挡伤");
    assert.equal(await visible(combat + "/Signature-blockFront3"), true, "受盾保护时应有护盾碰撞特效");
    if (round === 2) {
      assert.equal(await spriteIs(frontCat + "/Body", "units/american/idle/1"), true, "全挡时美短应保持原姿势");
      assert.equal(await label(frontCat + "/FloatingAmount"), "", "全挡应清除上次扣血浮字");
      assert.equal(await label(frontCat + "/Health"), "94 / 106");
      assert.equal(await label(frontCat + "/ShieldAmount"), "6");
    } else {
      await waitForSprite(frontCat + "/Body", "units/american/hit/1");
      assert.equal(await label(frontCat + "/FloatingAmount"), "-6");
      assert.equal(await label(frontCat + "/Health"), "88 / 106");
      assert.equal(await label(frontCat + "/ShieldAmount"), "");
    }
  }
  const completed = await finalSnapshot(page, shown);
  await page.waitForFunction(() => window.firstFightTest.terminal.modal !== undefined);
  const { modal, board } = await page.evaluate(() => window.firstFightTest.terminal);
  assert.ok(modal - board >= 150, `独立终局画面应至少停留 150 ms，实测 ${modal - board}`);
  console.log(`首战终局画面独立展示 ${Math.round(modal - board)} ms。`);
  const frames = await attackFrames(page);
  const whorl = frames.find(({ action, detail }) => action.endsWith("银纹卷风") && detail === "老鼠侍卫 -23 HP");
  assertContact(whorl, "83 / 120", "-23", "银纹卷风命中首帧", "whirl");
  assert.equal(whorl.whorl, true, "银纹卷风应在命中时显示专属效果");
  const basic = frames.find(({ action, detail }) => action === "美国短毛猫 · 普攻" && detail === "老鼠侍卫 -17 HP");
  assertContact(basic, "52 / 120", "-17", "美短普攻命中首帧", "swipe");
  assert.equal(basic.whorl, false, "普攻不显示银纹卷风效果");
  assert.equal(completed.title, "战斗胜利");
  assert.equal(completed.rounds, "第 4 回合 · 战斗结束");
  assert.equal(completed.survivors, "己方存活 2 / 2");
  assert.equal(completed.highlight, highlight);
  assert.equal(completed.gold, "金币 +2");
  assert.equal(completed.rewards?.length, 3);
  assert.deepEqual(await page.evaluate(() => window.firstFightTest.observedSynergies), { opening: false, trigger: false },
    "亲和未激活时，斯芬克斯自己的护盾不会显示亲和开场提示或触发图标");
  console.log(`完整播放通过：借你一暖护住美短，第 2 回合挡下 12 点、第 3 回合挡下 6 点；${completed.highlight}。`);

  await tap(result + "/ReplayFight");
  await page.waitForFunction(({ combat, result }) =>
    !window.firstFightTest.visible(result) && window.firstFightTest.label(combat + "/SkipOrReport/Caption") === "跳过",
  { combat, result });
  await tap(combat + "/SkipOrReport");
  assert.deepEqual(await finalSnapshot(page, shown), completed, "重播后跳过和完整播放的终局应一致");
  assert.deepEqual(errors, [], "浏览器控制台和资源加载应无错误");
  return completed;
}

async function runFormation(page, origin, input) {
  const { errors, shown, visible, label, spriteIs, tap, drag } = await openGame(page, origin, { input });
  const tile = (slot) => preparation + `/player tile ${slot}`;
  const occupiedBy = (slot, id) => spriteIs(deployment(slot), `units/${id}/idle/1`);
  const portraitIs = (path, id) => spriteIs(path, `units/${id}/portrait`);

  await tap(chapter);
  await tap(shop + "/Candidates/Offer:sphynx");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(bench + "/Portrait");
  const paws = await page.evaluate(root => Array.from({ length: 6 }, (_, id) => {
    const { position, visible } = window.firstFightTest;
    const tile = root + "/player tile " + id;
    const [x, y] = position(tile);
    const [hitX, hitY] = position(root + "/BoardSlot:" + id);
    return [x, y + 6, hitX - x, hitY - y, visible(tile + "/Paw")];
  }), preparation);
  assert.deepEqual(paws, [[-15,190], [-210,161], [144,136], [-252,58], [-66,16], [153,36]]
    .map(([x, y]) => [x, y, 0, 22, true]));
  await tap(bench);
  await shown(catDetails + "/Name");
  assert.equal(await label(catDetails + "/Name"), "斯芬克斯猫");
  assert.equal(await visible(catDetails + "/ConfirmRecruit"), false);
  assert.equal(await portraitIs(bench + "/Portrait", "sphynx"), true, "短按候补猫后仍在原位");
  await tap(catDetails + "/CloseCatDetail");

  const previewBenchSwap = async () => {
    assert.equal(await spriteIs(tile(5), "field/vacant"), true, "拖起猫时空棋盘格应高亮");
    assert.equal(await spriteIs(preparation + "/BenchSlot:1", "field/vacant"), true, "可落位的候补空格应高亮");
    assert.equal(await spriteIs(tile(0), "field/selected"), true, "悬停占用格应高亮当前目标");
    assert.equal(await portraitIs(dragOverlay + "/MovingCat", "sphynx"), true);
    assert.equal(await portraitIs(dragOverlay + "/SwapPreview", "american"), true, "悬停应把目标猫预览回起点");
  };
  await drag(bench, front, previewBenchSwap, preparation + "/ChapterBar");
  assert.equal(await visible(dragOverlay), false, "拖出布阵区域松手应清掉预览");
  assert.equal(await spriteIs(tile(0), "field/slot"), true);
  assert.equal(await occupiedBy(0, "american"), true);
  assert.equal(await portraitIs(bench + "/Portrait", "sphynx"), true);

  await drag(bench, boardCat(0), previewBenchSwap);
  assert.equal(await occupiedBy(0, "sphynx"), true, "拖到队友露出格位的脸部也应互换");
  assert.equal(await portraitIs(bench + "/Portrait", "american"), true, "候补与场上猫应互换落位");
  await drag(bench, front);
  await drag(bench, rear);
  assert.equal(await occupiedBy(4, "sphynx"), true, "候补猫应能拖到空棋盘格");
  assert.equal(await visible(bench + "/Portrait"), false);

  const otherRear = preparation + "/BoardSlot:5";
  await drag(boardCat(4), otherRear, async () => {
    assert.equal(await portraitIs(dragOverlay + "/MovingCat", "sphynx"), true, "拖起露出格位的猫脸应选中可见的猫");
    assert.equal(await visible(dragOverlay + "/SwapPreview"), false);
  });
  assert.equal(await occupiedBy(5, "sphynx"), true, "场上猫应能挪到空格");
  assert.equal(await visible(deployment(4)), false);
  await drag(boardCat(5), front, async () => {
    assert.equal(await portraitIs(dragOverlay + "/MovingCat", "sphynx"), true);
    assert.equal(await portraitIs(dragOverlay + "/SwapPreview", "american"), true);
  });
  assert.equal(await occupiedBy(0, "sphynx"), true);
  assert.equal(await occupiedBy(5, "american"), true, "两只场上猫应互换");
  assert.equal(await visible(catDetails), false, "拖拽结束不会打开猫咪详情");

  await tap(boardCat(0));
  await shown(catDetails + "/Name");
  assert.equal(await label(catDetails + "/Name"), "斯芬克斯猫", "短按可见的猫脸应打开该猫详情");
  assert.equal(await occupiedBy(0, "sphynx"), true);
  assert.equal(await occupiedBy(5, "american"), true);
  assert.deepEqual(errors, [], "布阵验收期间浏览器应无错误");
  console.log(`${input === "mouse" ? "鼠标" : "触屏"}布阵通过：短按、亮格、交换预览、取消、上场和换位。`);
}

async function runSkippedFirstFight(page, origin, completed) {
  const { errors, shown, tap, drag } = await openGame(page, origin);
  await tap(chapter);
  await tap(shop + "/Candidates/Offer:sphynx");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(bench + "/Portrait");
  await drag(bench, rear);
  await tap(preparation + "/StartFight");
  await tap(combat + "/SkipOrReport");
  assert.deepEqual(await finalSnapshot(page, shown), completed, "直接跳过和完整播放的结算应一致");
  await tapControlOffset(page, tap, result + "/ShowReport", 18);
  await shown(battleReport + "/ReportTitle");
  await tapControlOffset(page, tap, battleReport + "/CloseReport", -18);
  await tapControlOffset(page, tap, combat + "/OpenResult", 18);
  await shown(result + "/ResultTitle");
  await tapControlOffset(page, tap, result + "/ReplayFight", -18);
  await tapControlOffset(page, tap, combat + "/SkipOrReport", 18);
  assert.deepEqual(await finalSnapshot(page, shown), completed, "从战报返回后仍可查看结算、重播和跳过");
  assert.deepEqual(errors, [], "直接跳过期间浏览器应无错误");
  console.log("跳过验证通过：首次直接跳过、重播后跳过和完整播放的终局与贡献一致。");
}

function designScale(page) {
  const { width, height } = page.viewportSize();
  return Math.min(width / 720, height / 1280);
}

async function tapControlOffset(page, tap, path, cssOffsetY) {
  await page.waitForFunction((name) => window.firstFightTest.visible(name), path);
  const height = await page.evaluate((name) => window.firstFightTest.height(name), path);
  const scale = designScale(page);
  assert.ok(height * scale >= 44, `${path} 点击区高度 ${height * scale} CSS px，应达到 44`);
  await tap({ path, y: cssOffsetY / scale });
}

async function runReport(page, origin, rounds) {
  const fixture = rounds === 25 ? "report-limit" : "feedback";
  const { errors, shown, visible, label, waitForLabel, fontSize, tap, drag } = await openGame(page, `${origin}?battleTest=${fixture}`);
  const skipOrReport = combat + "/SkipOrReport";
  await waitForLabel(skipOrReport + "/Caption", "跳过");
  await tapControlOffset(page, tap, skipOrReport, 18);
  await waitForLabel(combat + "/Round", `第 ${rounds} 回合 · 战斗结束`);
  await tapControlOffset(page, tap, skipOrReport, -18);
  await shown(battleReport + "/ReportTitle");
  const content = reportScroll + "/Content";
  const first = content + "/Entries:1";
  const end = content + "/Entries:final";
  assert.equal(await label(content + `/Round:${rounds}`), `第 ${rounds} 回合`);
  assert.ok(await fontSize(first) * designScale(page) >= 14, "战报正文显示至少 14 CSS px");
  assert.equal(await label(battleReport + "/Outcome"), rounds === 25 ? "战斗平局" : "战斗胜利");
  if (rounds === 9) assert.match(await label(first), /国王重击[\s\S]*一枕春芽/);
  const scrollPosition = () => page.evaluate((path) => window.firstFightTest.scrollPosition(path), reportScroll);
  const [top, max] = await scrollPosition();
  assert.ok(Math.abs(top) < 2 && max > 0, "首次打开从顶部开始，可向下滚动");
  const summary = battleReport + "/Summary";
  const headingPoint = () => page.evaluate((path) => window.firstFightTest.point(path, 0, 0), summary);
  const pinned = await headingPoint();

  await tap(combat + "/Play");
  assert.equal(await visible(battleReport), true, "点战报背后的重播不能穿透弹层");
  for (let swipe = 0; swipe < 14; swipe++) {
    const [offset, limit] = await scrollPosition();
    if (offset >= limit - 2) break;
    await drag({ path: reportScroll, y: -335 }, { path: reportScroll, y: 335 });
  }
  await page.waitForFunction(({ scroll, end }) => window.firstFightTest.contains(scroll, end), { scroll: reportScroll, end });
  assert.deepEqual(await headingPoint(), pinned, "滚动时胜负摘要固定");
  assert.match(await label(end), rounds === 25 ? /老鼠侍卫.*\/9999/ : /斯芬克斯猫.*\//);

  await tapControlOffset(page, tap, battleReport + "/CloseReport", 18);
  assert.equal(await visible(battleReport), false);
  await tapControlOffset(page, tap, skipOrReport, 18);
  await shown(battleReport + "/ReportTitle");
  assert.ok(Math.abs((await scrollPosition())[0]) < 2, "重开时回到摘要和第一屏");
  await tapControlOffset(page, tap, battleReport + "/CloseReport", -18);
  await tapControlOffset(page, tap, combat + "/Play", -18);
  await waitForLabel(skipOrReport + "/Caption", "跳过");
  assert.deepEqual(errors, []);
  const { width, height } = page.viewportSize();
  console.log(`${width}×${height} ${rounds} 回合战报通过：固定字号和摘要、触摸滚至终局、关闭与重播。`);
}

async function runHunt(page, origin) {
  const { errors, shown, visible, label, fontSize, spriteIs, tap, drag } = await openGame(page, origin, { roll: 0 });
  const orangeSlot = preparation + "/BoardSlot:1";
  const huntIcon = openingSynergies + "/Icon:hunt";
  await tap(chapter);
  await tap(shop + "/Candidates/Offer:orange");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(bench + "/Portrait");
  assert.equal(await label(hunt + "/Count"), "1/2 · 差 1 只");
  const checkHuntPreview = async () => {
    assert.equal(await label(synergyBar + "/Heading"), "羁绊 · 落位预览");
    assert.equal(await label(hunt + "/Status"), "2 档已激活");
    assert.equal(await label(hunt + "/Count"), "2/3 · 差 1 只");
  };
  await drag(bench, orangeSlot, checkHuntPreview, bench);
  assert.equal(await label(synergyBar + "/Heading"), "羁绊");
  assert.equal(await label(hunt + "/Status"), "未激活", "撤回拖拽后应恢复已上阵状态");
  assert.equal(await label(hunt + "/Count"), "1/2 · 差 1 只");
  assert.equal(await visible(bench + "/Portrait"), true);
  await drag(bench, orangeSlot, checkHuntPreview);
  await shown(preparation + "/Deployment:1");
  await page.waitForFunction(path => {
    const test = window.firstFightTest;
    const name = test.frameName(path);
    if (!name?.startsWith("idle-")) return false;
    test.firstOrangeIdle ??= name;
    return name !== test.firstOrangeIdle;
  }, deployment(1));
  assert.equal(await label(hunt + "/Status"), "2 档已激活");
  assert.equal(await label(hunt + "/Count"), "2/3 · 差 1 只");
  assert.equal(await label(hunt + "/Effect"), "成员攻击 +20%");
  assert.equal(await spriteIs(hunt + "/Icon", "ui/icon/hunt"), true);
  await drag(orangeSlot, bench, async () => {
    assert.equal(await label(hunt + "/Count"), "1/2 · 差 1 只", "预览橘猫下场时应少计一只");
    assert.equal(await label(hunt + "/Status"), "未激活");
  }, orangeSlot);
  assert.equal(await label(hunt + "/Status"), "2 档已激活", "撤回下场预览后应恢复激活");

  await watchBattleSynergies(page);
  await tap(preparation + "/StartFight");
  await shown(huntIcon);
  assert.equal(await spriteIs(huntIcon, "ui/icon/hunt"), true);
  assert.equal(await label(openingSynergies + "/Tier:hunt"), "捕猎 2 档");
  assert.equal(await label(openingSynergies + "/Effect:hunt"), "成员攻击 +20%");
  const openingFontSize = await fontSize(openingSynergies + "/Effect:hunt");
  assert.ok(openingFontSize >= 19, `开场羁绊效果应可在手机上阅读，实际字号为 ${openingFontSize}`);
  await shown(result + "/ResultTitle");
  assert.deepEqual(await page.evaluate(() => window.firstFightTest.observedSynergies), { opening: true, trigger: false },
    "捕猎 2 档只在开场展示持续属性加成");

  const reward = await page.evaluate((path) => window.firstFightTest.children(path, "Enhancement:")[0], result);
  await tap(result + "/" + reward);
  await tap(shop + "/Candidates/Offer:lihua");
  await tap(catDetails + "/ConfirmRecruit");
  await tap(preparation + "/ShopToggle");
  await drag(bench, preparation + "/BoardSlot:2");
  assert.equal(await label(hunt + "/Status"), "3 档已激活");
  await tap(preparation + "/StartFight");
  await shown(huntIcon);
  assert.equal(await label(openingSynergies + "/Tier:hunt"), "捕猎 3 档");
  await page.waitForFunction(() => {
    const { children, spriteIs, visible } = window.firstFightTest;
    const matchingIcon = (children("Combat", "player:") ?? []).some(
      (id) => spriteIs(`Combat/${id}/SynergyTrigger`, "ui/icon/hunt"));
    return matchingIcon && (children("Combat", "enemy:") ?? []).some((id) => visible(`Combat/${id}/HuntMark`));
  });
  await tap(combat + "/SkipOrReport");
  await shown(result + "/ResultTitle");
  assert.deepEqual(errors, [], "捕猎验收期间浏览器应无错误");
  console.log("羁绊对照通过：美短＋橘猫开场展示捕猎 2 档与攻击 +20%；加入狸花后，真实标记闪出同一捕猎图标。");
}

async function runShortOffers(page, origin) {
  // This isolated save opens chapter two with only two eligible candidates beyond its gifted cat.
  const { errors, shown, label, tap, candidates } = await openGame(page, origin, { progress: {
    clearedChapterIds: ["chapter-1"],
    unlockedCatIds: ["american"],
  } });
  await tap("ChapterSelection/Chapter:chapter-2");
  await shown(shop + "/Candidates/Offer:british");
  assert.deepEqual((await candidates()).sort(), ["Offer:american", "Offer:british"]);
  assert.equal(await label(shop + "/RecruitTitle"), "招募 · 2 名候选");
  await tap(shop + "/Candidates/Offer:british");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(bench + "/Portrait");
  await tap(preparation + "/ShopToggle");
  await tap(shop + "/Candidates/Refresh");
  await shown(shop + "/Candidates/Offer:american");
  assert.deepEqual(await candidates(), ["Offer:american"]);
  assert.equal(await label(shop + "/RecruitTitle"), "招募 · 1 名候选");
  await tap(shop + "/Candidates/Offer:american");
  await shown(catDetails);
  assert.equal(await label(catDetails + "/ConfirmRecruit/Caption"), "招募 · 2 金币");
  await tap(catDetails + "/CloseCatDetail");
  assert.deepEqual(await candidates(), ["Offer:american"]);
  assert.equal(await label(shop + "/Gold"), "4");
  await tap(shop + "/Candidates/Offer:american");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(shop + "/Candidates/ShopStatus");
  assert.deepEqual(await candidates(), []);
  assert.equal(await label(shop + "/Gold"), "2");
  assert.deepEqual(errors, [], "少量候选验收期间浏览器应无错误");
  console.log("少量候选通过：实际显示 2 名和 1 名候选，付费招募确认后才扣金币。");
}

async function runFeedback(page, origin) {
  const { errors, label, waitForLabel, visible, fontSize } = await openGame(page, origin + "?battleTest=feedback");
  const guard = combat + "/enemy:0";
  await waitForLabel(combat + "/Detail", "老鼠侍卫长 -5.5 HP（护盾吸收 22.5）");
  await fontSize(guard + "/Absorbed");
  assert.equal(await visible(guard + "/HuntMark"), true);
  const coversMark = await page.evaluate((path) => window.firstFightTest.overlaps(path + "/Absorbed", path + "/HuntMark"), guard);
  assert.equal(coversMark, false, "吸收浮字与捕猎标记应分别可读");

  for (const [detail, title] of [
    ["孟加拉猫 +14.4 HP", "苏格兰折耳猫 · 一枕春芽"],
    ["老鼠侍卫长 +21 HP", "老鼠医师 · 鼠医治疗"],
    ["孟加拉猫 +4.5 HP", "亲和羁绊 · 治疗"],
    ["孟加拉猫 +16.1 HP", "强化 · 回合末治疗"],
  ]) {
    await waitForLabel(combat + "/Detail", detail);
    assert.equal(await label(combat + "/Action"), title, `治疗应标明来源：${detail}`);
  }
  assert.deepEqual(errors, [], "固定战况播放应无浏览器或资源错误");
  console.log("十单位反馈通过：折耳、鼠医、亲和羁绊与回合末强化各自显示正确来源。");
}

async function runOpeningPacing(page, origin) {
  const { errors, waitForLabel } = await openGame(page, origin + "?battleTest=feedback");
  await page.evaluate((combat) => {
    const { children, visible, label } = window.firstFightTest;
    const opening = { parallel: 0, synergies: false };
    window.firstFightTest.openingPacing = opening;
    function sample(now) {
      if (visible(combat)) {
        opening.start ??= now;
        opening.synergies ||= visible(combat + "/OpeningSynergies");
        if (label(combat + "/Action") === "开场护盾") {
          const shielded = children(combat, "player:").filter((unit) =>
            visible(`${combat}/${unit}/Effect`) && visible(`${combat}/${unit}/ShieldFill`));
          opening.parallel = Math.max(opening.parallel, shielded.length);
        }
        if (label(combat + "/Detail") === "老鼠侍卫长 -5.5 HP（护盾吸收 22.5）") {
          opening.firstDamage = now;
          return;
        }
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, combat);
  await waitForLabel(combat + "/Detail", "老鼠侍卫长 -5.5 HP（护盾吸收 22.5）");
  await page.waitForFunction(() => window.firstFightTest.openingPacing.firstDamage !== undefined);
  const { start, firstDamage, parallel, synergies } = await page.evaluate(() => window.firstFightTest.openingPacing);
  const elapsed = Math.round(firstDamage - start);
  assert.ok(elapsed <= 2500, `十单位开场至首次扣血应不超过 2500 ms，实测 ${elapsed} ms`);
  assert.equal(parallel, 6, "六份开场强化护盾应同拍显示");
  assert.ok(synergies, "开场仍展示已激活羁绊");
  assert.deepEqual(errors, []);
  console.log(`十单位开场通过：6 份开场护盾同拍，${elapsed} ms 首次扣血。`);
}

async function runBattleLoading(page, origin) {
  const { errors, shown, visible, waitForLabel, tap, drag } = await openGame(page, origin);
  await tap(chapter);
  await shown(shop);
  await tap(shop + "/Candidates/Offer:sphynx");
  await tap(catDetails + "/ConfirmRecruit");
  await shown(bench + "/Portrait");
  await page.evaluate(async () => {
    const { resources } = await window.System.import("cc");
    const load = resources.load;
    let resume;
    window.firstFightTest.releaseMotions = (fail) => {
      resources.load = load;
      resume?.(fail);
    };
    resources.load = function (path, ...args) {
      if (path === "generated/units/american/attack/1/spriteFrame") {
        resume = (fail) => {
          if (fail) args[args.length - 1](new Error("pacing test motion load"));
          else load.call(this, path, ...args);
        };
      } else {
        return load.call(this, path, ...args);
      }
    };
  });
  const startFight = preparation + "/StartFight";
  const [benchPoint, rearPoint, buttonPoint] = await page.evaluate((paths) =>
    paths.map((path) => window.firstFightTest.point(path, 0, 0)), [bench, rear, startFight]);
  const dragStart = { ...benchPoint, id: 101 };
  const dragEnd = { ...rearPoint, id: 101 };
  const startTap = { ...buttonPoint, id: 102 };
  const touch = (type, active, changed) => page.evaluate(({ type, active, changed }) => {
    const canvas = document.querySelector("#GameCanvas");
    const contact = ({ id, x, y }) => new Touch({ identifier: id, target: canvas,
      clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y });
    canvas.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: active.map(contact),
      targetTouches: active.map(contact), changedTouches: changed.map(contact) }));
  }, { type, active, changed });
  await touch("touchstart", [dragStart], [dragStart]);
  await touch("touchmove", [dragEnd], [dragEnd]);
  await shown(dragOverlay);
  await touch("touchstart", [dragEnd, startTap], [startTap]);
  await touch("touchend", [dragEnd], [startTap]);
  assert.equal(await visible(preparation), true, "等动作资源时备战场景仍可见");
  await waitForLabel(startFight + "/Caption", "载入战斗动作…");
  await touch("touchend", [], [dragEnd]);
  assert.equal(await visible(preparation + "/Deployment:4"), false, "开战后松开已在拖动的手指不能改变阵容");
  assert.equal(await visible(dragOverlay), false, "进入加载时清除未完成拖拽的预览");
  assert.equal(await visible(bench + "/Portrait"), true, "开战后猫保持在原候补位");
  assert.equal(await page.evaluate((path) => window.firstFightTest.interactable(path), startFight), false);
  await tap(preparation + "/ShopToggle");
  assert.equal(await visible(shop), false, "加载时锁定备战输入");
  assert.equal(await visible(combat), false, "载入未结束前不进入回放");
  await page.evaluate(() => window.firstFightTest.releaseMotions(true));
  await waitForLabel(startFight + "/Caption", "开战");
  assert.equal(await page.evaluate((path) => window.firstFightTest.interactable(path), startFight), true);
  assert.equal(await visible(preparation), true, "资源失败后在原备战界面允许重试");
  assert.equal(await visible(combat), false);
  await drag(bench, rear);
  await shown(preparation + "/Deployment:4");
  await tap(startFight);
  await shown(combat + "/player:4/Body");
  assert.equal(await visible(preparation), false);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /pacing test motion load/);
  console.log("战斗加载通过：保留备战场景，锁定输入，模拟载入失败后可重试并进入回放。");
}

async function runCompactHud(page, origin) {
  const { errors, label, tap, visible, waitForLabel, fontSize } = await openGame(page, origin + "?battleTest=feedback");
  const detail = combat + "/Detail";
  const action = combat + "/Action";
  const hud = () => page.evaluate((combat) => {
    const { children, visible } = window.firstFightTest;
    const units = [...children(combat, "enemy:"), ...children(combat, "player:")];
    const withNode = (name) => units.filter((unit) => visible(`${combat}/${unit}/${name}`)).sort();
    return { bars: withNode("HealthTrack"), names: withNode("Name"), values: withNode("Health"),
      actors: withNode("ActorFocus"), targets: withNode("TargetFocus") };
  }, combat);

  await waitForLabel(action, "羁绊已激活");
  const opening = await hud();
  assert.equal(opening.bars.length, 10, "开场保留十个单位的生命条");
  assert.deepEqual(opening.names, [], "满阵站位不常驻长名");
  assert.deepEqual(opening.values, [], "开场只显示生命条和状态");

  await waitForLabel(detail, "老鼠侍卫长 -5.5 HP（护盾吸收 22.5）");
  const damaged = await hud();
  assert.deepEqual(damaged.actors, ["player:1"]);
  assert.deepEqual(damaged.targets, ["enemy:0"]);
  assert.deepEqual(damaged.values, ["enemy:0", "player:1"]);
  assert.equal(await label(combat + "/enemy:0/Health"), "144.5 / 150");
  assert.ok(await fontSize(combat + "/enemy:0/Health") >= 22, "聚焦生命数字使用独立于角色缩放的字号");
  assert.equal(await label(combat + "/player:1/ShieldAmount"), "8.5");
  assert.equal(await visible(combat + "/player:2/ShieldFill"), true, "旁观单位继续显示护盾状态");
  assert.equal(await visible(combat + "/player:2/ShieldAmount"), false, "旁观单位收起精确盾量");

  await waitForLabel(detail, "孟加拉猫 +14.4 HP");
  const healed = await hud();
  assert.deepEqual(healed.actors, ["player:2"]);
  assert.deepEqual(healed.targets, ["player:0"]);
  assert.deepEqual(healed.values, ["player:0", "player:2"]);

  await waitForLabel(detail, "孟加拉猫 +4.5 HP");
  const synergy = await hud();
  assert.deepEqual(synergy.actors, [], "亲和治疗没有单位施法者");
  assert.deepEqual(synergy.targets, ["player:0"]);
  assert.deepEqual(synergy.values, ["player:0"]);

  await tap(combat + "/SkipOrReport");
  await waitForLabel(combat + "/Round", "第 9 回合 · 战斗结束");
  const terminal = await hud();
  assert.deepEqual(terminal.actors, []);
  assert.deepEqual(terminal.targets, []);
  assert.deepEqual(terminal.values, [], "跳过后清除上个动作的聚焦 HUD");
  await tap(combat + "/Play");
  await waitForLabel(action, "羁绊已激活");
  assert.deepEqual(await hud(), opening, "重播开场还原全部生命条与默认层级");
  assert.deepEqual(errors, []);
  const { width, height } = page.viewportSize();
  console.log(`十单位 HUD ${width}×${height} 通过：常驻状态、攻防/治疗焦点与重播恢复。`);
}

async function runBengalMotion(page, origin, hits) {
  const fixture = hits === 1 ? "bengal-one" : "bengal-two";
  const { errors, tap, label, waitForLabel } = await openGame(page, `${origin}?battleTest=${fixture}`);
  await watchAttackFrames(page, "player:0", "bengal");
  await waitForLabel(combat + "/Round", "第 1 回合 · 战斗结束");
  const frames = (await attackFrames(page)).filter(({ action }) => action.endsWith("摘星落桂"));
  const firstIndex = frames.findIndex(({ detail }) => detail.startsWith("第 1 段"));
  const secondIndex = frames.findIndex(({ detail }) => detail.startsWith("第 2 段"));
  assertContact(frames[firstIndex], hits === 1 ? "0 / 10" : "24 / 35", hits === 1 ? "-10" : "-11", `${hits} 段战况的首击`, hits === 1 ? "starSoft" : "starRise");
  assert.ok(frames.slice(0, firstIndex).some(({ pose }) => pose === "starPrep"), "首击前应显示预备姿势");
  if (hits === 1) {
    assert.equal(secondIndex, -1, "首段击杀只显示一次命中");
  } else {
    assertContact(frames[secondIndex], "0 / 35", "-24", "第二段命中首帧", "starLand");
    assert.ok(frames[secondIndex].offsetY < frames[firstIndex].offsetY, "第二段应朝目标再次发力");
    const between = frames.slice(firstIndex + 1, secondIndex);
    assert.ok(between.some(({ offsetY }) => offsetY < frames[secondIndex].offsetY), "两段之间应腾空收爪");
    assert.ok(between.every(({ pose }) => pose === "starRise"), "第二段之前不可回到待机");
  }
  assert.ok(frames.slice((hits === 1 ? firstIndex : secondIndex) + 1).some(({ pose, offsetY }) =>
    pose === (hits === 1 ? "starSoft" : "starLand") && Math.abs(offsetY) < 1),
    "最后一段命中后显示收招姿势");
  const terminal = await label(combat + "/Detail");
  assert.match(terminal, /孟加拉猫 90\/90（盾 10\.8）/);
  await tap(combat + "/Play");
  await tap(combat + "/SkipOrReport");
  await waitForLabel(combat + "/Round", "第 1 回合 · 战斗结束");
  assert.equal(await label(combat + "/Detail"), terminal);
  assert.deepEqual(errors, []);
  console.log(`${fixture} 通过：${hits} 段动作与受击、生命及飘字同帧，收招和跳过终局正确。`);
}

async function runSheetMotion(page, origin, cat) {
  const { errors, tap, shown } = await openGame(page, origin + "?battleTest=" + cat + "-v4");
  const body = combat + "/player:0/Body";
  await shown(body);
  // Sample rendered frames, tolerating dropped frames on slower headless browsers.
  await page.waitForFunction(({ path, cat }) => {
    const test = window.firstFightTest;
    const seen = test.motionFrames ??= {};
    const frame = test.frameName(path);
    if (!frame) return false;
    const name = frame.split("-")[0];
    const order = test.motionOrder ??= [];
    if (order.at(-1) !== name) order.push(name);
    (seen[name] ??= new Set()).add(frame);
    return (cat !== "orange" || seen.stretch?.size >= 2) &&
      [...(cat === "american" ? ["coil", "whirl"] : ["crouch", "leap"]), "hit", "windup", "swipe", "cheer", "idle"]
      .every(key => seen[key]?.size >= 2) && name === "idle" && seen.idle.size >= 20;
  }, { path: body, cat });
  if (cat === "american") {
    const order = await page.evaluate(() => window.firstFightTest.motionOrder);
    assert.deepEqual(order.filter(k => ["coil", "whirl", "windup", "swipe"].includes(k)),
      ["coil", "whirl", "windup", "swipe"]);
  }
  if (cat === "lihua") {
    const order = await page.evaluate(() => window.firstFightTest.motionOrder);
    assert.deepEqual(order.filter(k => ["stretch", "crouch", "leap", "windup", "swipe"].includes(k)),
      ["crouch", "leap", "windup", "swipe"]);
  }
  await tap(combat + "/Play");
  await page.waitForFunction(({ path, first }) => window.firstFightTest.frameName(path)?.startsWith(first),
    { path: body, first: { orange: "stretch-", american: "coil-", lihua: "crouch-" }[cat] });
  await tap(combat + "/SkipOrReport");
  await page.waitForFunction(path => window.firstFightTest.frameName(path)?.startsWith("cheer-"), body);
  await page.waitForFunction(path => window.firstFightTest.frameName(path)?.startsWith("idle-"), body);
  assert.deepEqual(errors, []);
  console.log(cat === "american" ? "美国短毛猫通过待机、银纹卷风、普攻、受击、胜利、重播与跳过检查。" :
    cat === "orange" ? "橘猫 V4 通过：待机、伸展、腾扑、拍击、受击、胜利、重播与跳过。" :
    "狸花猫 A 通过：待机、低扑、直爪、受击、胜利、重播与跳过。");
}

async function runCourtyard(page, origin) {
  const { errors, shown, spriteIs } = await openGame(page, origin + "?battleTest=courtyard");
  await shown(combat + "/Action");
  assert.ok(await spriteIs(combat + "/Battlefield", "field/courtyard"));
  const counts = await page.evaluate(root => ["player:", "enemy:", "player tile", "enemy tile", "Meadow"]
    .map(prefix => window.firstFightTest.children(root, prefix).length), combat);
  assert.deepEqual(counts, [6, 3, 0, 0, 0]);
  const feet = await page.evaluate(root => ["player:", "enemy:"].map(side =>
    window.firstFightTest.children(root, side).sort().map(id => window.firstFightTest.position(root + "/" + id))), combat);
  assert.deepEqual(feet, [
    [[-15, 4], [-210, -44], [144, -84], [-252, -210], [-66, -277], [153, -245]],
    [[114, 140], [12, 240], [233, 208]],
  ], "庭院脚底坐标应与站位基准一致");
  await shown(combat + "/AttackTrail");
  assert.deepEqual(errors, []);
  console.log("庭院通过：六猫三鼠、隐藏格位、满员无补景、出手轨迹。");
}

async function main() {
  const server = await startLocalServer(0);
  let browser;
  try {
    const executablePath = chromium.executablePath();
    browser = await chromium.launch({
      ...(existsSync(executablePath) ? { executablePath } : { channel: "chrome" }),
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    });
    const origin = `http://127.0.0.1:${server.address().port}/`;
    async function runOnFreshPage(run, input = "touch") {
      const isMobile = input === "touch";
      const viewport = isMobile ? { width: 390, height: 844 } : { width: 960, height: 900 };
      const page = await browser.newPage({ viewport, isMobile, hasTouch: isMobile });
      try {
        page.setDefaultTimeout(20_000);
        return await run(page, origin);
      } finally {
        await page.close();
      }
    }
    if (process.argv.includes("--feedback")) {
      await runOnFreshPage(runFeedback);
      return;
    }
    if (process.argv.includes("--pacing")) {
      await runOnFreshPage(runOpeningPacing);
      await runOnFreshPage(runBattleLoading);
      await runOnFreshPage(runFirstFight);
      return;
    }
    if (process.argv.includes("--first-fight")) return await runOnFreshPage(runFirstFight);
    if (process.argv.includes("--courtyard")) return await runOnFreshPage(runCourtyard);
    if (process.argv.includes("--american")) return await runOnFreshPage((page, origin) => runSheetMotion(page, origin, "american"));
    if (process.argv.includes("--lihua")) return await runOnFreshPage((page, origin) => runSheetMotion(page, origin, "lihua"));
    if (process.argv.includes("--orange")) {
      await runOnFreshPage((page, origin) => runSheetMotion(page, origin, "orange"));
      return await runOnFreshPage(runHunt);
    }
    if (process.argv.includes("--motion")) {
      await runOnFreshPage((page, origin) => runBengalMotion(page, origin, 2));
      await runOnFreshPage((page, origin) => runBengalMotion(page, origin, 1));
      return;
    }
    if (process.argv.includes("--hud")) {
      for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
        await runOnFreshPage(async (page, origin) => {
          await page.setViewportSize(viewport);
          await runCompactHud(page, origin);
        });
      }
      return;
    }
    if (process.argv.includes("--report")) {
      for (const viewport of [{ width: 320, height: 568 }, { width: 360, height: 640 }]) {
        for (const rounds of [9, 25]) {
          await runOnFreshPage(async (page, origin) => {
            await page.setViewportSize(viewport);
            await runReport(page, origin, rounds);
          });
        }
      }
      return;
    }
    for (const input of ["mouse", "touch"]) {
      await runOnFreshPage((page, origin) => runFormation(page, origin, input), input);
    }
    if (!process.argv.includes("--formation")) {
      const completed = await runOnFreshPage(runFirstFight);
      await runOnFreshPage((page, origin) => runSkippedFirstFight(page, origin, completed));
      await runOnFreshPage(runHunt);
      await runOnFreshPage(runShortOffers);
      await runOnFreshPage(runFeedback);
      await runOnFreshPage(runOpeningPacing);
      await runOnFreshPage(runBattleLoading);
      await runOnFreshPage(runCompactHud);
      await runOnFreshPage(runCourtyard);
      for (const cat of ["orange", "lihua", "american"]) {
        await runOnFreshPage((page, origin) => runSheetMotion(page, origin, cat));
      }
      await runOnFreshPage((page, origin) => runReport(page, origin, 9));
      for (const hits of [1, 2]) await runOnFreshPage((page, origin) => runBengalMotion(page, origin, hits));
    }
  } finally {
    try {
      await browser?.close();
    } finally {
      await new Promise((closed) => server.close(closed));
    }
  }
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
