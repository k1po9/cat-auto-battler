import { Asset, BitmapFont, JsonAsset, resources, SpriteFrame } from "cc";
import { loadMotion, type MotionLibrary, type SheetSpec } from "./replay/SheetPlayer";
import { loadSkillEffects } from "./replay/SkillEffects";
import type { FormalGameData } from "../generated/core/bootstrap.js";
import type { BattleStats } from "../generated/core/contracts/battle.js";

export interface BattleFixture {
  id: string;
  name: string;
  players: string[];
  enemies: { id: string; slotId?: number; rangeRequired?: number; stats?: Partial<BattleStats> }[];
  enhancements?: string[];
}

const feedbackNames = ["skill", "shield", "absorb", "heal", "retire", "heavyStrike"] as const;
export type FeedbackName = typeof feedbackNames[number];

interface FrameSpec {
  path: string;
  durationMs: number | null;
  groundY: number;
}

interface UnitArtSpec {
  motion?: SheetSpec;
  canvas: [number, number];
  facing: "left" | "right";
  portrait: string;
  idle: FrameSpec[];
  attack: FrameSpec[];
  hit: FrameSpec[];
}

export interface MotionFrame {
  image: SpriteFrame;
  seconds: number;
  groundY: number;
}

export interface UnitPose {
  formationMotion?: () => Promise<MotionLibrary>;
  motion?: MotionLibrary;
  canvas: [number, number];
  facing: "left" | "right";
  idle: MotionFrame;
}

export interface UnitArt extends UnitPose {
  skillEffects?: MotionLibrary;
  attack: MotionFrame[];
  hit: MotionFrame[];
}

function load<T extends Asset>(path: string, type: new () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    resources.load(`generated/${path}`, type, (error, asset) => {
      if (error) reject(error);
      else resolve(asset);
    });
  });
}

async function sprite(path: string): Promise<SpriteFrame> {
  return load(`${path}/spriteFrame`, SpriteFrame);
}

async function frames(specs: readonly FrameSpec[]): Promise<MotionFrame[]> {
  return Promise.all(specs.map(async (spec) => ({
    image: await sprite(spec.path), seconds: (spec.durationMs ?? 0) / 1000, groundY: spec.groundY,
  })));
}

const sceneSprites = [
  "field/background", "field/courtyard", "field/slot", "ui/header", "ui/panel", "ui/report",
  "field/selected", "field/vacant", "field/swap", "ui/bench", "ui/shop", "ui/shopStatus",
  "ui/card/common", "ui/card/rare", "ui/card/precious", "ui/icon/gold", "ui/icon/normal",
  "ui/icon/hunt", "ui/icon/guard", "ui/icon/explore", "ui/icon/affinity",
  "ui/icon/elite", "ui/icon/boss", "ui/icon/locked", "ui/icon/cleared",
  "ui/chapter/card", "ui/chapter/free", "ui/chapter/hunt", "ui/chapter/guard", "ui/chapter/explore",
  "ui/chapter/fightPending", "ui/chapter/fightNext", "ui/chapter/fightComplete", "ui/chapter/selection",
  "ui/chapter/synergyAvailable", "ui/chapter/synergySelected", "ui/chapter/synergyLocked",
  "ui/result/victory", "ui/result/defeat", "ui/result/clear", "ui/result/reward",
  "ui/primary/normal", "ui/primary/pressed", "ui/primary/disabled", "ui/secondary/normal", "ui/secondary/pressed", "ui/secondary/disabled",
  "feedback/hpBase", "feedback/hpPlayer", "feedback/hpEnemy", "feedback/shieldBar", "feedback/huntMark",
] as const;

export async function loadBattleFixture(): Promise<BattleFixture | undefined> {
  const location = globalThis.location;
  if (!location || !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
  const id = new URLSearchParams(location.search).get("battleTest");
  if (!id) return;
  const { json } = await load("data/phase3-battles", JsonAsset);
  const fixture = (json as BattleFixture[]).find((entry) => entry.id === id);
  if (!fixture) throw new Error(`Unknown battle fixture: ${id}`);
  return fixture;
}

export async function loadGameAssets() {
  const [catalog, enemies, skills, economy, rules, rewards, presentation, pictures] = await Promise.all([
    load("data/catalog", JsonAsset), load("data/enemies", JsonAsset), load("data/skills", JsonAsset),
    load("data/economy", JsonAsset),
    load("data/battle-rules", JsonAsset),
    load("data/rewards", JsonAsset),
    load("presentation", JsonAsset),
    Promise.all(sceneSprites.map(async (key) => [key, await sprite(key)] as const)),
  ]);
  const unitSpecs = presentation.json as Record<string, UnitArtSpec>;
  const art = await Promise.all(Object.keys(unitSpecs).map(async (id) => {
    const art = unitSpecs[id];
    const [[idle], portrait, motion] = await Promise.all([
      frames(art.idle), sprite(art.portrait), art.motion && loadMotion(art.motion, "idle"),
    ]);
    const pose: UnitPose = { canvas: art.canvas, facing: art.facing, idle, motion };
    if (art.motion?.sheets.some(sheet => sheet.ranges.listen)) {
      // Only deployed cats need the occasional listening pose. Reuse the idle frames.
      let pending: Promise<MotionLibrary> | undefined;
      pose.formationMotion = () => pending ??= loadMotion(art.motion, "formation").then(({ listen }) => {
        const rest = motion.idle;
        if (id === "russian") {
          // Four breaths before the first glance, then one full recovery breath.
          return { idle: { frames: [...Array(4).fill(rest.frames).flat(), ...listen.frames, ...rest.frames],
            seconds: 5 * rest.seconds + listen.seconds } };
        }
        const cycles = (id === "bengal" || id === "tuxedo" || id === "british") ? 4 : ["siamese", "sphynx", "fold", "siberian", "norwegian"].includes(id) ? 3 : 2;
        return { idle: { frames: [...Array(cycles).fill(rest.frames).flat(), ...listen.frames],
          seconds: cycles * rest.seconds + listen.seconds } };
      }).catch(error => {
        pending = undefined;
        throw error;
      });
    }
    return { id, pose, portrait };
  }));
  const poses = new Map(art.map(({ id, pose }) => [id, pose]));
  const portraits = new Map(art.map(({ id, portrait }) => [id, portrait]));
  const data: FormalGameData = {
    catalog: catalog.json as FormalGameData["catalog"],
    enemies: enemies.json as FormalGameData["enemies"],
    skills: skills.json as FormalGameData["skills"],
    rules: rules.json as FormalGameData["rules"],
    economy: economy.json as FormalGameData["economy"],
    rewards: rewards.json as FormalGameData["rewards"],
  };
  const battleMotion = new Map<string, Promise<MotionLibrary>>();
  async function loadUnits(ids: readonly string[]): Promise<Map<string, UnitArt>> {
    const unique = Array.from(new Set(ids));
    return new Map(await Promise.all(unique.map(async (id) => {
      const art = unitSpecs[id];
      if (art.motion && !battleMotion.has(id)) {
        const pending = loadMotion(art.motion, "battle");
        const loaded = id === "american" ? Promise.all([pending, loadMotion(art.motion, "formation")])
          .then(([battle, { listen }]) => {
            // The first tag lasts 48 frames. Hold the last listening pose for the final two.
            const frames = [...listen.frames, listen.frames[listen.frames.length - 1],
              listen.frames[listen.frames.length - 1], ...battle.coil.frames];
            return { ...battle, listenCoil: { frames, seconds: frames.length * art.motion.frameMs / 1000 } };
          }) : pending;
        battleMotion.set(id, loaded.catch(error => {
          battleMotion.delete(id);
          throw error;
        }));
      }
      const [attack, hit, extra, skillEffects] = await Promise.all([
        frames(art.attack), frames(art.hit), battleMotion.get(id), loadSkillEffects(id),
      ]);
      const motion = extra && { ...poses.get(id).motion, ...extra };
      if (id === "sphynx" && motion && skillEffects?.warm) {
        const segment = (from: number, to: number) => ({
          frames: skillEffects.warm.frames.slice(from, to), seconds: (to - from) * .04,
        });
        motion.warmApproach = segment(0, 14);
        motion.warmLean = segment(14, 28);
        motion.warmReach = segment(28, 35);
        motion.warmSwipe = segment(35, 44);
      }
      if (id === "tuxedo" && motion && skillEffects) {
        // Keep the first 14 range frames before the normal windup. No target uses the full return.
        motion.kiteLook = { frames: motion.range.frames.slice(0, 14), seconds: .56 };
      }
      if (id === "fold" && motion && skillEffects) {
        // Approved first draft: 10 frames leaning, 3 releasing the tail, then windup 3–6.
        motion.foldLean = { frames: motion.cling.frames.slice(0, 10), seconds: .40 };
        motion.foldReach = {
          frames: [...motion.cling.frames.slice(14, 17), ...motion.windup.frames.slice(3, 7)], seconds: .28,
        };
      }
      if (id === "bengal" && motion) {
        // A lethal first hit skips the slam. Reuse the small victory jump's landing.
        const frames = [...motion.rise.frames.slice(0, 9), ...motion.cheer.frames.slice(12, 20), motion.idle.frames[0]];
        motion.shortLeap = { frames, seconds: frames.length * art.motion.frameMs / 1000 };
      }
      return [id, { ...poses.get(id), attack, hit, motion, skillEffects }] as const;
    })));
  }
  async function loadFeedback() {
    const [damageFont, healFont, effects] = await Promise.all([
      load("feedback/damage", BitmapFont), load("feedback/heal", BitmapFont),
      Promise.all(feedbackNames.map(async (key) => [
        key, await Promise.all(Array.from({ length: 5 }, (_, i) => sprite(`feedback/${key}/${i + 1}`))),
      ] as const)),
    ]);
    return { damageFont, healFont, effects: new Map(effects) };
  }
  return { data, sprites: new Map<string, SpriteFrame>(pictures), poses, portraits, loadUnits, loadFeedback };
}

export type GameAssets = Awaited<ReturnType<typeof loadGameAssets>>;
export type BattleFeedback = Awaited<ReturnType<GameAssets["loadFeedback"]>>;
