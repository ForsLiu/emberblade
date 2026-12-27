// 发条师's machines (BACKLOG 205, SPEC M8 6., docs/CLASS.md 机械的规矩): one table of every machine out — which, where, how much
// spring is left, how often it was wound. 发条师 (BACKLOG 208, SPEC M8 三派的核心数): each one out makes them all deal more
// (发条军团), a 后跳 or 前滚翻 past one winds it (上发条), 齐射 sends them all at one enemy at once. They act on the hero's word: a 哨戒炮台 fires only within
// `moves.gunner.active` s of the hero's own last hit, at the enemy the hero is fighting, else at the nearest it reaches; the
// 发条兵 is sent by the press itself. No actors: they take no hits, block nobody and have no outline. What they strike is the
// skill's (damage module, stats). Numbers: data/skills.json `machine`. 亡灵骑士's table (knight.ts) is its own. 旋翼蜂 (logic/bees.ts), 铁卫
// (logic/ironGuard.ts) and 超载 (logic/overload.ts) of BACKLOG 215 are in the same table; 总动员 and 总装巨像 (BACKLOG 219): logic/muster.ts, colossus.ts. What 发条师's own gear does to them (BACKLOG 222): logic/clockGear.ts.
import { game, W, sfx } from './state';
import { ROOM } from './consts';
import { clamp, rnd } from './util';
import { dust, shake } from './fx';
import { breakable, hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { bigOf } from './pace';
import { isElite, statusOf } from './status';
import { blast } from './blast';
import { beeStep, dive } from './bees';
import { guardStep } from './ironGuard';
import { howMany, musterLands, musterNow } from './muster';
import { branchData, skillSpec } from './branch';
import { branchTally } from './stats';
import { extraHit } from './extraHit';
import { boonScrap, tightNow } from './boonGun';
import { boonTally } from './boons';
import { clockGearKey, crumbBig, farWound, hatch, heartDue, heartNext, mitesFollow, mitesNow, miteTick, resetClockGear, spill, springK, stroll, volleyHit, windFar, type Crumbs } from './clockGear';
import { spiritsOut } from './spirits';
import type { BlastSpec, HitSpec, MachineSpec, MoveSpec, RallySpec } from './data';
import type { Hero, Mon } from './types';

type Runner = Extract<MachineSpec, { kind: 'windup' }>;
type Gun = Extract<MachineSpec, { kind: 'turret' }>;
/** One 齐射: whose blows these are, and whether its first (a 重击) is still to come. */
export interface Volley { R: RallySpec; cast: number; heavy: boolean; /** 发条心's second round (BACKLOG 222): under its name, × this */ echo?: { name: string; mult: number; /** 拧紧's (BACKLOG 224): a 残光's */ boon?: string } }
/** `left` of `life`: spring left, s; `loose`: how many times it was wound again; `big`: its range factor; `ran`: px a 发条兵 has run; `next`: s to a 炮台's next shot; `shot`: its last one, for the picture. */
export interface Machine { M: MachineSpec; src: string; cast: number; x: number; y: number; face: number; left: number; life: number; loose: number; big: number; t: number; /** s on its own clock (BACKLOG 245): the looser its spring, the slower it moves and its key turns (looks) */ go: number; ran: number; /** a 发条兵 there: s until it has hopped and goes off */ hop: number | null; next: number; target: Mon | null; /** 吉莉's in the 训练场 (BACKLOG 210): its spring does not run down, and winding it never loosens it */ stay?: true; /** wound: game time, the evade that did it, s it still works faster */ wound: number; by: number; quick: number; /** the 齐射 it is in: a 炮台's shots left and s to the next */ volley: Volley | null; burst: { left: number; next: number } | null; /** px up (a 旋翼蜂) */ z: number; /** which of those set down with it */ i: number; /** 超载 blew it apart: s until it is whole again */ off: number | null; /** one of 总动员's little 发条兵 */ small?: true; /** and one of 发条工坊 5 件's (BACKLOG 222): none of the 发条军团, takes no orders */ gear?: true; /** still tumbling out: s left of `T`, px/s */ air?: { left: number; T: number; vx: number }; /** 发条心: it goes at `m` once more in `left` s */ again?: { m: Mon; V: Volley; left: number } | null; /** and when it last did, game time (looks) */ beat?: number; /** 拧紧: rolled past in the middle of a round, one more is due after it; when it last brought one, game time */ tight?: true; tightAt?: number; /** 钥匙串 3 件, a 炮台: too far from the hero, walking now */ far?: boolean; walk?: boolean; /** it is in 总装巨像 now */ joined?: true; /** on its way into 总装巨像, or home from it: since when, from or to where (looks only) */ way?: { at: number; x: number; y: number }; /** a 旋翼蜂 on its way down on somebody in 齐射: s since it set off */ dive: number | null; /** a 铁卫's arms closing: s into it, whom it has caught and how far each has to come (px); its fists: s until they come down */ grab: { t: number; got: { m: Mon; dx: number; dy: number }[] | null } | null; fist: number | null; /** when it last stopped a bullet */ rang: number; shot: { at: number; x: number; y: number; z: number } | null }

const S = { all: [] as Machine[], /** 齐射's target, until when */ mark: null as { m: Mon; until: number } | null, /** the 齐射 already called */ rally: -1, /** the enemy the hero struck last, and when */ foe: null as Mon | null, at: -Infinity, /** the hero's own hit the 旋翼蜂 have yet to follow */ hit: null as Mon | null, blows: 0, /** a machine is striking now */ mine: false, /** the cast that set the last one down */ cast: -1 };
/** A new run, 一键复位, another branch or class: none. */
export function resetMachines(): void { Object.assign(S, { all: [], mark: null, rally: -1, foe: null, at: -Infinity, hit: null, blows: 0, mine: false, cast: -1 }); resetClockGear(); }
/** Every machine out, oldest first (the picture, state(), the tests). */
export const machinesOut = (): readonly Machine[] => S.all;
/** Those that are whole and on their own: one 超载 blew apart does nothing and counts for nothing until it is back; one in 总装巨像 counts, but does nothing of its own. */
export const machinesUp = (): Machine[] => S.all.filter((q) => q.off === null && !q.joined && !q.gear);
/** 发条军团: how many are out (none but 发条师's count), and "deal more" of skill `key`: only what machines strike with takes it. */
export const legionNow = (): number => (branchData()?.core?.legion === undefined ? 0 : S.all.filter((q) => q.off === null && !q.gear).length);
/** With those 超载 blew apart (the HUD). */
export const legionAll = (): number => (branchData()?.core?.legion === undefined ? 0 : S.all.filter((q) => !q.gear).length);
export const byMachine = (key: string | null | undefined): boolean => { const s = key ? skillSpec(key) : undefined; return s === undefined ? !!key && clockGearKey(key) : (s.cat === 'machine' || !!s.rally || !!s.awaken?.muster); }; // (what the gear brings is a machine's too, BACKLOG 222)
export const legionUp = (key: string | null | undefined): number => { const n = legionNow(); return n && byMachine(key) ? n * branchData()!.core!.legion! : 0; };
/** Its spring is nearly out: it shows (the picture, the HUD), and the bots go and wind it. Not while none runs down (总动员, 总装巨像). */
export const runsLow = (q: Machine): boolean => q.left <= W.D.moves.gunner.low && !q.joined && !musterNow();
/** The enemy 齐射 points at (the picture over its head), and for how long yet. */
export const rallyMark = (): { m: Mon; left: number } | null => { const k = S.mark; return k && k.until > game.atime && !k.m.dead && W.ents.includes(k.m) ? { m: k.m, left: k.until - game.atime } : null; };
/** How high a 炮台's muzzle is, px. */
export const BARREL = 15;

const rank = (m: Mon): number => (m.kind === 'boss' ? 0 : isElite(m) ? 1e4 : 2e4) + Math.abs(m.x - (W.hero?.x ?? 0));
/** Every hit of the hero's side on an enemy (logic/combat.ts): one of the hero's own is what the machines wait for, not one a set or a 史诗 brings (`extra`): a machine's hit could set that off, and they would go on by themselves. False: a machine's, or not the one of this blow to follow (the HP bar stays too). */
export function foeStruck(m: Mon, extra: boolean): boolean { if (S.mine) return false; if (extra) return true;
  // one blow on several: the boss or the elite among them, else the nearest to the hero, is the one being fought
  if ((S.all.length || mitesNow().length || spiritsOut().length) && S.foe && S.at === game.atime && !S.foe.dead && rank(S.foe) <= rank(m)) return false;
  if (S.at !== game.atime) S.blows++; S.foe = m; S.hit = m; S.at = game.atime; return true; }
/** How many blows of the hero's own hand have landed, one on several counted once (雷鸟, BACKLOG 260). */
export const blowsNow = (): number => S.blows;
/** Whom the hero's own hand struck last, and when, whatever the class (the 精灵 go by it, BACKLOG 250). */
export const lastStruck = (): { m: Mon | null; at: number } => ({ m: S.foe, at: S.at });
/** The hero has struck an enemy within the last `active` s. */
export const machinesActive = (): boolean => game.atime - S.at <= W.D.moves.gunner.active;

/** Something a machine may strike: a living enemy that has come in and can be hurt; no story prop. */
export const foe = (m: Mon): boolean => !m.dead && !m.remove && m.kind !== 'prop' && m.state !== 'spawn' && statusOf(m) !== 'inv';
export const gap = (q: { x: number }, m: Mon): number => Math.max(0, Math.abs(m.x - q.x) - m.w / 2);
/** The one it goes for within `reach` px: whom 齐射 points at, then whom the hero is fighting, else the nearest (`ahead`: only on the side it faces). */
export function pick(q: Machine, reach: number, ahead = false): Mon | null {
  const ok = (m: Mon): boolean => foe(m) && gap(q, m) <= reach, k = rallyMark(); if (k && ok(k.m)) return k.m;
  if (S.foe && machinesActive() && W.ents.includes(S.foe) && ok(S.foe)) return S.foe;
  return nearest(q, reach, ahead);
}
export function nearest(q: { x: number; y: number; face: number }, reach: number, ahead: boolean, only: (m: Mon) => boolean = () => true): Mon | null {
  return W.ents.filter((m) => foe(m) && only(m) && gap(q, m) <= reach && (!ahead || (m.x - q.x) * q.face + m.w / 2 >= 0)).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0] ?? null;
}
/** The blow being dealt with skill `key` is a machine's going about its own work: no order of the hero's to strike (齐射, 超载, a 发条兵 sent out) and not the hero's hand. A boss that has stopped to talk does not take it as an answer (BACKLOG 216). */
export const machineAlone = (key: string): boolean => S.mine && (clockGearKey(key) || !!skillSpec(key)?.spirit || ['turret', 'bee', 'guard'].includes(skillSpec(key)?.machine?.kind ?? ''));
/** A machine is striking at this moment. */
export const strikingNow = (): boolean => S.mine;
/** What a machine strikes counts as its own, not as the hero's hand. */
export function striking<T>(f: () => T): T { S.mine = true; try { return f(); } finally { S.mine = false; } }

/** Each step of a move that sets one down: at `machine.t`, `ahead` px in front. */
export function machineMove(h: Hero, d: MoveSpec, t: number): void {
  const M = d.machine; if (!M || t < M.t || S.cast === h.cast) return;
  S.cast = h.cast; const n = howMany(M);
  for (let i = 0; i < n; i++) musterLands(setDown(h, M, h.mkey ?? 'other', clamp(h.x + h.face * M.ahead, 20, ROOM.w - 20), M.kind === 'windup' && n > 1 ? clamp(h.y + (i - (n - 1) / 2) * (musterNow()?.row ?? 0), ROOM.top, ROOM.bot) : h.y, undefined, i)); hatch(h, n); sfx('windkey');
}
function setDown(h: Hero, M: MachineSpec, src: string, x: number, y: number, stay?: true, i = 0): Machine {
  if (!stay) M = { ...M, life: M.life * springK() }; // 发条工坊 3 件 (BACKLOG 222)
  const q: Machine = { M, src, cast: h.cast, x, y, face: stay ? 1 : h.face, ...(stay ? { stay } : {}), left: M.life, life: M.life, loose: 0, big: bigOf(h), t: 0, go: 0, ran: 0, hop: null, next: 0, target: null, wound: -Infinity, by: -1, quick: 0, volley: null, burst: null, z: M.kind === 'bee' ? 12 : 0, i, off: null, dive: null, grab: null, fist: null, rang: -Infinity, shot: null };
  S.all.push(q); dust(x, y, 5); return q;
}
/** 总动员 (BACKLOG 219): a little 发条兵 out of the pack; it runs and goes up as the big one does, with a blow of its own (`B`), counted as `src`'s. */
export function sendSmall(h: Hero, B: BlastSpec, src: string): void {
  const M = skillSpec('windup')?.machine; if (M?.kind !== 'windup') return;
  setDown(h, { ...M, blast: B }, src, clamp(h.x - h.face * 4, 20, ROOM.w - 20), clamp(h.y + 2, ROOM.top, ROOM.bot)).small = true;
}
/** 发条工坊 5 件 (BACKLOG 222): a little one tumbles out of the smoke of `from` toward `dir`, off to `m` once it is down; what it does is counted as `name`'s. */
export function sendCrumb(h: Hero, { n: _n, hop, air, ...B }: Crumbs, name: string, from: Machine, dir: number, m: Mon | null): void {
  const M = skillSpec('windup')?.machine; if (M?.kind !== 'windup') return;
  Object.assign(setDown(h, { ...M, blast: B as BlastSpec }, name, from.x, from.y), { small: true, gear: true, cast: from.cast, face: dir, big: crumbBig(), target: m, air: { left: air, T: air, vx: (dir * hop) / air } });
}
/** 总装巨像 (BACKLOG 219): every machine out but the 发条兵 goes into it, in pieces or not. How many. */
export function machinesJoin(): number {
  const l = S.all.filter((q) => q.M.kind !== 'windup'); for (const q of l) Object.assign(q, IDLE, { joined: true, off: null, way: { at: game.atime, x: q.x, y: q.y } }); return l.length;
}
/** It comes apart at `c`: each where it was, its spring full. */
export function machinesPart(c: { x: number; y: number }): void { for (const q of S.all) if (q.joined) { q.joined = undefined; q.left = q.life; q.way = { at: game.atime, x: c.x, y: c.y }; sfx('windkey'); } }
/** At nothing. */
export const IDLE = { target: null, again: null, tight: undefined, volley: null, burst: null, dive: null, grab: null, fist: null, shot: null };
/** 吉莉's 哨戒炮台 (BACKLOG 210): one stands at each of `at` while the hero tries her, facing the post. */
export function standTurrets(h: Hero, at: [number, number][]): void {
  const M = skillSpec('turret')?.machine; if (M) for (const [x, y] of at) setDown(h, M, 'turret', x, y, true);
}

/** Each step (game time): springs run down, a 发条兵 runs, a 炮台 turns and fires. One whose spring is out falls apart. */
export function machineTick(h: Hero, dt: number): void {
  if (branchData()?.core?.legion !== undefined && !h.dead) { const b = branchTally, t = b.machineT + dt; b.machines = (b.machines * b.machineT + legionNow() * dt) / t; b.machineT = t; }
  const hit = S.hit; S.hit = null; miteTick(h, hit, dt); if (!S.all.length) return;
  let guns = 0;
  for (const q of [...S.all]) {
    if (q.air) { q.t += dt; q.air.left -= dt; q.x = clamp(q.x + q.air.vx * dt, 20, ROOM.w - 20); if (q.air.left <= 1e-9) q.air = undefined; continue; }
    q.t += dt; if (q.joined) continue; if (q.off !== null) { q.off -= dt; if (q.off <= 0) { q.off = null; sfx('windkey'); } continue; } // 超载: its spring rests with it
    if (!q.stay && !musterNow()) q.left -= dt;
    if (q.left <= 0) { drop(q); scrap(q); if (!q.gear && !q.small) boonScrap(q); continue; }
    const fast = paceOf(q); q.go += dt * fast; q.quick = Math.max(0, q.quick - dt);
    const A = heartDue(q, inRound(q), dt); if (A && !h.dead) { q.beat = game.atime; order(q, A.m, A.V); } else if (q.tight && !h.dead && !inRound(q)) tightRound(h, q);
    if (q.M.kind === 'turret') stroll(q, h, (guns++ % 2 ? 1 : -1) * Math.ceil(guns / 2) * 5, dt * fast);
    if (q.M.kind === 'windup') run(q, q.M, dt * fast, dt); else if (q.M.kind === 'turret') guard(q, q.M, h, dt * fast, dt); else if (q.M.kind === 'bee') beeStep(q, q.M, h, hit, dt * fast, dt); else guardStep(q, q.M, h, dt * fast, dt);
  }
}

/** 上发条: each step of a 后跳 or 前滚翻 every machine it passes close by is wound full again, its spring a little looser each time. One still fuller than that is left alone: rolling past never costs it anything. */
export function windNear(h: Hero): void {
  const C = h.mkey === 'back' || h.mkey === 'roll' ? branchData()?.core?.wind : undefined; if (!C) return; const reach = windFar(C.reach); // 钥匙串 2 件
  for (const q of S.all) if (q.hop === null && !q.gear && q.off === null && !q.joined && (q.M.kind === 'bee' /* always about the hero */ || Math.hypot(q.x - h.x, q.y - h.y) <= reach)) {
    tighten(h, q); if (q.by === h.cast || !windable(q)) continue;
    if (q.M.kind !== 'bee' && Math.hypot(q.x - h.x, q.y - h.y) > C.reach) farWound(h, q);
    if (!q.stay) { q.life *= C.loose; q.left = q.life; q.loose++; } q.quick = C.time; q.wound = game.atime; q.by = h.cast; branchTally.winds++; sfx('ratchet');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; W.parts.push({ t: 'spark', x: q.x - q.face * 7 + Math.cos(a) * 3, y: q.y + 0.5, z: (q.z || 13) + Math.sin(a) * 3, vx: Math.cos(a) * 80, vz: 110 + Math.sin(a) * 60, life: 0.45, max: 0.45, size: i % 3 ? 3 : 4, col: i % 2 ? '#e0c088' : BRASS, g: 240 }); }
  }
}
/** Machine `q` is in a round of 齐射 (发条心's, 拧紧's) now. */
const inRound = (q: Machine): boolean => !!q.burst || q.dive !== null || (q.M.kind === 'guard' && !!q.volley);
/** 拧紧 (BACKLOG 224, 229): machine `q`, rolled past (its spring too full to wind or not), fires a round at whoever is nearest to it, once each `every` s; one already in a round goes again once that is over. A 发条兵 (it runs as it is) does not. */
function tighten(h: Hero, q: Machine): void {
  const T = tightNow(); if (!T || q.M.kind === 'windup' || game.atime - (q.tightAt ?? -Infinity) < T.every - 1e-9) return;
  if (inRound(q)) { q.tight = true; q.tightAt = game.atime; } else tightRound(h, q);
}
function tightRound(h: Hero, q: Machine): void {
  const T = tightNow(), R = skillSpec('rally')?.rally, m = T && R ? nearest(q, R.sight * bigOf(h), false) : null; q.tight = undefined; if (!T || !R || !m) return;
  boonTally('tighten'); q.beat = q.tightAt = game.atime; order(q, m, { R, cast: -1, heavy: false, echo: { name: W.D.well.boons.tighten.name, mult: T.mult, boon: 'tighten' } });
}
/** How full winding it now would leave it, s; and whether that is fuller than it is. */
export const woundTo = (q: Machine): number => q.life * (branchData()?.core?.wind?.loose ?? 0);
export const windable = (q: Machine): boolean => !!q.stay || (woundTo(q) > q.left && foeBy(q));
/** BACKLOG 245: only one with an enemy at its side can be wound, a 旋翼蜂 (always about the hero) with one at the hero's: to keep them going one has to roll in among them. */
function foeBy(q: Machine): boolean {
  const near = branchData()?.core?.wind?.near ?? 0, p = q.M.kind === 'bee' ? W.hero ?? q : q;
  return W.ents.some((m) => !m.dead && !m.remove && m.kind !== 'prop' && m.state !== 'spawn' && Math.hypot(gap(p, m), m.y - p.y) <= near);
}
/** How much of its spring is left, 0 to 1 of what it was last wound to; all of it in 总装巨像 and for 吉莉's. In 总动员 it does not run down, but stays as loose as it was: rolled past, it is wound there too. */
export const springLeft = (q: Machine): number => (q.stay || q.joined ? 1 : clamp(q.left / q.life, 0, 1));
/** It asks to be wound, a small key in lamp orange over it: its last seconds; in 总动员, where none runs down, one that stands there with less than `wind.ask` of its spring (BACKLOG 245). */
export const asksWind = (q: Machine): boolean => runsLow(q) || (!!musterNow() && !q.joined && !q.gear && q.M.kind !== 'windup' && springLeft(q) < (branchData()?.core?.wind?.ask ?? 0));
/** 发条师's machines work the slower the looser the spring (BACKLOG 245), × `rate` just after it was wound; anybody else's, and 发条工坊 5 件's little ones, as ever. */
export function paceOf(q: Machine): number {
  const C = branchData()?.core?.wind; if (!C || q.gear) return 1;
  const u = springLeft(q) * 2, [a, b, c] = C.pace; return (u < 1 ? a + (b - a) * u : b + (c - b) * (u - 1)) * (q.quick > 0 ? C.rate : 1);
}

/** 齐射, at `rally.t`: points at the nearest enemy ahead (one whose wind-up can be broken before any other: that is what the whistle is for) and sends every machine out at it at once, wherever they stand. Nobody ahead: a whistle and no more. */
export function rallyMove(h: Hero, d: MoveSpec, t: number): void {
  const R = d.rally; if (!R || t < R.t || S.rally === h.cast) return;
  S.rally = h.cast; branchTally.rallies++; sfx('rally');
  const see = R.sight * bigOf(h); if (musterNow()) { eachItsOwn(h, R, see); return; }
  const m = nearest(h, see, true, breakable) ?? nearest(h, see, true); if (!m) return;
  S.mark = { m, until: game.atime + R.mark }; volleyAt(h, m);
}
/** Every machine goes for `m` at once: 齐射's, or 总动员's answer to a 完美格挡 (BACKLOG 219). */
export function volleyAt(h: Hero, m: Mon): void {
  const R = skillSpec('rally')?.rally; if (!R) return; const V: Volley = { R, cast: h.cast, heavy: true }; for (const q of machinesUp()) order(q, m, V);
}
function order(q: Machine, m: Mon, V: Volley): void {
  q.volley = V; q.target = m; heartNext(q, m, V); if (q.M.kind === 'turret') q.burst = { left: V.R.turret.n, next: 0 }; else if (q.M.kind === 'bee') dive(q); else if (q.M.kind === 'guard') { q.grab = null; q.fist = null; }
}
/** 齐射 in 总动员 (BACKLOG 219): each at whoever is nearest to it, all round (one whose wind-up can be broken before any other, as ever); every enemy gone for is a 齐射 of its own, the first blow it takes a 重击. */
function eachItsOwn(h: Hero, R: RallySpec, see: number): void {
  S.mark = null; const by = new Map<Mon, Volley>();
  for (const q of machinesUp()) {
    const m = nearest(q, see, false, breakable) ?? nearest(q, see, false); if (!m) continue;
    const V = by.get(m) ?? { R, cast: h.cast, heavy: true }; by.set(m, V); order(q, m, V);
  }
}
/** Blow `h` of a machine in 齐射 `V`: the first of them all is the 重击. */
export const firstBlow = <T extends HitSpec>(V: Volley | null, h: T): T => (V?.heavy ? { ...h, ...V.R.first, heavy: true } : h);
export const drop = (q: Machine): void => { S.all = S.all.filter((o) => o !== q); };

/** `dt`: its own clock, faster just after it was wound; `real`: the game's. */
function run(q: Machine, M: Runner, dt: number, real: number): void {
  if (q.hop !== null) { q.hop -= real; if (q.hop <= 0) blow(q, M); return; } // docs/ART.md: up it hops, then it goes off
  if (!q.target || !foe(q.target) || !W.ents.includes(q.target)) q.target = pick(q, M.sight, true);
  const tg = q.target, step = M.speed * (q.volley?.R.run ?? 1) * dt; q.ran += step;
  if (tg) {
    const dx = tg.x - q.x, dy = tg.y - q.y, d = Math.hypot(dx, dy), s = d > 0 ? Math.min(1, step / d) : 0;
    if (Math.abs(dx) > 1) q.face = Math.sign(dx);
    q.x += dx * s; q.y += dy * s;
    if (gap(q, tg) <= M.touch && Math.abs(tg.y - q.y) <= M.touch) q.hop = M.hop;
    return;
  }
  q.x += q.face * step;
  if (q.ran >= M.run || q.x <= 20 || q.x >= ROOM.w - 20) { q.x = clamp(q.x, 20, ROOM.w - 20); q.hop = M.hop; }
}
function blow(q: Machine, M: Runner): void {
  shake(q.gear ? 1 : 3); sfx('boom'); fireFx(q.x, q.y, M.blast.r * q.big);
  const L: BlastSpec = firstBlow(q.volley, M.blast);
  if (striking(() => blast(q, L, { big: q.big, src: q.src, cast: q.cast, own: false, ...(q.gear ? { by: (m, s, x) => extraHit(m, s, x, q.src) } : {}) })) && q.volley) q.volley.heavy = false;
  drop(q); spill(q); // (after it: it still counts among the 发条军团 as it goes off)
}

function guard(q: Machine, M: Gun, h: Hero, dt: number, real: number): void {
  q.next = Math.max(0, q.next - dt);
  const B = q.burst, V = q.volley; if (h.dead) q.burst = null;
  if (q.burst && B && V) { // 齐射: the one pointed at however far, once it is down whoever is in reach
    if (!q.target || !foe(q.target) || !W.ents.includes(q.target)) q.target = pick(q, M.range * q.big);
    if (Math.abs((q.target?.x ?? q.x) - q.x) > 1) q.face = Math.sign(q.target!.x - q.x);
    B.next -= real; if (B.next > 1e-9) return;
    if (q.target) shoot(q, q.target, h, V.R.turret, 'rally', V);
    B.next = V.R.turret.every; if (--B.left <= 0) q.burst = null; return;
  }
  q.target = !h.dead && machinesActive() ? pick(q, M.range * q.big) : null;
  const tg = q.target; if (!tg) return;
  if (Math.abs(tg.x - q.x) > 1) q.face = Math.sign(tg.x - q.x);
  if (q.next > 0) return;
  q.next = M.every; shoot(q, tg, h, M, q.src, null);
}
/** A 炮台's shot at `tg`: its own, or one of 齐射 `V`'s. */
function shoot(q: Machine, tg: Mon, h: Hero, { mult, knock, stun, stop }: Pick<Gun, 'mult' | 'knock' | 'stun' | 'stop'>, src: string, V: Volley | null): void {
  q.shot = { at: game.atime, x: tg.x - q.face * tg.w / 4, y: tg.y, z: tg.z + Math.min(tg.h * 0.6, 30) };
  const x = q.x + q.face * 12;
  for (const [size, col] of [[5, FIRE], [2, GOLD]] as const) W.parts.push({ t: 'spark', x, y: q.y, z: BARREL, vx: 0, vz: 0, life: 0.034, max: 0.034, size, col });
  W.parts.push({ t: 'smoke', x, y: q.y, z: BARREL + 2, vx: q.face * rnd(4, 12), vz: rnd(8, 16), life: 0.35, max: 0.35, size: 2, col: SMOKE });
  sfx('turret');
  // several of them on one enemy show one number (合并的数字, BACKLOG 126)
  const L = firstBlow(V, { mult, knock, stun, stop });
  if (V) { if (volleyHit(V, tg, L, q.x)) V.heavy = false; } else striking(() => mergedFrom(src, () => hitTarget(h, tg, L, q.x, src, q.cast)));
}

/** A new room (logic/flow.ts): all but the 发条兵 whose spring still runs come along, set up in front of the hero; a 发条兵 stays behind. */
export function machinesFollow(h: Hero): void {
  const F = W.D.moves.gunner.follow; S.foe = null; S.hit = null; S.at = -Infinity; S.mark = null; mitesFollow(h);
  S.all = S.all.filter((q) => q.M.kind !== 'windup');
  S.all.forEach((q, i) => Object.assign(q, { x: clamp(h.x + h.face * (F.ahead + i * F.gap), 20, ROOM.w - 20), y: clamp(h.y + (i % 2 ? F.row : -F.row), ROOM.top, ROOM.bot), face: h.face, way: undefined, ...IDLE }));
}

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', IRON = '#565668', BRASS = '#b08d57', SMOKE = '#5a5a68';
/** A shell or a 发条兵 going off (docs/ART.md: a ball of lamp orange, bits of iron and brass). */
/** `k`: how big its ball of fire is (超载's, right by the hero, is small and low: BACKLOG 227); the ring is as wide as it strikes all the same. */
export function fireFx(x: number, y: number, r: number, k = 1): void {
  const at = { x, y };
  // the smoke first, so under the fire
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'smoke', x: x + rnd(-14, 14), y, z: rnd(18, 34), vx: rnd(-20, 20), vz: rnd(16, 34), life: 0.6, max: 0.6, size: rnd(4, 7), col: SMOKE });
  W.parts.push({ t: 'ringfx', ...at, z: 0, r: 6, vr: (r - 6) / 0.2, life: 0.2, max: 0.2, col: LAMP });
  // the ball of fire: solid lumps, the outer ones first, gone in a tenth of a second or two
  for (const [n, col, size, out, life] of [[13, FIRE, 7, 0.4, 0.18], [8, FIRE, 9, 0.22, 0.18], [9, LAMP, 6, 0.24, 0.14], [5, GOLD, 5, 0.1, 0.1]] as const)
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; W.parts.push({ t: 'spark', x: x + Math.cos(a) * r * out * k, y, z: 14 * k + Math.sin(a) * r * out * 0.6 * k, vx: Math.cos(a) * 30, vz: 20, life, max: life, size: size * k, col }); }
  for (let i = 0; i < 18; i++) W.parts.push({ t: 'spark', ...at, z: 6, vx: rnd(-r * 2, r * 2), vz: rnd(40, 180), life: 0.38, max: 0.38, size: rnd(2, 4), col: [BRASS, LAMP, FIRE, IRON][i % 4], g: 460 });
}
/** Its spring is out: the parts clatter to the floor and are gone 0.6 s later. */
function scrap(q: Machine): void {
  for (let i = 0; i < 12; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-5, 5), y: q.y, z: q.z + rnd(4, q.M.kind === 'guard' ? 40 : q.M.kind === 'bee' ? 8 : 18), vx: rnd(-45, 45), vz: rnd(10, 80), life: 0.6, max: 0.6, size: rnd(2, 4), col: i % 3 ? BRASS : IRON, g: 420 });
  dust(q.x, q.y, 3); sfx('scrap');
}
