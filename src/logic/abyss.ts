// 探底 (BACKLOG 156, SPEC M5.5 8., docs/ART.md 物件·旧矿灯, docs/STORY.md 井里的 HUD 和提示): the endless way down.
// - Its record (`well.best`): the deepest floor whose last room was cleared (logic/well.ts floorCleared); never down.
// - Where a run may start: floor 1, and the floor after each `abyss.start` (10) reached: 11, 21, … (`abyssStarts`).
// - The 旧矿灯: on every `chest.every`-th floor (5, 10, 15, …) the last room, once cleared, has an old lamp post by the
//   井灯 with an iron-bound chest at its foot. Three hits open it (each of the hero's moves counts once, like a grey
//   statue): one piece from the floor's boss row, only over the grades not below `chest.grade` (稀有; every `bigEvery`-th
//   floor `bigGrade`, 神器), from the chest's own stream (so the same seed gives the same piece), plus `chest.mats`
//   星晶 (and `chest.bigMats` 星砂 every `bigEvery`-th floor, BACKLOG 169) straight into the store. A chest opens once a run (`WellRun.chests`).
import { game, W, save as liveSave, sfx, type Save } from './state';
import { wellChest, wellRng } from './wellGen';
import { dropItem } from './loot';
import { wellDrop, wellMats } from './wellEnd';
import { recordEpic } from './stats';
import { burst, dust, msg, stop } from './fx';
import { fill, TXT } from './text';
import { TIER_COL } from './consts';
import { rnd } from './util';
import type { Mon } from './types';
import type { WellRun } from './well';

/** The grade of a 史诗 (equipment `tier`). */
const EPIC = 4;
/** The chest's iron and the sparks of a knock (docs/ART.md 旧矿灯: iron-bound, dark gold corners). */
const KNOCK = ['#cbbfd6', '#b08d57'];

/** Floors a 探底 run may start from (save `s`): 1, then the floor after each `abyss.start` floor reached. */
export function abyssStarts(s: Save = liveSave): number[] {
  const k = W.D.well.abyss.start, out = [1];
  for (let f = k; f <= s.well.best; f += k) out.push(f + 1);
  return out;
}
/** Floor `d` of a 探底 run has a 旧矿灯 (every `chest.every`-th floor). */
export const chestFloor = (r: WellRun, d = r.d): boolean => r.mode === 'abyss' && d % W.D.well.abyss.chest.every === 0;
/** The lowest grade floor `d`'s chest gives (稀有; 神器 every `bigEvery`-th floor). */
export const chestGrade = (d: number): number => { const C = W.D.well.abyss.chest; return d % C.bigEvery === 0 ? C.bigGrade : C.grade; };

/** The materials floor `d`'s chest gives: 星晶, and a 星砂 more every `bigEvery`-th floor (BACKLOG 169). */
export const chestMats = (d: number): { grade: number; n: number }[] => { const C = W.D.well.abyss.chest; return d % C.bigEvery === 0 ? [C.mats, C.bigMats] : [C.mats]; };

/** The chest in the room (a story prop of kind 'chest'), if any. */
export const chestNow = (): Mon | null => W.ents.find((e) => e.prop?.kind === 'chest' && !e.remove) ?? null;

/** The floor's last room was cleared (logic/flow.ts): on a chest floor not opened this run, the chest by the 井灯. `make` builds a bare prop. */
export function placeChest(r: WellRun, make: (x: number, y: number) => Mon): void {
  if (!chestFloor(r) || r.chests.some((c) => c.d === r.d) || chestNow()) return;
  const G = W.D.well.gear, e = make(G.chestX, G.chestY);
  Object.assign(e, { w: G.chestW, h: G.chestH, face: 1, state: 'idle', inv: 0 });
  e.prop = { kind: 'chest', who: 'chest', flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 };
  W.ents.push(e);
}

/** A hero move (`cast`) touched the chest: one knock per move; the `chest.hits`-th opens it. True when the knock counted. */
export function chestHit(e: Mon, cast: number): boolean {
  const p = e.prop, h = W.hero;
  if (!p || e.state !== 'idle' || p.casts.includes(cast) || !game.well) return false;
  p.casts.push(cast); p.hits++; p.side = h && h.x < e.x ? -1 : 1; p.t = 0;
  e.flash = 0.1; stop(0.04); sfx('hit');
  for (let i = 0; i < 5; i++) W.parts.push({ t: 'spark', x: e.x + p.side * e.w * 0.4, y: e.y, z: e.h * 0.6 + rnd(-4, 4), vx: p.side * rnd(20, 70), vz: rnd(30, 90), life: 0.4, max: 0.4, size: 2, col: KNOCK[i % 2], g: 400 });
  dust(e.x, e.y, 3);
  if (p.hits >= W.D.well.abyss.chest.hits) openChest(e, game.well);
  return true;
}

/** The lock drops, the lid springs open, the piece jumps out (its light column as any drop) and the 星晶 go into the store. */
function openChest(e: Mon, r: WellRun): void {
  const D = W.D;
  e.state = 'open'; e.st = 0;
  const own = (name: string): boolean => liveSave.bag.some((b) => D.equipment[b.id]?.name === name);
  const id = wellChest(r.floor.level, chestGrade(r.d), wellRng(r.seed, r.mode, r.d, 'chest'), D, liveSave.branch, own, liveSave.cls);
  r.chests.push({ d: r.d, id });
  if (id >= 0) { const t = D.equipment[id].tier; if (t === EPIC) recordEpic(false); wellDrop(r, t); dropItem('eq', id, { x: e.x, y: e.y + 2, z: e.h }); }
  for (const m of chestMats(r.d)) {
    liveSave.mats[m.grade] = (liveSave.mats[m.grade] ?? 0) + m.n; wellMats(m.n);
    msg(fill(TXT.mat, { 材料名: TXT.mats[m.grade], 数量: m.n }), TIER_COL[m.grade]); // its line (BACKLOG 161b)
  }
  burst(e.x, e.y, e.h, 14, '#ffd36b', 120, 0.5, 2); dust(e.x, e.y, 8); sfx('chest');
}
