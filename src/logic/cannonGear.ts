// 重炮手's own gear (BACKLOG 221, SPEC M8 枪手的套装和史诗, docs/CLASS.md 重炮手 专属装备):
// - 攻城营 (加特林): 2 件 it turns with the arrows and walks × `pace` (logic/setMoves.ts setMove); 3 件 with the heat at `ember.from` or
//   more its bullets burn; 5 件 full, the heat glows (烧红) for `red.time` s before it locks (logic/heat.ts).
// - 炮匠 (加农炮): 2 件 within `again.within` s of the shot the key fires once more: no mana, the cooldown stays the first one's;
//   3 件 the shell hops on `skip.dist` px from where it went off and goes off again, × `skip.mult`.
// - 焚城 (火焰喷射器): the floor it licks burns on for `life` s; whoever stands on it burns, on fire already from something else all the more (logic/afflict.ts floorBurn), every `every` s. That is
//   跟出来的伤害: counted under the gun's name.
// - 闷雷 (排热冲击): the heat let go is pressed into the barrel: for `hold` s the next 加农炮 or 星光炮 × (1 + `mult` h), its blast or its
//   depth × (1 + `size` h); h as 排热冲击 went by it (half while locked, all of it glowing).
// All but 焚城's are the skill itself. Numbers: data/sets.json, data/epics.json.
import { W, sfx } from './state';
import { clamp } from './util';
import { inert, ROOM } from './consts';
import { floorBurn } from './afflict';
import { epicName, epicNow, skillBonus } from './sets';
import { extraBig } from './extraHit';
import { recordEpicFx, recordSetFx } from './stats';
import { skillSpec } from './branch';
import { heatLocks, heatNow } from './heat';
import { armBusy, isArm } from './exosuit';
import { bigOf } from './pace';
import type { FireTrail, MeleeHit, MoveSpec, PentThunder, SkillKey, WaveSpec } from './data';
import type { Hero, WaveProj } from './types';

const setOf = (k: string): { ember?: { from: number }; again?: { within: number; heat: number }; skip?: { dist: number; time: number; mult: number } } => skillBonus(k);
const pent = (): PentThunder | null => (epicNow() === 'pentThunder' ? (W.D.epics.pentThunder as PentThunder) : null);
const trail = (): FireTrail | null => (epicNow() === 'fireTrail' ? (W.D.epics.fireTrail as FireTrail) : null);

/** Turned round with 加特林 going (攻城营 2 件): a ring of sparks ground out from under the feet (looks only). */
export function turnSparks(e: Hero): void { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; W.parts.push({ t: 'spark', x: e.x + Math.cos(a) * 12, y: e.y + Math.sin(a) * 4, z: 1, vx: Math.cos(a) * 90, vy: Math.sin(a) * 30, vz: 50, life: 0.3, max: 0.3, size: 2, col: i % 3 ? '#ff8a2a' : '#ffd36b', g: 300 }); } }
/** 炮匠 2 件: the skill whose key fires once more, s left; 攻城营 3 件: the last cast that burnt; 闷雷: how much is pressed in (0 to 1), s left. */
const S = { k: '', left: 0, lit: -1, load: 0, loadT: 0 };
/** One stretch of 焚城's fire, `CELL` px long, on row `y`: s left. */
interface Flame { x: number; y: number; left: number }
const F: Flame[] = [];
let clock = 0;
const CELL = 12, ROW = 6;
/** A new run, 一键复位, another branch: nothing waiting, no fire. */
export function resetCannonGear(): void { Object.assign(S, { k: '', left: 0, lit: -1, load: 0, loadT: 0 }); outFlames(); }
/** 焚城's fire stays behind in the room it was lit in; the heat pressed into 闷雷 goes along. */
export function outFlames(): void { F.length = 0; clock = 0; }

/** 加特林's bullets burn now: it is hot enough (the skill info asks too). */
export const burns = (k: string): boolean => { const E = setOf(k).ember, n = heatNow(); return !!E && !!n && n.v >= E.from; };
/** The heat 攻城营 3 件 asks for; 0 without it (the bar's mark). */
export const emberFrom = (): number => setOf('gatling').ember?.from ?? 0;
/** 加特林's bullet `s` as it goes out now. */
export function emberShot(e: Hero, k: string, s: WaveSpec): WaveSpec {
  if (!burns(k)) return s;
  if (S.lit !== e.cast) { S.lit = e.cast; recordSetFx('siege', 3); }
  return { ...s, status: 'burn' };
}

/** 加农炮 goes off (logic/gunner.ts): the shell it sends, with what 闷雷 has pressed in; and the first of two opens the time for the other. */
export function shellShot(e: Hero, s: WaveSpec): WaveSpec {
  const k = e.mkey ?? '', A = setOf(k).again; if (A && !isAgain(e.move)) Object.assign(S, { k, left: A.within });
  const L = fireLoad(); return L ? { ...s, mult: (s.mult ?? 1) * L.mult, boom: s.boom && { ...s.boom, mult: (s.boom.mult ?? 1) * L.mult, r: s.boom.r * L.size } } : s;
}
const isAgain = (d: MoveSpec | null): boolean => !!(d as { again?: true } | null)?.again;
/** How much of its heat 加农炮 `d` brings: the second of two less (BACKLOG 229). */
export const shellHeat = (k: string | null, d: MoveSpec | null): number => (k && isAgain(d) ? setOf(k).again?.heat ?? 1 : 1);
/** 炮匠 2 件's `heat` (the bots). */
export const againHeat = (): number => setOf('bigShot').again?.heat ?? 1;
/** Skill `k` would fire once more if pressed now. */
export const shellReady = (k: string): boolean => S.left > 0 && S.k === k && !!setOf(k).again && !heatLocks(k as SkillKey) && !armBusy(k);
/** How much of the time for it is left, 1 to 0 (its key lights and says so); 0: no second to be had. */
export const againShare = (k: string): number => { const A = S.k === k && !heatLocks(k as SkillKey) ? setOf(k).again : undefined; return A ? S.left / A.within : 0; };
/** Skill `k` pressed: the second shot's move, or null. */
export function shellAgain(h: Hero, k: string): MoveSpec | null {
  const sk = skillSpec(k); if (!sk || (h.z > 0 && !isArm(k)) || !shellReady(k)) return null;
  S.left = 0; recordSetFx('gunsmith', 2); return { ...sk, again: true } as MoveSpec;
}
/** Shell `p` went off: with 炮匠 3 件 it hops on the way it flew, no farther than the wall. */
export function shellSkip(p: WaveProj): void {
  const K = setOf(p.src).skip, B = p.h.boom, big = p.big ?? 1; if (!K || !B) return;
  recordSetFx('gunsmith', 3);
  W.projs.push({ isProj: true, k: 'mortar', x: clamp(p.x + p.face * K.dist * big, 12, ROOM.w - 12), y: p.y, x0: p.x, y0: p.y, face: p.face, i: 0, t: 0, T: K.time, B: { ...B, mult: (B.mult ?? 1) * K.mult }, cast: p.cast, src: p.src, big, skip: true });
}
/** What the second blast of skill `k`'s shell is multiplied by (the skill info); 0: there is none. */
export const skipMult = (k: string): number => (setOf(k).skip?.mult ?? 0) * (skillSpec(k)?.shots?.[0].boom?.mult ?? 0);

/** 排热冲击 let `h` (0 to 1) of the heat go: into the barrel with it. A weaker one does not take a stronger one's place. */
export function pressHeat(h: number): void { const P = pent(); if (P && h > 0 && !(S.loadT > 0 && S.load > h)) Object.assign(S, { load: h, loadT: P.hold }); }
/** How much of its time is left, 1 to 0 (the HUD). */
export const loadLeft = (): number => (loadNow() ? S.loadT / pent()!.hold : 0);
/** The same in seconds (its info, BACKLOG 236). */
export const loadSecs = (): number => (loadNow() ? S.loadT : 0);
/** How much is pressed in now, 0 to 1 (the gun's dial, the bots). */
export const loadNow = (): number => (S.loadT > 0 && pent() ? S.load : 0);
function fireLoad(): { mult: number; size: number } | null {
  const P = pent(), h = loadNow(); if (!P || !h) return null;
  const e = W.hero!; for (let i = 0; i < 9; i++) W.parts.push({ t: 'smoke', x: e.x + e.face * (36 + i * 3), y: e.y, z: e.z + 30 + (i % 3) * 5 - 5, vx: e.face * (90 + i * 14), vz: (i % 3) * 12, life: 0.35, max: 0.35, size: 9, col: '#2c2838' }); // a dull dark puff first
  S.loadT = 0; recordEpicFx(epicName('pentThunder')!); sfx('boom'); return { mult: 1 + P.mult * h, size: 1 + P.size * h };
}
/** 星光炮's light as it is let go (logic/draw.ts), with what is pressed in. */
export function beamLoad<T extends MeleeHit>(b: T): T { const L = fireLoad(); return L ? { ...b, mult: (b.mult ?? 1) * L.mult, box: [b.box[0], b.box[1], b.box[2] * L.size, b.box[3], b.box[4]] } : b; }

/** 火焰喷射器 licks the floor in front (logic/heavy.ts, each tick): it burns on there. */
export function lickFloor(e: Hero): void {
  const T = trail(); if (!T || !e.mkey || !T.skills.includes(e.mkey)) return;
  const big = bigOf(e), a = e.x + e.face * T.from, b = e.x + e.face * T.to * big, i1 = Math.floor(Math.min(ROOM.w - 1, Math.max(a, b)) / CELL);
  for (let i = Math.floor(Math.max(0, Math.min(a, b)) / CELL); i <= i1; i++) {
    const x = (i + 0.5) * CELL, f = F.find((q) => q.x === x && Math.abs(q.y - e.y) <= ROW);
    if (f) f.left = T.life; else F.push({ x, y: e.y, left: T.life });
  }
}
/** The fire on the floor, and how long each stretch burns in all (the picture, the tests). */
export const flamesNow = (): readonly Flame[] => F;
export const flameLife = (): number => (W.D.epics.fireTrail as FireTrail).life;

/** Each step: the times run (闷雷's waits while 星光炮 charges); the fire burns down, and whoever stands on it burns. */
export function cannonGearTick(dt: number): void {
  const h = W.hero; if (S.left > 0) S.left = Math.max(0, S.left - dt);
  if (S.loadT > 0 && h?.state !== 'charge') S.loadT = Math.max(0, S.loadT - dt);
  if (!F.length) { clock = 0; return; }
  const T = trail(), name = epicName('fireTrail'); if (!T || !name) { F.length = 0; return; }
  for (const f of F) f.left -= dt;
  for (let i = F.length - 1; i >= 0; i--) if (F[i].left <= 1e-9) F.splice(i, 1);
  clock += dt; if (clock < T.every - 1e-9) return; clock -= T.every;
  const deep = T.depth * extraBig();
  for (const m of W.ents) if (!m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && m.z < T.top && F.some((f) => Math.abs(f.y - m.y) <= deep && Math.abs(f.x - m.x) <= (CELL + m.w) / 2)) floorBurn(m, name);
}
