// How the bots play the 魔法师 (BACKLOG 247; logic/walkBot.ts and logic/branchBot.ts ask): 飞弹 from a little way off, walking as they
// go; 气浪 on whoever comes close; near a boss whose weak spot is lit, a heavy blow; and now and then it lets a blow come and
// rolls through it as it lands (擦过去). Any other class: every function here says no, and draws no random number. Numbers: `moves.mage.bot`.
import { W } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { inert, ROOM } from './consts';
import { mage } from './crystal';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { mpCost } from './blood';
import { closeWind, inReach } from './guardBot';
import { bossMove, bossWarning, windLeft } from './boss';
import { crowdSpot } from './arcane';
import { blastZone, inEllipse, inLane } from './zones';
import { ringDist } from './tide';
import { notices, noticesShot } from './reactBot';
import type { SkillKey } from './data';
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
  for (const k of ['salamander', 'iceWolf']) if (ready(h, k) && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && Math.abs(e.x - h.x) <= S[k].bot!.to)) return k; // BACKLOG 250
  if (ready(h, 'gravity') && crowdPays(h, 'gravity')) return 'gravity';
  if (ready(h, 'starcall') && crowdPays(h, 'starcall')) return 'starcall';
  if (ready(h, 'slit') && inRow(h, S.slit.bot!.from, S.slit.bot!.to, 10)) return 'slit';
  if (gustPays(h)) return 'gust';
  if (ready(h, 'icicle') && rowOf(h, 0, S.icicle.bot!.to, 10) > 1) return 'icicle'; if (ready(h, 'fireball') && inRow(h, 0, S.fireball.bot!.to, 10)) return 'fireball'; if (ready(h, 'icicle') && inRow(h, 0, S.icicle.bot!.to, 8)) return 'icicle';
  return ready(h, 'ray') && inRow(h, 0, S.ray.bot!.to, 8) ? 'ray' : null;
}
function gustPays(h: Hero): boolean {
  return ready(h, 'gust') && W.ents.some((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind) && (e.x - h.x) * h.face >= 0 && gustAt(h, e, h.face));
}

/** What is about to strike the hero where they stand, and in how many s; `key` lasts as long as that blow does. */
interface Coming { key: object; left: number; from: number }
/** An enemy's wind-up decided on: how far in it was (less: another one). */
let winds = new WeakMap<Mon, { st: number; key: object }>(), chosen = new WeakMap<object, boolean>();
export function resetMageBot(): void { winds = new WeakMap(); chosen = new WeakMap(); side = 1; }
/** It keeps on its feet as it shoots: up and down across the row of whom it fights, `dy` px off it (a 飞弹 finds its own way). */
let side = 1;
function weave(h: Hero, dy: number): void { if (Math.abs(dy) > cfg()!.line) side = Math.sign(dy); else if (h.y <= ROOM.top + 1) side = 1; else if (h.y >= ROOM.bot - 1) side = -1; inp.ay = side; }
function windKey(e: Mon): object { const w = winds.get(e); if (w && e.st >= w.st) { w.st = e.st; return w.key; } const key = {}; winds.set(e, { st: e.st, key }); return key; }
function coming(h: Hero, boss: Mon | undefined): Coming[] {
  const out: Coming[] = [];
  for (const e of W.ents) {
    if (e.dead || inert(e.kind)) continue;
    const w = closeWind(e); if (w && (e !== boss || notices()) && inReach(e, w.A, h)) out.push({ key: windKey(e), left: w.left + ((w.A as { hitAt?: number }).hitAt ?? 0), from: e.x });
  }
  const A = boss && bossMove(boss);
  if (boss && A && notices()) {
    const w = bossWarning(boss), wait = boss.state === 'wind' ? windLeft(boss) : 0;
    if (w && 'lane' in w && inLane(w.lane, h.x, h.y) && (A.do === 'beam' || A.do === 'dash')) out.push({ key: windKey(boss), left: wait + (A.do === 'dash' ? Math.max(0, Math.abs(h.x - boss.x) - (A.box?.[1] ?? 0)) / (A.speed ?? 1) : 0), from: boss.x });
    if (w && 'marks' in w) for (const m of boss.mk) if (!m.done && inEllipse({ x: m.x, y: m.y, rx: A.radius ?? 0, ry: A.hitDepth ?? 0 }, h.x, h.y)) out.push({ key: m, left: boss.state === 'wind' ? wait + m.at : m.at - boss.st, from: m.x });
  }
  for (const p of W.projs) {
    if (p.dead || ((p.k === 'bomb' || p.k === 'cart' || p.k === 'orb' || p.k === 'ring') && !noticesShot(p))) continue;
    if (p.k === 'bomb') { if (inEllipse(blastZone(p.tx, p.ty, p.A), h.x, h.y)) out.push({ key: p, left: p.T - p.t, from: p.tx }); }
    else if (p.k === 'ring') { const gap = ringDist(p, h) - p.r - (p.A.band ?? 0); if (!p.hitHero && gap > -(p.A.band ?? 0) && ringDist(p, h) < (p.A.radius ?? 0) + (p.A.band ?? 0)) out.push({ key: p, left: Math.max(0, gap) / (p.A.speed ?? 1), from: p.x }); }
    else if (p.k === 'orb' || ((p.k === 'shot' || p.k === 'cart') && !p.hitHero && inLane(p.lane, h.x, h.y))) {
      const on = (h.x - p.x) * Math.sign(p.vx), half = p.k === 'orb' ? p.A.radius ?? 0 : p.k === 'cart' ? p.A.box?.[1] ?? 0 : 0;
      if (on > 0 && (p.k !== 'orb' || Math.abs(p.y - h.y) < (p.A.radius ?? 0))) out.push({ key: p, left: Math.max(0, on - half - h.w / 2) / Math.abs(p.vx), from: p.x });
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
  const B = cfg(); if (!B || h.z > 0 || (h.backCd > B.lead && !ready(h, 'blink'))) return null;
  const c = coming(h, boss).filter((q) => wants(q.key)).sort((a, b) => a.left - b.left)[0]; if (!c) return null;
  if (c.left > B.still) return 'wait';
  if (c.left > B.lead) return 'go';
  const dir = Math.sign(c.from - h.x) || h.face, wall = h.x + dir * B.wall < 30 || h.x + dir * B.wall > ROOM.w - 30;
  act(h.backCd <= 0 ? 'roll' : 'blink', wall ? -dir : dir); return 'go';
}

/** Fights `t`; false for any other class. */
export function mageAttacks(h: Hero, t: Mon, steer: (dx: number, dy: number, run?: boolean) => void, act: Act): boolean {
  const B = cfg(); if (!B) return false;
  const dx = t.x - h.x, dy = t.y - h.y, dir = Math.sign(dx) || h.face, edge = Math.abs(dx) - t.w / 2, free = FREE.includes(h.state);
  if (t.kind === 'prop') { if (edge > B.prop || Math.abs(dy) > B.line) steer(edge > B.prop ? dx : 0, dy); else { if (free && h.face !== dir) inp.ax = dir; inp.held.atk = true; } return true; }
  if (edge > B.far || Math.abs(dy) > B.row) { steer(edge > B.stand ? dx : 0, dy, edge > B.far); return true; }
  const gust = ready(h, 'gust'); if (gust && gustAt(h, t, dir) && (free || h.state === 'move')) { act('gust', dir); return true; }
  const k = free && h.face === dir ? magePick(h) : null; if (k) { act(k, dir); return true; } // BACKLOG 249
  // up to it with 气浪 at hand, or the crystal full; else a little way off
  if (edge > (gust ? W.D.skills.gust.bot!.reach - 8 : B.stand) || h.face !== dir) inp.ax = dir;
  weave(h, dy);
  inp.held.atk = true; if (free && edge < B.stand && random() < B.jump) act('jump', dir);
  return true;
}
/** Off a boss that is not open it goes on shooting from where it is. True: it did. */
export function magePoke(h: Hero, b: Mon, dir: number, act: Act): boolean {
  const B = cfg(); if (!B || Math.abs(b.x - h.x) - b.w / 2 > B.far || Math.abs(b.y - h.y) > B.row) return false;
  if (h.face !== dir) { if (FREE.includes(h.state)) act('atk', dir); return true; }
  weave(h, b.y - h.y);
  if (FREE.includes(h.state)) press('atk'); else inp.held.atk = h.state === 'move'; return true;
}
/** How near a boss has to be for a heavy blow to be tried, px; null: another class. */
export const mageBig = (b: Mon): number | null => { const B = cfg(); return B && B.big + b.w / 2; };
/** A heavy blow now: 气浪 if it reaches, else on with 普攻 to the third. */
export function mageHeavy(h: Hero, dir: number, act: Act): boolean {
  if (!cfg()) return false; const t = W.ents.find((e) => e.kind === 'boss' && !e.dead);
  const S = W.D.skills.starcall.star!, B = W.D.skills.fireball.ball!, far = t ? (t.x - h.x) * dir : 0;
  if (ready(h, 'gust') && (!t || gustAt(h, t, dir))) act('gust', dir); else if (t && ready(h, 'fireball') && Math.abs(t.y - h.y) < B.depth && far > 0 && far - t.w / 2 < B.range && windLeft(t) < Infinity && windLeft(t) > B.t + Math.max(0, far - t.w / 2 - 16) / B.speed + 0.05) act('fireball', dir); /* BACKLOG 250 */ else if (t && ready(h, 'starcall') && far > 0 && far < S.far && windLeft(t) < Infinity && windLeft(t) > S.land + 0.05) act('starcall', dir); // down before the wind-up is over
  else { inp.ax = h.face === dir ? 0 : dir; inp.held.atk = true; } return true;
}
