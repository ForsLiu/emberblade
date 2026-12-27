// 「温蒂的课」 (BACKLOG 248, SPEC M9 6., docs/STORY.md 开场「温蒂的课」): a new 魔法师, once, after the opening lines: the guild's back yard
// with 温蒂 and three bubbles. Nothing is asked and nothing locks: the door on the right leads to 落星镇 at any time (the yard
// itself, the way out: logic/gunYard.ts). The bubbles popped and the full crystal used (or not), 温蒂 throws vials that go
// off in a ball of smoke: no damage, only a black face; an evade through one is what fills the crystal. Numbers: story.json `wandYard`.
import { game, sfx, W } from './state';
import { STORY, type WandYard } from './story';
import { sayOnce } from './bubbles';
import { banner, burst } from './fx';
import { clamp, fxRnd } from './util';
import { TXT } from './text';
import { ROOM } from './consts';
import { crystalNow, graze, setCrystal } from './crystal';
import { branchTally } from './stats';
import { statusOf } from './status';
import { inEllipse, type Ellipse } from './zones';
import type { Mon } from './types';

/** A vial: in her hand, thrown (the circle is on the floor from then on), gone off; `t` s of that. From (`x0`, `y0`) to (`x`, `y`). `met`: the hero was in it, one way or the other. */
export interface Vial { at: 'hand' | 'fly' | 'smoke'; t: number; x0: number; y0: number; x: number; y: number; met: boolean }
/** `t`: s in the yard; `popped`, `full`: when the last bubble went, when the crystal was first full; `next`: when she takes the next vial out; `soot`: when the hero's face went black. */
export interface WandRun { t: number; phase: 'bubbles' | 'vials' | 'done'; popped: number; full: number; next: number; thrown: number; vial: Vial | null; soot: number }

export const wandData = (): WandYard => STORY.wandYard;
const run = (): WandRun | null => game.yard?.wand ?? null;
export const wandBubbles = (): Mon[] => W.ents.filter((e) => e.prop?.kind === 'bubble' && e.state === 'idle');
const wendy = (): Mon | undefined => W.ents.find((e) => e.prop?.who === 'wendy' && !e.remove);
const say = (key: string): void => { const m = wendy(); if (m) sayOnce(key, m); };
/** Where the smoke of a vial at (x, y) reaches: the circle on the floor and the check are this one. */
export const vialZone = (v: { x: number; y: number }): Ellipse => { const [rx, ry] = wandData().vial.zone; return { x: v.x, y: v.y, rx, ry }; };

/** Puts 温蒂 and the bubbles in the yard; `make` builds a bare entity (combat.makeMon, passed in to keep imports one-way). */
export function setupWand(make: (kind: 'prop', x: number, y: number) => Mon): void {
  const Y = wandData();
  const put = (kind: 'master' | 'bubble', who: string, [x, y, z = 0]: readonly number[], [w, h]: readonly number[]): void => {
    const e = make('prop', x, y); Object.assign(e, { w, h, z, face: 1, state: 'idle', inv: 0 });
    e.prop = { kind, who, flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 }; W.ents.push(e);
  };
  put('master', 'wendy', Y.wendy, Y.body);
  Y.bubbles.forEach((b, i) => put('bubble', String(i), b, Y.bubble));
  game.yard = { post: null, wand: { t: 0, phase: 'bubbles', popped: Infinity, full: Infinity, next: Infinity, thrown: 0, vial: null, soot: -Infinity } };
  banner(TXT.bannerTrain); say('wand.start');
}

/** A bubble was struck (logic/props.ts propHit; a 飞弹 or a blow): a wisp of smoke, gone for good. */
export function popBubble(e: Mon): void {
  e.remove = true; e.state = 'broken'; sfx('pop');
  for (let i = 0; i < 9; i++) W.parts.push({ t: 'dust', x: e.x + fxRnd(-5, 5), y: e.y, z: e.z + fxRnd(1, e.h), vx: fxRnd(-26, 26), vz: fxRnd(10, 46), life: 0.7, max: 0.7, size: i % 3 ? 2 : 3, col: ['#8d8f99', '#6a6a7a', '#b4afc0'][i % 3], g: -20 });
}
/** They bob, and shy a little away from a 飞弹 that comes near. */
function drift(e: Mon, t: number, dt: number): void {
  const Y = wandData(), p = e.prop!, i = Number(p.who), [x, y, z] = Y.bubbles[i], S = Y.shy; let away = 0;
  for (const q of W.projs) if (q.k === 'bolt' && !q.dead && Math.abs(q.x - e.x) < S.near) away = Math.max(away, 1 - Math.abs(q.x - e.x) / S.near);
  p.t = clamp(p.t + (away > 0 ? away * S.speed : -S.speed * 0.5) * dt, 0, S.most);
  e.x = x + Math.sin(t * 0.9 + i * 2) * Y.bob[0] + p.t; e.y = y + (i % 2 ? 1 : -1) * p.t * 0.5; e.z = z + Math.sin(t * 1.7 + i * 1.3) * Y.bob[1];
}

/** The crystal is dark before a vial leaves her hand: she blows a puff of smoke at it if it is not. */
function blowOut(m: Mon): void {
  const h = W.hero!; if (!crystalNow()?.lit) return;
  setCrystal(0); sfx('pop');
  const x1 = h.x + h.face * 14, z1 = h.z + 36;
  for (let i = 0; i < 12; i++) { const k = i / 11; W.parts.push({ t: 'dust', x: m.x + m.face * 8 + (x1 - m.x - m.face * 8) * k, y: m.y + (h.y - m.y) * k, z: 28 + (z1 - 28) * k + fxRnd(-3, 3), vx: m.face * fxRnd(10, 40), vz: fxRnd(4, 20), life: 0.5 + 0.5 * k, max: 1, size: 2 + (i % 2), col: i % 3 ? '#6a6a7a' : '#8a9a5a', g: -10 }); }
  burst(x1, h.y, z1, 6, '#8d8f99', 40, 0.5, 2);
}
/** `v` goes off on the hero: through it in an evade's 无敌 is what it is for; any other 无敌 does not count; else a black face. */
function meet(r: WandRun, v: Vial): void {
  const h = W.hero!; if (v.met || h.z > wandData().vial.top || !inEllipse(vialZone(v), h.x, h.y)) return;
  if (statusOf(h) !== 'inv') { if (v.t >= wandData().vial.catch) { v.met = true; r.soot = r.t; } return; }
  const n = branchTally.grazes, m = wendy(); if (m) graze(h, m); if (branchTally.grazes === n) return;
  v.met = true; say('wand.good'); endLesson(r);
}
function endLesson(r: WandRun): void { r.phase = 'done'; say('wand.go'); if (W.hero) sayOnce('wand.reply', W.hero); }

function vialStep(r: WandRun, dt: number): void {
  const V = wandData().vial, h = W.hero!, m = wendy(); let v = r.vial;
  if (!v) {
    if (r.phase !== 'vials' || r.t < r.next || !m) return;
    blowOut(m); v = r.vial = { at: 'hand', t: 0, x0: m.x, y0: m.y, x: h.x, y: h.y, met: false }; r.thrown++; return;
  }
  v.t += dt;
  if (v.at === 'hand' && v.t >= V.wind && m) { blowOut(m); Object.assign(v, { at: 'fly', t: 0, x0: m.x + m.face * 10, y0: m.y, x: clamp(h.x, 20, ROOM.w - 20), y: h.y }); sfx('swing'); }
  else if (v.at === 'fly' && v.t >= V.fly) { Object.assign(v, { at: 'smoke', t: 0 }); sfx('pop'); }
  if (v.at !== 'smoke') return;
  if (v.t <= V.live) meet(r, v);
  if (v.t < V.smoke) return;
  r.vial = null; if (r.phase !== 'vials') return;
  if (r.thrown >= V.max) endLesson(r); else r.next = r.t + V.again;
}

/** One step (flow.update calls it). */
export function updateWand(dt: number): void {
  const r = run(), h = W.hero; if (!r || !h) return;
  const G = wandData().gap, m = wendy(); r.t += dt; if (m) m.face = h.x >= m.x ? 1 : -1;
  const left = wandBubbles(); for (const e of left) drift(e, r.t, dt);
  if (r.phase === 'bubbles') {
    if (r.full === Infinity && crystalNow()?.full) { r.full = r.t; say('wand.full'); }
    if (r.popped === Infinity && !left.length) r.popped = r.t;
    // used, or left alone for `idle` s; never full: `none` s; no line on top of another
    const told = r.full < Infinity, since = r.t - Math.max(r.popped, told ? r.full : 0);
    if (r.popped < Infinity && !game.talk.length && (told ? r.t - r.full >= G.lines && (!crystalNow()?.full || since >= G.idle) : since >= G.none)) { r.phase = 'vials'; say('wand.dodge'); r.next = r.t + wandData().vial.ready; if (m) blowOut(m); }
  }
  vialStep(r, dt);
}

/** How black the hero's face is, 1 to 0 (the drawing). */
export const sootNow = (): number => { const r = run(); return r ? clamp((wandData().vial.soot - (r.t - r.soot)) / 0.25, 0, 1) : 0; };
/** Plain snapshot for window.__game.state().yard. */
export const wandInfo = () => { const r = run(); return r && { left: wandBubbles().length, phase: r.phase, thrown: r.thrown, vial: r.vial && { ...r.vial }, soot: sootNow() }; };
