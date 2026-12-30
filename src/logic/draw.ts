// 拔刀术 (BACKLOG 87, SPEC M3.6 4.): held, the skill charges instead of starting; let go (or `over` s after it is full)
// it becomes a dash whose cut and length grow with the charge, and the enemies it passed through split open `cut.t` s in.
// While charging, 剑气斩 can be pressed into the sheath (paid and cooling down as usual); those fly out one by one after
// the cut. A hit while charging breaks it: no cut, the sheath is emptied, the cooldown runs. Any branch can do this (the
// basic look); every number comes from data/skills.json `charge` and `release`.
import { thunderFull } from './thunderFlaw';
import { inert, STEP } from './consts';
import { mpCost, payHp } from './blood';
import { echoCut, echoWave } from './commander';
import { game, W, sfx } from './state';
import { BUF_T, inp } from './input';
import { burst, note } from './fx';
import { TXT } from './text';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { beamOf, chargeOf, cutOf, fireWave, lerp, type ArtCut, type Beam } from './blade';
import { knows, skillCast } from './absorb';
import { kidSees } from './shadeKid';
import { countUse } from './shadowCopy';
import { inBar } from './skillbar';
import { skillSpec } from './branch';
import { heatShare } from './heat';
import { cdOf, heroSpeeds } from './pace';
import { setCd, skillBonus } from './sets';
import { boonEdge, edgeLights, overOf } from './boonBranch';
import { branchTally, recordSetFx, recordUse } from './stats';
import { suitBeam } from './exosuit';
import { beamLoad } from './cannonGear';
import { starsOf, type StarMove } from './hunterGear';
import type { Back, MoveSpec, SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

/** The hero's star white-gold: 拔刀术's line and gashes, 剑气斩 breaking up (docs/ART.md). */
export const STAR = '#fff6d8';
type Charge = NonNullable<SkillSpec['charge']>;
/** The released move: the skill's timing with the release's windows, a lunge at the charged speed and the charged cut
 * (BACKLOG 93: as the weapon in hand makes it; 光剑 shoots a `beam` and does not dash). */
export type DrawMove = MoveSpec & { cut: ArtCut; beam?: Beam; back?: true; faceTo?: 1 | -1 };

/**
 * The charge (`on`, skill `k`, `p` 0–1 filled, `over` s held since full, `stored` slashes in the sheath, `goal` the
 * charge a bot lets go at, `cd` the cooldown kept full meanwhile); the cut's start x; the slashes waiting for the cut
 * (`flyQueued`) and still to fly (`fly`, `flyT` s to the next, `src` the stored skill).
 */
const D = { on: false, k: '' as SkillKey, p: 0, over: 0, stored: 0, goal: null as number | null, hold: 0, cd: 0, from: 0, flyQueued: 0, fly: 0, flyT: 0, src: '' as SkillKey, flash: -1, edge: 0 };
/** A bot's wish for the next charge (the fraction to let go at; `hold`: seconds past full first, 蓄锋, BACKLOG 158) and the game time it was made. */
let wish: { f: number; hold: number; at: number } | null = null;

/** A new run, room, branch or 一键复位: nothing charging, nothing in the sheath. */
export function resetDraw(): void { Object.assign(D, { on: false, k: '', p: 0, over: 0, stored: 0, goal: null, hold: 0, cd: 0, from: 0, flyQueued: 0, fly: 0, flyT: 0, src: '', flash: -1, edge: 0 }); wish = null; cutSet = []; Object.assign(B, { left: 0, k: '', n: 0, move: null, face: 1 }); }

/**
 * 剑术院 5 件 (BACKLOG 137): after the cut, `back.within` s to press the key again and cut back along the way. The last
 * release as it was made (before 技能范围: startMove adds it again), which way it went, presses used.
 */
const B = { left: 0, k: '' as SkillKey | '', n: 0, move: null as DrawMove | null, face: 1 as 1 | -1 };
/** Skill `k`'s 剑术院 5 件 cut back while it works, else null. */
export const backOf = (k: string | null | undefined): Back | null => (k ? (skillBonus(k).back as Back | undefined) ?? null : null);
/** The cut-back window now (render: the faint afterimage; tests): seconds left of `within`. */
export const backNow = (): { left: number; within: number } | null => { const b = backOf(B.k); return b && B.left > 0 && B.n < 1 ? { left: B.left, within: b.within } : null; };
/**
 * Skill `k` pressed again within the window: the cut back (the same dash length and cut as the release, `back.dur` s, its
 * own 霸体 and 无敌 from data), turned the other way, no mana, the sheath's slashes not again; 光剑 shoots its beam the
 * other way. Null when there is none to do.
 */
export function backPress(h: Hero, k: string): DrawMove | null {
  const b = backOf(k); if (!b || B.k !== k || B.left <= 0 || B.n >= 1 || !B.move || h.z > 0) return null;
  B.n++; B.left = 0; D.from = h.x; D.flyQueued = 0; recordSetFx('academy', 5);
  return { ...B.move, dur: b.dur, cancel: b.cancel, armor: b.armor ?? undefined, inv: b.inv, back: true, faceTo: (-B.face) as 1 | -1 } as DrawMove;
}
/** The bots (SPEC M5 11., M5.5 1d.): with 剑术院 5 件, `bot.at` s after the cut they press the key again (`bot.presses` times). */
export function backPick(h: Hero): SkillKey | null {
  const b = backOf(B.k); return b && B.k && B.left > 0 && b.within - B.left >= b.bot.at - 1e-9 && B.n < b.bot.presses && h.z <= 0 ? (B.k as SkillKey) : null;
}
/** Whether move `d` is a cut back. */
export const isBack = (d: MoveSpec | null | undefined): boolean => !!(d as DrawMove | null)?.back;

/** Skill `k` is held to charge (拔刀术). */
export const isCharge = (k: string): boolean => !!skillSpec(k)?.charge;
/** The charge now, for state() and the drawing: seconds-equivalent filled, 0–1 filled, slashes in the sheath; null when not charging. */
export function chargeNow(): { k: SkillKey; p: number; t: number; stored: number; full: boolean; flash: boolean; edge: number } | null {
  const C = D.on ? chargeOf(D.k) : undefined; if (!C) return null;
  return { k: D.k, p: D.p, t: D.p * fullTime(C) + D.over, stored: D.stored, full: D.p >= 1, flash: game.atime < D.flash, edge: D.p >= 1 ? edgeLights(D.over) : 0 };
}
/** 霸体 while charging: the skill's own `armor` (星光炮, BACKLOG 214; 拔刀术 has none); 蓄力射击 (BACKLOG 296) once it is full. */
export const chargeArmor = (): boolean => D.on && (skillSpec(D.k)?.armor === true || (D.p >= 1 && !!skillSpec(D.k)?.charge?.armed));
/** Seconds to fill the charge at the hero's cast speed: `full` ÷ (1 + 施放速度); `hot` (星光炮): ÷ (1 + how full 重炮手's heat is) too, now. */
export const fullTime = (C: Charge): number => C.full / (1 + heroSpeeds(C.hot ? 'starCannon' : 'draw').cspd) / (C.hot ? 1 + heatShare() : 1); // C from chargeOf: 太刀 fills faster (BACKLOG 93)
/** The longest it can be held before it lets go by itself. */
export const holdMax = (C: Charge): number => fullTime(C) + overOf(C.over); // 蓄锋 (BACKLOG 154) holds longer
/** After a lunge the hero glides on, slowing ×0.75 a frame (logic/hero.ts): about three more frames of lunge speed. */
const GLIDE = 3 * STEP;
/** The dash length at charge `f` (the bot aims with it). */
export const dashAt = (C: Charge, f: number): number => lerp(C.dist!, f);

/** A bot asks the next charge to let go when the dash reaches `dist` px (`want`); the charge it needs, 0–1. */
export function aimDraw(k: SkillKey, want: number, hold = 0): void {
  const C = chargeOf(k); if (!C) return;
  wish = { hold, f: hold > 0 ? 1 : Math.max(0, Math.min(1, (want - C.dist![0]) / (C.dist![1] - C.dist![0]))), at: game.atime };
}

/** A bot will let the next charge go once it is `f` full (星光炮, BACKLOG 214). */
export function aimCharge(f: number): void { wish = { hold: 0, f, at: game.atime }; }

/** trySkill paid for charge skill `k`: the hero crouches and starts charging (the cooldown waits until it is let go or broken). */
export function startCharge(h: Hero, k: SkillKey): void {
  h.state = 'charge'; h.st = 0; h.move = null; h.mkey = null; h.vx = 0; h.vy = 0;
  const w = wish && game.atime - wish.at < 0.1 ? wish : null, goal = w ? w.f : null; wish = null;
  Object.assign(D, { on: true, k, p: 0, over: 0, stored: 0, goal, hold: w?.hold ?? 0, cd: h.cds[k] ?? 0 }); B.left = 0;
}

/**
 * One frame of charging: turn with the arrows (no walking), keep the cooldown full, take a press of the stored skill, fill
 * the charge. Returns the move to start when it is let go (the key is up, a bot's goal is reached, or held `over` s past
 * full), else null.
 */
export function chargeStep(h: Hero, dt: number): { move: MoveSpec; k: SkillKey } | null {
  const sk = skillSpec(D.k), C = chargeOf(D.k); if (!sk || !C) { D.on = false; h.state = 'idle'; return null; }
  h.vx = 0; h.vy = 0; if (inp.ax) h.face = inp.ax > 0 ? 1 : -1;
  h.cds[D.k] = D.cd;
  const b = inp.buf; if (C.store && b === C.store && game.atime - inp.bufT < BUF_T) { inp.buf = null; store(h, C.store as SkillKey); }
  const up = D.goal === null ? !inp.held[D.k] : D.p >= D.goal && D.over >= D.hold - 1e-9;
  if (up || D.over >= overOf(C.over) - 1e-9) return { move: release(h, sk, C), k: D.k };
  if (D.p < 1) {
    const was = D.p, half = C.heavyAt ?? 0; D.p = Math.min(1, D.p + dt / fullTime(C)); if (was < half && D.p >= half) { D.flash = game.atime + 0.12; sfx('ting'); } // 星光炮 (BACKLOG 242): from here on a 重击, seen and heard
    if (D.p >= 1) { D.flash = game.atime + 0.2; sfx('skill'); thunderFull(h, D.k); } // full: the sheath flashes once (docs/ART.md 拔刀术); 雷鸣's bolt (BACKLOG 134)
  } else D.over += dt;
  return null;
}

/** 后跳 or 前滚翻 pressed while 星光炮, 致命一枪 or 蓄力射击 (BACKLOG 296) charges breaks it off, paid for and cooling down as if he had been struck (BACKLOG 242). 拔刀术: never. */
export const chargeBreaks = (h: Hero): boolean => D.on && (inp.buf === 'back' || inp.buf === 'roll') && game.atime - inp.bufT < BUF_T && h.backCd <= 0 && ['gunner', 'assassin'].includes(skillSpec(D.k)?.cls ?? '');
/** A press of 剑气斩 while charging: ready and paid for, one more slash goes into the sheath (no cap: the cooldown decides). */
function store(h: Hero, k: SkillKey): void {
  const s = skillSpec(k); if (!s || !knows(k) || !inBar(k)) return;
  if ((h.cds[k] ?? 0) > 0) { note(TXT.noteCooldown); return; }
  const mp = mpCost(k); if (h.mp < mp) { note(TXT.noteNoMp); return; } // 血星 (BACKLOG 114): paid in HP in its state
  // 剑术院 3 件 (BACKLOG 137): one press puts `store` slashes in the sheath (paid and cooling down once)
  const n = (skillBonus(D.k).store as number | undefined) ?? 1;
  h.mp -= mp; payHp(h, k); h.cds[k] = cdOf(setCd(k, s.cd)); D.stored += n; branchTally.stored += n; recordUse(k); skillCast(k); kidSees(h, k); countUse(k);
  burst(h.x - h.face * 4, h.y, h.z + 16, 4, STAR, 40, 0.25, 1);
}

/** Let go: the charge sets the cut's multiplier and the lunge's speed (the length over the lunge window); the cooldown starts. */
function release(h: Hero, sk: SkillSpec, C: Charge): MoveSpec {
  const R = sk.release!, f = D.p, mult = lerp(C.mult, f), beam = beamOf(D.k, f, mult);
  const st = R.beam && starsOf(D.k); if (st) { D.on = false; skillCast(D.k); return { ...sk, charge: undefined, release: undefined, armor: f >= 1 && C.armed ? C.armed : R.armor, inv: R.inv, stars: { E: st, H: { ...R.beam!, mult: mult * st.mult, ...(f < (C.heavyAt ?? 0) ? { heavy: false } : {}) } } } as StarMove; } // 追星 (BACKLOG 302)
  if (R.beam) { D.on = false; skillCast(D.k); return { ...sk, charge: undefined, release: undefined, armor: f >= 1 && C.armed ? C.armed : R.armor, inv: R.inv, hits: [beamLoad(suitBeam({ ...R.beam, mult, ...(f < (C.heavyAt ?? 0) ? { heavy: false } : {}) }))] } as MoveSpec; } // 星光炮 (BACKLOG 214): one blow of light, the hero stays
  if (R.shot) { D.on = false; skillCast(D.k); return { ...sk, charge: undefined, release: undefined, armor: R.armor, inv: R.inv, shots: [{ ...R.shot, mult, ...(f >= 1 ? { crit: true as const } : {}) }] } as MoveSpec; } // 致命一枪 (BACKLOG 216): one bullet, a sure crit once aimed full
  const L = R.lunge!;
  // 光剑 (BACKLOG 93): the hero stays and shoots a beam; every other weapon dashes and cuts as it makes the cut
  const mv: DrawMove = { ...sk, charge: undefined, release: undefined, armor: R.armor, inv: R.inv, lunge: beam ? undefined : [L[0], L[1], dashAt(C, f) / (L[1] - L[0] + GLIDE)],
    cut: cutOf(D.k, R.cut!, mult), ...(beam ? { beam } : {}) } as DrawMove;
  const n = branchTally.draws.n; branchTally.draws.avg = (branchTally.draws.avg * n + f * fullTime(C) + D.over) / (n + 1); branchTally.draws.n = n + 1;
  D.on = false; D.from = h.x; D.fly = 0; D.src = (C.store ?? '') as SkillKey; D.edge = f >= 1 ? edgeLights(D.over) : 0; // 蓄锋 (BACKLOG 154)
  D.flyQueued = D.stored; D.stored = 0;
  skillCast(D.k);
  Object.assign(B, { left: 0, k: D.k, n: 0, move: mv, face: h.face });
  return mv;
}

/** Slashes from the sheath still to fly out (logic/choice.ts: the hero is not done yet). */
export const sheathFlying = (): boolean => D.fly > 0;

/** Each frame: a charge that ended without a release (a hit, a fall) drops the sheath; stored slashes fly out one by one. */
export function drawTick(h: Hero, dt: number): void {
  if (D.on && h.state !== 'charge') { D.on = false; D.stored = 0; }
  if (B.left > 0) B.left = Math.max(0, B.left - dt);
  if (D.fly > 0) {
    D.flyT -= dt;
    // each flies as the weapon in hand makes 剑气斩 (BACKLOG 93: 巨剑's push too, 光剑's 百分比掉血 too)
    if (D.flyT <= 0) { const w = skillSpec(D.src)?.wave; if (w) fireWave(h, D.src, { ...w, t: 0 }, 'line', D.src); D.fly--; D.flyT = skillSpec(D.k)?.charge?.storeGap ?? 0; }
  }
}

/** Moments of the release done, kept in `hitDone` next to the hit indexes (rune.ts uses -1 to -3, saint.ts -20 down): the
 * cuts -10 down (双刀 makes 4), 光剑's beam -19. */
const CUT = -10, BEAM = -19;
/** The enemies the first cut opened, struck again by 双刀's later cuts (BACKLOG 93). */
let cutSet: Mon[] = [];
/**
 * Per step of the released move `t` s in: the white-gold line while the dash lasts, then the cut(s) and the stored slashes.
 * 光剑 (BACKLOG 93) shoots its beam where the dash would start and cuts nobody.
 */
export function drawMove(h: Hero, t: number): void {
  const d = h.move as DrawMove | null, k = h.mkey; if (!d?.cut || !k) return;
  const L = d.lunge, c = d.cut, R = skillSpec(k)?.release;
  if (L && t >= L[0] && t <= L[1] + 0.02) W.parts.push({ t: 'streak', x: D.from, y: h.y, z: h.z + 22, x1: h.x, life: 0.18, max: 0.18, col: STAR });
  if (d.beam && R && !h.hitDone.has(BEAM) && t >= R.lunge![0]) {
    h.hitDone.add(BEAM); const b = d.beam;
    const bw = { t: 0, mult: b.mult, speed: b.speed, range: b.range, depth: b.depth, knock: c.knock, stun: c.stun, pierce: true };
    fireWave(h, k, bw, 'beam'); echoWave(h, k, bw, 'beam'); // 统领降临 (BACKLOG 115): his beam too
  }
  for (let i = 0; i < c.n; i++) {
    if (h.hitDone.has(CUT - i) || t < c.t + i * c.every) continue;
    h.hitDone.add(CUT - i);
    // the cut back (剑术院 5 件) brings no slashes and opens no window; the release's first cut opens it
    if (i === 0) { cutSet = d.beam ? [] : passed(h, c.depth); if (!d.back) { D.fly = D.flyQueued; D.flyQueued = 0; D.flyT = 0; const b = backOf(k); if (b && B.k === k) B.left = b.within; boonEdge(h, D.edge, c.mult, D.from); D.edge = 0; } }
    if (!d.beam) { const lo = Math.min(D.from, h.x), hi = Math.max(D.from, h.x); strikeSpots((s) => s.z <= 0 && Math.abs(s.y - h.y) <= c.depth && s.x + s.w / 2 >= lo && s.x - s.w / 2 <= hi, { heavy: c.heavy, cast: h.cast, key: k }); } // BACKLOG 166b
    if (!d.beam) echoCut(h, k, D.from, c); // 统领降临 (BACKLOG 115): his cut, at this charge
    for (const m of cutSet) {
      if (m.dead) continue;
      // the white-gold gash opens across the enemy (docs/ART.md 拔刀术): 巨剑's wider, 双刀's crossing one way then the other
      // 剑术院 5 件: the cut and the cut back slant opposite ways, crossing in an X (docs/ART.md)
      const x = backOf(k) && c.n === 1 ? (d.back ? 0.6 : -0.6) : 0;
      W.parts.push({ t: 'gash', x: m.x, y: m.y, z: m.z + m.h * 0.55, face: h.face, life: 0.3, max: 0.3, col: STAR, ...(c.heavy ? { wide: 1.6 } : {}), ...(c.n > 1 ? { tilt: i % 2 ? 0.6 : -0.6 } : x ? { tilt: x } : {}) });
      if (d.back && x) W.parts.push({ t: 'gash', x: m.x, y: m.y, z: m.z + m.h * 0.55, face: h.face, life: 0.3, max: 0.3, col: STAR, ...(c.heavy ? { wide: 1.6 } : {}), tilt: -x }); // the first cut's line again: the X
      burst(m.x, m.y, m.z + m.h * 0.55, c.n > 1 ? 4 : 8, STAR, 110, 0.35, 2);
      hitTarget(h, m, c, D.from, k);
    }
    // the sheath's slashes follow the first cut, `storeGap` s apart, from where the hero is when each leaves
    if (i === 0) drawTick(h, 0);
  }
}
/** The enemies the dash went through (from where it started to where the hero is), within `depth` of the hero's row. */
function passed(h: Hero, depth: number): Mon[] {
  const lo = Math.min(D.from, h.x), hi = Math.max(D.from, h.x);
  return W.ents.filter((m) => !m.dead && !inert(m.kind) && Math.abs(m.y - h.y) <= depth && m.x + m.w / 2 >= lo && m.x - m.w / 2 <= hi);
}
