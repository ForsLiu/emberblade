// 灵阵师's own 史诗 (BACKLOG 136, SPEC M5 史诗总表, docs/CLASS.md 灵阵师 M5):
// - 镇魂 (`requiemBlade`): each circle laid (any circle skill, rune.ts lay) raises a small ghost in it for `life` s. It
//   follows the hero and strikes only the enemy the hero is fighting (`game.focus`, within `sight` px of the hero), every
//   `every` s with `box`. It is not an actor: it takes no hits, blocks nobody and has no outline (docs/PILLARS.md).
// - 不眠 (`sleepless`): 亡灵骑士 (the hero's and 统领降临's) never run out (knight.ts) until the run ends or the hero
//   falls; at each 降灵 every knight cuts a small 镇魂斩 (its cut × `slash`, from where it floats) and every circle on the
//   ground goes off again (镇魂斩's blast × `pop`), without breaking.
// Both are 跟出来的伤害 (logic/extraHit.ts) under the 史诗's name. Every number comes from data/epics.json.
import { inert, ROOM } from './consts';
import { clamp } from './util';
import { game, W } from './state';
import { epicNow } from './sets';
import { skillSpec } from './branch';
import { boxHit } from './combat';
import { extraBig, extraHit } from './extraHit';
import { circles, insideOf, type Circle } from './rune';
import { knightsCut } from './knight';
import { fxRandom } from './rng';
import { inEllipse } from './zones';
import type { Box, Requiem, Sleepless } from './data';
import type { Hero, Mon } from './types';

const GHOST = '#bcd7ff';
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
/** The worn 史诗's equipment name (the stats key) when it is `fx` and works, else null. */
const nameOf = (fx: string): string | null => (epicNow() === fx ? W.D.equipment.find((q) => q.fx === fx)?.name ?? null : null);

/** One small ghost: place, facing, seconds left, seconds to its next strike, game time it rose and last struck. */
interface Ghost { x: number; y: number; face: number; left: number; next: number; born: number; swungAt: number; n: number }
const G: Ghost[] = [];
/** Ghosts that went (place, game time) for their wisps. */
const gone: { x: number; y: number; at: number }[] = [];
/** A new room, run or 一键复位: no ghosts. */
export function resetRequiem(): void { G.length = 0; gone.length = 0; }

/** 镇魂: circle `c` was laid: a small ghost rises at its middle. */
export function requiemRise(c: Circle): void {
  const R = W.D.epics.requiemBlade as Requiem; if (!nameOf('requiemBlade')) return;
  const h = W.hero;
  G.push({ x: c.x, y: c.y, face: h ? h.face : 1, left: R.life, next: 0, born: game.atime, swungAt: -Infinity, n: G.length });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'ember', x: c.x + rnd(-6, 6), y: c.y, z: rnd(2, 12), vx: rnd(-6, 6), vz: rnd(20, 40), life: 0.5, max: 0.5, size: 2, col: GHOST });
}
/** The enemy the ghosts may strike: the one the hero is fighting, living, fighting, within `sight` px of the hero. */
function foe(h: Hero, R: Requiem): Mon | null {
  const f = game.focus;
  return f && !f.dead && !f.remove && f.hp > 0 && !inert(f.kind) && f.state !== 'spawn' && Math.abs(f.x - h.x) <= R.sight ? f : null;
}
/** Each step (game time): ghosts run down, drift to their foe (or behind the hero) and strike. */
export function requiemTick(dt: number): void {
  const h = W.hero; while (gone.length && game.atime - gone[0].at > 0.5) gone.shift();
  if (!G.length || !h) return;
  const R = W.D.epics.requiemBlade as Requiem, name = W.D.equipment.find((q) => q.fx === 'requiemBlade')?.name ?? 'requiemBlade';
  const tg = foe(h, R), box: Box = [R.box[0], R.box[1] * extraBig(), R.box[2] * extraBig(), R.box[3], R.box[4]];
  for (const q of G.slice()) {
    q.left -= dt; q.next -= dt;
    if (q.left <= 0 || h.dead) { gone.push({ x: q.x, y: q.y, at: game.atime }); G.splice(G.indexOf(q), 1); continue; }
    // beside its foe (alternate sides, a little apart), or floating behind the hero
    const side = tg ? (q.n % 2 ? -1 : 1) * (Math.sign(q.x - tg.x) || -h.face) : 0;
    const gx = tg ? tg.x + side * (R.stand + (q.n % 3) * 6) : h.x - h.face * (18 + (q.n % 4) * 10), gy = tg ? tg.y + ((q.n % 3) - 1) * 4 : h.y + ((q.n % 3) - 1) * 6;
    const dx = gx - q.x, dy = gy - q.y, d = Math.hypot(dx, dy), sp = R.speed * dt;
    if (d > 1) { const s = Math.min(1, sp / d); q.x += dx * s; q.y += dy * s; }
    q.x = clamp(q.x, 20, ROOM.w - 20); q.y = clamp(q.y, ROOM.top, ROOM.bot);
    q.face = tg ? (tg.x >= q.x ? 1 : -1) : h.face;
    if (!tg || q.next > 0 || !boxHit({ x: q.x, y: q.y, z: 0, face: q.face }, box, tg)) continue;
    q.next = R.every; q.swungAt = game.atime;
    extraHit(tg, { mult: R.mult, knock: R.knock, stun: R.stun }, q.x, name);
  }
}
/** For state() and render/runeGear.ts: each ghost (place, facing, seconds left and since it rose and last struck) and the ones just gone. */
export function requiemNow(): { all: { x: number; y: number; face: number; left: number; age: number; swing: number }[]; gone: { x: number; y: number; age: number }[] } {
  return { all: G.map((q) => ({ x: q.x, y: q.y, face: q.face, left: q.left, age: game.atime - q.born, swing: game.atime - q.swungAt })), gone: gone.map((o) => ({ x: o.x, y: o.y, age: game.atime - o.at })) };
}

/** 不眠: knights never run out. */
export const sleeplessKeep = (): boolean => !!nameOf('sleepless');
/** Game time of the last 不眠 cut (the knights' brighter swing, the circles' low pillars). */
let cutAt = -Infinity;
export const sleeplessCutAge = (): number => game.atime - cutAt;
/** A new run, 一键复位. */
export function resetSleepless(): void { cutAt = -Infinity; }

/**
 * 不眠: 降灵 is taking circles (possess.ts, before it takes them): each knight cuts a small 镇魂斩 where it is, and every
 * circle on the ground goes off once more (not broken). Nothing without a knight out.
 */
export function sleeplessPossess(): void {
  const name = nameOf('sleepless'), S = W.D.epics.sleepless as Sleepless, rq = skillSpec('requiem'); if (!name || !rq) return;
  const ks = knightsCut(); if (!ks.length) return;
  cutAt = game.atime;
  const cut = rq.hits?.[0], det = rq.detonate, big = extraBig();
  if (cut) {
    const box: Box = [cut.box[0], cut.box[1] * big, cut.box[2] * big, cut.box[3], cut.box[4]];
    for (const k of ks) for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && boxHit({ x: k.x, y: k.y, z: 0, face: k.face }, box, m)) extraHit(m, { ...cut, mult: (cut.mult ?? 1) * S.slash, stop: 0 }, k.x, name);
  }
  if (!det) return;
  for (const c of circles) {
    const z = { x: c.x, y: c.y, rx: c.rx * det.scale, ry: c.ry * det.scale };
    W.parts.push({ t: 'pillar', x: c.x, y: c.y, z: 0, w: c.rx * 0.5, life: 0.4, max: 0.4, col: GHOST, tall: 0.4 });
    for (const m of insideOf(z)) if (m.kind !== 'prop' && inEllipse(z, m.x, m.y)) extraHit(m, { ...det, mult: (det.mult ?? 1) * S.pop, stop: 0 }, c.x, name);
  }
}
