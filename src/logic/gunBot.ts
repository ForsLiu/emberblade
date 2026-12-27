// How the walking bot plays the 枪手 (BACKLOG 202; logic/walkBot.ts asks): shots from where they reach, walking in between
// them; the 枪托 on a boss that is open; 上踢 and 散弹 up close; a roll to fill the empty 弹巢, now and then a 滑铲.
// Any other class: every function here says no, and draws no random number. Distances: `moves.gunner.bot`.
import { game, W, save } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { ROOM, VW } from './consts';
import { awakeNow } from './awake';
import { armBusy, armHeat, isArm, suitNow } from './exosuit';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { mpCost } from './blood';
import { magNow } from './gunner';
import { aimLob, lobOf, lobSpots } from './grenade';
import { inert } from './consts';
import { castable } from './possess';
import { branchData, takesPassives } from './branch';
import { againHeat, loadNow, shellReady } from './cannonGear';
import { chainWay } from './boonMoves';
import { windFar } from './clockGear';
import { dancePick } from './pistolGear';
import { heatNow, redOf, ventBlow, ventShare } from './heat';
import { multiHits } from './skillInfo';
import { aimHold, botHolds } from './gatling';
import { aimCharge } from './draw';
import { machinesOut, machinesUp, springLeft, windable, woundTo } from './machines';
import { heroAmmo, ammoSpec, kindsNow } from './ammo';
import { chamberNow, kindsUsed, quickOn } from './chamber';
import { aimSwap, sinceSwap } from './swap';
import { captiveWaits } from './props';
import { AMMO, type AmmoId, type SkillKey } from './data';
import { isElite } from './status';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run'];
/** (In 天降重装 the heat is kept for 地毯轰炸 while that is still to come, BACKLOG 218.) How close to the enemy's edge it walks to let the heat out, px. */
const VENT_IN = 30;
/** Room left at a wall before it rolls the other way. */
const EDGE = 30;
/** One choice per empty 弹巢 (roll, or let it load) and per run-up (slide in, or stop and shoot). */
const mem = { empty: false, roll: false, far: false, slide: false };
export function resetGunBot(): void { Object.assign(mem, { empty: false, roll: false, far: false, slide: false }); }

const cfg = () => (save.cls === 'gunner' ? W.D.moves.gunner.bot : null);
const ready = (h: Hero, k: string): boolean => { const s = W.D.skills[k]; return !!s && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && !armBusy(k) && h.mp >= mpCost(k) && castable(k) && !tooHot(k); };
/** 重炮手 (BACKLOG 207): firing 重火器 `k` now would fill the heat and lock them all: they let it out or let it cool first. */
function tooHot(k: string, share = 1): boolean { const n = heatNow(), s = W.D.skills[k]; if (redOf()) return false; /* 攻城营 5 件 (BACKLOG 221): full is what they are after */ return !!n && !!s.heat && takesPassives(k) && n.v + s.heat * share * (s.multi ? multiHits(s.multi) : isArm(k) && s.hold ? suitNow()!.hold : 1) * (isArm(k) ? armHeat(1) : 1) >= n.max; }
/** 排热冲击 is what the heat wants now: hot enough (branches.json `bot.vent`), or locked. How far it reaches, else null. */
function ventNow(h: Hero): number | null {
  const n = heatNow(), R = W.D.skills.vent.ring!; if (!n || (suitNow() && !awakeNow()!.released) || !(n.lock > 0 || (redOf() ? n.red > 0 && n.red <= redOf()!.bot.vent : n.v >= (branchData()?.bot?.vent ?? Infinity))) || !ready(h, 'vent')) return null;
  return ventBlow(R, ventShare(R)).r;
}

/** Fighting enemies whose near edge is from `lo` to `hi` px in front, within `depth` px of the row. */
const ahead = (h: Hero, lo: number, hi: number, depth: number): Mon[] =>
  W.ents.filter((e) => { const d = (e.x - h.x) * h.face; return !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.y - h.y) <= depth && d + e.w / 2 >= lo && d - e.w / 2 <= hi; });
/**
 * The skills with a rule of their own (BACKLOG 204), for both bots: 手雷 where it catches `crowd`, or a boss or an elite (the
 * throw is aimed: near, plain or far); 哨戒炮台 and 发条兵 with anyone in their reach, 火焰喷射器 up close, 加农炮 down the row (BACKLOG 205); 回旋踢射 with something at the feet; 滞空射击 and 快枪 down the row, 快枪 with `left` shots or more. Null: none now.
 */
export function gunPick(h: Hero): SkillKey | null {
  if (!cfg() || h.dead || h.z > 0) return null;
  const S = W.D.skills, L = lobOf('grenade');
  if (openPick(h, 'exosuit') || carpetPick(h)) return 'exosuit';
  if (openPick(h, 'muster') || colossusPick(h)) return 'muster';
  if (openPick(h, 'twinChamber') || rainPick(h)) return 'twinChamber';
  const vr = ventNow(h); if (vr !== null && ahead(h, -vr * 0.8, vr * 0.8, vr * 0.8 * S.vent.ring!.yScale).length) return 'vent';
  if (ammoPick(h)) return 'ammo';
  // 重炮手's own gear (BACKLOG 221): 炮匠's second shell while it can go; the heat pressed into 闷雷 goes into the biggest gun there is
  if (shellReady('bigShot') && !tooHot('bigShot', againHeat()) && ahead(h, 0, S.bigShot.bot!.to, 10).length) return 'bigShot';
  if (loadNow() > 0) { if (ready(h, 'starCannon') && ahead(h, 0, S.starCannon.bot!.to, 12).length) { aimCharge(1); return 'starCannon'; } if (ready(h, 'bigShot') && ahead(h, 0, S.bigShot.bot!.to, 10).length) return 'bigShot'; }
  // 发条师 (BACKLOG 208): with enough of them out they all go at the one ahead
  if (ready(h, 'rally') && machinesUp().length >= (branchData()?.bot?.rally ?? Infinity) && ahead(h, 0, S.rally.bot!.to, 60).length) return 'rally';
  // 超载 (BACKLOG 215): `up` or more of them out, `near` of those with somebody in their blast
  if (ready(h, 'overload') && overloadPays()) return 'overload';
  const arm = suitNow() ? heavyPick(h) ?? armPick(h) : null; if (arm) return arm; // the 重火器 before anything else in his hands (BACKLOG 242)
  // the machines first: they work while the rest goes on (BACKLOG 205)
  if (ready(h, 'bees') && ahead(h, 0, S.bees.bot!.to, 60).length) return 'bees';
  if (ready(h, 'ironGuard') && ahead(h, 0, S.ironGuard.bot!.to, 60).length) return 'ironGuard';
  if (ready(h, 'turret') && ahead(h, 0, S.turret.bot!.to, 60).length) return 'turret';
  if (ready(h, 'windup') && ahead(h, 0, S.windup.bot!.to, 60).length) return 'windup';
  if (L && ready(h, 'grenade')) {
    let best = 0, way = 0;
    for (const [w, at] of lobSpots(L)) { const n = ahead(h, at - L.r * 0.7, at + L.r * 0.7, L.r * L.yScale * 0.8).reduce((a, e) => a + (e.kind === 'boss' || isElite(e) ? S.grenade.bot!.crowd : 1), 0); if (n > best) { best = n; way = w; } }
    if (best >= S.grenade.bot!.crowd) { aimLob(way); return 'grenade'; }
  }
  const hv = heavyPick(h) ?? twinPick(h); if (hv) return hv;
  if (ready(h, 'spinKick') && ahead(h, -S.spinKick.bot!.reach, S.spinKick.bot!.reach, 16).length) return 'spinKick'; // at the feet first: the others reach there too
  if (ready(h, 'flamer') && ahead(h, 0, S.flamer.bot!.to, 16).length) return 'flamer';
  if (ready(h, 'bigShot') && ahead(h, 0, S.bigShot.bot!.to, 10).length) return 'bigShot';
  if (ready(h, 'hover') && ahead(h, S.hover.bot!.from, S.hover.bot!.to, 20).length) return 'hover';
  if (ready(h, 'fanfire') && (magNow()?.left ?? 0) >= S.fanfire.bot!.left && ahead(h, 0, S.fanfire.bot!.to, 10).length) return 'fanfire';
  return null;
}

/** 天降重装's arms (BACKLOG 242), also while he fills 星光炮: the one of them that has somebody to fire at. Null: none, or no frame. */
export function armPick(h: Hero): SkillKey | null {
  if (!suitNow()) return null; const S = W.D.skills, can = (k: SkillKey): boolean => isArm(k) && ready(h, k);
  if (can('mortar') && mortarPays(h)) return 'mortar'; if (can('gatling') && ahead(h, 0, S.gatling.bot!.to, 12).length) return 'gatling';
  if (can('bigShot') && ahead(h, 0, S.bigShot.bot!.to, 10).length) return 'bigShot'; return can('flamer') && ahead(h, 0, S.flamer.bot!.to, 16).length ? 'flamer' : null;
}
/** 天降重装 (BACKLOG 217), 总动员 (BACKLOG 219), 双弹舱 (BACKLOG 220): with a boss on screen or `crowd` within `near` px, as the other 觉醒技. */
export function openPick(h: Hero, k: SkillKey): boolean {
  if (awakeNow() || !ready(h, k)) return false;
  const B = W.D.skills[k].bot!, on = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind));
  return on.some((e) => e.kind === 'boss' && e.x >= game.camX && e.x <= game.camX + VW) || on.filter((e) => Math.hypot(e.x - h.x, e.y - h.y) <= B.near).length >= B.crowd;
}
/** 地毯轰炸 (BACKLOG 218): once it is `hot`, or locked, or under `left` s of the state are left, with somebody where the bombs come down. */
function carpetPick(h: Hero): boolean {
  const a = awakeNow(), n = heatNow(), s = W.D.skills.exosuit, C = s.unleash!.carpet!; if (!suitNow() || !a || a.released || !n || !inBar('exosuit')) return false;
  return (n.v >= s.bot!.hot || n.lock > 0 || a.left < s.bot!.left) && ahead(h, 0, C.far, C.blast.r * C.blast.yScale).length > 0;
}
/** 总装巨像 (BACKLOG 219): once `up` machines are out to go into it, or under `left` s of the state are left, with somebody its fist reaches. */
function colossusPick(h: Hero): boolean {
  const a = awakeNow(), s = W.D.skills.muster, C = s.unleash!.colossus!; if (a?.key !== 'muster' || a.released || !inBar('muster')) return false;
  return (machinesOut().filter((q) => q.M.kind !== 'windup').length >= s.bot!.up || a.left < s.bot!.left) && ahead(h, 0, C.reach, C.depth).length > 0;
}
/** 弹雨 (BACKLOG 220): once `kinds` kinds of bullet have been used, or under `left` s of the state are left, with somebody about. */
function rainPick(h: Hero): boolean {
  const a = awakeNow(), B = W.D.skills.twinChamber.bot!; if (!chamberNow() || a!.released || !inBar('twinChamber')) return false;
  return (kindsUsed().size >= B.kinds || a!.left < B.left) && ahead(h, -B.near, B.near, Infinity).length > 0;
}
/** 超载 now: `up` machines or more are out, `near` of them have somebody within their blast. */
function overloadPays(): boolean {
  const k = W.D.skills.overload, L = k.overload!.blast, up = machinesUp(); if (up.length < k.bot!.up) return false;
  return up.filter((q) => W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - q.x) - e.w / 2 <= L.r && Math.abs(e.y - q.y) <= L.r * L.yScale)).length >= k.bot!.near;
}
/** 迫击炮: `crowd` of them where it falls; a boss, an elite or a post is enough. */
function mortarPays(h: Hero): boolean { const S = W.D.skills.mortar; return ahead(h, 0, S.barrage!.far, Infinity).reduce((a, e) => a + (e.kind === 'boss' || e.kind === 'post' || isElite(e) ? S.bot!.crowd : 1), 0) >= S.bot!.crowd; }
/** 重炮手's three of chapter two (BACKLOG 214): 星光炮 charged full down the row once it is hot enough to fill fast; 迫击炮 on `crowd` some way off, a boss or an elite; 加特林 down the row for as long as the heat leaves room. */
function heavyPick(h: Hero): SkillKey | null {
  const S = W.D.skills, n = heatNow(), v = n?.v ?? 0, G = S.gatling;
  if (ready(h, 'starCannon') && (v >= S.starCannon.bot!.hot || suitNow()) && ahead(h, 0, S.starCannon.bot!.to, 12).length) { aimCharge(1); return 'starCannon'; }
  if (ready(h, 'mortar') && mortarPays(h)) return 'mortar';
  if (ready(h, 'gatling') && ahead(h, 0, G.bot!.to, 12).length) { if (isArm('gatling')) return 'gatling'; /* its arm knows how long */ const secs = Math.min(G.bot!.secs, n && !redOf() ? (n.max - 1 - v) / G.heat! : Infinity); if (secs >= G.dur * 2) { aimHold(secs); return 'gatling'; } }
  return null;
}

/** 双枪客's three of chapter two (BACKLOG 216): 枪舞 in the middle of `crowd` or by a boss or an elite; 致命一枪 aimed full down the row at one of those or `crowd`, with nobody at his elbow (it can be broken); 双枪连射 with anyone either side. */
function twinPick(h: Hero): SkillKey | null {
  const S = W.D.skills, sum = (l: Mon[], crowd: number): number => l.reduce((a, e) => a + (e.kind === 'boss' || e.kind === 'post' || isElite(e) ? crowd : 1), 0), D = S.gunDance.bot!, E = S.deadeye.bot!, R = S.twinRun.bot!;
  if (ready(h, 'gunDance') && sum(ahead(h, -D.to, D.to, 22), D.crowd) >= D.crowd) return 'gunDance';
  if (ready(h, 'deadeye') && !ahead(h, -E.clear, E.clear, 30).length && sum(ahead(h, 0, E.to, 10), E.crowd) >= E.crowd) { aimCharge(1); return 'deadeye'; }
  if (ready(h, 'twinRun') && ahead(h, -R.to, R.to, 14).length) return 'twinRun';
  return null;
}

/**
 * 双枪客 (BACKLOG 209): the kind that suits who is in front, at most every `every` s: 穿甲弹 for `crowd` in a row, 爆裂弹 for as many
 * in a bunch, 跳弹 for some standing apart, 燃烧弹 and 穿甲弹 by turns for a boss or an elite alone; 黏胶弹 when hurt. True: another than now, handed to the panel.
 */
function ammoPick(h: Hero): boolean {
  const on = dancePick(h); if (on) { aimSwap(on); return true; } // 荒野 5 件 (BACKLOG 223): on and on he turns
  const B = branchData()?.bot?.ammo, now = heroAmmo(); if (!B || !now || !ready(h, 'ammo') || (chamberNow() ? quickOn() : sinceSwap() < B.every)) return false; // (in 双弹舱 one before every 枪术, BACKLOG 242)
  const all = ahead(h, 0, B.far, 60), near = (a: Mon, b: Mon, d: number): boolean => a !== b && Math.hypot(a.x - b.x, a.y - b.y) <= d, C = branchData()!.core!.ammo!;
  let to: AmmoId | null = null;
  if (h.hp < h.maxHp * B.hurt && all.length > 1 && !all.some((e) => e.kind === 'boss')) to = 'glue'; // hurt, with several coming: slowed, then held (BACKLOG 213)
  else if (all.filter((e) => Math.abs(e.y - h.y) <= B.row).length >= B.crowd) to = 'pierce';
  else if (all.some((e) => all.filter((o) => near(e, o, C.burst.blast.r + o.w / 2)).length >= B.crowd - 1)) to = 'burst';
  else if (all.some((e) => all.some((o) => near(e, o, C.bounce.reach)))) to = 'bounce';
  else if (all.length === 1 && (all[0].kind === 'boss' || all[0].kind === 'post' || isElite(all[0]))) to = now === 'fire' ? 'pierce' : 'fire';
  // 双弹舱 (BACKLOG 220): two at once, so what would suit is likely in already: then one not used yet this 觉醒
  if (chamberNow() && all.length && !awakeNow()!.released && (!to || kindsNow().includes(to))) to = AMMO.find((a) => !kindsUsed().has(a)) ?? to;
  if (chamberNow() && all.length && (!to || to === now)) to = now === 'fire' ? 'glue' : 'fire';
  if (!to || to === now || !ammoSpec(to)) return false;
  aimSwap(to); return true;
}

/** Empty: rolls (away from something close, else on toward it), when it chose to and can. True: rolled. */
function rollLoad(h: Hero, dir: number, adx: number, act: (a: Action, dir: number) => void): boolean {
  const m = magNow(), B = cfg()!; if (!m || m.left > 0) { mem.empty = false; return false; }
  if (!mem.empty) { mem.empty = true; mem.roll = random() < B.roll; }
  if (!mem.roll || h.backCd > 0 || !(FREE.includes(h.state) || h.mkey === 'reload')) return false;
  const away = adx < B.stand, wall = away && (h.x - dir * B.wall < EDGE || h.x - dir * B.wall > ROOM.w - EDGE);
  act('roll', away && !wall ? -dir : dir); return true;
}

/** 上发条 (BACKLOG 208, 245): the nearest 炮台 or 铁卫 that can be wound now (an enemy by it), under branches.json `bot.wind.left` of its spring and within `far` px (a spring gone too loose is let run out), as [dx, dy]; `one` 前滚翻 takes the hero past it. Null: none (and for any other branch). */
function runDown(h: Hero): { dx: number; dy: number; one: boolean } | null {
  const C = branchData()?.core?.wind, B = branchData()?.bot?.wind; if (!C || !B || h.backCd > 0 || h.z > 0) return null;
  const q = machinesUp().filter((m) => (m.M.kind === 'turret' || m.M.kind === 'guard') && springLeft(m) < B.left && windable(m) && woundTo(m) > W.D.moves.gunner.low && Math.hypot(m.x - h.x, m.y - h.y) <= B.far).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (!q) return null;
  const [a, b, v] = W.D.moves.roll.lunge!, dx = q.x - h.x, dy = q.y - h.y, reach = windFar(C.reach); // 钥匙串 2 件 (BACKLOG 222)
  return { dx, dy, one: Math.abs(dy) <= reach * 0.7 && Math.abs(dx) <= (b - a) * v + reach * 0.6 };
}
/** The way to roll now to wind one, else 0 (the fast bot, and off a boss: no walking up to it). */
export function windRoll(h: Hero): number { const q = FREE.includes(h.state) || h.state === 'move' ? runDown(h) : null; return q?.one ? Math.sign(q.dx) || h.face : 0; }

/** Fights `t`; false for any other class. */
export function gunAttack(h: Hero, t: Mon, steer: (dx: number, dy: number, run?: boolean) => void, act: (a: Action, dir: number) => void): boolean {
  const B = cfg(); if (!B) return false;
  const dx = t.x - h.x, dy = t.y - h.y, dir = Math.sign(dx) || h.face, edge = Math.abs(dx) - t.w / 2, free = FREE.includes(h.state);
  if (t.kind === 'prop') { // a grey statue is knocked on up close, as by anyone: the 枪托 or a shot, one hit a press
    if (Math.abs(dx) > B.prop + 10 || Math.abs(dy) > B.line) steer(dx - dir * B.prop, dy); else { if (free && h.face !== dir) inp.ax = dir; inp.held.atk = true; }
    return true;
  }
  if (botHolds(h)) { if (dir !== h.face && !h.move!.lockFace) inp.ax = dir; /* 攻城营 2 件 (BACKLOG 221) */ if (dir === h.face) { if (edge > (branchData()?.bot?.stand ?? B.stand)) inp.ax = dir; if (Math.abs(dy) > 3) inp.ay = Math.sign(dy); } return true; } // 加特林 under way (BACKLOG 214)
  const more = chainWay(h); if (more) { act('atk', more); return true; } // 连冲 (BACKLOG 229): every 滑铲 it can add
  const low = free || h.state === 'move' ? runDown(h) : null; if (low) { if (low.one) act('roll', Math.sign(low.dx) || h.face); else steer(low.dx, low.dy, true); return true; }
  if (rollLoad(h, dir, Math.abs(dx), act)) return true;
  // 装弹 with something small close by: off it meanwhile, facing it again once loaded (BACKLOG 213)
  if (h.mkey === 'reload' && t.kind !== 'boss' && edge < B.off) { const wall = h.x - dir * B.wall < EDGE || h.x - dir * B.wall > ROOM.w - EDGE; inp.ax = wall ? dir : -dir; return true; }
  const row = Math.abs(dy) <= B.line, stand = ventNow(h) !== null ? VENT_IN : t.kind === 'boss' ? B.boss : branchData()?.bot?.stand ?? B.stand; // 重炮手 (BACKLOG 207): from farther off, in close to let the heat out
  if (edge > B.far) {
    if (!mem.far) { mem.far = true; mem.slide = random() < B.slide; }
    steer(dx, dy, true); return true;
  }
  // a run-up kept going into a 滑铲
  if (mem.far && mem.slide && edge > B.slideAt) { steer(dx, dy, true); return true; }
  if (mem.far && mem.slide && h.state === 'run' && row) { mem.far = false; act('atk', dir); inp.run = true; return true; }
  mem.far = false;
  if (!row) { steer(edge > stand ? dx : 0, dy); return true; }
  const pick = (): boolean => { const k = free || h.state === 'move' ? gunPick(h) : null; if (!k || h.face !== dir) return false; act(k, k === 'grenade' ? 0 : dir); return true; };
  if (awakeNow() && pick()) return true; // in the 觉醒 its own skills come before 上踢 and 散弹: that is what it was opened for (BACKLOG 242)
  if (edge < W.D.skills.kick.bot!.reach && ready(h, 'kick')) { act('kick', dir); return true; }
  if (edge < W.D.skills.scatter.bot!.reach && ready(h, 'scatter')) { act('scatter', dir); return true; }
  if (!awakeNow() && pick()) return true;
  // walks in while it shoots; there, only turns
  if (edge > stand || h.face !== dir) inp.ax = dir;
  if (Math.abs(dy) > 3) inp.ay = Math.sign(dy); // and into its row, still shooting
  inp.held.atk = true;
  if (free && random() < B.jump) act('jump', dir);
  return true;
}

/**
 * Someone still bound whom only a wind-up made up close lets go (大工头's 冲压): from afar he never makes it, and falls first. How
 * far off to stand to draw it, px; null: nobody bound, no such move, or another class (BACKLOG 213).
 */
export function gunLure(b: Mon): number | null { const B = cfg(); return B && lureAt(b, B.lure); }
/** `lure` of that move's reach, whatever the class (the 魔法师's: BACKLOG 258). */
export function lureAt(b: Mon, lure: number): number | null {
  if (!captiveWaits()) return null;
  const A = Object.values(W.D.bosses[b.bid]?.attacks ?? {}).find((x) => x.frees && x.reach && !x.safeBack); return A ? A.reach! * lure : null;
}
/** Off a boss that is not open: in its row and in reach it shoots from where it stands. True: it did (and stands or walks no farther). */
export function gunPoke(h: Hero, b: Mon, dir: number, act: (a: Action, dir: number) => void): boolean {
  const B = cfg(); if (!B || gunLure(b) !== null) return false;
  if (botHolds(h)) return true;
  const adx = Math.abs(b.x - h.x), edge = adx - b.w / 2;
  const wr = windRoll(h); if (wr) { act('roll', wr); return true; }
  if (rollLoad(h, dir, adx, act)) return true;
  if (edge > B.far || edge < W.D.moves.gunner.near[1] || Math.abs(b.y - h.y) > B.line || magNow()!.left <= 0) return false;
  if (h.face !== dir) { if (FREE.includes(h.state)) act('atk', dir); return true; }
  if (Math.abs(b.y - h.y) > 3) inp.ay = Math.sign(b.y - h.y); // into its row, still shooting (BACKLOG 213)
  if (FREE.includes(h.state)) press('atk'); else inp.held.atk = h.state === 'move' && h.mkey !== 'atk2'; // two shots, then on its feet again
  return true;
}
/** The row it keeps to off boss `b`: often the boss's own, to shoot along; null: any (another class: always). */
export function gunRow(b: Mon): number | null { const B = cfg(); return B && random() < B.row ? b.y : null; }
