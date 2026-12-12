// Seconds in replay time, distances before layout scaling.
const normal = { cue: .10, load: .18, rush: .07, reach: 22, pull: 6, recoil: .14, settle: .12, gap: .15 };
const quick = { cue: .08, load: .12, rush: .05, reach: 26, pull: 4, recoil: .10, settle: .09, gap: .10 };
const heavy = { cue: .12, load: .25, rush: .08, reach: 16, pull: 8, recoil: .18, settle: .15, gap: .18 };
const power = { ...heavy, cue: .15, load: .32, rush: .09, reach: 28, recoil: .20, settle: .16, gap: .20 };
const leap = { ...normal, cue: 0, load: .16, rush: .06, reach: 18 };

export function attackBeat(windup: number, skill?: string, featured = false) {
  if (skill === "bengal.spot_leap") return leap;
  if (featured || skill === "king.heavy_strike") return power;
  return windup <= .10 ? quick : windup >= .14 ? heavy : normal;
}

const impacts = [
  { min: 0, size: .82, peak: 1.05, rise: 24, hold: .25, fade: .18, stop: .020, push: 2, flash: 0, sparks: 0, tint: 0xdddddd },
  { min: 5, size: 1, peak: 1.15, rise: 36, hold: .40, fade: .22, stop: .045, push: 5, flash: .035, sparks: 3, tint: 0xfff4dc },
  { min: 15, size: 1.18, peak: 1.25, rise: 44, hold: .50, fade: .25, stop: .065, push: 8, flash: .050, sparks: 6, tint: 0xffdb58 },
  { min: 25, size: 1.38, peak: 1.35, rise: 50, hold: .60, fade: .30, stop: .085, push: 12, flash: .065, sparks: 8, tint: 0xff993e },
  { min: 40, size: 1.60, peak: 1.45, rise: 56, hold: .70, fade: .35, stop: .110, push: 16, flash: .080, sparks: 12, tint: 0xff623c },
];

export function damageImpact(amount: number, maxHp: number) {
  if (amount <= 0 || maxHp <= 0) return undefined;
  for (let i = impacts.length - 1; i >= 0; i--) {
    if (amount * 100 >= maxHp * impacts[i].min) return impacts[i];
  }
}
export type Impact = typeof impacts[number];
