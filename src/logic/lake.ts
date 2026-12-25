// 镜湖 (BACKLOG 113, SPEC M4 9., docs/STORY.md 幕间《觉醒》): a walkable room with no monsters. On entering the hero
// learns 格挡 and 奥娜 says `lake.ona`. 奥娜 stands by the water and cannot be hurt (invincible: the white outline from
// status.statusOf); every move of the hero's that reaches her is a light taken in. While she holds light and none of hers
// is out, she raises her cane for `light.wind` s and sends one orb of light back along the floor (`light.speed`): it
// takes a fixed `light.dmg` of max HP (never below 1 HP: nobody falls here) and knocks back; the first time it hits,
// `lake.back`. The first 完美格挡 of an orb teaches this branch's 觉醒技 (skill card, first empty slot) and holds the
// slow-down until the 觉醒技 is pressed or `holdSlow` s of real time pass. The first press is the awakening: `show` s
// with no control (the light rising from the chest, "觉醒 · {name}", the hero's `lake.awake`), `awakened` saved; then a
// training post stands by the water, 奥娜 says `lake.shadow` and `lake.bye` and walking out on the right (past `exit`) goes back to 落星镇.
// Numbers in data/story.json `lake`.
import { isShut } from './classes';
import { ROOM } from './consts';
import { game, W, save, sfx, writeSave, hooks } from './state';
import { STORY, type Lake } from './story';
import { sayOnce } from './bubbles';
import { banner, burst, dust, shake } from './fx';
import { heroFixed } from './ways';
import { TXT } from './text';
import { newSkill } from './learn';
import { guardBlocks, guardHit, guardPerfect, guardTake, holdGuardSlow, endGuardSlow } from './guard';
import { guardInv, statusOf } from './status';
import { awakeKey, awakeNow } from './awake';
import { inp, press, releaseAll } from './input';
import { plainPost } from './dojo';
import { random } from './rng';
import { rnd } from './util';
import type { HitSpec, SkillKey } from './data';
import type { Hero, Mon } from './types';

/** The hero's star white-gold: the light is the hero's own (docs/ART.md 弹回来的光). */
const STAR = '#fff6d8';

/**
 * The 镜湖 in progress. `phase`: 'fight' (learning 格挡, no 觉醒技 yet), 'taught' (the 觉醒技 learned, not pressed),
 * 'show' (the awakening scene, no control), 'done' (awake: the post stands, the way out is open). `light`: lights she
 * holds; `wind`: seconds into her wind-up (−1: none); `since`: seconds since her last throw; `orb`: her light out on
 * the floor (`passed`: it went through an invincible hero); `show`: seconds into the scene; `key`: the 觉醒技 taught.
 */
export interface LakeRun {
  phase: 'fight' | 'taught' | 'show' | 'done'; light: number; wind: number; since: number;
  orb: { x: number; y: number; vx: number; vy: number; t: number; passed: boolean } | null;
  show: number; key: SkillKey | null; out: boolean;
  /** Held blocks (not 完美格挡) of her light before the 觉醒技 is learned: at `lake.early` she says `lake.early` (SPEC M5 1a). */
  blocks: number;
  /** Times her light landed with no block yet; s since the 觉醒技 was taught (BACKLOG 231). */
  missed: number; idle: number;
}

export const lakeData = (): Lake => STORY.lake;

/** 落星镇 shows the 镜湖 button (SPEC M4 9.): 玛格 is back and the hero is not awake yet. */
export const lakeShown = (): boolean => !!save.flags.rescued.mag && !save.flags.awakened && !!save.branch;
/** The button is not greyed: Lv `lake.lv` reached, and the class has got that far (SPEC M8 4.). */
export const lakeOpen = (): boolean => lakeShown() && !isShut(save.cls, 'lake') && save.lv >= lakeData().lv;

/** The 镜湖 entity 奥娜 (a story prop), or undefined. */
export const ona = (): Mon | undefined => W.ents.find((e) => e.prop?.kind === 'ona' && !e.remove);

/**
 * Builds the room: 奥娜 by the water (invincible all along), the banner, 格挡 learned (skill card), `lake.ona`.
 * `make` builds a bare entity of a kind.
 */
export function setupLake(make: (kind: 'prop' | 'post', x: number, y: number) => Mon): LakeRun {
  const L = lakeData(), [x, y] = L.ona, [w, h] = W.D.props.people.ona;
  const o = make('prop', x, y);
  Object.assign(o, { w, h, face: -1, state: 'idle', inv: Infinity });
  o.prop = { kind: 'ona', who: 'ona', flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 };
  W.ents.push(o);
  const run: LakeRun = { phase: 'fight', light: 0, wind: -1, since: L.light.every, orb: null, show: 0, key: null, out: false, blocks: 0, missed: 0, idle: 0 };
  game.lake = run;
  banner(TXT.bannerLake);
  newSkill('guard', 'lake');
  sayOnce('lake.ona', o);
  return run;
}

/** A move of the hero's reached 奥娜 (props.propHit): one light taken in per move; the cane takes the blow, nothing more. */
export function onaHit(e: Mon, cast: number): void {
  const r = game.lake, p = e.prop; if (!r || !p || p.casts.includes(cast) || r.phase === 'show') return;
  p.casts.push(cast); p.hits++; r.light++; p.t = 0; e.flash = 0.06;
  const h = W.hero; p.side = h && h.x < e.x ? -1 : 1;
  burst(e.x + p.side * 6, e.y, e.h * 0.9, 6, STAR, 80, 0.3, 2); sfx('hit');
}

/** The hero cannot act: the awakening scene (absorb.heroLocked reads it, and stats().maxLock counts it). */
export const lakeLocked = (): boolean => game.lake?.phase === 'show';

/** One step of the 镜湖 (flow.update): her wind-up and throw, the orb, the first 完美格挡, the scene, the way out. */
export function updateLake(dt: number, make: (kind: 'post', x: number, y: number) => Mon): void {
  const r = game.lake, h = W.hero, o = ona(); if (!r || !h || !o) return;
  const L = lakeData();
  o.face = h.x >= o.x ? 1 : -1;
  r.since += dt;
  if (r.phase === 'taught' && awakeNow()?.key === r.key) startShow(r, h);
  if (r.phase === 'taught' && r.key && r.idle < L.again && (r.idle += dt) >= L.again) newSkill(r.key, 'lake'); // the card once more
  if (r.phase === 'show') { showStep(r, dt, make); return; }
  // her wind-up: holding light, nothing of hers out, not too soon after the last one
  if (r.wind < 0 && r.light > 0 && !r.orb && r.since >= L.light.every) { r.wind = 0; o.state = 'wind'; o.st = 0; }
  if (r.wind >= 0) { r.wind += dt; if (r.wind >= L.light.wind) throwLight(r, o, h); }
  if (r.orb) orbStep(r, o, h, dt);
  if (r.phase === 'done' && h.x >= L.exit && !r.out) { r.out = true; endLake(); hooks.lakeDone(); return; }
  if (r.phase !== 'done') h.x = Math.min(h.x, L.exit - 1);
}

/** The orb leaves the cane's lens, aimed along the floor at where the hero stands. */
function throwLight(r: LakeRun, o: Mon, h: Hero): void {
  const L = lakeData().light, d = h.x >= o.x ? 1 : -1, x = o.x + d * L.from, dist = Math.max(20, Math.abs(h.x - x));
  r.orb = { x, y: o.y, vx: d * L.speed, vy: (h.y - o.y) / (dist / L.speed), t: 0, passed: false };
  r.wind = -1; r.light = 0; r.since = 0; o.state = 'idle'; o.st = 0;
  burst(x, o.y, o.h * 0.95, 8, STAR, 90, 0.3, 2); sfx('skill');
}

/** The orb flies; reaching the hero: a 完美格挡 catches it, invincibility lets it through, else it lands (a held guard in front takes less). */
function orbStep(r: LakeRun, o: Mon, h: Hero, dt: number): void {
  const b = r.orb!; b.t += dt; b.x += b.vx * dt; b.y = Math.max(ROOM.top, Math.min(ROOM.bot, b.y + b.vy * dt));
  if (b.x < 8 || b.x > ROOM.w - 8) { r.orb = null; return; }
  const L = lakeData().light;
  if (b.passed || h.dead || h.z > L.top || Math.abs(b.x - h.x) > L.half + h.w / 2 || Math.abs(b.y - h.y) > L.depth) return;
  const dir = Math.sign(b.vx) || 1;
  if (statusOf(h) === 'inv') {
    if (!guardInv(h)) { b.passed = true; return; }
    guardPerfect(h); r.orb = null;
    burst(h.x + h.face * 10, h.y, h.h * 0.6, 14, STAR, 140, 0.45, 2);
    if (r.phase === 'fight') teach(r);
    return;
  }
  const block = guardBlocks(h, b.x - dir * 40), full = h.maxHp * L.dmg;
  heroFixed(h, block ? guardTake(full) : full); h.flash = 0.1; r.orb = null; shake(2); sfx('hurt');
  burst(h.x, h.y, h.h * 0.5, 8, STAR, 100, 0.3, 2);
  if (block) { guardHit(h, { knock: L.knock } as HitSpec, dir); if (r.phase === 'fight') blocked(r, o); }
  else { Object.assign(h, { state: 'hurt', stun: L.stun, move: null, mkey: null, vx: dir * L.knock, vy: 0, st: 0 }); if (r.phase === 'fight' && !r.blocks && ++r.missed === lakeData().missed) newSkill('guard', 'lake'); } // how to, once more
  sayOnce('lake.back', o);
}

/** Held against it, not in time: a word at `early`; at `mercy` it counts as caught, or whoever cannot time it never gets on (BACKLOG 231). */
function blocked(r: LakeRun, o: Mon): void {
  const L = lakeData(); r.blocks++;
  if (r.blocks === L.early) sayOnce('lake.early', o);
  if (r.blocks === L.mercy) { sayOnce('lake.mercy', o); teach(r); }
}

/** The first 完美格挡 of her light: this branch's 觉醒技 is learned (card, first empty slot); the slow-down waits for it. */
function teach(r: LakeRun): void {
  const k = awakeKey(); if (!k) return;
  r.phase = 'taught'; r.key = k;
  newSkill(k, 'lake');
  holdGuardSlow(lakeData().holdSlow);
}

/** The 觉醒技 was pressed the first time: the scene starts, `awakened` is saved at once. */
function startShow(r: LakeRun, h: Hero): void {
  r.phase = 'show'; r.show = 0; r.orb = null; r.wind = -1; r.light = 0;
  endGuardSlow(); game.trialSlow = null; game.card = null;
  save.flags.awakened = true; writeSave();
  inp.buf = null; releaseAll();
  h.vx = 0; h.vy = 0;
  burst(h.x, h.y, h.h * 0.6, 30, STAR, 180, 0.8, 3); shake(5); sfx('clear');
  sayOnce('lake.awake', h);
}

/** The scene's step; at its end the post stands by the water, 奥娜 says `lake.bye`, the way out opens. */
function showStep(r: LakeRun, dt: number, make: (kind: 'post', x: number, y: number) => Mon): void {
  const h = W.hero!, L = lakeData();
  r.show += dt;
  if (random() < 0.6) W.parts.push({ t: 'ember', x: h.x + rnd(-4, 4), y: h.y, z: h.h * 0.6, vx: 0, vz: 160, life: 0.8, max: 0.8, size: 2, col: STAR });
  if (r.show < L.show) return;
  r.phase = 'done';
  const o = ona(), x = (o?.x ?? L.ona[0]) - L.post, y = o?.y ?? L.ona[1];
  W.ents.push(plainPost(make('post', x, y), 1, x, y)); dust(x, y, 12);
  if (o) { sayOnce('lake.shadow', o); sayOnce('lake.bye', o); } // the only word about the 影子碎片 (SPEC M6 4.)
  game.doorOpen = true;
}

/** The bots in the 镜湖 (SPEC M4 17.): strike 奥娜 once, step back, 格挡 when her light is within `near` px; press the 觉醒技; walk out. */
export function lakeBot(h: Hero): void {
  const r = game.lake, o = ona(); if (!r || !o) return;
  const { near, off, strike } = lakeData().bot;
  inp.held.atk = false; inp.ay = 0; inp.run = false;
  if (r.phase === 'show') { inp.ax = 0; return; }
  if (r.phase === 'done') { inp.held.guard = false; inp.ax = 1; return; }
  if (r.phase === 'taught') { inp.ax = 0; inp.held.guard = false; if (h.state === 'idle' && r.key) press(r.key); return; }
  const b = r.orb, free = ['idle', 'walk', 'run'].includes(h.state);
  inp.ay = Math.abs(h.y - o.y) > 3 ? Math.sign(o.y - h.y) : 0;
  if (b) {
    // her light is out: face it; hold 格挡 from `near` px until it is caught (or it landed)
    inp.ax = 0;
    const d = Math.abs(b.x - h.x);
    if (h.state === 'guard') { inp.held.guard = true; return; }
    if (free && d <= near && (h.cds.guard ?? 0) <= 0) { h.face = b.x >= h.x ? 1 : -1; inp.held.guard = true; press('guard'); }
    return;
  }
  inp.held.guard = false;
  if (r.wind >= 0 || r.light > 0) {
    // she is winding up: stand off `off` px
    const dx = h.x - o.x, want = o.x - off;
    inp.ax = Math.abs(h.x - want) > 6 ? Math.sign(want - h.x) : 0;
    if (!inp.ax && free) h.face = dx < 0 ? 1 : -1;
    return;
  }
  // walk up and strike her once
  const want = o.x - strike;
  if (Math.abs(h.x - want) > 6) { inp.ax = Math.sign(want - h.x); return; }
  inp.ax = 0; if (free) { h.face = 1; press('atk'); }
}

/** Leaving the 镜湖 (the way out, a new run, the title, 落星镇). */
export function endLake(): void { game.lake = null; }

/** Plain snapshot for window.__game.state().lake. */
export function lakeInfo() {
  const r = game.lake, o = ona(); if (!r) return null;
  return { phase: r.phase, light: r.light, wind: r.wind, orb: r.orb ? { x: r.orb.x, y: r.orb.y, vx: r.orb.vx } : null, show: r.show, key: r.key,
    ona: o ? { x: o.x, y: o.y, face: o.face } : null, exit: lakeData().exit };
}
