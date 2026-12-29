// 终幕's small monster (BACKLOG 162, SPEC M6 终幕的怪, docs/ART.md 小怪的招式): 墨影, a figure of night ink. Close in it cuts
// forward twice with its ink sword, the second cut half a beat late (`again` s after the first); from farther off its
// whole body turns into a streak of ink along the floor and runs through the hero, stopping behind them and turning round.
// It never backs off; beaten, it falls apart into a puddle of ink (it was never a person).
import { W, sfx } from './state';
import { dust } from './fx';
import { go, hitTarget, meleeHits } from './combat';
import { approach, cdOf } from './walk';
import { inLane, leapPath } from './zones';
import { inkSplash } from './mobs6';
import { aimOf, turnTo } from './face';
import type { AttackData } from './data';
import type { Mon } from './types';

const CYAN = '#5fd0e0';

/** How far off 影跃 may start: near enough that the run ends clear behind a hero who stands still (`through`: 窜过主角才停). */
export const leapFrom = (e: Mon, A: AttackData): number => (A.reach ?? 0) - (A.through ? (e.w + aimOf(e).w) / 2 : 0);

/** 墨影: `mv` 'double' (`wind` → `double` → `recover`) up close, 'leap' (`wind` → `lunge` → `recover`) from `minReach` on. */
export function inkshade(e: Mon, dt: number): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.inkshade, C = M.attacks.double, L = M.attacks.leap;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (C.reach ?? 0) && Math.abs(dy) < (C.depth ?? 0)) { go(e, 'wind'); e.mv = 'double'; e.rec = 0; e.vx = 0; e.vy = 0; }
    // lined up closely enough that a hero who stands still is inside the band
    else if (e.cd <= 0 && adx >= (L.minReach ?? 0) && adx < leapFrom(e, L) && Math.abs(dy) < Math.min(L.depth ?? 0, L.half ?? 0)) { go(e, 'wind'); e.mv = 'leap'; e.cdir = e.face; e.cx = e.x; e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else if (e.mv === 'leap') leapStates(e, L, dt);
  else doubleStates(e, C);
}

/** Two cuts of the same box: at `hitAt`, and again `again` s after it (`rec` counts them), standing where it is and facing the same way. */
function doubleStates(e: Mon, A: AttackData): void {
  e.vx = 0; e.vy = 0;
  if (e.state === 'wind') { if (e.st > A.wind) { go(e, 'double'); sfx('swing'); } }
  else if (e.state === 'double') {
    const at = (A.hitAt ?? 0) + e.rec * (A.again ?? 0);
    if (e.rec < 2 && e.st > at) { if (e.rec) sfx('swing'); e.rec++; meleeHits(e, { box: A.box!, ...A.hit }, false); }
    if (e.st > (A.again ?? 0) + (A.active ?? 0)) go(e, 'recover');
  } else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/** The run: still through the wind-up, then to the end of the band (the last step lands exactly on it); half-way through the recovery it turns to the hero. */
function leapStates(e: Mon, A: AttackData, dt: number): void {
  if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'lunge'); sfx('skill'); } }
  else if (e.state === 'lunge') {
    const { end, lane } = leapPath(e, A), h = W.hero!;
    if (!e.hitDone && !h.dead && inLane(lane, h.x, h.y) && e.cdir * (h.x - (e.x + e.cdir * e.w / 2)) <= 0 && h.z < (A.top ?? 0)) { e.hitDone = true; hitTarget(e, h, A.hit, e.x); }
    if (e.cdir * (end - e.x) <= 0.01) { e.x = end; e.vx = 0; go(e, 'recover'); ripple(e.x, e.y); return; }
    const step = e.cdir * (A.speed ?? 0);
    e.vx = Math.abs(end - e.x) < Math.abs(step * dt) ? (end - e.x) / dt : step; e.vy = 0;
  } else if (e.state === 'recover') {
    e.vx = 0; e.vy = 0;
    if (e.st > A.recover / 2) turnTo(e, aimOf(e).x >= e.x ? 1 : -1, 'look');
    if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); }
  } else go(e, 'idle');
}

/** A cold cyan ring opening on the ink where it comes up. */
function ripple(x: number, y: number): void { W.parts.push({ t: 'ringfx', x, y, z: 0, r: 4, vr: 50, life: 0.4, max: 0.4, col: CYAN }); }

/** Beaten: it comes apart into a puddle of ink that sinks back into the ripples. */
export function inkPuddle(e: Mon): void { inkSplash(e.x, e.y); dust(e.x, e.y, 6); ripple(e.x, e.y); }
