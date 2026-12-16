// 血星 (BACKLOG 114, SPEC M4 11., docs/CLASS.md 血刃的觉醒技): 血刃's 觉醒技 on the shared frame (logic/awake.ts). In its
// state the star over the hero's head stores blood (`store`): every HP the hero pays or loses (skill costs, 暴走's drain,
// monster hits), what 鲜血链接 moves onto the tied enemy, and what the hero's bleeds take off enemies. A skill paid in
// mana is paid in HP instead (logic/blood.ts hpShare), and each skill paid in HP drops a 血光 a moment later on the enemy
// being fought. The other reactions sit where those skills work (combat.ts, drain.ts, bloodLink.ts, blood.ts) and ask
// this file. The 解放 血星坠: the star falls in front, drags the enemies in while sipping their blood, bursts, and sends
// out one ring of blood for the bare star and one more for each share of max HP stored; the store goes back to 0.
// Every number comes from data/skills.json (`awaken.star`, `unleash.fall`).
import { fxRandom } from './rng';
import { inert } from './consts';
import { roomX } from './physics';
import { game, W, sfx } from './state';
import { hitTarget } from './combat';
import { afflict, tierOf } from './afflict';
import { awakeNow, awakeTally, recordReact } from './awake';
import { isSkillKey, skillSpec } from './branch';
import { healHero } from './blood';
import { execOf } from './guillotine';
import { rangeK } from './pace';
import { statusOf } from './status';
import { shake } from './fx';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

export type Star = NonNullable<NonNullable<SkillSpec['awaken']>['star']>;
export type Fall = NonNullable<NonNullable<SkillSpec['unleash']>['fall']>;

const BLOOD = '#b3202a', WINE = '#6e1a2a';
/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** 血星's data while its state is on (null in no state, or in another branch's). */
export function starNow(): Star | null { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.star ?? null : null; }

/** Which of the star's own hits is landing now (`light`, `fall`) and whose 觉醒技 it is, for 饮血 to skip those in `noLeech` (SPEC M5 1b). */
let part: { p: 'light' | 'fall'; k: string } | null = null;
/** One hit of the star's own (血光 or 血星坠): the same hitTarget, with `part` set while it lands. */
function starStrike(p: 'light' | 'fall', ...args: Parameters<typeof hitTarget>): boolean {
  part = { p, k: args[4] ?? '' }; try { return hitTarget(...args); } finally { part = null; }
}
/**
 * Is the hit landing now one of the star's own that 饮血 skips (`noLeech`)? logic/blood.ts leechHit asks. By the 觉醒技's
 * data, not by the state: a 血光 or ring that lands after the state is over is still the star's (review 123).
 */
export const starNoLeech = (): boolean => !!part && !!skillSpec(part.k)?.awaken?.star?.noLeech.includes(part.p);

/** Blood into the star (`v` HP; nothing outside its state); the run's `starMax` keeps the most it held. */
export function starStore(v: number): void {
  const a = awakeNow(), h = W.hero; if (!a || !(v > 0) || !starNow()) return;
  a.store += v;
  if (h) { const t = awakeTally(); t.starMax = Math.max(t.starMax, a.store / h.maxHp); }
}

/** What is waiting to happen: a 血光 falling, a ring of 血星坠 going out (seconds left on each). */
type Light = { t: 'light'; left: number; share: number; src: SkillKey; k: SkillKey; cast: number };
type Ring = { t: 'ring'; left: number; x: number; y: number; r: number; depth: number; k: SkillKey; cast: number };
const Q: (Light | Ring)[] = [];
/** 血星坠 under way: the hero move it belongs to, where the star falls, the enemies being dragged, mouthfuls, the burst. */
const R = { cast: -1, k: '' as SkillKey, x: 0, y: 0, at: -Infinity, store0: 0, sips: 0, blasted: false, pulled: [] as { m: Mon; fx: number; fy: number; k: number }[] };
/** What render/bloodStar.ts draws: the 血光 that fell, the burst and the rings (game time each one happened). */
const look = { lights: [] as { x: number; y: number; top: number; share: number; at: number }[], blast: { x: 0, y: 0, r: 0, at: -Infinity }, waves: [] as { x: number; y: number; r: number; at: number }[],
  /** The last 完美格挡's blood line (SPEC M5 1a): from the enemy that struck into the star, which swells (game time). */
  guard: { m: null as Mon | null, at: -Infinity } };

/** A new run, the 修炼场's 一键复位, a branch change: nothing falling, no 血星坠 under way. */
export function resetStar(): void {
  Q.length = 0; Object.assign(R, { cast: -1, k: '', at: -Infinity, sips: 0, blasted: false, pulled: [] });
  look.lights.length = 0; look.waves.length = 0; look.blast.at = -Infinity; look.guard.m = null; look.guard.at = -Infinity;
}

/**
 * Skill `src` was just paid with `spent` HP (logic/blood.ts payHp; what the link moved counts too): in 血星, a 血光
 * falls `light.delay` s later. The 觉醒技's own open is paid before its state starts, so it drops none.
 */
export function starLight(h: Hero, src: SkillKey, spent: number): void {
  const a = awakeNow(), st = starNow(); if (!a || !st || !(spent > 0)) return;
  Q.push({ t: 'light', left: st.light.delay, share: spent / h.maxHp, src, k: a.key, cast: h.cast });
}
/** A 血光's multiplier for a payment of `share` of max HP: `base` + `perSpent` × share (the fight and the tests read it). */
export const lightMult = (st: Star, share: number): number => st.light.base + st.light.perSpent * share;

/** Enemies an area of the star reaches: living, fighting, not a prop, not invincible (the trial post too). */
const struckable = (m: Mon): boolean => !m.dead && !m.remove && !(inert(m.kind) && m.kind !== 'dummy') && m.state !== 'spawn' && statusOf(m) !== 'inv';
/** Within `r` px along the floor and `depth` px of the row of (`x`, `y`). */
const around = (x: number, y: number, r: number, depth: number): Mon[] => W.ents.filter((m) => struckable(m) && Math.abs(m.x - x) <= r && Math.abs(m.y - y) <= depth);

/** Where a 血光 falls: the enemy being fought (`game.focus`), else the nearest within `range` px in front, else nowhere. */
export function lightTarget(h: Hero, range: number): Mon | null {
  const f = game.focus;
  if (f && W.ents.includes(f) && struckable(f) && f.kind !== 'dummy') return f;
  return W.ents.filter((m) => struckable(m) && m.kind !== 'dummy' && (m.x - h.x) * h.face >= 0 && Math.hypot(m.x - h.x, m.y - h.y) <= range)
    .sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] ?? null;
}

/** A 血光 falls: × lightMult, and × 断头台's own `exec` on a target under half its HP when 断头台 paid for it. */
function fall(h: Hero, q: Light): void {
  const st = skillSpec(q.k)?.awaken?.star; if (!st || h.dead) return;
  const t = lightTarget(h, st.light.range); if (!t) return;
  const s = skillSpec(q.src), mult = lightMult(st, q.share) * execOf(s, t.hp, t.maxHp);
  if (!starStrike('light', h, t, { mult, knock: st.light.knock, stun: st.light.stun }, h.x, q.k, q.cast)) return;
  awakeTally().lights++; recordReact(q.src);
  look.lights.push({ x: t.x, y: t.y, top: t.z + t.h, share: q.share, at: game.atime });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; W.parts.push({ t: 'ember', x: t.x, y: t.y, z: 2, vx: Math.cos(a) * rnd(30, 60), vy: Math.sin(a) * rnd(8, 16), vz: rnd(20, 50), life: 0.4, max: 0.4, size: 2, col: BLOOD }); }
}

/** A ring of 血星坠 goes out: every enemy within it takes the hit, knocked outward from where the star fell. */
function ring(h: Hero, q: Ring): void {
  const f = skillSpec(q.k)?.unleash?.fall; if (!f || h.dead) return;
  for (const m of around(q.x, q.y, q.r, q.depth)) starStrike('fall', h, m, { mult: f.rings.mult, knock: f.rings.knock, stun: f.rings.stun }, q.x, q.k, q.cast);
  look.waves.push({ x: q.x, y: q.y, r: q.r, at: game.atime }); sfx('hit');
}

/** Each frame: 血光 and rings fall when due; blood-red steam rises off the hero in the state (docs/ART.md 血星). */
export function starTick(dt: number): void {
  const h = W.hero; if (!h) return;
  for (const q of Q.slice()) {
    q.left -= dt; if (q.left > 1e-9) continue;
    Q.splice(Q.indexOf(q), 1);
    if (q.t === 'light') fall(h, q); else ring(h, q);
  }
  while (look.lights.length && game.atime - look.lights[0].at > 0.5) look.lights.shift();
  while (look.waves.length && game.atime - look.waves[0].at > 0.5) look.waves.shift();
  if (starNow() && !h.dead && fxRandom() < 10 * dt) W.parts.push({ t: 'smoke', x: h.x + rnd(-7, 7), y: h.y + rnd(-2, 2), z: rnd(10, 30), vx: rnd(-4, 4), vz: rnd(20, 34), life: 0.8, max: 0.8, size: 2, col: fxRandom() < 0.5 ? BLOOD : WINE });
}

/** How far toward the star enemy `m` is dragged: a mob all the way, an elite × `elite`, a boss × `boss` (修炼场 posts by size). */
const pullK = (m: Mon, f: Fall): number => { if (m.kind === 'dummy') return 0; const t = tierOf(m); return t === 'boss' ? f.pull.boss : t === 'elite' ? f.pull.elite : 1; };

/** The 解放 move has started: where the star falls and who it drags. */
function begin(h: Hero, k: SkillKey, f: Fall, big: number): void {
  const x = roomX(h.x + h.face * f.ahead), a = awakeNow();
  Object.assign(R, { cast: h.cast, k, x, y: h.y, at: game.atime, store0: a?.store ?? 0, sips: 0, blasted: false });
  R.pulled = around(x, h.y, f.pull.range * big, f.depth * big).map((m) => ({ m, fx: m.x, fy: m.y, k: pullK(m, f) }));
  sfx('skill');
}

/** A mouthful: each dragged enemy takes × `pull.mult`; when any was struck, the hero gets `pull.heal` of max HP back. */
function sip(h: Hero, f: Fall): void {
  let any = false;
  for (const p of R.pulled) if (!p.m.dead && starStrike('fall', h, p.m, { mult: f.pull.mult, knock: f.pull.knock, stun: f.pull.stun }, R.x, R.k)) any = true;
  if (any) healHero(h, h.maxHp * f.pull.heal);
}

/**
 * The burst: every enemy within `blast.r` takes × `blast.mult` and is thrown; the hero heals `healPer` of max HP for each
 * one struck; the rings are counted from the store (1 + ⌊store ÷ (max HP × `rings.share`)⌋), set going, and the store
 * goes back to 0. The state runs on.
 */
function blast(h: Hero, f: Fall, big: number): void {
  R.blasted = true;
  const a = awakeNow(), mine = a?.key === R.k, store = mine ? a.store : R.store0, n = 1 + starShares(store / h.maxHp, f);
  if (mine) a.store = 0;
  const B = f.blast, r = B.r * big, depth = f.depth * big;
  let hit = 0;
  for (const m of around(R.x, R.y, r, depth)) if (starStrike('fall', h, m, { mult: B.mult, knock: B.knock, lift: B.lift, stun: B.stun }, R.x, R.k)) hit++;
  healHero(h, h.maxHp * f.healPer * hit);
  for (let i = 1; i <= n; i++) Q.push({ t: 'ring', left: f.rings.every * i, x: R.x, y: R.y, r: (B.r + f.rings.grow * i) * big, depth, k: R.k, cast: h.cast });
  awakeTally().rings += n;
  Object.assign(look.blast, { x: R.x, y: R.y, r, at: game.atime });
  shake(6); sfx('heavy');
}

/** Per step of the hero's move `t` s in (logic/hero.ts moveStep): 血星坠's drag, mouthfuls and burst. */
export function starMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, f = s?.unleash?.fall;
  if (!k || !s || !f || h.move?.name !== s.unleash!.name) return;
  const big = rangeK(k);
  if (R.cast !== h.cast) begin(h, k, f, big);
  const P = f.pull, e = Math.min(1, t / P.time), ease = 1 - (1 - e) * (1 - e);
  // the drag holds them on the spot only until the burst: its knock and the rings' then throw them out (review 114)
  if (!R.blasted) for (const p of R.pulled) if (!p.m.dead && p.k > 0) { p.m.x = p.fx + (R.x - p.fx) * p.k * ease; p.m.y = p.fy + (R.y - p.fy) * p.k * ease; p.m.vx = 0; p.m.vy = 0; }
  const n = sipCount(f);
  while (R.sips < n && t >= (R.sips + 1) * P.every - 1e-9) { R.sips++; sip(h, f); }
  if (!R.blasted && t >= f.blast.t) blast(h, f, big);
}

/** Shares stored (SPEC M5 1b, the small blood dots under the star): ⌊store ÷ `rings.share` of max HP⌋, `store` as a share of max HP; 血星坠 sends 1 + this many rings. */
export const starShares = (store: number, f: { rings: { share: number } }): number => Math.floor(store / f.rings.share + 1e-9);

/** How many mouthfuls 血星坠 takes while dragging (the move and the skill info both read it). */
export const sipCount = (f: { pull: { time: number; every: number } }): number => Math.floor(f.pull.time / f.pull.every + 1e-6);

/** 饮血突进 in 血星 (`rushBleed`): every enemy it passes bleeds (combat.hitTarget asks for each hit landed). */
export function starHit(t: Mon, key: string): void {
  if (!starNow()?.rushBleed || !isSkillKey(key) || !skillSpec(key)?.heal) return;
  if (afflict(t, 'bleed', key)) recordReact(key);
}
/** 夺血's mouthful of `dmg` from skill `k` in 血星: into the star; returns its heal multiplier (`drainHeal`, else 1). */
export function starSip(k: string, dmg: number): number {
  const st = starNow(); if (!st) return 1;
  starStore(dmg); recordReact(k); return st.drainHeal;
}
/** A 完美格挡 stopped a hit of `dmg` (the formula's number) in 血星: `guardShare` of it into the star. */
export function starGuard(dmg: number, by?: object): void {
  const st = starNow(); if (!st) return; starStore(dmg * st.guardShare); recordReact('guard');
  const m = W.ents.find((e) => e === by); look.guard.m = m ?? null; look.guard.at = game.atime;
}

/** For render/bloodStar.ts: the store as a share of max HP, 血星坠 under way (its spot, seconds in, who is dragged), the 血光, burst and rings. */
export function starLook(): { store: number; fall: { x: number; y: number; t: number; pulled: Mon[]; blasted: boolean } | null; lights: typeof look.lights; blast: typeof look.blast; waves: typeof look.waves; guard: typeof look.guard } {
  const a = awakeNow(), h = W.hero, on = !!starNow() && !!h;
  const under = !!h && h.cast === R.cast && h.mkey === R.k && h.state === 'move';
  return {
    store: on && a ? a.store / h!.maxHp : 0,
    fall: under ? { x: R.x, y: R.y, t: game.atime - R.at, pulled: R.pulled.filter((p) => !p.m.dead).map((p) => p.m), blasted: R.blasted } : null,
    lights: look.lights, blast: look.blast, waves: look.waves, guard: look.guard,
  };
}
