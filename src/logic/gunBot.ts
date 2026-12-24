// How the walking bot plays the 枪手 (BACKLOG 202; logic/walkBot.ts asks): shots from where they reach, walking in between
// them; the 枪托 on a boss that is open; 上踢 and 散弹 up close; a roll to fill the empty 弹巢, now and then a 滑铲.
// Any other class: every function here says no, and draws no random number. Distances: `moves.gunner.bot`.
import { W, save } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { ROOM } from './consts';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { mpCost } from './blood';
import { magNow } from './gunner';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run'];
/** Room left at a wall before it rolls the other way. */
const EDGE = 30;
/** One choice per empty 弹巢 (roll, or let it load) and per run-up (slide in, or stop and shoot). */
const mem = { empty: false, roll: false, far: false, slide: false };
export function resetGunBot(): void { Object.assign(mem, { empty: false, roll: false, far: false, slide: false }); }

const cfg = () => (save.cls === 'gunner' ? W.D.moves.gunner.bot : null);
const ready = (h: Hero, k: string): boolean => { const s = W.D.skills[k]; return !!s && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k); };

/** Empty: rolls (away from something close, else on toward it), when it chose to and can. True: rolled. */
function rollLoad(h: Hero, dir: number, adx: number, act: (a: Action, dir: number) => void): boolean {
  const m = magNow(), B = cfg()!; if (!m || m.left > 0) { mem.empty = false; return false; }
  if (!mem.empty) { mem.empty = true; mem.roll = random() < B.roll; }
  if (!mem.roll || h.backCd > 0 || !(FREE.includes(h.state) || h.mkey === 'reload')) return false;
  const away = adx < B.stand, wall = away && (h.x - dir * B.wall < EDGE || h.x - dir * B.wall > ROOM.w - EDGE);
  act('roll', away && !wall ? -dir : dir); return true;
}

/** Fights `t`; false for any other class. */
export function gunAttack(h: Hero, t: Mon, steer: (dx: number, dy: number, run?: boolean) => void, act: (a: Action, dir: number) => void): boolean {
  const B = cfg(); if (!B) return false;
  const dx = t.x - h.x, dy = t.y - h.y, dir = Math.sign(dx) || h.face, edge = Math.abs(dx) - t.w / 2, free = FREE.includes(h.state);
  if (t.kind === 'prop') { // a grey statue is knocked on up close, as by anyone: the 枪托 or a shot, one hit a press
    if (Math.abs(dx) > B.prop + 10 || Math.abs(dy) > B.line) steer(dx - dir * B.prop, dy); else { if (free && h.face !== dir) inp.ax = dir; inp.held.atk = true; }
    return true;
  }
  if (rollLoad(h, dir, Math.abs(dx), act)) return true;
  const row = Math.abs(dy) <= B.line, stand = t.kind === 'boss' ? B.boss : B.stand;
  if (edge > B.far) {
    if (!mem.far) { mem.far = true; mem.slide = random() < B.slide; }
    steer(dx, dy, true); return true;
  }
  // a run-up kept going into a 滑铲
  if (mem.far && mem.slide && edge > B.slideAt) { steer(dx, dy, true); return true; }
  if (mem.far && mem.slide && h.state === 'run' && row) { mem.far = false; act('atk', dir); inp.run = true; return true; }
  mem.far = false;
  if (!row) { steer(edge > stand ? dx : 0, dy); return true; }
  if (edge < W.D.skills.kick.bot!.reach && ready(h, 'kick')) { act('kick', dir); return true; }
  if (edge < W.D.skills.scatter.bot!.reach && ready(h, 'scatter')) { act('scatter', dir); return true; }
  // walks in while it shoots; there, only turns
  if (edge > stand || h.face !== dir) inp.ax = dir;
  inp.held.atk = true;
  if (free && random() < B.jump) act('jump', dir);
  return true;
}

/** Off a boss that is not open: in its row and in reach it shoots from where it stands. True: it did (and stands or walks no farther). */
export function gunPoke(h: Hero, b: Mon, dir: number, act: (a: Action, dir: number) => void): boolean {
  const B = cfg(); if (!B) return false;
  const adx = Math.abs(b.x - h.x), edge = adx - b.w / 2;
  if (rollLoad(h, dir, adx, act)) return true;
  if (edge > B.far || edge < W.D.moves.gunner.near[1] || Math.abs(b.y - h.y) > B.line || magNow()!.left <= 0) return false;
  if (h.face !== dir) { if (FREE.includes(h.state)) act('atk', dir); return true; }
  if (FREE.includes(h.state)) press('atk'); else inp.held.atk = h.state === 'move' && h.mkey !== 'atk2'; // two shots, then on its feet again
  return true;
}
/** The row it keeps to off boss `b`: often the boss's own, to shoot along; null: any (another class: always). */
export function gunRow(b: Mon): number | null { const B = cfg(); return B && random() < B.row ? b.y : null; }
