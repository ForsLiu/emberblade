// 「独眼凯的活儿」 (BACKLOG 283, SPEC M10 6., docs/STORY.md 开场「独眼凯的活儿」): a new 刺客, once, after the opening lines: the guild's back yard with two
// 草人 and 独眼凯, the hero's purse on a hook at the back of his coat. Nothing is asked and nothing locks: the door on the right leads to 落星镇 at any time (the
// yard itself, the way out: logic/gunYard.ts). 飞刀 thrown, drawn out by 拧刀, the purse taken from behind him: each makes him speak, each line once. He turns to
// the hero half a beat late; too often, or left alone, he looks at the sky with his back turned. The purse is the yard's: no gold. Numbers: story.json `knifeYard`.
import { game, save, sfx, W } from './state';
import { STORY, type KnifeYard } from './story';
import { sayOnce } from './bubbles';
import { banner, burst, dust } from './fx';
import { TXT } from './text';
import { standUp, strawPost } from './dojo';
import { beltNow, stuckIn } from './knives';
import { branchTally } from './stats';
import type { Mon } from './types';

/**
 * `throw`: till 飞刀 have been drawn out; `wait`: a moment after that; `show`: his back turned, the purse shown; `purse`: he keeps turning to the hero; `sky`: he has
 * given up; `done`: it is taken. `t`: s in the phase; `pulled`: the count of those drawn out as it began; `late`: s the hero has been behind him; `turns`: how often he
 * has turned; `far`: s since the hero was last near; `fly`: s since the purse left the hook (-1: it hangs there).
 */
export interface KnifeRun { phase: 'throw' | 'wait' | 'show' | 'purse' | 'sky' | 'done'; t: number; pulled: number; late: number; turns: number; far: number; fly: number; /** 草人 knocked apart with none thrown: he has said the first line again (BACKLOG 293) */ again: boolean; /** where the hero was a step ago */ x: number; y: number }

export const knifeData = (): KnifeYard => STORY.knifeYard;
const run = (): KnifeRun | null => game.yard?.knife ?? null;
export const strawMen = (): Mon[] => W.ents.filter((e) => !!e.post?.straw && !e.remove);
const kai = (): Mon | undefined => W.ents.find((e) => e.prop?.who === 'kai' && !e.remove);

/** Puts 独眼凯 and the 草人 in the yard; `make` builds a bare entity (combat.makeMon, passed in to keep imports one-way). */
export function setupKnifeYard(make: (kind: 'prop' | 'post', x: number, y: number) => Mon): void {
  const Y = knifeData(), k = make('prop', ...Y.kai);
  Object.assign(k, { w: Y.body[0], h: Y.body[1], face: -1, state: 'idle', inv: 0 });
  k.prop = { kind: 'master', who: 'kai', flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 }; W.ents.push(k);
  Y.dummies.forEach(([x, y], i) => W.ents.push(strawPost(make('post', x, y), i + 1, x, y, Y.dummy, Y.hp)));
  game.yard = { post: null, knife: { phase: 'throw', t: 0, pulled: branchTally.pulled, late: 0, turns: 0, far: 0, fly: -1, again: false, x: Y.start[0], y: Y.start[1] } };
  save.flags.seen = save.flags.seen.filter((q) => !q.startsWith('knife.')); // started over from the pause menu: from the first word
  banner(TXT.bannerTrain); sayOnce('knife.start', k);
}

/** Which side of `m` the hero is on: 0 too close to say. */
const sideOf = (m: Mon): number => { const d = W.hero!.x - m.x; return Math.abs(d) <= knifeData().side ? 0 : Math.sign(d); };
/** Half a beat after the hero has gone round him he turns; true as he does. */
function turns(r: KnifeRun, m: Mon, dt: number): boolean {
  const s = sideOf(m); if (!s || s === m.face) { r.late = 0; return false; }
  r.late += dt; if (r.late < knifeData().lag) return false;
  r.late = 0; m.face = s; return true;
}
/** The hero is at the purse: walked, rolled or come down there. */
function atPurse(m: Mon): boolean {
  const P = knifeData().purse, h = W.hero!;
  return Math.abs(h.x - (m.x - m.face * P.back)) <= P.reach && Math.abs(h.y - m.y) <= P.row && h.z <= P.top;
}

/** On foot nobody walks through him, along the room or in depth: rolled past, jumped over or round him. (The way from the start to the door is clear of him.) */
function solid(r: KnifeRun, m: Mon): void {
  const h = W.hero!, [w, d] = knifeData().wide, inside = (x: number, y: number): boolean => Math.abs(x - m.x) < w && Math.abs(y - m.y) < d;
  if (r.phase !== 'done' && h.z <= 0 && h.state !== 'move' && inside(h.x, h.y) && !inside(r.x, r.y)) { if (Math.abs(r.x - m.x) >= w) h.x = m.x + Math.sign(r.x - m.x) * w; else h.y = m.y + Math.sign(r.y - m.y) * d; }
  r.x = h.x; r.y = h.y;
}

/** One step (flow.update calls it). */
export function updateKnifeYard(dt: number): void {
  const r = run(), h = W.hero, m = kai(), Y = knifeData(); if (!r || !h || !m) return;
  solid(r, m); r.t += dt; const to = (phase: KnifeRun['phase']): void => { r.phase = phase; r.t = 0; };
  for (const e of strawMen()) if (e.dead && e.st >= Y.up) { standUp(e); dust(e.x, e.y, 6); }
  if ((r.phase === 'show' || r.phase === 'sky') && atPurse(m)) { take(r, m); return; }
  if (r.phase === 'show') { if (r.t >= Y.show) { m.face = -m.face; r.late = r.far = 0; to('purse'); } return; }
  if (r.phase === 'sky') return;
  const turned = turns(r, m, dt);
  if (r.phase === 'throw') {
    if (branchTally.pulled > r.pulled) to('wait');
    else if (beltNow()?.left === 0 || strawMen().some((e) => stuckIn(e) >= Y.stuck)) sayOnce('knife.pull', m);
    else if (!r.again && !game.talk.length && strawMen().some((e) => e.dead) && beltNow()?.left === beltNow()?.n) { r.again = true; save.flags.seen = save.flags.seen.filter((q) => q !== 'knife.start'); sayOnce('knife.start', m); }
  } else if (r.phase === 'wait') {
    // what he told the hero to do is done: whatever of it is still up gives way, so that the words come with the back that shows it
    if (r.t >= Y.wait) { game.talk = game.talk.filter((b) => b.key !== 'knife.start' && b.key !== 'knife.pull'); m.face = -(sideOf(m) || m.face); sayOnce('knife.purse', m); to('show'); }
  } else if (r.phase === 'purse') {
    if (atPurse(m)) { take(r, m); return; }
    if (turned) r.turns++;
    r.far = Math.abs(h.x - m.x) <= Y.near ? 0 : r.far + dt;
    if (r.turns >= Y.turns || r.far >= Y.idle) { m.face = -(sideOf(m) || m.face); to('sky'); }
  } else if (r.fly >= 0 && r.fly < Y.purse.fly) { r.fly += dt; if (r.fly >= Y.purse.fly) { sfx('coin'); burst(h.x, h.y, h.z + 18, 4, '#c9a24a', 50, 0.25, 1); } }
}
/** Off the hook, back to the hero's belt. */
function take(r: KnifeRun, m: Mon): void {
  r.phase = 'done'; r.t = 0; r.fly = 0; sfx('pick');
  sayOnce('knife.good', m); sayOnce('knife.go', m); if (W.hero) sayOnce('knife.reply', W.hero);
}

/** The purse on its way back, 0 to 1 (the drawing); null: on its hook, or on the hero's belt. */
export const purseFly = (): number | null => { const r = run(), T = knifeData().purse.fly; return r && r.fly >= 0 && r.fly < T ? r.fly / T : null; };
/** Plain snapshot for window.__game.state().yard. */
export const knifeInfo = () => { const r = run(), m = kai(); return r && { phase: r.phase, turns: r.turns, fly: r.fly, kai: m ? { x: m.x, y: m.y, face: m.face } : null, straw: strawMen().map((e) => ({ x: e.x, y: e.y, hp: e.hp, stuck: stuckIn(e), down: !!e.dead })) }; };
