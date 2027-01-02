// 化身 and the 夜罚者 (BACKLOG 323, SPEC M11 9., docs/CLASS.md 惩戒骑士): with the box on his back full it opens, all round him are thrown off, with what was on the shield in the blow, and he is
// the 夜罚者: other moves (logic/forms.ts), every blow harder, his skills wider, no shield at all. The box runs out the whole time, 惩戒 puts back into it; empty, he is himself again once the move
// under way is over. 举盾's key throws its lid open (开匣). Numbers: `judge.core.sins.night` in data/branches.json, `moves.knight.night`, `nightOpen`, and the skill's `burst`.
import { game, sfx, W } from './state';
import { heroLocked } from './absorb';
import { isSkillKey, skillSpec, takesPassives } from './branch';
import { hitTarget } from './combat';
import { blast } from './blast';
import { burst, dust, shake } from './fx';
import { giftGone, gifted, resetGift } from './gift';
import { boxNow, setBox, sinCore } from './sins'; import { leastBox } from './sentence'; import { boxBursts, boxLeak, sealFalls } from './judgeGear';
import { cdOf } from './pace'; import { dreadFx } from './sinArts';
import { branchTally, fighting } from './stats';
import type { HitSpec, MoveSpec, SkillKey } from './data';
import type { Hero } from './types';

const INK = '#14101c', NIGHT = '#232a44', IRON = '#7d92c4', GOLD = '#d8ab4a', STAR = '#fff6d8';
/** `dry`: the cast in which the box ran out (-1: it has not): that one he still does as the 夜罚者. */
const N = { on: false, dry: -1, at: -Infinity, off: -Infinity, openAt: -Infinity };
export function resetNight(): void { Object.assign(N, { on: false, dry: -1, at: -Infinity, off: -Infinity, openAt: -Infinity }); }
const core = () => sinCore()?.night ?? null;
/** What runs out of the box in a second: 空匣子 makes it faster (BACKLOG 339). */
export const leaks = (C: { leak: number }): number => C.leak * boxLeak();

export const nightOn = (): boolean => N.on;
/** … and the next key he presses is still one of his. */
export const nightMoves = (): boolean => N.on && (boxNow()?.v ?? 0) > 0;
/** s the box lasts yet if nothing goes into it; s since he changed, since he changed back, since the lid flew open. Null: himself (`sinceOff` is for the drawing). */
export const nightNow = (): { on: boolean; left: number; since: number; sinceOff: number; sinceOpen: number } | null => { const C = core(); return C && { on: N.on, left: N.on ? (boxNow()?.v ?? 0) / leaks(C) : 0, since: game.atime - N.at, sinceOff: game.atime - N.off, sinceOpen: game.atime - N.openAt }; };
/** 化身 can be pressed: the box is full, and he is himself. Any other skill: yes. */
export const nightReady = (k: SkillKey): boolean => !skillSpec(k)?.burst?.night || (!N.on && ((q) => !!q && (q.full || q.v >= (leastBox() ?? Infinity)) /* 宣判 (BACKLOG 336) */)(boxNow()));
/** What he deals more; how much wider move `key` is: a skill everybody's or his own. */
export const nightUp = (): number => (N.on ? core()?.up ?? 0 : 0);
export const nightWide = (key: string): number => (nightMoves() /* (the box run out, the next is his own again) */ && isSkillKey(key) && takesPassives(key) ? core()?.big ?? 1 : 1);

function turnInto(h: Hero): void {
  Object.assign(N, { on: true, dry: -1, at: game.atime }); h.cds.guard = 0; branchTally.nights++;
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; W.parts.push({ t: 'smoke', x: h.x + Math.cos(a) * 16, y: h.y + Math.sin(a) * 5, z: h.z + 6 + (i % 7) * 7, vx: Math.cos(a) * 90, vz: 20 + (i % 5) * 16, life: 0.5, max: 0.5, size: 3 + (i % 3), col: i % 3 ? NIGHT : INK }); }
}
/** Himself again: iron falls off him and is ash; nothing touches him for a moment. */
function turnBack(h: Hero): void {
  const C = core(); Object.assign(N, { on: false, dry: -1, off: game.atime }); setBox(0); h.cds.guard = 0; if (h.dead) return; h.inv = Math.max(h.inv, C?.back ?? 0); sfx('nightGone');
  for (let i = 0; i < 18; i++) W.parts.push({ t: 'spark', x: h.x - h.face * (4 + (i % 6) * 5), y: h.y, z: h.z + 16 + (i % 9) * 5, vx: -h.face * (10 + (i % 5) * 16), vz: 30 + (i % 4) * 22, life: 0.6, max: 0.6, size: i % 3 ? 2 : 4, col: [NIGHT, IRON, INK, GOLD][i % 4], g: 420 });
  dust(h.x, h.y, 6); boxBursts(h); // 空匣子 (BACKLOG 339)
}
/** Nothing runs out while nobody can do anything: a star core flying in, a boss who has stopped to speak. */
const waits = (): boolean => heroLocked() || W.ents.some((m) => m.kind === 'boss' && m.state === 'pause' && !m.dead);
/** Each step (logic/sins.ts). */
export function nightTick(h: Hero, dt: number): void {
  const C = core(); if (!N.on) return; if (!C) { resetNight(); return; } if (h.dead) { turnBack(h); return; }
  if (fighting()) branchTally.nightT += dt; if (!waits()) setBox(boxNow()!.v - leaks(C) * dt);
  if (boxNow()!.v > 0) { N.dry = -1; return; } if (N.dry < 0) N.dry = h.cast;
  if (h.state !== 'move' || h.cast !== N.dry) turnBack(h);
}

/** 开匣, if the key does that now and can: what it costs is gone as it starts, the last drop of it pays too. */
export function openMove(h: Hero): MoveSpec | null { return nightMoves() && h.z <= 0 && (h.cds.guard ?? 0) <= 0 ? W.D.moves.knight.nightOpen : null; }
export function openPaid(h: Hero): void { const K = W.D.moves.knight.nightOpen; h.cds.guard = K.cd; setBox(boxNow()!.v - K.cost); branchTally.opens++; }

/** The whole cooldown of the key of skill `k`, as its cell shows it: 开匣's own. */
export const wholeCd = (k: SkillKey, cd: number): number => (N.on && k === 'guard' ? W.D.moves.knight.nightOpen.cd : cdOf(cd));

/** Before the change: the long night out of the box, up and round him, closer and closer (`q`: how far on). */
function gather(h: Hero, q: number): void {
  for (let i = 0; i < 2; i++) { const a = q * 17 + i * Math.PI, r = 30 * (1 - q) + 6; W.parts.push({ t: 'smoke', x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * 4, z: h.z + 4 + q * 44, vx: -Math.cos(a) * 60, vz: 40, life: 0.3, max: 0.3, size: 3 + Math.round(3 * q), col: i ? INK : NIGHT }); }
}
/** Each step of a move with `burst`, `t` s in. */
export function burstStep(h: Hero, d: MoveSpec, t: number): void {
  const K = d.burst; if (!K || h.waved || !h.mkey) return; if (t < K.t) { if (K.night) gather(h, t / K.t); return; } h.waved = true; const big = (d as { big?: number }).big ?? 1, B = gifted(K.blast as never) as typeof K.blast & { gave?: number }, key = h.mkey;
  const more: Pick<HitSpec, 'punish'> & { gave?: number } = { ...(B.gave ? { gave: B.gave } : {}), ...(B.punish ? { punish: B.punish } : {}) };
  blast(h, B, { big, src: key, cast: h.cast, by: (m, s, x) => hitTarget(h, m, { ...s, ...more }, x, key, h.cast) });
  if (K.blast.gift) { giftGone(h); resetGift(); } // (struck anybody or not, he has no shield to keep it on)
  if (key === 'dread') { dreadFx(h, K.blast.r * big); return; } // 威压 (BACKLOG 331)
  const r = K.blast.r * big; W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 8, vr: r / 0.2, life: 0.24, max: 0.24, col: NIGHT }, { t: 'ringfx', x: h.x, y: h.y, z: 0, r: 4, vr: r / 0.24, life: 0.28, max: 0.28, col: K.night ? GOLD : IRON });
  if (K.night) { turnInto(h); sealFalls(h); /* 判词 3 件 (BACKLOG 339) */ shake(6); burst(h.x, h.y, h.z + 26, 14, STAR, 150, 0.35, 2); dust(h.x, h.y, 10); return; }
  N.openAt = game.atime; shake(4); dust(h.x, h.y, 8); // iron-grey smoke and bits of broken locks, all round
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; W.parts.push(i % 2 ? { t: 'smoke', x: h.x + Math.cos(a) * 14, y: h.y + Math.sin(a) * 5, z: h.z + 24, vx: Math.cos(a) * (r * 2.1), vz: 12 + (i % 5) * 10, life: 0.42, max: 0.42, size: 4 + (i % 3), col: '#5b6178' } : { t: 'spark', x: h.x, y: h.y, z: h.z + 28, vx: Math.cos(a) * (r * 2.6), vz: 40 + (i % 7) * 18, life: 0.4, max: 0.4, size: 3, col: i % 4 ? IRON : '#b8c6e6', g: 320 }); }
}
