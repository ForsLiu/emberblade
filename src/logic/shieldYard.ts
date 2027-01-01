// 「戈德温的盾」 (BACKLOG 317, SPEC M11 6., docs/STORY.md 开场「戈德温的盾」): a new 骑士, once, after the opening lines: the guild's back yard with 戈德温, a 转靶 (struck, its sack comes
// round and strikes back) and two 草人 before the end of a wall on the right. Nothing is asked and nothing locks: the door on the right leads to 落星镇 at any time (the yard itself, the
// way out: logic/gunYard.ts). The sack held off, the 还礼 given back, a 草人 run into the wall: each makes him speak, each line once; after the last the hero's shield has its lantern.
// The sack keeps to an enemy's rules (it draws back first, it reaches as far as it looks) but takes no HP. Numbers: story.json `shieldYard`.
import { game, save, sfx, W } from './state';
import { STORY, type ShieldYard } from './story';
import { sayOnce } from './bubbles';
import { banner, burst, dust } from './fx';
import { clamp } from './util';
import { inp } from './input';
import { TXT } from './text';
import { plainPost, postDown, standUp, strawPost } from './dojo';
import { hitTarget } from './combat';
import { branchTally } from './stats';
import type { Mon } from './types';

/**
 * `swing`: s since the 转靶 was struck (-1: at rest), `side`: where the hero stood then (-1: left of it), `met`: the sack has been by him, `k`: how many times slower it goes; `turn`: the half turn still to go to show him the target, 1 to 0; `turns`: how often
 * it has come round. `held`, `gave`, `push`, `walls`: he has held it off, given it back, been told to push (s since, -1: not yet), run a 草人 into a wall; `from`: the counts as the yard began.
 * `lamp`: the lantern is on the shield.
 */
export interface ShieldRun { swing: number; side: number; met: boolean; k: number; turn: number; turns: number; held: boolean; gave: boolean; push: number; walls: boolean; done: boolean; lamp: boolean; lampAt: number; from: { held: number; gifts: number; walls: number }; /** where the hero was a step ago */ x: number; y: number }

export const shieldData = (): ShieldYard => STORY.shieldYard;
const run = (): ShieldRun | null => game.yard?.shield ?? null;
const godwin = (): Mon | undefined => W.ents.find((e) => e.prop?.who === 'godwin' && !e.remove);
export const quintain = (): Mon | undefined => W.ents.find((e) => !!e.post?.sack && !e.remove);
const straws = (): Mon[] => W.ents.filter((e) => !!e.post?.straw && !e.remove);
const heldNow = (): number => branchTally.perfects + branchTally.blocks;

/** Puts 戈德温, the 转靶, the wall and the 草人 in the yard; `make` builds a bare entity (combat.makeMon, passed in to keep imports one-way). */
export function setupShieldYard(make: (kind: 'prop' | 'post', x: number, y: number) => Mon): void {
  const Y = shieldData(), put = (kind: 'master' | 'wall', who: string, x: number, y: number, [w, h]: readonly number[]): Mon => {
    const e = make('prop', x, y); Object.assign(e, { w, h, face: -1, state: 'idle', inv: 0 });
    e.prop = { kind, who, flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 }; W.ents.push(e); return e;
  };
  const m = put('master', 'godwin', ...Y.godwin, Y.body); put('wall', '', Y.wall.x + Y.wall.w / 2, Y.wall.y, [Y.wall.w, Y.wall.h]);
  const q = plainPost(make('post', ...Y.post), 1, ...Y.post); q.post!.sack = true; Object.assign(q, { w: Y.size[0], h: Y.size[1] }); W.ents.push(q);
  Y.dummies.forEach(([x, y], i) => { const e = strawPost(make('post', x, y), i + 2, x, y, Y.dummy, Y.hp); e.post!.juggle = true; e.km = 1; W.ents.push(e); });
  game.yard = { post: null, shield: { swing: -1, side: -1, met: true, k: 1, turn: 0, turns: 0, held: false, gave: false, push: -1, walls: false, done: false, lamp: false, lampAt: -Infinity, from: { held: heldNow(), gifts: branchTally.gifts, walls: branchTally.walls }, x: Y.start[0], y: Y.start[1] } };
  save.flags.seen = save.flags.seen.filter((k) => !k.startsWith('shield.')); // started over from the pause menu: from the first word
  banner(TXT.bannerTrain); sayOnce('shield.start', m);
}

/** Where the sack is: `a` the beam's turn from rest (the target to the hero), in half turns; `out` how far it has swung out on its rope (0: it hangs). The blow and the drawing are both this. */
export function sackNow(): { a: number; out: number } {
  const r = run(), S = shieldData().sack; if (!r) return { a: 0, out: 0 }; if (r.swing < 0) return { a: -r.turn, out: 0 };
  const back = S.back * r.k, come = S.come * r.k, t = r.swing;
  if (t < back) return { a: -0.16 * Math.sin((t / back) * (Math.PI / 2)) - r.turn, out: 0 };
  if (t < come) { const q = (t - back) / (come - back); return { a: -0.16 + 1.16 * q * q - r.turn, out: q }; }
  const q = clamp((t - come) / S.rest, 0, 1); return { a: 1 + (1 - (1 - q) * (1 - q)), out: 1 - q };
}

/** The target comes round to side `s`. */
function toward(r: ShieldRun, s: number): void { if (s !== r.side) { r.side = s; r.turn = 1 - r.turn; } }
/** The 转靶 was struck just now: it sets off. One more blow of the same chain while it draws back or comes sets it off anew, so that three in a row get through before it is there. */
function strike(r: ShieldRun, q: Mon): void {
  const h = W.hero!, S = shieldData().sack, chain = h.mkey === 'atk2' || h.mkey === 'atk3';
  if (!r.gave && r.push >= 0) r.push = 0; // (the 草人 first: he is at it after all)
  if (r.swing >= 0 && !r.met && !chain) return;
  toward(r, h.x >= q.x ? 1 : -1); r.swing = 0; r.met = false; r.k = !r.held && r.turns >= S.try ? S.slow : 1;
}
/** One step of the beam: at `come` the sack is where the hero stood. */
function swing(r: ShieldRun, q: Mon, dt: number): void {
  const Y = shieldData(), S = Y.sack, h = W.hero!; r.turn = Math.max(0, r.turn - dt / S.back);
  if (r.swing < 0) { if (Math.abs(h.x - q.x) > 10) toward(r, h.x > q.x ? 1 : -1); return; } const was = r.swing; r.swing += dt;
  if (was < S.back * r.k && r.swing >= S.back * r.k) sfx('swing');
  if (!r.met && r.swing >= S.come * r.k) {
    r.met = true; r.turns++; const d = (h.x - q.x) * r.side;
    if (!h.dead && d >= 0 && d - h.w / 2 <= S.reach && Math.abs(h.y - q.y) <= S.deep && h.z < S.top && hitTarget({ team: 1, atk: 0, lv: 0, hit: Infinity }, h, { ...S.hit, fix: 0 }, q.x)) dust(h.x, h.y, 3);
  }
  if (r.swing >= S.come * r.k + S.rest) r.swing = -1;
}

/**
 * On foot, in the air or behind his shield: nobody goes through the wall; round its near end, and who walks straight on into it is led there. Nor through the 转靶, or a lunge of 普攻 would carry him past
 * it: rolled, jumped or walked round, where his feet take him by themselves.
 */
function solid(r: ShieldRun, dt: number): void {
  const h = W.hero!, on = (h.state === 'walk' || h.state === 'run') && !!inp.ax && !inp.ay, side = W.D.hero.depthWalk * dt, A = shieldData().wall, lo = A.x - h.w / 2, hi = A.x + A.w + h.w / 2, inside = (x: number, y: number): boolean => x > lo && x < hi && y < A.y;
  if (inside(h.x, h.y)) { if (inside(r.x, h.y) || r.y >= A.y) h.y = A.y; else { h.x = r.x <= lo ? lo : hi; if (on) h.y = Math.min(A.y, h.y + side); } }
  const q = quintain(), w = shieldData().wide;
  if (q && h.z <= 0 && h.mkey !== 'roll' && h.mkey !== 'back' && Math.abs(h.y - q.y) < 10 && Math.abs(h.x - q.x) < w) { const s = Math.sign(r.x - q.x) || -h.face; if (Math.abs(r.y - q.y) >= 10) h.y = q.y + Math.sign(r.y - q.y) * 10; else { h.x = q.x + s * w; if (on) h.y += h.y <= q.y ? -side : side; /* (up: the 草人 are that way) */ } }
  r.x = h.x; r.y = h.y;
}
/** Where the shield can push `m` to: as far as the wall lets it (logic/shieldman.ts). */
export const wallStop = (m: Mon, x: number): number => { const A = shieldData().wall, to = A.x - m.w / 2; return run() && m.y < A.y && m.x <= to + 0.01 ? Math.min(x, to) : x; };

/** What he was told is done: its words give way, so that the next come with what the hero does. */
const past = (...keys: string[]): void => { game.talk = game.talk.filter((b) => !keys.includes(b.key)); };

/** One step (flow.update calls it). */
export function updateShieldYard(dt: number): void {
  const r = run(), h = W.hero, m = godwin(), q = quintain(), Y = shieldData(); if (!r || !h || !m || !q) return;
  if (Math.abs(h.x - m.x) > 4) m.face = h.x > m.x ? 1 : -1;
  if (q.state === 'hurt' && q.st <= dt * 1.5) strike(r, q);
  swing(r, q, dt); solid(r, dt);
  if (!r.walls && branchTally.walls > r.from.walls) r.walls = true;
  for (const e of straws()) {
    const to = wallStop(e, e.x); if (to < e.x) { e.x = to; e.vx = 0; }
    if (!e.dead && e.state === 'hurt' && e.y < Y.wall.y && e.x >= Y.wall.x - e.w / 2 - 0.01) postDown(e, 0); // flat against it: down it slides
    if (e.dead && e.st >= Y.up) { standUp(e); dust(e.x, e.y, 6); }
  }
  if (!r.held && heldNow() > r.from.held) { r.held = true; if (!r.done) { past('shield.start'); sayOnce('shield.lit', m); } } // (after the last word there are no more)
  if (r.done) { const b = game.talk.find((t) => t.key.startsWith('shield.')); if (!r.lamp && (!b || (b.key === 'shield.reply' && b === game.talk[0]))) paint(r); return; } // as he says it
  if (!r.gave && branchTally.gifts > r.from.gifts) { r.gave = true; past('shield.start', 'shield.lit'); sayOnce('shield.back', m); if (!r.walls) { sayOnce('shield.push', m); r.push = 0; } }
  if (r.walls && r.push < 0) r.push = 0; // run into the wall before he was asked: nothing to ask for
  if (r.push >= 0) r.push += dt;
  if ((r.gave && r.walls) || r.push >= Y.idle || (!r.held && r.turns >= Y.sack.try * 2)) go(r, m);
}
function go(r: ShieldRun, m: Mon): void {
  r.done = true; past('shield.start', 'shield.lit', 'shield.push'); sayOnce('shield.go', m); if (W.hero) sayOnce('shield.reply', W.hero);
}
/** The lantern is on the shield. */
function paint(r: ShieldRun): void { const h = W.hero!; r.lamp = true; r.lampAt = game.atime; burst(h.x + h.face * 8, h.y, h.z + 18, 16, '#ffb347', 90, 0.6, 3); burst(h.x + h.face * 8, h.y, h.z + 18, 8, '#ffe2a0', 60, 0.5, 2); W.parts.push({ t: 'ringfx', x: h.x + h.face * 8, y: h.y, z: 18, r: 3, vr: 70, life: 0.4, max: 0.4, col: '#ffb347' }); sfx('lamp', { step: 0 }); }

/** The hero's shield has its lantern: always but in the yard, before he has painted it. */
export const lampOn = (): boolean => run()?.lamp ?? true;
/** s since it was painted (the drawing). */
export const lampFresh = (): number => { const r = run(); return r ? game.atime - r.lampAt : Infinity; };
/** Plain snapshot for window.__game.state().yard. */
export const shieldInfo = () => { const r = run(), q = quintain(); return r && { swing: r.swing, turns: r.turns, slow: r.k > 1, held: r.held, gave: r.gave, walls: r.walls, done: r.done, lamp: r.lamp, post: q ? { x: q.x, y: q.y } : null, straw: straws().map((e) => ({ x: e.x, y: e.y, hp: e.hp, down: !!e.dead })) }; };
