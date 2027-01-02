// A key held down that is neither 拔刀术 nor a shot (BACKLOG 318, SPEC M11 9.: 审判之锤, 复苏; 祈祷: 321): the hero stands in the `charge` state logic/draw.ts has too, he may turn,
// the cooldown waits at its full until he is done. It ends when the key is let go, when there is no more to it, when a blow has taken him out of it, and by 后跳, 前滚翻 and 举盾.
// - `hammer`: the light over whoever is nearest before him, larger the longer; let go, or struck, it comes down there as large as it is (`fall` s). With nobody there: `plain` px off.
// - `pray` (祈祷, BACKLOG 321): a stage of 圣能 at a time, each paid for as it comes, for as long as the key is down (logic/holy.ts).
// - `beat`: one every so often, each gives back some of his life; so many, and it is over.
// Numbers: data/skills.json `held`, `hammer`, `beat`. 施放速度 runs the clock. What falls and what shows is drawn in render/held.ts.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { BUF_T, inp } from './input';
import { burst, dbgBox, dust, note, shake } from './fx';
import { blast } from './blast';
import { healHero, mpCost } from './blood';
import { holyBeat, holyNow, stagesFor } from './holy'; import { prayWalk, sanctumGlow } from './sanctum'; import { altarOwe, altarSpec } from './altar'; import { bodySpec } from './oneBody'; import { prayGap, spillMore, spillNone, spillOut } from './paladinGear';
import { trialFree } from './train';
import { TXT } from './text';
import { faithPower } from './damage';
import { heroStats } from './heroStats';
import { bigBox, heroSpeeds, rangeK } from './pace';
import { skillSpec } from './branch';
import { knows, skillCast } from './absorb';
import { inBar } from './skillbar';
import { recordUse } from './stats';
import { roomX } from './physics'; import { boxHit, hitTarget } from './combat'; import { breathFx } from './petFx'; import { walked } from './eyed'; import { strikeSpots } from './choice';
import { clamp } from './util';
import { lerp } from './blade';
import type { MoveSpec, SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

type Hammer = NonNullable<SkillSpec['hammer']>;
const DAWN = '#f2b48a', STAR = '#fff6d8', GOLD = '#ffd36b';
/** `t`: s held, at his casting speed; `n`: beats so far; `x`, `y`, `high`: where the light hangs, and how high the one under it stands; `go`: the last move let go of, its hammer still to be sent down. */
const H = { /** of 祈祷's time, what has gone into beats */ beaten: 0, on: false, k: '' as SkillKey, t: 0, cd: 0, n: 0, goal: null as number | null, x: 0, y: 0, high: 0, beatAt: -Infinity, /** 复苏 broken off by a blow: when, after how many beats (the drawing) */ cutAt: -Infinity, cutN: 0, /** 举盾 pressed since he began, too early, and the key still down */ shield: false, go: null as { t: number } | null };
/** One on its way down, `t` of `T` s. */
export interface Falling { x: number; y: number; high: number; p: number; t: number; T: number; k: SkillKey; cast: number; big: number; heavy: boolean; /** one of a 圣骑士's small ones (BACKLOG 321) */ side?: true }
let falls: Falling[] = [];
/** A bot's wish: how long the next is held, s. */
let wish: { s: number; at: number } | null = null;
/** A new run, 一键复位, another branch: nothing held, nothing coming down. */
export function resetHeld(): void { Object.assign(H, { on: false, k: '', t: 0, cd: 0, n: 0, goal: null, go: null, beatAt: -Infinity, cutAt: -Infinity, cutN: 0 }); falls = []; wish = null; }
/** Another room: what was coming down stays behind, and so does whoever the light hung over. */
export function heldLeaves(h: Hero): void { falls = []; if (H.on && skillSpec(H.k)?.hammer) hang(h, skillSpec(H.k)!.hammer!, 1); }

export const isHeld = (k: string): boolean => !!skillSpec(k)?.held;
/** What is held now: for how long and what part of the most it can be, the beats, where the light hangs, whether it would be a 重击. Null: nothing. */
export function heldNow(): { k: SkillKey; t: number; p: number; n: number; x: number; y: number; high: number; heavy: boolean; sinceBeat: number; /** 祈祷 on his feet (BACKLOG 330) */ walks: boolean } | null {
  const K = H.on ? skillSpec(H.k) : undefined; if (!K?.held) return null;
  return { k: H.k, t: H.t, p: Math.min(1, H.t / K.held.full), n: H.n, x: H.x, y: H.y, high: H.high, heavy: !!K.hammer && H.t >= K.hammer.heavyAt - 1e-9, sinceBeat: game.atime - H.beatAt, walks: (!!K.pray && !!W.hero && prayWalk(W.hero) > 0) || (!!K.beat && !!altarSpec()) };
}
export const beatsOut = (): { t: number; n: number } => ({ t: game.atime - H.cutAt, n: H.cutN });
export const fallsNow = (): readonly Falling[] => falls;
/** The hammer held for `p` of its time: its radius and how hard it is (the blow, the drawing, the skill info). */
export const hammerAt = (K: Hammer, p: number): { r: number; mult: number } => ({ r: lerp(K.r, p), mult: lerp(K.mult, p) });
/** Share of his life one beat gives back: 信仰 makes it more, and so does each of `stages` of 圣能. */
export const beatHeal = (B: NonNullable<SkillSpec['beat']>, stages = 0): number => (B.heal + B.holy * stages) * faithPower(heroStats().fai);
/** s it takes to hold skill data `s` to its end, at his casting speed. */
export const heldTime = (s: Pick<SkillSpec, 'held'>, key: string): number => (s.held?.full ?? 0) / (1 + heroSpeeds(key).cspd);

/** s from one stage of 祈祷 to the next, at his casting speed (the skill info). */
export const stageEvery = (s: Pick<SkillSpec, 'pray'>, key: string | null): number => (key ? prayGap(s.pray?.every ?? 0) : s.pray?.every ?? 0) / (1 + (key ? heroSpeeds(key).cspd : 0));

/** A bot: the next is held for `s` s (at his casting speed). */
export function aimHeld(s: number): void { wish = { s, at: game.atime }; }
/** A bot lets go of it now. */
export function dropHeld(): void { if (H.on) H.goal = 0; }

/** Paid for (logic/hero.ts). */
export function startHeld(h: Hero, k: SkillKey): void {
  spillNone(); h.state = 'charge'; h.st = 0; h.move = null; h.mkey = null; h.vx = 0; h.vy = 0;
  const w = wish && game.atime - wish.at < 0.1 ? wish.s : null, K = skillSpec(k); wish = null;
  Object.assign(H, { beaten: 0, on: true, shield: false, k, t: 0, n: 0, cd: h.cds[k] ?? 0, goal: w, go: null, beatAt: -Infinity }); if (K?.hammer) { hang(h, K.hammer, 1); sfx('hammerUp'); if (altarSpec()) { H.t = K.held!.full; H.goal = 0; } /* 行走圣坛: as large as it gets, at once (BACKLOG 335) */ } else if (K?.spout) { h.cast++; sfx('petIn'); } else sfx('kneel');
}
/** 盾焰喷射 (BACKLOG 324) is on: what comes from in front is held off as 举盾 does, never 完美 (logic/guard.ts). */
export const spouting = (h: Hero): boolean => H.on && h.state === 'charge' && !!skillSpec(H.k)?.spout;
/** Whom it hangs over: the nearest before him in its reach. */
function under(h: Hero, K: Hammer): Mon | null {
  let m: Mon | null = null, d = Infinity;
  for (const e of W.ents) { if (e.dead || e.remove || inert(e.kind) || e.state === 'spawn' || Math.abs(e.y - h.y) > K.deep) continue; const q = (e.x - h.x) * h.face; if (q >= K.from && q <= K.to && Math.abs(q) < d) { m = e; d = Math.abs(q); } }
  return m;
}
/** It goes after them, `q` of the way. */
function hang(h: Hero, K: Hammer, q: number): void {
  const m = under(h, K), x = m ? m.x : roomX(h.x + h.face * K.plain), y = m ? m.y : h.y; H.x += (x - H.x) * q; H.y += (clamp(y, ROOM.top, ROOM.bot) - H.y) * q; H.high += ((m ? m.h + m.z : 44) - H.high) * q;
}
/** One frame of it. What to start once it is done, else null. */
export function heldStep(h: Hero, dt: number): { move: MoveSpec; k: SkillKey } | null {
  const K = skillSpec(H.k); if (!H.on || !K?.held) { H.on = false; h.state = 'idle'; return null; }
  const F = K.spout; h.vx = 0; h.vy = 0; if (inp.ax && (!F || inp.run)) h.face = inp.ax > 0 ? 1 : -1; h.cds[H.k] = H.cd;
  const go = F ? F.move : K.pray ? prayWalk(h) : K.beat ? altarSpec()?.walk ?? 0 /* 复苏 in 行走圣坛 (BACKLOG 335) */ : 0; if (go) { const Q = W.D.hero, k = go * (1 + heroSpeeds().ms); h.vx = inp.ax * Q.walk * k; h.vy = inp.ay * Q.depthWalk * k; walked(h, h.vx, h.vy); } // (he backs away behind it, as with 举盾; 祈祷 on the light of a 光之冲锋: BACKLOG 330)
  if (K.hammer) hang(h, K.hammer, 1 - Math.exp(-K.hammer.follow * dt));
  if ((H.goal === null ? !inp.held[H.k] : H.t >= H.goal - 1e-9) || (!K.held.stays && H.t >= K.held.full - 1e-9)) { H.on = false; H.go = { t: H.t }; skillCast(H.k); if (K.beat) spillOut(h); return { move: { ...K, held: undefined } as MoveSpec, k: H.k }; }
  const was = H.t; H.t = Math.min(K.held.stays ? Infinity : K.held.full, H.t + dt * (1 + heroSpeeds(H.k).cspd));
  if (K.hammer && was < K.hammer.heavyAt && H.t >= K.hammer.heavyAt) { sfx('ting'); burst(H.x, H.y, H.high + 36, 10, STAR, 90, 0.3, 2); } // from here on a 重击
  if (F) while (H.goal !== 0 && H.n < Math.round(K.held.full / F.every) && H.t >= (H.n + 1) * F.every - 1e-9) { H.n++; H.beatAt = game.atime; spoutHit(h, F, H.k); }
  const B = K.beat; if (B) while (H.n < B.n && H.t >= (H.n + 1) * B.every - 1e-9) { H.n++; H.beatAt = game.atime; const v = h.maxHp * beatHeal(B, stagesFor(H.k)), was = h.hp; healHero(h, v, false); spillMore(v - (h.hp - was)); /* 烛台 3 件 (BACKLOG 338) */ sfx('beat', { step: H.n - 1 }); W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 5, vr: 70, life: 0.3, max: 0.3, col: DAWN }); if (!altarOwe(1)) sanctumGlow(h); }
  const P = K.pray, gap = (): number => { const q = holyNow(); return q && q.n >= q.max ? P!.every /* nothing more to put on: 晨祷 3 件 is no quicker at that (BACKLOG 338) */ : prayGap(P!.every); }; if (P) for (let g = gap(); H.goal !== 0 && H.t >= P.wind + H.beaten + g - 1e-9; g = gap()) { H.beaten += g; if (H.n && !another(h, H.k)) { H.goal = 0; note(TXT.noteNoMp); break; } H.n++; H.beatAt = game.atime; holyBeat(h, true); }
  return null;
}
/** One breath of it on all before the shield. */
function spoutHit(h: Hero, F: NonNullable<SkillSpec['spout']>, k: SkillKey): void {
  const box = bigBox(F.box, rangeK(k)); dbgBox(h, box, 0.1); sfx('breath'); breathFx(h, box[1]); strikeSpots((s) => boxHit(h, box, s), { heavy: F.heavy, cast: h.cast, key: k });
  for (const m of W.ents) if (!m.dead && boxHit(h, box, m)) hitTarget(h, m, { ...F }, h.x, k, h.cast);
}
/** The first stage was paid for as he knelt down, each after it as it comes; false: he cannot. */
function another(h: Hero, k: SkillKey): boolean { if (trialFree(k)) return true; const mp = mpCost(k); if (h.mp < mp) return false; h.mp -= mp; return true; }
/** 后跳, 前滚翻 or 举盾 pressed, and ready: he is out of it at once (a hammer comes down as it is, as when he is struck). */
export function heldOut(h: Hero): boolean {
  const b = inp.buf; if (!H.on || !b || game.atime - inp.bufT >= BUF_T) return false;
  if (b === 'shape') return !!bodySpec() && !!skillSpec(H.k)?.spout && (h.cds.shape ?? 0) <= 0 && (trialFree('shape') || h.mp >= mpCost('shape')); // 人龙一体 (BACKLOG 337)
  return b === 'back' || b === 'roll' ? h.backCd <= 0 : b === 'guard' && knows('guard') && inBar('guard') && (h.cds.guard ?? 0) <= 0;
}
/** 举盾 was pressed in the middle of it while it cooled, and is down still: it goes up as soon as it can (BACKLOG 321). A key down since before he began waits till his hands are free, as ever. */
export function shieldWaits(): boolean {
  if (inp.buf === 'guard') { H.shield = true; if (game.atime - inp.bufT >= BUF_T) inp.buf = null; } if (!inp.held.guard) H.shield = false; return H.shield;
}
/** It is over without having been let go of. */
export function breakHeld(h: Hero, struck: boolean): void {
  if (!H.on) return; H.on = false; const K = skillSpec(H.k); if (h.dead) return;
  skillCast(H.k); if (K?.beat) { if (struck) spillNone(); else spillOut(h); } if (K?.spout) recordUse(H.k); else if (K?.hammer) { recordUse(H.k); h.cast++; send(K.hammer, H.k, H.t, h.cast, rangeK(H.k)); } else if (struck && !K?.pray /* what has gone out is heard there: logic/holy.ts */) { sfx('beatOff'); H.cutAt = game.atime; H.cutN = H.n; }
}
/** The hammer comes down where it hung. */
function send(K: Hammer, k: SkillKey, t: number, cast: number, big: number): void {
  const full = skillSpec(k)?.held?.full ?? 1; falls.push({ x: H.x, y: H.y, high: H.high, p: Math.min(1, t / full), t: 0, T: K.fall, k, cast, big, heavy: t >= K.heavyAt - 1e-9 });
  const D = K.side, f = W.hero?.face ?? 1; for (let i = 0; i < Math.min(stagesFor(k) && holyNow()!.n, D.at.length); i++) falls.push({ x: roomX(H.x + f * D.at[i] * big), y: H.y, high: H.high, p: 0, t: -D.gap * (i + 1), T: K.fall, k, cast, big, heavy: false, side: true }); // (one after another)
}
/** The move he lets go of it with (logic/hero.ts, as it starts). */
export function heldMove(h: Hero, d: MoveSpec): void { const K = (d as SkillSpec).hammer; if (!K || !H.go || !h.mkey) return; send(K, h.mkey, H.go.t, h.cast, (d as { big?: number }).big ?? 1); H.go = null; }

/** Each step: struck while he held it, it is over; what is coming down comes down. */
export function heldTick(h: Hero, dt: number): void {
  if (H.on && h.state !== 'charge') breakHeld(h, true); if (h.dead) { falls = []; return; } if (!falls.length) return;
  for (const q of falls) q.t += dt; const down = falls.filter((q) => q.t >= q.T - 1e-9); if (!down.length) return; falls = falls.filter((q) => q.t < q.T - 1e-9);
  for (const q of down) {
    const K = skillSpec(q.k)?.hammer; if (!K) continue; const { r, mult } = q.side ? K.side : hammerAt(K, q.p);
    blast(q, { ...K.hit, r, yScale: K.yScale, top: K.top, mult, heavy: q.heavy }, { big: q.big, src: q.k, cast: q.cast });
    shake(2 + Math.round(3 * q.p)); if (!q.side) sfx('hammerDown', { step: q.heavy ? 1 : 0 }); else sfx('ting'); dust(q.x, q.y, 4 + Math.round(6 * q.p)); burst(q.x, q.y, 10, 8 + Math.round(14 * q.p), STAR, 150, 0.4, 3); burst(q.x, q.y, 6, 8, GOLD, 120, 0.35, 2);
    W.parts.push({ t: 'ringfx', x: q.x, y: q.y, z: 0, r: 8, vr: (r * q.big) / 0.2, life: 0.24, max: 0.24, col: DAWN });
  }
}
