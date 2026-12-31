// How the bots play the 刺客 (BACKLOG 282, SPEC M10 自动战斗; logic/bot.ts, logic/walkBot.ts and logic/branchBot.ts ask): from afar 飞刀 till the belt is empty, then in, to 拧刀; a boss's blow
// rolled through as it lands, and the 匕首 in his back until he is done. Any other class: every function here says no, and draws no random number. Numbers: `moves.assassin.bot`.
import { W } from './state';
import { inp, type Action } from './input';
import { random } from './rng';
import { inert, ROOM } from './consts';
import { has, tierOf } from './afflict';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { mpCost } from './blood';
import { closeWind, inReach } from './guardBot';
import { notices } from './reactBot';
import { behind, blinded, stares } from './back';
import { imprintNow } from './shade';
import { rowOf } from './ravenGear'; import { bogBid } from './venomGear';
import { burialWaves, twinNow } from './twinShade';
import { awakeNow } from './awake';
import { nestSpec } from './nest';
import { chaseSpec, lastTraps } from './chase';
import { openPick } from './gunBot';
import { tied } from './chain'; import { decoyNow, killFoes } from './decoy';
import { rangeK } from './pace';
import { branchData } from './branch';
import { breakable } from './combat';
import { firstOff, layersOn, snapReach, sortsOn } from './venom';
import { beltNow, knife, stuckIn } from './knives';
import { hiddenIn } from './smoke';
import { rollsOf } from './knifeSets';
import { armed, trapsNow } from './traps';
import { kickOf } from './hunterGear';
import { huntCore, preyNow } from './hunt';
import { crowdSpot } from './arcane';
import { aimCharge } from './draw';
import { fireSide } from './hunterArts';
import type { SkillKey } from './data';
import type { Hero, Mon, OrbProj } from './types';

const FREE = ['idle', 'walk', 'run'];
type Act = (a: Action, dir: number) => void;
type Steer = (dx: number, dy: number, run?: boolean) => void;
const cfg = () => knife()?.bot ?? null;
const ready = (h: Hero, k: string): boolean => { const s = W.D.skills[k]; return !!s && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k); };
const foes = (): Mon[] => W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind));
/** 扫腿 reaches `t` from where he stands, either side of him. */
const sweeps = (h: Hero, t: Mon): boolean => Math.abs(t.x - h.x) - t.w / 2 <= W.D.skills.sweep.bot!.reach && Math.abs(t.y - h.y) <= W.D.skills.sweep.hits![0].box[2] - 4 && t.z < W.D.skills.sweep.hits![0].box[4];

/** `e` stands where skill `k` goes from here: `from` to `to` px ahead, within `line` px of his row (its `bot`). */
function fits(h: Hero, k: string, e: Mon, dir = h.face): boolean { const B = W.D.skills[k].bot as { from: number; to: number; line: number }, d = (e.x - h.x) * dir; return d >= B.from && d <= B.to && Math.abs(e.y - h.y) <= B.line; }
/** 影步 would take him to the back of somebody who looks at him and is not about to strike there. */
const slipTo = (h: Hero): boolean => { const m = foes().filter((e) => (e.x - h.x) * h.face > 0).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; return !!m && fits(h, 'slipBehind', m) && !behind(m, h); };

/** 影舞者 (BACKLOG 287): leaves an 影印 in front of whom he fights and goes round by 影步, however near; whenever that one looks at him and the 影印 is at its back, back to it. */
function shadeWay(h: Hero): SkillKey | null {
  const B = branchData()?.bot?.imprint; if (!B) return null; const t = foes().filter((e) => Math.abs(e.x - h.x) <= B.near && Math.abs(e.y - h.y) <= B.row).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; if (!t || behind(t, h) || stares(t)) return null;
  if (rowOf() && ready(h, 'hookChain') && foes().some((e) => (e.x - h.x) * h.face > 0 && Math.abs(e.x - h.x) <= (W.D.skills.hookChain.bot as Record<string, number>).to && Math.abs(e.y - h.y) <= (W.D.skills.hookChain.bot as Record<string, number>).line && !behind(e, h) && !stares(e))) return 'hookChain'; // 鸦羽 5 件 (BACKLOG 300): their backs to him at once
  const m = twinNow() /* 影缚 (BACKLOG 297): they change places */ ?? imprintNow(), d = m ? Math.abs(m.x - t.x) : 0, slip = (t.x - h.x) * h.face > 0;
  if (ready(h, 'imprint') && (m ? behind(t, m) && d <= B.far && d > t.w / 2 : slip && (ready(h, 'slipBehind') || h.backCd <= 0))) return 'imprint';
  return slip && ready(h, 'slipBehind') ? 'slipBehind' : null;
}
/** 缚链, 影分身, 影杀 (BACKLOG 294): a few of them in front tied together, or one that is no small one; his shadow left among them, or by a boss; once their backs are to him, everybody at once. */
function shadeArts(h: Hero): SkillKey | null {
  if (!branchData()?.bot?.imprint) return null; const S = W.D.skills, all = foes(), n = (k: string): number => (S[k].bot as Record<string, number>).crowd, big = (l: Mon[]): boolean => l.some((e) => tierOf(e) !== 'mob');
  if (ready(h, 'shadowKill')) { const l = killFoes(h, S.shadowKill.kill!, rangeK('shadowKill')).filter((q) => q.back).map((q) => q.m); if (l.length >= n('shadowKill') || big(l) || (l.length && all.length === 1)) return 'shadowKill'; }
  const by = (k: string, both: boolean): Mon[] => { const B = S[k].bot as { to: number; line: number }; return all.filter((e) => (both ? Math.abs(e.x - h.x) : (e.x - h.x) * h.face) <= B.to + e.w / 2 && (both || (e.x - h.x) * h.face > 0) && Math.abs(e.y - h.y) <= B.line); };
  if (ready(h, 'decoy') && !decoyNow()) { const l = by('decoy', true); if (big(l) || (l.length && all.length >= n('decoy'))) return 'decoy'; }
  if (ready(h, 'linkChain')) { const l = by('linkChain', false); if ((l.length >= n('linkChain') || big(l)) && !l.every(tied)) return 'linkChain'; }
  return null;
}
/** An 影舞者 goes to its back from wherever he can. */
const ravens = (k: SkillKey | null): boolean => !!branchData()?.bot?.imprint && (k === 'imprint' || k === 'slipBehind' || k === 'linkChain' || k === 'decoy' || k === 'shadowKill' || k === 'twinShade' || (k === 'hookChain' && !!rowOf()));
/** 影葬 (BACKLOG 297): once so many waves are due, or under `left` s of the state are left, somebody near. */
function buries(h: Hero): boolean { const a = awakeNow(), s = W.D.skills.twinShade, B = s.bot!; return !!twinNow() && !!a && !a.released && inBar('twinShade') && (burialWaves(s.unleash!.burial!) >= B.waves || a.left < B.left) && foes().some((e) => Math.abs(e.x - h.x) <= B.near); }
/** 瘟疫之潮 (BACKLOG 298): 引爆 just used, so that it is back at once, or under `left` s of the state are left; somebody near. */
function floods(h: Hero): boolean { const a = awakeNow(), B = W.D.skills.nest.bot!; return !!nestSpec() && !!a && !a.released && inBar('nest') && ((h.cds.detonate ?? 0) > B.wait || a.left < B.left) && foes().some((e) => Math.abs(e.x - h.x) <= B.near); }
/** 终猎 (BACKLOG 299): once so many traps lie about, or under `left` s of the state are left; somebody near. */
function huntsLast(h: Hero): boolean { const a = awakeNow(), B = W.D.skills.hunt.bot!; return !!chaseSpec() && !!a && !a.released && inBar('hunt') && (lastTraps() >= B.traps || a.left < B.left) && foes().some((e) => Math.abs(e.x - h.x) <= B.near); }
/** Which of the five 异常 each of a 毒牙's skills puts on; his blades poison by themselves. */
const PUTS: Record<string, string> = { sand: 'blind', acid: 'burn', numbDart: 'numb', rend: 'bleed' };
/** 毒牙 (BACKLOG 288): 引爆 once there are enough on somebody, or no more to be had and one of them is about to go. */
function snapsNow(h: Hero): boolean {
  const B = branchData()?.bot?.venom; if (!B || !ready(h, 'detonate')) return false; const most = 1 + Object.keys(PUTS).filter((k) => W.D.skills[k] && knows(k) && inBar(k)).length;
  return snapReach(h).some((e) => { const l = sortsOn(e), n = l.length; if (B.kinds > 3 && !nestSpec() && !l.includes('bleed') && rends(h, e) && !breakable(e)) return false; /* 撕裂 first (BACKLOG 295) */ return n >= B.kinds || (!!nestSpec() && n >= B.brk) /* 毒巢: nothing is lost by it (BACKLOG 307) */ || (n >= Math.min(most, B.kinds) && (firstOff(e) <= B.late || layersOn(e) >= B.layers)) || (n > 3 && n >= B.kinds - 1 && firstOff(e) <= B.late) /* all but one, and one of them about to go (BACKLOG 295) */ || (n >= B.brk && breakable(e)); });
}
/** So many of the other four on `e` make 撕裂 worth it: all, or all but one with nothing at hand to put that on with (BACKLOG 295). */
const ripe = (h: Hero, e: Mon): boolean => { const n = sortsOn(e).filter((s) => s !== 'bleed').length, all = (W.D.skills.rend.bot as Record<string, number>).sorts; return n >= all || (n === all - 1 && !Object.keys(PUTS).some((k) => k !== 'rend' && ready(h, k))); };
/** 撕裂 is ready, and `e` in front of him within its reach and worth it. */
const rends = (h: Hero, e: Mon): boolean => { const at = W.D.skills.rend.bot as Record<string, number>, d = (e.x - h.x) * h.face; return ready(h, 'rend') && d > 0 && d - e.w / 2 <= at.near && Math.abs(e.y - h.y) <= at.line && ripe(h, e); };
/** What `k` puts on would be gone before 撕裂 is back, and `k` not back by then: kept for it. */
const keeps = (h: Hero, k: string): boolean => { const left = h.cds.rend ?? 0; return !!branchData()?.bot?.venom && knows('rend') && inBar('rend') && left > branchData()!.bot!.venom!.soon && left < W.D.skills[k].cd!; };
/** 酸液瓶, 麻痹针 and 撕裂 (BACKLOG 295): the first two on whoever has not got it, 撕裂 once there are enough on somebody in front of him. */
function venomArts(h: Hero): SkillKey | null {
  if (!branchData()?.bot?.venom) return null; const all = foes(); if (all.some((e) => rends(h, e))) return 'rend';
  for (const [k, s] of [['acid', 'burn'], ['numbDart', 'numb']] as const) if (ready(h, k) && !keeps(h, k) && all.some((e) => fits(h, k, e) && !e.fx?.[s])) return k; return null;
}
/** What a 毒牙 throws from afar; what a 猎人 does from there (BACKLOG 296). */
const throwsIt = (k: SkillKey | null): boolean => k === 'acid' || k === 'numbDart' || k === 'nest' || k === 'hunt' || k === 'blastTrap' || k === 'campfire' || k === 'fullDraw';
/** 猎人 (BACKLOG 289): first a trap in the way of whoever is coming, then a 标记箭 into the nearest ahead, while nobody is the 猎物. */
function huntWay(h: Hero): SkillKey | null {
  if (!branchData()?.bot?.hunt) return null; if (ready(h, 'campfire') && h.hp < h.maxHp * (W.D.skills.campfire.bot as Record<string, number>).hurt && !fireSide(h) && foes().length) return 'campfire'; // (BACKLOG 296)
  if (ready(h, 'fullDraw') && drawsBow(h)) { aimCharge(1); return 'fullDraw'; } for (const k of ['beartrap', 'blastTrap'] as const) if (ready(h, k) && (trapGoes(h, k) || (chaseSpec() && foes().length) /* they go to him by themselves (BACKLOG 307) */)) return k;
  if (!ready(h, 'brand') || preyNow() || chaseSpec() /* the first he hits is the 猎物 by itself (BACKLOG 307) */) return null; const on = foes().filter((e) => fits(h, 'brand', e)).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; return on ? 'brand' : null;
}
/** 蓄力射击 (BACKLOG 296): nobody near enough to spoil it, and in its way the 猎物 with enough in it, a few of them in a row, or a big one. */
function drawsBow(h: Hero): boolean {
  const B = W.D.skills.fullDraw.bot as Record<string, number>, all = foes(), busy = (e: Mon): boolean => has(e, 'bind') || stares(e) || ['air', 'down', 'getup', 'recover', 'interrupted', 'bent'].includes(e.state);
  if (all.some((e) => !busy(e) && Math.abs(e.x - h.x) - e.w / 2 < B.clear && Math.abs(e.y - h.y) < 40) || all.some((e) => e.kind === 'boss' && ['wind', 'act'].includes(e.state))) return false;
  const on = all.filter((e) => fits(h, 'fullDraw', e) && e.z < 40); return on.length >= B.crowd || on.some((e) => tierOf(e) !== 'mob' || stuckIn(e) >= B.stuck);
}
/** A trap laid from here opens right under `e`'s feet (BACKLOG 293): on one busy with somebody else, on a boss that is done with a blow. */
function underIt(h: Hero, e: Mon, k: string): boolean {
  const K = W.D.skills[k].trap!; return Math.abs((e.x - h.x) * h.face - K.ahead) <= (tierOf(e) === 'mob' ? K.reach : Math.max(K.reach, e.w / 2)) - 4 && Math.abs(e.y - h.y) <= 8;
}
/** Somebody comes this way and there is no trap of that kind where one would go. */
function trapGoes(h: Hero, k: string): boolean {
  const K = W.D.skills[k], x = h.x + h.face * K.trap!.ahead, apart = (K.bot as Record<string, number>).apart;
  return foes().some((e) => e.z <= 0 && (fits(h, k, e) || underIt(h, e, k))) && !trapsNow().some((q) => !q.bit && q.src === k && Math.abs(q.x - x) < apart && Math.abs(q.y - h.y) < 14);
}
/** How far off a small one or a boss keeps by itself. */
const gapOf = (e: Mon): number => (e.kind === 'boss' ? W.D.bosses[e.bid]?.gap : (W.D.monsters as Record<string, { gap?: number } | undefined>)[e.kind]?.gap) ?? 0;
/** It throws from where it stands and walks into no trap (BACKLOG 307), and nobody else comes: a 猎人 goes in to it, and lays one at its feet. */
function standsOff(h: Hero, t: Mon): boolean {
  const B = branchData()?.bot?.hunt; return !!B && gapOf(t) >= B.far && !foes().some((e) => e !== t && Math.abs(e.x - h.x) <= cfg()!.far && gapOf(e) < B.far);
}
/** The boss's weak spot is lit (BACKLOG 307): a 重击 that reaches him from here. True: struck. */
function breaksIt(h: Hero, t: Mon, dir: number, act: Act): boolean {
  if (t.kind !== 'boss' || !breakable(t) || !FREE.includes(h.state)) return false;
  const k = (['brand', 'knifeFan', 'slipBehind', 'hookChain'] as const).find((q) => ready(h, q) && fits(h, q, t, dir)); if (k) act(k, dir); return !!k;
}
/** With a trap of his lying ready he stands behind it and lets them come over it; with none between them and too near, a 后跳. True: he is on his way. */
function lures(h: Hero, t: Mon, steer: Steer, act: Act): boolean {
  const B = branchData()?.bot?.hunt; if (!B || !FREE.includes(h.state) || ['hurt', 'air', 'down', 'getup'].includes(t.state) /* it goes nowhere now: at it (BACKLOG 307) */) return false;
  const dir = Math.sign(t.x - h.x) || h.face, q = trapsNow().filter((o) => armed(o) && Math.abs(o.y - h.y) <= B.row && (t.x - o.x) * dir > 0).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
  if (q) { const want = q.x - dir * B.behind; if (want < 24 || want > ROOM.w - 24 || (Math.abs(want - h.x) <= B.off && Math.abs(q.y - h.y) <= 3)) return false; steer(want - h.x, q.y - h.y); return true; }
  const back = h.x - dir * 130; if (Math.abs(t.x - h.x) - t.w / 2 >= B.hop || back < 24 || back > ROOM.w - 24 || h.backCd > 0 || h.face !== dir || stuckIn(t) > 2 || ['wind', 'act', 'lunge'].includes(t.state) || t.fx?.bind) return false;
  act('back', 0); return true;
}
/** 猎人 (BACKLOG 307): something flies at him along the row he shoots from: out of it, up or down, and nearer meanwhile. True: he goes. */
function offRow(h: Hero, t: Mon): boolean {
  const B = branchData()?.bot?.hunt; if (!B || (!FREE.includes(h.state) && h.state !== 'move')) return false;
  const p = W.projs.find((o) => o.k === 'orb' && !o.dead && (h.x - o.x) * Math.sign(o.vx) > -h.w - (o.A.radius ?? 0) && Math.abs(h.x - o.x) <= B.orb && Math.abs(h.y - o.y) < (o.A.radius ?? 0) + 9) as OrbProj | undefined; if (!p) return false;
  const off = (p.A.radius ?? 0) + 4, up = p.y - off > ROOM.top + 1, down = p.y + off < ROOM.bot - 1; if (Math.abs(h.y - p.y) < off) inp.ay = (h.y <= p.y && up) || !down ? -1 : 1; if (Math.abs(t.x - h.x) > cfg()!.stand) inp.ax = Math.sign(t.x - h.x); return true; // (off it already: on along his own row while it passes)
}
/** 诱饵 3 件 (BACKLOG 302): a trap of his lies right ahead and `t` a good way beyond it, not so far that it would stop short: a 前滚翻 over it. True: he goes. */
function kicksIt(h: Hero, t: Mon, act: Act): boolean {
  const K = kickOf(); if (!K || !FREE.includes(h.state) || h.backCd > 0 || t.z > 0) return false; const dir = Math.sign(t.x - h.x) || h.face, row = K.near - 4;
  if (!trapsNow().some((q) => { const d = (q.x - h.x) * dir, b = (t.x - q.x) * dir; return armed(q) && d > 4 && d <= K.bot.at && Math.abs(q.y - h.y) <= row && b >= K.bot.from && b <= K.dist && Math.abs(t.y - q.y) <= row; })) return false;
  act('roll', dir); return true;
}
/** The skill to use now, for both bots; null: none. */
export function knifePick(h: Hero): SkillKey | null {
  const B = cfg(); if (!B || h.dead || h.z > 0) return null;
  if (ready(h, 'smoke') && !hiddenIn() && h.hp < h.maxHp * B.hurt && foes().filter((e) => tierOf(e) !== 'boss' && Math.abs(e.x - h.x) <= B.near).length >= B.crowd) return 'smoke';
  if (ready(h, 'smoke') && bogBid(h, foes())) return 'smoke'; // 蛇医 5 件 (BACKLOG 301)
  const O = rollsOf('smoke'); if (O && ready(h, 'smoke') && foes().some((e) => { const d = (e.x - h.x) * h.face; return d >= -O.bot.near && d <= O.step * (O.n - 1) + O.bot.near && Math.abs(e.y - h.y) <= O.bot.line; })) return 'smoke'; // 黄铜 5 件 (BACKLOG 291): three blows now
  if (openPick(h, 'twinShade') || buries(h)) return 'twinShade'; if (openPick(h, 'nest') || floods(h)) return 'nest'; if (openPick(h, 'hunt') || huntsLast(h)) return 'hunt'; const way = shadeArts(h) ?? shadeWay(h) ?? huntWay(h); if (way) return way; const V = !!branchData()?.bot?.venom; if (snapsNow(h)) return 'detonate'; const art = venomArts(h); if (art) return art;
  const S = W.D.skills, all = foes(), ahead = (e: Mon): number => (e.x - h.x) * h.face, at = (k: string, o: string): number => (S[k].bot as Record<string, number>)[o], far = all.filter((e) => fits(h, 'hookChain', e)), near = all.filter((e) => Math.abs(e.y - h.y) <= at('jabs', 'line') && ahead(e) > 0 && ahead(e) - e.w / 2 <= at('jabs', 'near'));
  if (ready(h, 'jabs') && !chaseSpec() /* 围猎: what sticks in it is for the traps to drive in (BACKLOG 307) */ && near.some((e) => stuckIn(e) >= at('jabs', 'stuck') || tierOf(e) !== 'mob' || (!!branchData()?.bot?.imprint && stares(e) && behind(e, h)))) return 'jabs'; // full of 飞刀: all out at the last
  if (ready(h, 'knifeFan')) { const on = all.filter((e) => fits(h, 'knifeFan', e)); if (on.length >= at('knifeFan', 'crowd') || on.some((e) => tierOf(e) !== 'mob')) return 'knifeFan'; }
  if (ready(h, 'hookChain') && far.some((e) => tierOf(e) === 'mob')) return 'hookChain'; // a small one over to him before he goes to it (BACKLOG 285)
  if (ready(h, 'slipBehind') && slipTo(h)) return 'slipBehind';
  if (ready(h, 'hookChain') && far.length) return 'hookChain';
  // BACKLOG 285: 蛇吻 into whoever is not poisoned yet, 撒沙 into the face of whoever is about to strike or of a pack, a trap in the way of whoever is coming, 箭雨 on a pack or a big one
  const by = (k: string): Mon[] => all.filter((e) => Math.abs(e.y - h.y) <= at(k, 'line') && ahead(e) > 0 && ahead(e) - e.w / 2 <= at(k, 'near'));
  if (ready(h, 'fang') && by('fang').some((e) => V || !e.fx?.poison)) return 'fang';
  if (ready(h, 'sand') && !keeps(h, 'sand')) { const on = by('sand').filter((e) => (V ? !e.fx?.blind : !blinded(e) && !behind(e, h))); if (on.length > 1 || (V && on.length) || on.some((e) => tierOf(e) !== 'mob')) return 'sand'; }
  if (ready(h, 'arrowRain')) { const R = S.arrowRain.rainOf!, w = R.wide / 2, z = crowdSpot(h, { near: R.near + w, far: R.far - w, plain: R.plain, see: R.far }, w, R.deep + R.hit.r * R.hit.yScale); if (z.n >= at('arrowRain', 'crowd') || all.some((e) => tierOf(e) !== 'mob' && ahead(e) >= at('arrowRain', 'from') && ahead(e) <= R.far)) return 'arrowRain'; }
  if (ready(h, 'beartrap') && trapGoes(h, 'beartrap')) return 'beartrap';
  // (what stands in him full of 飞刀 is for 拧刀)
  return ready(h, 'sweep') && all.some((e) => sweeps(h, e) && !stuckIn(e)) ? 'sweep' : null;
}
/** The fast bot: from where it stands it throws at `t`, farther off than its 匕首 reach, before it goes over. */
export function throwsFirst(h: Hero, t: Mon): boolean {
  const B = cfg(), d = Math.abs(t.x - h.x); if (!B || !beltNow()!.left || d <= B.stand || d > B.far) return false;
  h.y = t.y; return true;
}

/** A 前滚翻 past `t`, to its back (BACKLOG 293): any 刺客 as a small one or an elite in his face winds up, as often as he goes through a boss's; an 影舞者 whenever it looks at him, his other ways round not ready. True: he goes. */
function roundIt(h: Hero, t: Mon, act: Act): boolean {
  const B = cfg()!, dx = t.x - h.x, d = Math.abs(dx), dir = Math.sign(dx) || h.face, raven = !!branchData()?.bot?.imprint, winds = t.kind !== 'boss' && t.state === 'wind';
  if (winds && (mem.foe !== t || t.st < mem.foeSt)) { mem.foe = t; mem.dodge = random() < B.roll; } if (winds) mem.foeSt = t.st; else if (mem.foe === t) mem.foe = null;
  if (raven && FREE.includes(h.state)) { const k = shadeWay(h); if (k) { act(k, dir); return true; } }
  if (!FREE.includes(h.state) || h.backCd > 0 || d > B.past || Math.abs(t.y - h.y) > W.D.moves.assassin.turn.row - 4 || t.stare || t.z > 0 || behind(t, h) || h.x + dir * B.wall < 20 || h.x + dir * B.wall > ROOM.w - 20) return false;
  if (!(winds && mem.dodge) && !(raven && !['wind', 'act', 'air', 'down', 'getup'].includes(t.state))) return false; act('roll', dir); return true;
}

/** Fights `t`; false: another class, or near enough for logic/walkBot.ts's own way of closing in and striking. */
export function knifeAttacks(h: Hero, t: Mon, steer: Steer, act: Act): boolean {
  const B = cfg(); if (!B || t.kind === 'prop') return false;
  const dx = t.x - h.x, dy = t.y - h.y, d = Math.abs(dx), dir = Math.sign(dx) || h.face, b = beltNow()!, open = t.kind === 'boss' && ['recover', 'flinch', 'interrupted', 'bent'].includes(t.state);
  if (FREE.includes(h.state) && snapsNow(h)) { act('detonate', dir); return true; } // wherever he stands (BACKLOG 288)
  if (offRow(h, t) || kicksIt(h, t, act)) return true; const off = standsOff(h, t); if (!open && !off && lures(h, t, steer, act)) return true; // (BACKLOG 307, 302, 289)
  if (breaksIt(h, t, dir, act) || roundIt(h, t, act)) return true;
  if (d <= B.stand) { if (FREE.includes(h.state) && d - t.w / 2 > W.D.moves.assassin.near[1] - B.in) { steer(dx, dy); return true; } return false; } // (a press from there is one more 飞刀, and he never got in: BACKLOG 288)
  // from here: 甩刀; and with the hands empty, or enough in it to draw, 影步 or 锁链钩 over to it (BACKLOG 284)
  const k = FREE.includes(h.state) && h.face === dir ? knifePick(h) : null; if (k === 'knifeFan' || k === 'arrowRain' || k === 'beartrap' || k === 'detonate' || k === 'brand' || throwsIt(k) || ravens(k) || (k === 'hookChain' && tierOf(t) === 'mob') /* it comes to him: no need of empty hands (BACKLOG 285) */ || ((k === 'slipBehind' || k === 'hookChain') && (!b.left || stuckIn(t) > 2))) { act(k!, dir); return true; }
  if (b.left && !off && !(open && stuckIn(t) > 2) && !(branchData()?.bot?.imprint && t.kind !== 'boss' && d < branchData()!.bot!.imprint!.far)) { // (an 影舞者 runs in on a small one: 突袭 takes him past it, BACKLOG 293)
    if (d > B.far || Math.abs(dy) > B.line) steer(d > B.far ? dx : 0, dy, d > B.far * 1.3); else { inp.ax = d > B.stand + 50 && (h.face !== dir || !huntCore()) ? dir : h.face === dir ? 0 : dir; if (huntCore()) sway(h, t); else if (Math.abs(dy) > 2) inp.ay = Math.sign(dy); inp.held.atk = true; } // on towards it as he throws (BACKLOG 293)
    return true;
  }
  steer(dx, dy, true); if (h.state === 'run' && d <= B.dash && Math.abs(dy) <= B.line) act('atk', dir); return true; // 突袭: past it, to its back
}
/** Off a boss that is not open it throws from where it is. True: it did. */
export function knifePoke(h: Hero, b: Mon, dir: number, act: Act): boolean {
  if (cfg() && FREE.includes(h.state) && snapsNow(h)) { act('detonate', dir); return true; }
  if (cfg() && kicksIt(h, b, act)) return true;
  if (cfg() && b.state !== 'wind' && b.state !== 'act' && !standsOff(h, b) && lures(h, b, (dx, dy) => { inp.ax = Math.abs(dx) > 3 ? Math.sign(dx) : 0; inp.ay = Math.abs(dy) > 2 ? Math.sign(dy) : 0; }, act)) return true; // (BACKLOG 289)
  const B = cfg(), d = Math.abs(b.x - h.x); if (!B || !beltNow()!.left || d <= B.stand || d > B.far) return false;
  if (Math.abs(b.y - h.y) > B.line) { inp.ay = Math.sign(b.y - h.y); return true; }
  const k = FREE.includes(h.state) && h.face === dir ? knifePick(h) : null; if (k === 'beartrap' || k === 'arrowRain' || k === 'detonate' || k === 'brand' || throwsIt(k) || ravens(k)) { act(k!, dir); return true; } // what it walks into, what comes down on it (BACKLOG 285)
  sway(h, b); if (FREE.includes(h.state)) act('atk', dir); else inp.held.atk = h.state === 'move'; return true;
}
/** Up and down a little within the row he throws along (BACKLOG 293): nobody stands still to throw. */
function sway(h: Hero, t: Mon): void { const dy = h.y - t.y, w = cfg()!.line - 1; if (dy > w || h.y >= ROOM.bot - 1) mem.side = -1; else if (dy < -w || h.y <= ROOM.top + 1) mem.side = 1; inp.ay = mem.side; }
/** A heavy blow now: 扫腿 if it reaches, 影步, 甩刀 or 锁链钩 from farther off, else on with 普攻 to 拧刀. */
export function knifeHeavy(h: Hero, dir: number, act: Act): boolean {
  if (!cfg()) return false; const t = W.ents.find((e) => e.kind === 'boss' && !e.dead);
  if (t && ready(h, 'detonate') && snapReach(h).includes(t) && sortsOn(t).length >= Math.max(W.D.skills.detonate.snap!.heavyAt, branchData()?.bot?.venom?.brk ?? 0)) act('detonate', dir); else if (ready(h, 'sweep') && (!t || sweeps(h, t))) act('sweep', dir); else if (t && ['brand', 'slipBehind', 'knifeFan', 'hookChain'].some((k) => ready(h, k) && fits(h, k, t, dir) && (act(k as SkillKey, dir), true))) { /* from where a 扫腿 does not reach (BACKLOG 284) */ } else { inp.ax = h.face === dir ? 0 : dir; inp.held.atk = true; } return true;
}

/** The boss's wind-up decided on: how far in it was (less: another one), and whether it goes through it. */
const mem = { of: null as Mon | null, st: 0, through: false, side: 1, foe: null as Mon | null, foeSt: 0, dodge: false };
export function resetKnifeBot(): void { Object.assign(mem, { of: null, st: 0, through: false, side: 1, foe: null, foeSt: 0, dodge: false }); }
/** It lets boss `b`'s wind-up under way come: logic/walkBot.ts does not back off from it. */
export const rollsBy = (b: Mon): boolean => !!cfg() && mem.of === b && mem.through && b.state === 'wind';
/** At his back while he is busy with a blow: it strikes. */
export const atBack = (h: Hero, b: Mon): boolean => { const B = cfg(); return !!B && b.state === 'act' && Math.abs(b.x - h.x) <= B.stand && behind(b, h); };
/** Not at a blow of his own, enough of them in him and none left to throw: in, to draw them out. */
export const drawsNow = (b: Mon): boolean => !!cfg() && b.state !== 'wind' && b.state !== 'act' && ((!beltNow()!.left && stuckIn(b) > 2) || dosesNow(b) || goesIn(b));
/** It stares: that long its back is his; an 影舞者 with 影步 ready goes to it, a 猎人 with a trap ready lays it at its feet (BACKLOG 293). */
const goesIn = (b: Mon): boolean => { const h = W.hero, B = branchData()?.bot; return !!h && (stares(b) || (!!B?.imprint && ready(h, 'slipBehind')) || (!!B?.hunt && ready(h, 'beartrap') && !trapsNow().some((q) => !q.bit && Math.abs(q.x - b.x) < 60))); };
/** A 毒牙 with 蛇吻, 撒沙 or 撕裂 to give (BACKLOG 288, 295): in, and out again. */
const dosesNow = (b: Mon): boolean => { const h = W.hero; return !!h && !!branchData()?.bot?.venom && (ready(h, 'fang') || (ready(h, 'sand') && !keeps(h, 'sand') && !b.fx?.blind) || (ready(h, 'rend') && ripe(h, b))); };
/** One step: 'go': it stands ready for the boss's blow it means to roll through, or has just set off; 'wait': the blow is on its way, it fights on where it is; null: none. */
export function knifeRolls(h: Hero, boss: Mon | undefined, act: Act): 'go' | 'wait' | null {
  const B = cfg(); if (!B || !boss || boss.state !== 'wind' || !notices() || h.z > 0) { if (B) mem.of = null; return null; }
  if (mem.of !== boss || boss.st < mem.st) { mem.of = boss; mem.through = random() < B.roll; } mem.st = boss.st;
  const w = mem.through && h.backCd <= B.lead ? closeWind(boss) : null; if (!w || !inReach(boss, w.A, h)) { if (!w) mem.through = false; return null; }
  const wait = w.left + ((w.A as { hitAt?: number }).hitAt ?? 0), dir = Math.sign(boss.x - h.x) || h.face; if (boss.x + dir * B.wall < 20 || boss.x + dir * B.wall > ROOM.w - 20) { mem.through = false; return null; }
  if (wait > B.still) return 'wait'; if (wait > B.lead || !FREE.includes(h.state)) return 'go';
  act('roll', dir); return 'go';
}
