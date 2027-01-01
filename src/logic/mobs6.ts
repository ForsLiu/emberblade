// M4 small monsters, part three (BACKLOG 110, SPEC M4 4., docs/ART.md 小怪的招式): 审判官 (from afar it swings a long
// chain straight out along an aim band drawn on the floor from the start of the wind-up; a hit drags the hero `pull` px
// toward the front of its body, as hit movement that locks nothing beyond the hit's own stagger; up close it brings a short
// mace down and never backs off; a living person, so it kneels and gives up like the bandits) and the elite 夜魇 (two
// shadow claws swept forward; its cold cyan eye narrows and a pool of ink wells up under the hero, the spot marked first;
// super armor in its wind-ups and the claw's swing, a heavy hit on an armored wind-up interrupts it: logic/combat.ts).
import { atkOf } from './afflict';
import { ROOM } from './consts';
import { W, sfx } from './state';
import { clamp } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { go, hitTarget, meleeHits } from './combat';
import { swingStates } from './bandits';
import { approach, cdOf, stepIn } from './walk';
import { inLane, shotLane } from './zones';
import { statusOf } from './status';
import { guardBlocks } from './guard';
import { wallStops } from './weather';
import { aimOf, throwAt, turnTo } from './face';
import type { AttackData } from './data';
import type { ChainProj, Mon } from './types';

/** Chain sparks: dark iron; the ink pool: night ink with a cold cyan sheen (docs/ART.md: enemies are 夜墨 and 冷青). */
const IRON = '#5a5e68', INK = '#141626', CYAN = '#5fd0e0';
/** How high the chain flies (the inquisitor's hand). */
const CHAIN_Z = 22;

/**
 * 审判官: from `minReach` to `reach` away and lined up in depth (within `half`), it swings the chain up (`aim`: the
 * direction locked, the aim band on the floor from the first frame) and lets it fly; inside `minReach` it never backs off:
 * it steps in and brings the mace down (`wind` → `mace`).
 */
export function inquisitor(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.inquisitor, sp = M.speed;
  const C = M.attacks.chain, B = M.attacks.mace, close = adx < (C.minReach ?? 0);
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (B.reach ?? 0) && Math.abs(dy) < (B.depth ?? 0)) { go(e, 'wind'); e.mv = 'mace'; e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && !close && adx < (C.reach ?? 0) && Math.abs(dy) < (C.half ?? 0)) { go(e, 'aim'); e.mv = 'chain'; e.cdir = e.face; e.vx = 0; e.vy = 0; }
    else if (adx > (M.walkFrom ?? 0)) { approach(e, M.gap ?? 0, sp); e.state = 'walk'; }
    // too close for the chain: step in until the mace reaches
    else if (close) { stepIn(e, B, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    else { e.vx = 0; e.vy = Math.abs(dy) > (C.half ?? 0) - 2 ? Math.sign(dy) * sp * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle'; }
  } else if (e.state === 'aim') {
    e.vx = 0; e.vy = 0;
    if (!e.hitDone && e.st >= C.wind) { e.hitDone = true; throwChain(e, C); }
    if (e.st > C.wind + C.recover) { go(e, 'idle'); e.cd = cdOf(C); }
  } else swingStates(e, B, 'mace');
}

/** The chain leaves the hand along the band it aimed (`cdir` locked when the wind-up started). */
function throwChain(e: Mon, A: AttackData): void {
  const lane = shotLane(e, A), from = e.cdir > 0 ? lane.x0 : lane.x1;
  W.projs.push({ isProj: true, k: 'chain', x: from, from, y: e.y, z: CHAIN_Z, vx: e.cdir * (A.speed ?? 0), lane, owner: e, atk: atkOf(e), lv: e.lv, t: 0, A, hitHero: false, drag: 0 });
  sfx('swing');
}

/** Where the chain drags the hero to: just in front of the inquisitor's body (the two bodies touching); a boss's chain (维克多, BACKLOG 111) to `pullTo` px in front of its body. */
export const chainStop = (p: ChainProj, heroW: number): number => p.owner.x + Math.sign(p.vx) * (p.owner.w / 2 + (p.A.pullTo ?? heroW / 2));
/** How far the hero still is from touching the inquisitor's front, toward it (0 when already touching or closer: never dragged in). */
const chainGap = (p: ChainProj, hx: number, heroW: number): number => Math.max(0, Math.sign(p.vx) * (hx - chainStop(p, heroW)));

/**
 * The chain tip runs out along the band to its end; a hero inside the band it passes is hit once (the same check as the
 * aim band) and dragged `pull` px toward the inquisitor (never past the front of its body), at the chain's own speed; then
 * the chain is gone. A dodge, invincibility or super armor (hits that do not move the hero) drag nothing.
 */
export function updateChain(p: ChainProj, dt: number): void {
  const h = W.hero, L = p.lane, x0 = p.x, sp = Math.abs(p.vx);
  if (p.owner.dead) { p.dead = true; return; }
  if (p.drag > 0) {
    if (!h || h.dead) { p.dead = true; return; }
    const step = Math.min(p.drag, sp * dt, chainGap(p, h.x, h.w));
    h.x = clamp(h.x - Math.sign(p.vx) * step, 10, ROOM.w - 10); h.vx = 0; p.x = h.x; p.drag = step > 0 ? p.drag - step : 0;
    if (p.drag <= 0) p.dead = true;
    return;
  }
  p.x = clamp(p.x + p.vx * dt, L.x0, L.x1);
  if (wallStops(x0, p.x, L.y, CHAIN_Z)) { p.dead = true; return; } // 冰墙 (BACKLOG 259)
  dbgPush(Math.min(x0, p.x), Math.max(x0, p.x), L.y, L.depth, 0, 40, 1, 0.02);
  if (!p.hitHero && h && !h.dead && inLane(L, h.x, h.y) && h.x >= Math.min(x0, p.x) && h.x <= Math.max(x0, p.x)) {
    p.hitHero = true;
    const moves = statusOf(h) === null && !guardBlocks(h, p.owner.x); // a chain blocked by 格挡 slides the hero back, no drag (BACKLOG 112)
    if (hitTarget({ team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }, h, p.A.hit, p.owner.x) && moves && !h.dead) {
      // a boss's chain drags all the way to `pullTo` in front of it; the inquisitor's at most `pull` px
      h.vx = 0; p.drag = Math.min(p.A.pullTo !== undefined ? Infinity : p.A.pull ?? 0, chainGap(p, h.x, h.w)); p.x = h.x;
      burst(h.x, h.y, CHAIN_Z, 6, IRON, 80, 0.25, 2);
      if (p.drag > 0) return;
    }
  }
  if (p.x <= L.x0 || p.x >= L.x1 || p.hitHero) p.dead = true;
}

/**
 * 夜魇: walks up slowly. Close: winds up and sweeps two shadow claws forward (`mv` 'claw': `wind` → `act` → `recover`, armored
 * in the first two); from `minReach` to `reach` away its eye narrows (`mv` 'pool', armored `wind`) and the ink pool is
 * marked under the hero, welling up `delay` s later (logic/projectiles.ts explode).
 */
export function wraith(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.wraith, C = M.attacks.claw, P = M.attacks.pool;
  const A = e.mv === 'pool' ? P : C;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (C.reach ?? 0) && Math.abs(dy) < (C.depth ?? 0)) { go(e, 'wind'); e.mv = 'claw'; e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && adx >= (P.minReach ?? 0) && adx < (P.reach ?? 0)) { go(e, 'wind'); e.mv = 'pool'; e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else if (e.state === 'wind') {
    e.vx = 0; e.vy = 0;
    if (e.st > A.wind) {
      if (e.mv === 'pool') { markPool(e, P); go(e, 'recover'); } else { go(e, 'act'); sfx('swing'); }
    }
  } else if (e.state === 'act') {
    if (!e.hitDone && e.st > (C.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: C.box!, ...C.hit }, false); shake(3); dust(e.x + e.face * 34, e.y, 8); }
    if (e.st > (C.active ?? 0)) go(e, 'recover');
  } else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/** The ink pool's spot under the hero (kept inside the room), marked now; it wells up `delay` s later. */
function markPool(e: Mon, A: AttackData): void {
  const h = throwAt(e), tx = clamp(h.x, 20, ROOM.w - 20), ty = clamp(h.y, ROOM.top, ROOM.bot);
  W.projs.push({ isProj: true, k: 'bomb', x: tx, y: ty, z: 0, vx: 0, vy: 0, vz: 0, tx, ty, t: 0, T: A.delay ?? 0, atk: atkOf(e), lv: e.lv, fuse: true, pool: true, A });
  sfx('skill');
}

/** The ink wells up: a splash of night ink with a few cold cyan drops (instead of fire). */
export function inkSplash(x: number, y: number): void {
  burst(x, y, 4, 14, INK, 90, 0.5, 3); burst(x, y, 6, 6, CYAN, 70, 0.35, 2);
}
