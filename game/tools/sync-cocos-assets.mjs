import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const game = new URL("../", import.meta.url);
const art = new URL("../art/", game);
const output = new URL("cocos/assets/resources/generated/", game);
const json = async (path, base = game) => JSON.parse(await readFile(new URL(path, base), "utf8"));

async function copy(source, from, destination) {
  const file = new URL(destination, output);
  await mkdir(new URL("./", file), { recursive: true });
  await copyFile(new URL(source, from), file);
}

async function syncUnit(id, states, canvas, facing, portraitSource) {
  const portrait = `units/${id}/portrait`;
  await copy(portraitSource, art, `${portrait}.png`);
  const copied = await Promise.all(Object.entries(states).map(async ([state, frames]) => {
    const group = await Promise.all(frames.map(async ({ image, durationMs, groundY }, index) => {
      const path = `units/${id}/${state}/${index + 1}`;
      await copy(image, art, `${path}.png`);
      return { path, durationMs, groundY };
    }));
    return [state, group];
  }));
  return { canvas, facing, portrait, ...Object.fromEntries(copied) };
}

function enemyStates(id, { groundY, attackMs, hitMs }) {
  const frame = (file, durationMs) => ({ image: `鼠族棋子/${id}/${file}.png`, groundY, durationMs });
  return {
    idle: [frame("idle", null)],
    attack: ["attack_01_coil", "attack_02_swipe", "attack_03_retract"].map((file, i) => frame(file, attackMs[i])),
    hit: ["hit_01_flinch", "hit_02_settle"].map((file, i) => frame(file, hitMs[i])),
  };
}

const [presentation, catArt, catalog, enemies] = await Promise.all([
  json("art/presentation.json"), json("角色素材表.json", art),
  json("data/formal/catalog.json"), json("data/formal/enemies.json"),
]);

const characters = [
  ...catalog.cats.map(({ id }) => {
    const binding = presentation.cats[id];
    const character = catArt.characters.find((entry) => entry.id === binding?.artId);
    if (!character) throw new Error(`No battle artwork for ${id}`);
    return { id, states: character.states, canvas: catArt.battleCanvasPx, facing: binding.facing, portrait: character.portrait };
  }),
  ...enemies.archetypes.map(({ id }) => {
    const binding = presentation.enemyMotion;
    return { id, states: enemyStates(id, binding), canvas: [704, 512], facing: binding.facing, portrait: `鼠族棋子/${id}/portrait.png` };
  }),
];

const [units] = await Promise.all([
  Promise.all(characters.map(async ({ id, states, canvas, facing, portrait }) => [id, await syncUnit(id, states, canvas, facing, portrait)])),
  Promise.all(["catalog", "enemies", "skills", "economy", "battle-rules", "rewards"].map((name) => copy(`data/formal/${name}.json`, game, `data/${name}.json`))),
  copy("data/demo/phase3-battles.json", game, "data/phase3-battles.json"),
  Promise.all(Object.entries(presentation.feedback).flatMap(([key, source]) =>
    Array.from({ length: 5 }, (_, i) => copy(`战斗反馈/分帧/${source}/0${i + 1}.png`, art, `feedback/${key}/${i + 1}.png`)),
  )),
  Promise.all(Object.entries(presentation.assets).map(([key, source]) =>
    copy(source, art, key.includes(".") ? key : `${key}.png`),
  )),
]);
for (const [id, unit] of units) {
  const source = presentation.cats[id]?.motion;
  if (!source) continue;
  const file = new URL(source, art);
  unit.motion = await json(file);
  for (const sheet of unit.motion.sheets) {
    const path = `units/${id}/motion/${sheet.image.replace(/\.png$/, "")}`;
    await copy(sheet.image, file, path + ".png");
    sheet.image = path;
  }
}
await writeFile(new URL("presentation.json", output), `${JSON.stringify(Object.fromEntries(units), null, 2)}\n`);
console.log(`Cocos data and artwork synced for ${units.map(([id]) => id).join(", ")}.`);
