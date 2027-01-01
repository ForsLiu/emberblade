// What a 骑士 is given to try beside each master of the 训练场 (BACKLOG 326, SPEC M11 10., docs/STORY.md 转职「三位师父」（骑士）): 雷纳德's two posts swing an arm in turn, or nobody would see that a blow breaks 祈祷 off (it
// takes no HP); 维克多's two have three of the five 罪状 against them already and the box is full, or there would be no 化身; 罗兰's 火花 comes down from the wall, where she sits on the old dragon's head, and
// flies back there. All of it put away on walking off. logic/train.ts says who is being tried.
import { game, save, W } from './state';
import { STORY } from './story';
import { afflict, delFx, has } from './afflict';
import { branchData } from './branch';
import { go } from './combat';
import { standUp } from './dojo';
import { holyNow } from './holy';
import { nightOn } from './night';
import { petFrom, petNow } from './pet';
import { boxNow, setBox } from './sins';
import { heroShape } from './shapes';
import { ROOM } from './consts';
import { turnTo } from './face';
import type { ShapeId } from './data';
import type { Hero, Mon } from './types';

interface Spot { x: number; y: number; z: number }
/** `next`: s until the next arm, `turn`: whose; `been`: what 火花 has been since he walked up; `home`: where she flew off from and how long ago, s (null: she sits). */
const S = { next: 0, turn: 0, been: new Set<ShapeId>(), home: null as (Spot & { t: number }) | null };
const cfg = () => STORY.train;
/** Where she sits: on old 古斯塔夫's head. */
const perch = (): Spot => ({ x: cfg().pet.wall, y: ROOM.top, z: cfg().pet.up });

/** A new visit. */
export function knightYard(): void { S.home = null; S.been.clear(); }
/** The hero walks up to somebody: his posts' blows take no HP. */
export function knightTry(h: Hero, posts: Mon[]): void {
  const C = branchData()?.core; h.hp = h.maxHp; S.been.clear();
  if (C?.holy) { Object.assign(S, { next: cfg().strike.first, turn: 0 }); for (const e of posts) { e.post!.soft = true; e.hit = Infinity; /* (nothing to learn from one that misses) */ } }
  if (C?.shapes) { const p = S.home ? flown(S.home) : perch(); S.home = null; petFrom(h, p, cfg().pet.fly); }
}
/** He walks off (the branch is still the master's): everything as it was. */
export function knightOff(posts: Mon[]): void {
  const q = petNow(), h = W.hero; if (branchData()?.core?.shapes && h) S.home = { ...(q ? { x: q.x, y: q.y, z: q.z } : { x: h.x, y: h.y, z: h.z + 20 }), t: 0 };
  for (const e of posts) { standUp(e); e.post!.soft = undefined; for (const k of cfg().charged) delFx(e, k); }
}

/** One step beside the one he tries. */
export function knightTrial(posts: Mon[], dt: number): void {
  const C = branchData()?.core, s = heroShape(); if (s) S.been.add(s);
  if (C?.holy && posts.length && (S.next -= dt) <= 0) {
    const e = posts[S.turn % posts.length]; S.turn++; S.next = cfg().strike.every;
    if (e.state === 'idle' && W.hero) { turnTo(e, W.hero.x >= e.x ? 1 : -1, 'move'); go(e, 'wind'); }
  }
  if (C?.sins) { for (const e of posts) for (const k of cfg().charged) if (!has(e, k)) afflict(e, k, 'bash'); if (!nightOn()) setBox(boxNow()!.max); }
}
/** What 雷纳德 and 罗兰 wait to see has come about: all the stages of 圣能 on; 火花 in so many shapes. Null: the cast of their skill is it (维克多). */
export const knightDeed = (): number | null => { const C = branchData()?.core, H = C?.holy && holyNow(); return H ? Number(H.n >= H.max) : C?.shapes ? Number(S.been.size >= cfg().pet.shapes) : null; };

/** Each step of the yard, whoever is tried: she is on her way back. */
export function knightTick(dt: number): void { if (S.home && (S.home.t += dt) >= cfg().pet.fly) S.home = null; }
const flown = (q: Spot & { t: number }): Spot => { const p = perch(), u = Math.min(1, q.t / cfg().pet.fly), e = u * u * (3 - 2 * u); return { x: q.x + (p.x - q.x) * e, y: q.y + (p.y - q.y) * e, z: q.z + (p.z - q.z) * e + 14 * Math.sin(Math.PI * u) }; };
/** 火花 while she is nobody's in the yard (the drawing): on her way back, or sitting; null: with the hero, or his own by now. */
export function petAtHome(): (Spot & { sits: boolean; face: number }) | null {
  const r = game.train; if (!r || r.real === 'dragon' || save.branch === 'dragon') return null;
  return S.home ? { ...flown(S.home), sits: false, face: S.home.x > cfg().pet.wall ? -1 : 1 } : { ...perch(), sits: true, face: -1 };
}
