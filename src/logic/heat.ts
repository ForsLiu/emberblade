// 重炮手's 过热 (BACKLOG 207, SPEC M8 8. and 三派的核心数, docs/CLASS.md 重炮手) and 排热冲击. His 重火器 heat him up; the hotter, the more he
// deals; full, they lock for a while and the bonus is gone. 排热冲击 blows the heat out round him and unlocks. Numbers:
// data/branches.json `cannon.core.heat`, data/skills.json `heat` and `ring`. Any other branch: no heat at all.
import { game, W, sfx } from './state';
import { fxRandom } from './rng';
import { branchData, skillSpec, takesPassives } from './branch';
import { branchTally, recordSetFx } from './stats';
import { blast } from './blast';
import { bigOf } from './pace';
import { dust, shake } from './fx';
import { setBonus } from './sets';
import { pressHeat } from './cannonGear';
import { boonBackfire, boonEmbers } from './boonGun';
import { armHeat, armStrikes, isArm, suitHop, suitNow } from './exosuit';
import type { HeatCore, MoveSpec, RingSpec, SkillKey } from './data';
import type { Hero } from './types';

/** `v`: the heat; `idle`: s since a 重火器 last fired; `lock`: s left locked of `of` (the heat runs down with it); `cast`: the 排热冲击 already let out; `warn`: the whistle has gone; `red`: s left glowing (烧红, BACKLOG 221), `ash`: this lock came after it. */
const S = { v: 0, idle: 0, lock: 0, of: 1, cast: -1, warned: false, red: 0, ash: false };
/** A new run, 一键复位, another branch: cold. */
export function resetHeat(): void { Object.assign(S, { v: 0, idle: 0, lock: 0, cast: -1, warned: false, red: 0, ash: false }); }

/** Only its looks are random: none of the fight's own numbers are drawn. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
const core = (): HeatCore | undefined => branchData()?.core?.heat;
/** The heat now, of how much, and the seconds left locked, or glowing before that; null for any other branch. */
export function heatNow(): { v: number; max: number; lock: number; red: number } | null { const H = core(); return H ? { v: S.v, max: H.max, lock: S.lock, red: S.red } : null; }
/** 攻城营 5 件 (BACKLOG 221): full, the heat glows `time` s first: the 重火器 fire on, heating nothing, everything as at full heat; then they lock. */
export const redOf = (): { time: number; bot: { vent: number } } | null => (setBonus('siege').red as { time: number; bot: { vent: number } } | undefined) ?? null;
/** "Deal more" at heat `v` (the skill info asks for others than now). */
export const heatUpAt = (v: number): number => (core()?.per ?? 0) * v;
/** 过热's "deal more" now: none while locked. */
export const heatUp = (): number => (S.lock > 0 ? 0 : heatUpAt(S.v));
/** How full it is, 0 to 1: 星光炮 charges that much faster (BACKLOG 214); 0 for any other branch, or locked. */
export const heatShare = (): number => { const H = core(); return H && !(S.lock > 0) ? S.v / H.max : 0; };
/** How long 过热 locks them now: less in 天降重装 (BACKLOG 217). */
export const lockSecs = (): number => suitNow()?.lock ?? core()?.lock ?? 0;
/** Skill `k` is a 重火器 locked by 过热: a press does nothing. In 天降重装 only its arms lock (one firing already goes on to its end, 加特林 too), what the hero does with his own hands goes on. */
export const heatLocks = (k: SkillKey): boolean => S.lock > 0 && !!core() && (suitNow() ? isArm(k) && !armStrikes() : skillSpec(k)?.cat === 'heavy' && takesPassives(k));
/** Sets the heat (the tests, the debug interface). */
export function setHeat(v: number): void { const H = core(); if (H) { S.v = Math.max(0, Math.min(H.max, v)); S.idle = 0; S.lock = 0; S.red = 0; S.warned = S.v >= H.warn; } }

/** 重火器 `k` fires once (a shell, a lick of fire): hotter by its `heat`; full, it locks. One already going while it locks goes on to its end, without heating. `share`: of its `heat` (加特林's is a second's, BACKLOG 214). */
export function heatFire(e: Hero, k: string | null, share = 1): void {
  const H = core(), n = k ? (skillSpec(k)?.heat ?? 0) * share * armHeat() : 0; if (!H || !n || S.lock > 0 || S.red > 0 || !takesPassives(k)) return;
  S.v = Math.min(H.max, S.v + n); S.idle = 0;
  if (S.v >= H.max - 1e-9) {
    const R = redOf(); if (!R) { lockUp(e, false); return; }
    S.red = R.time; recordSetFx('siege', 5); sfx('whistle'); shake(4); // 烧红: no lock yet
    for (let i = 0; i < 18; i++) W.parts.push({ t: 'spark', x: e.x + rnd(-8, 8), y: e.y, z: e.z + rnd(12, 36), vx: rnd(-90, 90), vz: rnd(40, 160), life: 0.4, max: 0.4, size: 2, col: i % 3 ? FIRE : GOLD, g: 300 });
  } else if (S.v >= H.warn && !S.warned) { S.warned = true; sfx('whistle'); }
}
/** 过热: full, they lock. `ash`: burnt out after 烧红. */
function lockUp(e: Hero, ash: boolean): void {
  S.lock = S.of = lockSecs(); S.ash = ash; branchTally.overheats++; sfx('steam'); shake(2); boonBackfire(e); // 压膛 (BACKLOG 224)
  for (let i = 0; i < 14; i++) { const u = !!suitNow(); steam(e, u ? -e.face * rnd(14, 30) : rnd(-10, 10), rnd(14, 34) + (u ? 26 : 0), u ? -e.face * rnd(20, 70) : rnd(-50, 50), rnd(30, 80), rnd(4, 7)); } // off the frame's back, not over the hero (BACKLOG 218)
}

/** Each step: locked, the heat runs down evenly to nothing; else `wait` s after the last shot it cools by itself. */
export function heatTick(h: Hero, dt: number): void {
  const H = core(); if (!H) return;
  if (S.lock > 0) { S.lock = Math.max(0, S.lock - dt); S.v = H.max * S.lock / S.of; if (!S.lock) S.warned = false; if (!h.dead && fxRandom() < 14 * dt) steam(h, -h.face * (rnd(6, 16) + (suitNow() ? 12 : 0)), rnd(22, 40) + (suitNow() ? 14 : 0), -h.face * rnd(8, 30), rnd(24, 44), rnd(3, 5)); return; }
  if (S.v >= H.half) branchTally.heatT += dt;
  if (S.red > 0) { S.red = Math.max(0, S.red - dt); if (!S.red) lockUp(h, true); else if (!h.dead && fxRandom() < 24 * dt) W.parts.push({ t: 'ember', x: h.x + rnd(-10, 10), y: h.y, z: h.z + rnd(10, 40), vx: rnd(-8, 8), vz: rnd(30, 60), life: 0.5, max: 0.5, size: 2, col: fxRandom() < 0.7 ? FIRE : GOLD }); return; }
  S.idle += dt; if (S.idle > H.wait) S.v = Math.max(0, S.v - H.cool * dt);
  if (S.v < H.warn) S.warned = false;
  if (!h.dead && S.v >= H.haze && fxRandom() < 16 * dt) W.parts.push({ t: 'ember', x: h.x + rnd(-10, 10), y: h.y, z: h.z + rnd(16, 38), vx: rnd(-4, 4), vz: rnd(24, 44), life: 0.6, max: 0.6, size: 1, col: fxRandom() < 0.7 ? FIRE : GOLD });
}

/** The share of 排热冲击's full strength it would have now: the heat; locked, half the steam is gone already. */
export const ventShare = (R: RingSpec): number => { const H = core(); return !H ? 0 : S.lock > 0 ? R.locked : S.v / H.max; };
/** 排热冲击's blow at share `s` of its full strength (the fight, the skill info, the bots). */
export const ventBlow = (R: RingSpec, s: number) => ({ r: (R.r[0] + (R.r[1] - R.r[0]) * s) * (suitNow()?.vent ?? 1), mult: R.mult[0] + (R.mult[1] - R.mult[0]) * s, lift: R.lift * s });

/** All of the heat goes at once and nothing is locked any more; how much there was (排热冲击; 地毯轰炸, BACKLOG 218). */
export function burnHeat(): number { const v = S.v; S.v = 0; S.lock = 0; S.red = 0; S.idle = 0; S.warned = false; return v; }

/** 排热冲击: at `ring.t` everything round the hero is struck, the hotter the wider and the harder; then the heat is gone and the 重火器 are free. The blow itself still has the heat's bonus. */
export function ventMove(e: Hero, d: MoveSpec, t: number): void {
  const R = d.ring; if (!R || t < R.t || S.cast === e.cast) return;
  S.cast = e.cast;
  const s = ventShare(R), b = ventBlow(R, s), big = bigOf(e);
  blast(e, { ...b, yScale: R.yScale, top: R.top, knock: R.knock, stun: R.stun, stop: R.stop, heavy: R.heavy }, { big, src: e.mkey ?? 'other', cast: e.cast });
  branchTally.vents++; branchTally.ventHeat += burnHeat(); pressHeat(s); suitHop(e); boonEmbers(e, b.r * big, b.r * big * R.yScale);
  ventFx(e, b.r * big, R.yScale, s); shake(3 + 4 * s); sfx('steam'); if (s >= 0.4) sfx('boom');
}

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8', STONE = '#8a8a9c', PALE = '#c4c4d0', SMOKE = '#5a5a68';
/** A puff off the hero, `x` ahead and `z` up. */
function steam(e: Hero, x: number, z: number, vx: number, vz: number, size: number): void {
  W.parts.push({ t: 'smoke', x: e.x + x, y: e.y, z: e.z + z, vx, vz, life: 0.7, max: 0.7, size, col: fxRandom() < 0.6 ? STONE : SMOKE });
}
/** The wave of steam along the floor, its rim at the edge it strikes from the first frame (docs/ART.md 排热冲击): stone grey, hotter lamp orange, hottest a line of star gold in it. */
function ventFx(e: Hero, r: number, yScale: number, s: number): void {
  const life = 0.3, cols = s < 0.35 ? [PALE, STONE] : s < 0.7 ? [LAMP, STONE] : [FIRE, LAMP];
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: r * 0.92, vr: (r * 0.08) / life, life, max: life, col: cols[0] }, { t: 'ringfx', x: e.x, y: e.y, z: 3, r: r * 0.5, vr: (r * 0.45) / life, life, max: life, col: cols[1] });
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: r * 0.92 - 3, vr: (r * 0.08) / life, life, max: life, col: s < 0.7 ? FIRE : GOLD }); // fire just inside its rim, however cool: grey alone was dust (BACKLOG 227)
  if (s >= 0.7) W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 1, r: r * 0.8, vr: (r * 0.16) / life, life, max: life, col: STAR });
  const n = 14 + Math.round(18 * s);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), v = (r * 0.5) / 0.34;
    W.parts.push({ t: 'smoke', x: e.x + c * r * 0.5, y: e.y + q * r * 0.5 * yScale, z: rnd(3, 9), vx: c * v, vy: q * v * yScale, vz: rnd(6, 26), life: 0.34, max: 0.34, size: rnd(4, 6) + 3 * s, col: i % 3 ? cols[1] : cols[0] });
  }
  for (let i = 0; i < Math.round(20 * s); i++) W.parts.push({ t: 'spark', x: e.x, y: e.y, z: 20, vx: rnd(-r * 3, r * 3), vz: rnd(20, 160), life: 0.35, max: 0.35, size: 2, col: i % 3 ? FIRE : GOLD, g: 420 });
  dust(e.x, e.y, 8);
}
/** Whether any of it shows: how hot from 0 to 1, and locked (the vents, the bar); how much of 烧红 is left, 1 to 0, and the ash after it. */
export const heatLook = (): { k: number; locked: boolean; red: number; ash: boolean } => { const n = game.mode === 'title' ? null : heatNow(); return n ? { k: n.v / n.max, locked: n.lock > 0, red: n.red / (redOf()?.time ?? (n.red || 1)), ash: n.lock > 0 && S.ash } : { k: 0, locked: false, red: 0, ash: false }; };
