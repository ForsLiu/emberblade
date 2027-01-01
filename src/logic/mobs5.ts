// M4 small monsters, part two (BACKLOG 108, SPEC M4 4., docs/ART.md 小怪的招式): 星塔傀儡 (its forehead crystal gathers light
// and lets go a slow magic orb along its row; up close it punches with a brass fist and never backs off) and 时之残影 (it
// knocks forward with a short staff; the struck box stays on the floor as a warning and, `again` s later, the same spot is
// struck a second time while the echo plays the move back in reverse).
import { atkOf } from './afflict';
import { moveTag } from './stats';
import { W, sfx } from './state';
import { burst, dbgPush } from './fx';
import { go, hitTarget, meleeHits } from './combat';
import { swingStates } from './bandits';
import { approach, cdOf, stepIn } from './walk';
import { guardStops } from './ironGuard';
import { wallStops } from './weather';
import { doorOn, sendBack } from './portal';
import { flungBack, sendsBack } from './gift';
import { boxLane, inLane, orbPath } from './zones';
import { aimOf, turnTo } from './face';
import type { AttackData } from './data';
import type { Mon, OrbProj, RewindProj } from './types';

/** Orb and rewind sparks: 星塔蓝 with a touch of 奇术紫 (docs/ART.md: not starlight white). */
const TOWER = '#5a6cc0', ARCANE = '#9b6bff';
/** How long 时之残影 holds the pose of its second strike after it lands (drawing only). */
const STRIKE_POSE = 0.12;
/** How high the orb flies (the crystal on the construct's forehead). */
const ORB_Z = 32;

/**
 * 星塔傀儡: from afar it lines up in depth (within the orb's `radius`) and aims (`aim`: the crystal gathers light, the
 * direction locked), then lets the orb go; inside `minReach` it never backs off: it steps in and throws the brass fist.
 */
export function construct(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.construct, sp = M.speed;
  const O = M.attacks.orb, P = M.attacks.punch, close = adx < (O.minReach ?? 0);
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (P.reach ?? 0) && Math.abs(dy) < (P.depth ?? 0)) { go(e, 'wind'); e.mv = 'punch'; e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && !close && adx < (O.reach ?? 0) && Math.abs(dy) < (O.radius ?? 0)) { go(e, 'aim'); e.mv = 'orb'; e.cdir = e.face; e.vx = 0; e.vy = 0; }
    else if (adx > (M.walkFrom ?? 0)) { approach(e, M.gap ?? 0, sp); e.state = 'walk'; }
    // too close for the orb: step in until the fist reaches
    else if (close) { stepIn(e, P, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    else { e.vx = 0; e.vy = Math.abs(dy) > (O.radius ?? 0) - 2 ? Math.sign(dy) * sp * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle'; }
  } else if (e.state === 'aim') {
    e.vx = 0; e.vy = 0;
    if (!e.hitDone && e.st >= O.wind) { e.hitDone = true; fireOrb(e, O); }
    if (e.st > O.wind + O.recover) { go(e, 'idle'); e.cd = cdOf(O); }
  } else swingStates(e, P, 'punch');
}

/** The orb leaves the crystal (or 赛勒斯's hand: `muzzle`) along the row it was aimed at (`cdir`). */
export function fireOrb(e: Mon, A: AttackData): void {
  const { from, to } = orbPath(e, A), z = A.muzzle?.[1] ?? ORB_Z;
  W.projs.push({ isProj: true, k: 'orb', from: e.x, x: from, y: e.y, z, vx: e.cdir * (A.speed ?? 0), to, atk: atkOf(e), lv: e.lv, t: 0, A, ...(e.bid ? { tag: moveTag(e) } : {}) });
  burst(from, e.y, z, 5, ARCANE, 50, 0.25, 1); sfx('skill');
}

/** The orb touches a hero whose body (half its width) is within `radius` of it along the row, `radius` in depth and below `top`. */
export const orbTouches = (p: OrbProj, hx: number, hy: number, hz: number, hw: number): boolean =>
  Math.abs(hx - p.x) < (p.A.radius ?? 0) + hw / 2 && Math.abs(hy - p.y) < (p.A.radius ?? 0) && hz < (p.A.top ?? 0);

/** The orb flies on until it touches the hero (one magic hit, then gone) or reaches its end. */
export function updateOrb(p: OrbProj, dt: number): void {
  const h = W.hero, x0 = p.x, out = p.from ?? x0; p.from = undefined;
  p.x = p.vx > 0 ? Math.min(p.to, p.x + p.vx * dt) : Math.max(p.to, p.x + p.vx * dt);
  const r = p.A.radius ?? 0; dbgPush(p.x - r, p.x + r, p.y, r, 0, p.A.top ?? 0, 1, 0.02);
  if (guardStops(x0, p.x, p.y, r, p.z, r) || wallStops(x0, p.x, p.y, p.z, r)) { p.dead = true; burst(p.x, p.y, p.z, 8, TOWER, 90, 0.3, 2); return; } // 铁卫 (BACKLOG 215)
  const door = doorOn(out, p.x, p.y, r); if (door !== null) { p.dead = true; sendBack(door, p.y, p.z, p.vx, 'orb'); return; } // 传送门 (BACKLOG 261)
  if (h && !h.dead && orbTouches(p, h.x, h.y, h.z, h.w)) {
    p.dead = true; if (sendsBack(h)) { flungBack(h, p, p.z, 'orb', { team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }); return; } // 举盾 (BACKLOG 316)
    hitTarget({ team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }, h, p.A.hit, p.x - Math.sign(p.vx) * 40);
    burst(p.x, p.y, p.z, 8, TOWER, 90, 0.3, 2); return;
  }
  if (p.x === p.to) { p.dead = true; burst(p.x, p.y, p.z, 6, ARCANE, 60, 0.3, 1); }
}

/** 时之残影: walks up and knocks forward with the staff; the first strike leaves its box on the floor for the second. */
export function echo(e: Mon, dt: number): void {
  if (e.againPose) e.againPose = Math.max(0, e.againPose - dt);
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.echo, A = M.attacks.rewind;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0)) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else if (e.state === 'rewind') {
    if (!e.hitDone && e.st > (A.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: A.box!, ...A.hit }, false); leaveRewind(e, A); }
    if (e.st > (A.active ?? 0)) go(e, 'recover');
  } else swingStates(e, A, 'rewind');
}

/** The first strike's box stays on the floor; `again` s later it strikes once more (logic: updateRewind). */
function leaveRewind(e: Mon, A: AttackData): void {
  W.projs.push({ isProj: true, k: 'rewind', x: e.x, y: e.y, face: e.face, lane: boxLane(e, A.box!), t: 0, T: A.again ?? 0, owner: e, A });
}

/**
 * The second strike, at the same spot whatever happened to the echo since (knocked away, launched); gone with it if it
 * died. It hits a hero standing inside the strip (and not jumping over the box's top), once.
 */
export function updateRewind(p: RewindProj): void {
  if (p.owner.dead) { p.dead = true; return; }
  if (p.t < p.T) return;
  p.dead = true; sfx('swing'); p.owner.againPose = STRIKE_POSE;
  const h = W.hero, L = p.lane, box = p.A.box!;
  dbgPush(L.x0, L.x1, L.y, L.depth, box[3], box[4], 1, 0.16);
  const mid = (L.x0 + L.x1) / 2; burst(mid, L.y, 20, 8, ARCANE, 70, 0.3, 2);
  if (h && !h.dead && inLane(L, h.x, h.y) && h.z <= box[4]) hitTarget(p.owner, h, p.A.hit, p.x);
}

/**
 * Where 时之残影 is in its 倒放, read from the same clock the second strike uses (its `rewind` warning's `t / T`), so the
 * staff comes down on the frame the second strike lands, slowed or not: `back` 0 → 1 while it plays the move back in
 * reverse, `strike` while it holds the second strike, null otherwise.
 */
export function rewindPose(e: Mon): { back: number } | { strike: true } | null {
  const p = W.projs.find((q): q is RewindProj => q.k === 'rewind' && q.owner === e && !q.dead);
  if (p) return { back: Math.min(1, p.t / p.T) };
  return e.againPose ? { strike: true } : null;
}
