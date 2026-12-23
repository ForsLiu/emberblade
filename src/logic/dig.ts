// 捞星 (BACKLOG 155, SPEC M5.5 7., docs/ART.md 特效“夜雾（捞星，M5.5）”): the run's bag and the 夜雾.
// - The bag: equipment and materials picked up on a 捞星 run go into the run's bag (`WellRun.bag`, `mats`), never into the
//   save's backpack; EXP and gold are taken at once as everywhere. Home through the lamp moves the bag into the backpack and
//   the materials store (`bagHome`); a fall, the 夜雾 or leaving from the pause menu lose it (`bagLost`) — only what this
//   run picked up: the worn gear and the backpack from before were never touched. The bag is never saved (closing the page
//   loses it), and losing a bag that held a 史诗 sets the well's 史诗保底 back to `well.pity`.
// - Materials (`dig.mats`): an elite or a boss on floor d drops the rows whose `from` ≤ d (grade, count), into the bag.
// - The 夜雾: each floor starts its countdown at `fogFor(d)` seconds of game time (logic/flow.ts ticks it only while
//   playing: never paused or behind a panel); at 0 the run is engulfed — not a fall (nothing forgotten, no fall counted):
//   `dig.fog.engulf` s of the fog closing over the screen and the cage's rope pulling the hero up, `reform` s of the hero
//   dropped at the 井口's lamp (≤ 2 s in all, the controls locked), then the panel 夜雾漫上来了。.
import { W, type Save } from './state';
import type { GameData } from './data';
import type { WellRun } from './well';

/** The grades of a 神器 and a 史诗 (equipment `tier`). */
const SET = 3, EPIC = 4;

/** The 夜雾's seconds on floor `d`: max(`min`, `start` − `per` × (d − 1)). */
export function fogFor(d: number, D: GameData = W.D): number {
  const F = D.well.dig.fog;
  return Math.max(F.min, F.start - F.per * (d - 1));
}
/** The whole engulfing show (fog closing in, then the hero dropped at the 井口's lamp), seconds. */
export const engulfTime = (D: GameData = W.D): number => D.well.dig.fog.engulf + D.well.dig.fog.reform;

/** Materials an elite or boss drops on floor `d` (`dig.mats`): counts by grade (铁屑 … 星砂). A small monster drops none. */
export function digMats(d: number, who: 'mob' | 'elite' | 'boss', D: GameData = W.D): number[] {
  const out = [0, 0, 0, 0, 0];
  if (who === 'mob') return out;
  for (const m of D.well.dig.mats[who]) if (d >= m.from) out[m.grade] += m.n;
  return out;
}

/** A 捞星 run (the only way down with a bag). */
export const digging = (r: WellRun | null): r is WellRun => !!r && r.mode === 'dig';
/** Things in the bag: each piece of equipment and each material counts one (HUD 袋子 {件数}, the result's {件数}件东西). */
export const bagSize = (r: WellRun): number => r.bag.length + r.mats.reduce((a, n) => a + n, 0);
/** The bag holds a 史诗. */
export const bagEpic = (r: WellRun, D: GameData = W.D): boolean => r.bag.some((id) => D.equipment[id]?.tier === EPIC);

/** The bag holds a 神器 or a 史诗: its picture on the HUD glints (BACKLOG 161b). */
export const bagShines = (r: WellRun, D: GameData = W.D): boolean => r.bag.some((id) => (D.equipment[id]?.tier ?? 0) >= SET);
/** The materials in the bag, best first, as the result lists them (BACKLOG 161b): grade and count. */
export const bagMatRows = (r: WellRun): { grade: number; n: number }[] => r.mats.map((n, grade) => ({ grade, n })).filter((m) => m.n > 0).reverse();

/** A piece picked up on the run goes into the bag. */
export function bagPiece(r: WellRun, id: number): void { r.bag.push(id); }
/** Materials (counts by grade) into the bag. */
export function bagMats(r: WellRun, m: readonly number[]): number {
  let n = 0;
  m.forEach((k, g) => { if (k > 0) { r.mats[g] = (r.mats[g] ?? 0) + k; n += k; } });
  return n;
}

/**
 * Home through the lamp: the bag goes into the backpack (as new pieces, in pickup order) and the materials into the store;
 * `well.dig` keeps the deepest floor 捞星 got out of. Returns how many things came out. Once only.
 */
export function bagHome(r: WellRun, s: Save): number {
  if (r.bagGone) return 0;
  const n = bagSize(r);
  for (const id of r.bag) s.bag.push({ id, lv: 0, fails: 0, new: true, lock: false });
  r.mats.forEach((k, g) => { s.mats[g] = (s.mats[g] ?? 0) + k; });
  s.well.dig = Math.max(s.well.dig, r.d);
  r.bagGone = 'home'; r.bagOut = n;
  return n;
}
/**
 * The bag is lost (a fall, the 夜雾, or leaving from the pause menu): nothing of it reaches the save; a 史诗 in it sets the
 * well's 史诗保底 back to `well.pity` (the next counted 星影 boss's first piece is a 史诗). Once only.
 */
export function bagLost(r: WellRun, s: Save, D: GameData = W.D): void {
  if (r.bagGone) return;
  r.bagGone = 'lost';
  if (bagEpic(r, D)) s.pity.well = Math.max(s.pity.well, D.well.pity);
}

/**
 * One step of the 夜雾 on a 捞星 floor (game time): counts down; 'engulf' the step it reaches 0 (the run then plays the
 * engulfing show). Nothing while the cage sinks, the show plays or the run is over, nor while the hero stands in the lit
 * lamp's light (`inLamp`, `lampHold`: BACKLOG 161b): out of it, it runs on.
 */
export function fogStep(r: WellRun, dt: number, inLamp = false): 'engulf' | null {
  if (!digging(r) || r.end || r.sink > 0 || r.engulf > 0) return null;
  if (inLamp && r.lit && W.D.well.dig.fog.lampHold) return null;
  r.fog = Math.max(0, r.fog - dt);
  if (r.fog > 0) return null;
  r.engulf = engulfTime();
  return 'engulf';
}
/** What is heard as the 夜雾 goes from `a` to `b` s left (BACKLOG 172): one long low note as the last `warn` s begin, then each of the last `tick` s. */
export function fogSound(a: number, b: number, D: GameData = W.D): 'fogLow' | 'fogTick' | null {
  const F = D.well.dig.fog;
  if (b <= 0 || a <= b) return null; // (0: engulfed, its own sound)
  if (a > F.warn && b <= F.warn) return 'fogLow';
  return b <= F.tick && Math.ceil(a) > Math.ceil(b) ? 'fogTick' : null;
}
/** How far the rising fog has come (0 until the last `warn` seconds, 1 at 0; docs/ART.md: up to half the screen). */
export function fogRise(r: WellRun, D: GameData = W.D): number {
  const w = D.well.dig.fog.warn;
  if (!digging(r) || !(w > 0)) return 0;
  return Math.min(1, Math.max(0, 1 - r.fog / w));
}
/** The show's seconds so far (0 … engulfTime), or null when it is not playing. */
export const engulfAt = (r: WellRun | null, D: GameData = W.D): number | null => (r && r.engulf > 0 ? engulfTime(D) - r.engulf : null);
