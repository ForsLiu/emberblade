// How the bots play the 魔法师 (BACKLOG 247; logic/walkBot.ts and logic/branchBot.ts ask): 飞弹 from a little way off, walking as they
// go; 气浪 on whoever comes close; near a boss whose weak spot is lit, a heavy blow; and now and then it lets a blow come and
// rolls through it as it lands (擦过去). Any other class: every function here says no, and draws no random number. Numbers: `moves.mage.bot`.
import { save, W } from './state';
import { marksOn, reactCore } from './reaction';
import { bonded, bondOf, crowded, heads, heldShare, linesOver, partner } from './bond';
import { booksNow } from './ledger';
import { driftNow, driftShot } from './drift';
import { doorsAt, portalNow } from './portal';
import { turnTo } from './turnBack';
import { pastsWait } from './past';
import { glassNow, splitNow } from './chronoGear';
import { pastCore } from './past';
import { game } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { inert, ROOM } from './consts';
import { breakable } from './combat';
import { tierOf } from './afflict';
import { mage } from './crystal';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { mpCost } from './blood';
import { closeWind, inReach } from './guardBot';
import { lureAt, openPick } from './gunBot';
import { cycleNow, lastMark, orbsNow } from './orbs';
import { netNow, resonateCd } from './resonate';
import { landsOn } from './spirits';
import { riding, stagRuns } from './stag';
import { awakeNow } from './awake';
import { corridorNow } from './corridor';
import { hangs, stands, stillNow } from './still';
import { bossMove, bossWarning, windLeft } from './boss';
import { crowdSpot } from './arcane';
import { cloudNow, wallAt, wallsNow } from './weather';
import { blastZone, inEllipse, inLane } from './zones';
import { ringDist } from './tide';
import { notices, noticesShot } from './reactBot';
import { skillBonus } from './sets';
import { boonOn } from './boons';
import { chainWay } from './boonMoves';
import { aimHoard } from './mageSets';
import { holdOf, oneBig } from './summonGear';
import { breaksWalls, strikeMany, wallToBreak } from './elementGear';
import type { Hoard, SkillKey, Sweep } from './data';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run'];
type Act = (a: Action, dir: number) => void;
const cfg = () => mage()?.bot ?? null;
const ready = (h: Hero, k: string): boolean => { const s = W.D.skills[k]; return !!s && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k); };
/** 气浪 reaches `t` from where the hero stands, facing it. */
const gustAt = (h: Hero, t: Mon, dir: number): boolean => { const q = W.D.skills.gust; return (t.x - h.x) * dir - t.w / 2 <= q.bot!.reach && Math.abs(t.y - h.y) <= q.hits![0].box[2] - 4; };

/** 引星 or 引力井 `k` would take in `crowd` (a boss or an elite counts as that many; the well does not draw a boss). */
function crowdPays(h: Hero, k: 'starcall' | 'gravity'): boolean {
  const s = W.D.skills[k], R = (s.star ?? s.pit)!, c = crowdSpot(h, R, R.r * 0.8, R.r * R.yScale * 0.8); return c.n >= s.bot!.crowd || (k === 'starcall' && c.big > 0);
}
/** Somebody in the row, their near edge from `lo` to `hi` px in front. */
const inRow = (h: Hero, lo: number, hi: number, depth: number): boolean => rowOf(h, lo, hi, depth) > 0;
const rowOf = (h: Hero, lo: number, hi: number, depth: number): number => W.ents.filter((e) => { const d = (e.x - h.x) * h.face; return !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.y - h.y) <= depth && d - e.w / 2 >= lo && d - e.w / 2 <= hi; }).length;
/** The skill to use now, for both bots; null: none. The well first, the others into the heap it makes (BACKLOG 249). */
export function magePick(h: Hero): SkillKey | null {
  if (!cfg() || h.dead || h.z > 0) return null; const S = W.D.skills;
  const bond = bondBot(); if (bond) { const k = bondPick(h, bond); if (k) return k; } // 召唤师 (BACKLOG 253)
  else if (pastCore()) { const k = chronoPick(h); if (k) return k; } // 奇术师 (BACKLOG 254)
  if (!bond) for (const k of ['salamander', 'iceWolf']) if (ready(h, k) && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= S[k].bot!.to)) return k; // BACKLOG 250
  if (ready(h, 'gravity') && crowdPays(h, 'gravity')) return 'gravity';
  const el = elementPick(h); if (el) return el; // 元素师 (BACKLOG 252)
  if (ready(h, 'starcall') && crowdPays(h, 'starcall')) { const H = skillBonus('starcall').hoard as Hoard | undefined; if (H) aimHoard(H.bot.full); return 'starcall'; }
  if (ready(h, 'slit') && inRow(h, S.slit.bot!.from, S.slit.bot!.to, 10)) return 'slit';
  if (gustPays(h)) return 'gust';
  if (el === undefined) { if (ready(h, 'icicle') && rowOf(h, 0, S.icicle.bot!.to, 10) > 1) return 'icicle'; if (ready(h, 'fireball') && inRow(h, 0, S.fireball.bot!.to, 10)) return 'fireball'; if (ready(h, 'icicle') && inRow(h, 0, S.icicle.bot!.to, 8)) return 'icicle'; }
  const sweep = skillBonus('ray').sweep as Sweep | undefined; if (sweep && ready(h, 'ray')) { const r = sweep.r * ((skillBonus('ray').range as number | undefined) ?? 1) * sweep.bot.within; return W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && inEllipse({ x: h.x, y: h.y, rx: r, ry: r * sweep.yScale }, e.x, e.y)) ? 'ray' : null; } // 灰烬 5 件 (BACKLOG 256)
  return ready(h, 'ray') && inRow(h, 0, S.ray.bot!.to, 8) ? 'ray' : null;
}
/**
 * 元素师 (BACKLOG 252, SPEC M9 自动战斗): the 元素 skill that sets off the most of whom it would strike; nobody carries another mark: one that puts its own on (冰锥 first, a row of them best), as long as another is
 * ready, or soon, to set it off. Null: none now; undefined: not an 元素师.
 */
function elementPick(h: Hero): SkillKey | null | undefined {
  if (!reactCore()) return undefined; const S = W.D.skills, KS = ['strike', 'fireball', 'icicle', 'fireRain', 'iceWall'] as const;
  if (openPick(h, 'cycle') || stormPick(h)) return 'cycle'; const last = lastMark(); // 元素轮转 (BACKLOG 262)
  const near = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind)), front = (to: number): Mon[] => near.filter((e) => (e.x - h.x) * h.face >= 0 && (e.x - h.x) * h.face - e.w / 2 <= to);
  const turn = (k: 'stormCloud' | 'iceWall'): boolean => !!cycleNow() && S[k].mark !== last; /* 元素轮转: another colour is worth a cast by itself, the orbs go out and it is back in half the time (BACKLOG 274) */
  if (ready(h, 'stormCloud') && ((cloudNow()?.left ?? 0) <= S.stormCloud.bot!.left || turn('stormCloud')) && front(S.stormCloud.bot!.to).length) return 'stormCloud'; // BACKLOG 259
  const shot = W.projs.some((p) => (p.k === 'orb' || p.k === 'shot' || p.k === 'chain') && !p.dead && (p.x - h.x) * h.face > S.iceWall.wall!.ahead + S.iceWall.wall!.half * 2 && p.vx * h.face < 0); // something on its way it would stop
  if (ready(h, 'iceWall') && (!wallsNow().length || turn('iceWall')) && (shot || turn('iceWall') || h.hp < h.maxHp * S.iceWall.bot!.hurt || front(S.iceWall.bot!.to).filter((e) => tierOf(e) === 'mob').length >= S.iceWall.bot!.crowd || breaksWalls()) && front(S.iceWall.bot!.to).length) return 'iceWall';
  if (wallToBreak(h, S.fireball.bot!.to)) for (const k of ['fireball', 'strike'] as const) if (ready(h, k)) return k; // 天气房 5 件 (BACKLOG 266)
  const hits = (k: (typeof KS)[number]): Mon[] => {
    const s = S[k], A = s.wall, R = s.rain; if (A) return near.filter((e) => Math.abs(wallAt(h, A) - e.x) - e.w / 2 <= A.half);
    if (R) { const w = R.wide / 2, z = crowdSpot(h, { near: R.near + w, far: R.far - w, plain: R.plain, see: R.far }, w, R.deep + R.r * R.yScale); return z.n >= s.bot!.crowd || z.big > 0 ? near.filter((e) => inEllipse({ x: z.x, y: z.y, rx: w - R.r / 2, ry: R.deep + R.r * R.yScale }, e.x, e.y)) : []; }
    const row = near.filter((e) => (e.x - h.x) * h.face + e.w / 2 >= 0 && (e.x - h.x) * h.face - e.w / 2 <= s.bot!.to).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x));
    if (s.strike) return row.slice(0, strikeMany(s.strike.n)); const on = row.filter((e) => Math.abs(e.y - h.y) <= 10); if (!s.ball) return on;
    const m = on[0], B = s.ball.blast; return m ? near.filter((e) => inEllipse({ x: m.x, y: m.y, rx: B.r, ry: B.r * B.yScale }, e.x, e.y)) : [];
  };
  if (cycleNow()) { // another colour each time, and of those the one half of whose cooldown is the most (BACKLOG 274)
    const l = KS.filter((k) => S[k].mark !== last && ready(h, k)).map((k) => ({ k, on: hits(k) })).filter((q) => q.on.length), go = l.filter((q) => q.on.some((e) => marksOn(e).some((m) => m !== S[q.k].mark)));
    const q = (go.length ? go : l).sort((a, b) => S[b.k].cd - S[a.k].cd)[0]; if (q) return q.k;
  }
  let best: SkillKey | null = null, top = 0;
  for (const k of KS) { if (!ready(h, k)) continue; const n = hits(k).filter((e) => marksOn(e).some((m) => m !== S[k].mark)).length; if (n > top) { top = n; best = k; } }
  if (best) return best;
  if (ready(h, 'fireRain') && hits('fireRain').length) return 'fireRain';
  for (const k of ['icicle', 'fireball', 'strike'] as const) if (ready(h, k) && hits(k).some((e) => !marksOn(e).length) && KS.some((o) => o !== k && knows(o) && inBar(o) && (h.cds[o] ?? 0) < 1.5)) return k;
  return null;
}
/** 元素天灾 (BACKLOG 262): with `orbs` of them about him, or under `left` s of the state left, somebody near. */
function stormPick(h: Hero): boolean {
  const a = awakeNow(), B = W.D.skills.cycle.bot!; if (!cycleNow() || !a || a.released || !inBar('cycle')) return false;
  return (orbsNow().length >= B.orbs || a.left < B.left) && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= B.near);
}
/** 奇术师 (BACKLOG 254, SPEC M9 自动战斗): a well, the cut into it, then 时停 over whoever is there, a boss or two and more, with something at hand to put in the book. */
function chronoPick(h: Hero): SkillKey | null {
  if (openPick(h, 'corridor') || stillPick(h)) return 'corridor'; // 时空回廊 (BACKLOG 265)
  const S = W.D.skills, late = chronoLate(h); if (late) return late; if (ready(h, 'gravity') && crowdPays(h, 'gravity')) return 'gravity'; if (ready(h, 'slit') && inRow(h, S.slit.bot!.from, S.slit.bot!.to, S.slit.slit!.box[2] as number)) return 'slit';
  if (!ready(h, 'halt') || stillNow()) return null; const on = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && (e.x - h.x) * h.face >= 0 && (e.x - h.x) * h.face - e.w / 2 <= S.halt.bot!.to && Math.abs(e.y - h.y) <= (S.halt.halt!.box[2] as number));
  return on.length > 1 || on.some((e) => tierOf(e) !== 'mob') ? 'halt' : null;
}
/** 终焉时刻 (BACKLOG 265): with `hand` of his blows ready to go into it, no book of 时停's open, or under `left` s of the state left, somebody near. */
function stillPick(h: Hero): boolean {
  const a = awakeNow(), B = W.D.skills.corridor.bot!; if (!corridorNow() || !a || a.released || !inBar('corridor') || booksNow().length) return false;
  return (['gravity', 'slit', 'gust', 'starcall', 'ray', 'fireball', 'icicle'].filter((k) => ready(h, k)).length >= B.hand || a.left < B.left) && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= B.near);
}
/**
 * His three of chapter two (BACKLOG 261): 逆转 once a good share of the HP has gone in the last seconds; 传送门 when something is on its way that the far door would take before it is
 * at him; 时差 with a boss, an elite or two more within reach of the circle.
 */
function chronoLate(h: Hero): SkillKey | null {
  const S = W.D.skills, P = S.portal, back = turnTo(); if (ready(h, 'turnBack') && back && back.hp - h.hp > h.maxHp * S.turnBack.bot!.hurt) return 'turnBack';
  if (glassNow() && ready(h, 'turnBack') && (h.cds.slit ?? 0) > 1 && pastsWait().length > 1) return 'turnBack'; // 倒悬沙漏 (BACKLOG 268): for the ones who wait, and the free skill after (without it slower, BACKLOG 274)
  if (splitNow() && ready(h, 'portal') && !portalNow() && !stillNow() && inRow(h, 0, P.portal!.ahead / 2, P.portal!.deep)) return 'portal'; // 钟楼 5 件: somebody near, for what comes out beside him
  if (ready(h, 'portal') && !portalNow() && !stillNow()) { const far = doorsAt(h, P.portal!)[1]; if (W.projs.some((p) => (p.k === 'orb' || p.k === 'shot') && !p.dead && p.vx * h.face < 0 && (p.x - far) * h.face > 0 && Math.abs(p.x - h.x) <= P.bot!.to && Math.abs(p.y - h.y) < P.portal!.deep)) return 'portal'; }
  if (!ready(h, 'drift') || driftNow()) return null; const on = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) - e.w / 2 <= S.drift.bot!.to);
  return on.length >= S.drift.bot!.crowd || on.some((e) => tierOf(e) !== 'mob') ? 'drift' : null;
}
/** The book open: settled once it is nearly full, or when a boss in it winds up something a heavy blow breaks off. */
function settles(): void {
  if (stillNow()) return; const l = booksNow(); if (l.some((b) => b.sum > 0) && knows('halt') && (l.some((b) => b.sum > 0 && breakable(b.m) && b.m.st > W.D.skills.halt.bot!.wind) || Math.min(...l.map((b) => b.left)) <= W.D.skills.halt.bot!.settle)) press('halt');
}
const bondBot = () => (save.branch ? W.D.branches[save.branch].bot?.bond ?? null : null);
type BondBot = NonNullable<ReturnType<typeof bondBot>>;
/** 召唤师 (BACKLOG 253): two 火蜥蜴 and a 冰狼 first, then whichever is ready, until `held` of the MP is held; 替身 as soon as somebody stands between him and the one he would change with. */
function bondPick(h: Hero, B: BondBot): SkillKey | null {
  if (openPick(h, 'resonate') || stagPick(h)) return 'resonate'; // 共鸣核心 (BACKLOG 263): in it they hold nothing, so it calls on and on
  const near = W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= W.D.skills.salamander.bot!.to);
  if (near && oneBig() && netNow()) { // in 共鸣核心 they hold nothing and the net counts the kinds: one of each kind out first, then whatever makes up three (BACKLOG 276)
    const G = W.D.skills.stoneGolem.bot!.to, l = (['salamander', 'iceWolf', 'thunderbird', 'stoneGolem'] as const).filter((q) => ready(h, q) && (q !== 'stoneGolem' || W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= G))), k = l.find((q) => !bondOf(q).length) ?? l[0]; if (k) return k;
  } else if (near && oneBig()) { // 立约人 5 件 (BACKLOG 267): three of a kind, then of the next; three begun are made up
    const n = oneBig()!.n, l = (['thunderbird', 'iceWolf', 'salamander'] as const).filter((k) => inBar(k)), begun = l.find((k) => heads(bondOf(k)) % n > 0), k = begun ?? l.find((q) => !bondOf(q).length) ?? l[0]; if (k && (begun || heldShare() < B.held - 1e-9) && !crowded(holdOf(W.D.skills[k].spirit!)) && ready(h, k)) return k;
  } else if (near && heldShare() < B.held - 1e-9) {
    const G = W.D.skills.stoneGolem.bot!.to; // BACKLOG 260: one of each of the later two first, the 石魔像 where somebody is
    for (const k of ['thunderbird', 'stoneGolem'] as const) if (ready(h, k) && !bondOf(k).length && (k !== 'stoneGolem' || W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= G))) return k;
    const n = bondOf('salamander').length; for (const k of n < 2 || bondOf('iceWolf').length ? ['salamander', 'iceWolf'] as const : ['iceWolf', 'salamander'] as const) if (ready(h, k)) return k; }
  if (near && boonOn('homing') && heldShare() >= B.held - 1e-9) for (const k of ['salamander', 'iceWolf'] as const) if (ready(h, k)) return k; // 归巢 (BACKLOG 276): on and on, for the ones that give their place up
  if (ready(h, 'chord') && chordPays(1)) return 'chord';
  const boss = W.ents.find((e) => e.kind === 'boss' && !e.dead); if (boss && !breakable(boss) && boss.brkCd <= W.D.skills.trade.cd * resonateCd('trade')) return null; // kept for the next wind-up that can be broken off
  return tradePays(h, B) ? 'trade' : null;
}
/** 星灵 (BACKLOG 264): with `out` 精灵 to draw along, or under `left` s of the state left, somebody near. */
function stagPick(h: Hero): boolean {
  const a = awakeNow(), B = W.D.skills.resonate.bot!; if (!netNow() || !a || a.released || !inBar('resonate')) return false;
  return (heads(bonded()) >= B.out || a.left < B.left) && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= B.near);
}
/** On 星灵 it runs to and fro over `t` (none: the nearest), antlers down all the while; `off`: somebody holds out his hand, it gets down. True: it was riding. */
let way = 1;
export function rideBot(h: Hero, t: Mon | null = null, off = false): boolean {
  const K = riding(h); if (!K) return false; inp.ax = inp.ay = 0; inp.run = false; inp.held.atk = false; if (!stagRuns(h)) return true; if (off) { press('back'); return true; }
  const m = t ?? W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind)).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; if (!m) return false;
  const past = m.w / 2 + 70, dx = (h.x - m.x) * way; if (dx > past || (way > 0 ? h.x > ROOM.w - 40 : h.x < 40)) way = -way; inp.ax = way; inp.ay = Math.abs(m.y - h.y) > 4 ? Math.sign(m.y - h.y) : 0; inp.held.atk = true; return true;
}
/** 共鸣爆发 would strike as many as it is worth, or somebody big (BACKLOG 260). */
function chordPays(big: number): boolean { const on = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && linesOver(e) > 0); return on.length >= W.D.skills.chord.bot!.crowd || on.filter((e) => tierOf(e) !== 'mob').length >= big; }
function tradePays(h: Hero, B: BondBot, t?: Mon): boolean {
  const q = ready(h, 'trade') ? partner(h) : null; if (!q || Math.abs(q.x - h.x) < B.trade) return false;
  return (t ? [t] : W.ents).some((e) => { if (landsOn(q, h, e)) return true; /* a 石魔像 dropped on it (BACKLOG 275) */ const u = (e.x - h.x) / (q.x - h.x); return !e.dead && e.state !== 'spawn' && !inert(e.kind) && ((netNow() && linesOver(e) > 0) /* 共鸣核心: the whole net */ || u > 0 && u < 1 && Math.abs(h.y + (q.y - h.y) * u - e.y) < (W.D.skills.trade.trade!.half + e.w / 2) * W.D.branches.summon.core!.bond!.yScale); });
}
/** The side of whom he fights he means to be on, and since when: he runs to and fro past it, so the lines sweep. */
let ground = { side: 1, at: -Infinity };
function gustPays(h: Hero): boolean {
  return ready(h, 'gust') && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && (e.x - h.x) * h.face >= 0 && gustAt(h, e, h.face));
}

/** What is about to strike the hero where they stand, and in how many s; `key` lasts as long as that blow does. */
interface Coming { key: object; left: number; from: number }
/** An enemy's wind-up decided on: how far in it was (less: another one). */
let winds = new WeakMap<Mon, { st: number; key: object }>(), chosen = new WeakMap<object, boolean>();
export function resetMageBot(): void { winds = new WeakMap(); chosen = new WeakMap(); side = way = 1; ground = { side: 1, at: -Infinity }; }
/** It keeps on its feet as it shoots: up and down across the row of whom it fights, `dy` px off it (a 飞弹 finds its own way). */
let side = 1;
function weave(h: Hero, dy: number): void { if (Math.abs(dy) > cfg()!.line) side = Math.sign(dy); else if (h.y <= ROOM.top + 1) side = 1; else if (h.y >= ROOM.bot - 1) side = -1; inp.ay = side; }
function windKey(e: Mon): object { const w = winds.get(e); if (w && e.st >= w.st) { w.st = e.st; return w.key; } const key = {}; winds.set(e, { st: e.st, key }); return key; }
function coming(h: Hero, boss: Mon | undefined): Coming[] {
  const out: Coming[] = [];
  for (const e of W.ents) {
    if (e.dead || inert(e.kind) || stands(e)) continue;
    const w = closeWind(e); if (w && (e !== boss || notices()) && inReach(e, w.A, h)) out.push({ key: windKey(e), left: w.left + ((w.A as { hitAt?: number }).hitAt ?? 0), from: e.x });
  }
  const A = boss && bossMove(boss);
  if (boss && A && notices() && !stands(boss)) {
    const w = bossWarning(boss), wait = boss.state === 'wind' ? windLeft(boss) : 0;
    if (w && 'lane' in w && inLane(w.lane, h.x, h.y) && (A.do === 'beam' || A.do === 'dash')) out.push({ key: windKey(boss), left: wait + (A.do === 'dash' ? Math.max(0, Math.abs(h.x - boss.x) - (A.box?.[1] ?? 0)) / (A.speed ?? 1) : 0), from: boss.x });
    if (w && 'marks' in w) for (const m of boss.mk) if (!m.done && inEllipse({ x: m.x, y: m.y, rx: A.radius ?? 0, ry: A.hitDepth ?? 0 }, h.x, h.y)) out.push({ key: m, left: boss.state === 'wind' ? wait + m.at : m.at - boss.st, from: m.x });
  }
  for (const p of W.projs) {
    if (p.dead || hangs(p) || ((p.k === 'bomb' || p.k === 'cart' || p.k === 'orb' || p.k === 'ring') && !noticesShot(p))) continue;
    if (p.k === 'bomb') { if (inEllipse(blastZone(p.tx, p.ty, p.A), h.x, h.y)) out.push({ key: p, left: p.T - p.t, from: p.tx }); }
    else if (p.k === 'ring') { const gap = ringDist(p, h) - p.r - (p.A.band ?? 0); if (!p.hitHero && gap > -(p.A.band ?? 0) && ringDist(p, h) < (p.A.radius ?? 0) + (p.A.band ?? 0)) out.push({ key: p, left: Math.max(0, gap) / (p.A.speed ?? 1), from: p.x }); }
    else if (p.k === 'orb' || ((p.k === 'shot' || p.k === 'cart') && !p.hitHero && inLane(p.lane, h.x, h.y))) {
      const on = (h.x - p.x) * Math.sign(p.vx), half = p.k === 'orb' ? p.A.radius ?? 0 : p.k === 'cart' ? p.A.box?.[1] ?? 0 : 0;
      if (on > 0 && (p.k !== 'orb' || Math.abs(p.y - h.y) < (p.A.radius ?? 0))) out.push({ key: p, left: Math.max(0, on - half - h.w / 2) / (Math.abs(p.vx) * driftShot(p)) /* 时差 holds it up (BACKLOG 274) */, from: p.x });
    }
  }
  return out;
}
/** Whether it means to go through the blow `key` (drawn once for each). */
function wants(key: object): boolean { let y = chosen.get(key); if (y === undefined) { y = random() < cfg()!.slip; chosen.set(key, y); } return y; }
/** It lets boss `b`'s wind-up under way come: logic/walkBot.ts does not back off from it. */
export const slipRoom = (b: Mon): boolean => !!cfg() && !!winds.get(b) && chosen.get(winds.get(b)!.key) === true;
/** One step: 'go' — it stands ready for a blow it means to go through, or has just set off; 'wait' — one is on its way, it fights on where it is; null: none. */
export function mageSlips(h: Hero, boss: Mon | undefined, act: Act): 'go' | 'wait' | null {
  const B = cfg(); if (B) settles(); if (!B || h.z > 0 || (h.backCd > B.lead && !ready(h, 'blink'))) return null;
  const c = coming(h, boss).filter((q) => wants(q.key)).sort((a, b) => a.left - b.left)[0]; if (!c) return null;
  if (c.left > B.still) return 'wait';
  if (c.left > B.lead) return 'go';
  const dir = Math.sign(c.from - h.x) || h.face, wall = h.x + dir * B.wall < 30 || h.x + dir * B.wall > ROOM.w - 30;
  act(h.backCd <= 0 ? 'roll' : 'blink', wall ? -dir : dir); return 'go';
}

/** Fights `t`; false for any other class. */
export function mageAttacks(h: Hero, t: Mon, steer: (dx: number, dy: number, run?: boolean) => void, act: Act): boolean {
  const B = cfg(); if (!B) return false;
  const more = chainWay(h); if (more) { act('atk', more); return true; } // 连冲 (BACKLOG 276): every 杖扫 it can add
  const dx = t.x - h.x, dy = t.y - h.y, dir = Math.sign(dx) || h.face, edge = Math.abs(dx) - t.w / 2, free = FREE.includes(h.state);
  // with 连冲 it runs all the way in to a crowd and strikes from the run, as the player who took it would (not at a boss: he strikes back)
  if (boonOn('dashChain') && t.kind !== 'boss' && t.kind !== 'prop' && Math.abs(dy) <= B.row && (h.state === 'run' || (free && edge > B.stand * 1.5))) { steer(dx, dy, true); if (h.state === 'run' && edge <= B.stand && h.face === dir && Math.abs(dy) <= B.line) act('atk', dir); return true; }
  if (t.kind === 'prop') { if (edge > B.prop || Math.abs(dy) > B.line) steer(edge > B.prop ? dx : 0, dy); else { if (free && h.face !== dir) inp.ax = dir; inp.held.atk = true; } return true; }
  if (edge > B.far || Math.abs(dy) > B.row) { steer(edge > ((save.branch && W.D.branches[save.branch].bot?.stand) ?? B.stand) ? dx : 0, dy, edge > B.far); return true; }
  const stand = (save.branch && W.D.branches[save.branch].bot?.stand) ?? B.stand, gust = ready(h, 'gust'); if (gust && gustAt(h, t, dir) && (free || h.state === 'move')) { act('gust', dir); return true; }
  const k = free && h.face === dir ? magePick(h) : null; if (k) { act(k, dir); return true; } // BACKLOG 249
  // 奇术师 (BACKLOG 254): the well thrown and nothing more to put into it, he goes `out` px farther off, never with his back to a wall
  const out = save.branch && W.D.branches[save.branch].bot?.out; if (out && t.kind !== 'boss' && edge < stand + out && W.projs.some((p) => p.k === 'pit' && !p.past && !p.dead) && h.x - dir * out > 24 && h.x - dir * out < ROOM.w - 24) { steer(-dx, 0, true); return true; }
  const bond = bondBot(); if (bond && bonded().length) {
    if (game.atime - ground.at >= bond.side || ground.at > game.atime) ground = { side: Math.sign(dx) || h.face, at: game.atime };
    const x = t.x + ground.side * (t.w / 2 + bond.off); if ((h.x - t.x) * ground.side < t.w / 2 + bond.off / 2 && x > 24 && x < ROOM.w - 24) { steer(x - h.x, 0, true); weave(h, dy); return true; }
  }
  // up to it with 气浪 at hand, or the crystal full; else a little way off
  if (edge > (gust && !save.branch ? W.D.skills.gust.bot!.reach - 8 : stand) || h.face !== dir) inp.ax = dir;
  weave(h, dy);
  inp.held.atk = true; if (free && edge < B.stand && random() < B.jump) act('jump', dir);
  return true;
}
const steerTo = (dx: number, dy: number): void => { inp.ax = Math.sign(dx); inp.ay = Math.abs(dy) > 2 ? Math.sign(dy) : 0; };
/** Off a boss that is not open it goes on shooting from where it is. True: it did. */
export function magePoke(h: Hero, b: Mon, dir: number, act: Act): boolean {
  const B = cfg(); if (!B) return false;
  const lure = lureAt(b, B.lure); if (lure !== null && Math.abs(b.x - h.x) > lure) { steerTo(b.x - h.x, b.y - h.y); return true; } // somebody bound: up to him, or he never makes the move that lets them go (BACKLOG 258)
  if (Math.abs(b.x - h.x) - b.w / 2 > B.far || Math.abs(b.y - h.y) > B.row) return false;
  if (h.face !== dir) { if (FREE.includes(h.state)) act('atk', dir); return true; }
  const el = FREE.includes(h.state) ? elementPick(h) : null; if (el) { act(el, dir); return true; } // 元素师 (BACKLOG 252): his marks work from there
  weave(h, b.y - h.y);
  if (FREE.includes(h.state)) press('atk'); else inp.held.atk = h.state === 'move'; return true;
}
/** How near a boss has to be for a heavy blow to be tried, px; null: another class. */
export const mageBig = (b: Mon): number | null => { const B = cfg(); return B && B.big + b.w / 2; };
/** A heavy blow now: 气浪 if it reaches, else on with 普攻 to the third. */
export function mageHeavy(h: Hero, dir: number, act: Act): boolean {
  if (!cfg()) return false; const t = W.ents.find((e) => e.kind === 'boss' && !e.dead);
  const S = W.D.skills.starcall.star!, B = W.D.skills.fireball.ball!, far = t ? (t.x - h.x) * dir : 0;
  if (ready(h, 'gust') && (!t || gustAt(h, t, dir))) act('gust', dir); else if (t && bondBot() && tradePays(h, bondBot()!, t)) act('trade', dir); /* BACKLOG 253 */ else if (t && bondBot() && ready(h, 'chord') && linesOver(t) > 0) act('chord', dir); /* BACKLOG 260 */ else if (t && ready(h, 'strike') && far > 0 && far - t.w / 2 < W.D.skills.strike.strike!.range) act('strike', dir); /* BACKLOG 252 */ else if (t && ready(h, 'fireball') && Math.abs(t.y - h.y) < B.depth && far > 0 && far - t.w / 2 < B.range && windLeft(t) < Infinity && windLeft(t) > B.t + Math.max(0, far - t.w / 2 - 16) / B.speed + 0.05) act('fireball', dir); /* BACKLOG 250 */ else if (t && ready(h, 'starcall') && far > 0 && far < S.far && windLeft(t) < Infinity && windLeft(t) > S.land + 0.05) act('starcall', dir); // down before the wind-up is over
  else { inp.ax = h.face === dir ? 0 : dir; inp.held.atk = true; } return true;
}
