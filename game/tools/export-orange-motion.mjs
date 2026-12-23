import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Re-export from the approved, self-contained V4 preview. Normal builds use the checked-in sheets.
const preview = process.argv[2];
if (!preview) throw Error("Pass the local V4.html path");
const dest = new URL("../../art/战斗素材/02_橘猫/", import.meta.url);
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge" });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(preview).href);
  await page.waitForSelector("#strip button");
  const sheets = await page.evaluate(() => {
    toggle(false);
    // Keep anticipation and contact separate so damage events control the strike.
    const groups = [
      { idle: [0, 0, 2360] },
      { windup: [1, 310, 670], swipe: [1, 670, 1070], crouch: [2, 300, 700],
        leap: [2, 700, 1180], hit: [3, 450, 890] },
      { stretch: [4, 310, 1670], cheer: [5, 390, 1390] },
    ];
    return groups.map(group => {
      const width = 264, height = 192, columns = 7;
      const count = Object.values(group).reduce((n, [, start, end]) => n + (end - start) / 40, 0);
      const sheet = surface(columns * width, height * Math.ceil(count / columns));
      const ranges = {};
      let next = 0;
      for (const [key, [k, start, end]] of Object.entries(group)) {
        const clip = clips[k], frames = clip.versions[2];
        ranges[key] = [next, (end - start) / 40];
        for (let ms = start; ms < end; ms += 40) {
          const j = frames.findLastIndex(([at]) => at <= ms);
          const [at, id] = frames[j];
          const [x, y, rotation, zoom] = motion(clip.path, ms);
          const c = surface();
          c.translate(352, 445);
          if (k === 0) {
            const phase = 2 * Math.PI * ms / clip.ms;
            c.transform(1, 0, -.015 * Math.sin(phase), 1 + .012 * (1 - Math.cos(phase)), 0, 0);
          } else {
            c.translate(x, -y);
            c.rotate(rotation * Math.PI / 180);
            c.scale(zoom, zoom);
          }
          c.scale(-1, 1);
          c.translate(-352, -445);
          actor(c, id, 3, k, ms, clip.ms, Math.min(ms - at, (frames[j + 1]?.[0] ?? clip.ms) - ms));
          // Mirror back into the source-art convention, keeping the original pivot and aspect.
          sheet.save();
          sheet.translate((next % columns + 1) * width, Math.floor(next / columns) * height);
          sheet.scale(-1, 1);
          sheet.imageSmoothingQuality = "high";
          sheet.drawImage(c.canvas, 0, 0, width, height);
          sheet.restore();
          next++;
        }
      }
      return { ranges, png: sheet.canvas.toDataURL().split(",")[1] };
    });
  });
  const metadata = [];
  for (const {ranges, png} of sheets) {
    const name = Object.keys(ranges)[0];
    await writeFile(new URL(name + "-v4.png", dest), Buffer.from(png, "base64"));
    metadata.push({ image: name + "-v4.png", ranges });
  }
  await writeFile(new URL("motion.json", dest), JSON.stringify({
    width: 264, height: 192, columns: 7, frameMs: 40, sheets: metadata,
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
