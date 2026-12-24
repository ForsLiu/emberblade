// 影子碎片 (BACKLOG 163, SPEC M6 4., docs/STORY.md 影子碎片, docs/ART.md 物件·影子孩子): in one room of each dungeon from 旧矿坑 to
// 观星台 (dungeons.json `shade`), once its monsters are down, a small child of shadow grows out of the corner far from the
// door and copies the hero, half a beat late (`delay` s). A skill cast within `near` px, facing it, that it has not seen
// yet this time is one it learns; after `need` of them it runs into the hero's shadow: a shard, kept in `flags.shards` by
// the boss id of the dungeon. It waits in its puddle until the corner is on screen, then stays `life` s; each skill learned leaves at least `refill` s; then it sinks back into
// the corner, and is there again next time. Nothing hits it, it blocks nobody, locks nothing and there is no hint.
// Numbers in data/props.json `shade`.
import { game, save, sfx, W, writeSave } from './state';
import { dungeon } from './rooms';
import { cam, shownLeft } from './camera';
import { aside } from './rng';
import { burst } from './fx';
import { inp, press } from './input';
import { barSkills } from './skillbar';
import { skillSpec } from './branch';
import { mpCost } from './blood';
import { castable } from './possess';
import type { SkillKey } from './data';
import type { Hero, Mon } from './types';

/** The hero's star white: the light it learns by is the hero's own. */
const STAR = '#fff6d8';

/**
 * `t` seconds since the room was cleared, `up` since the corner first came on screen (−1: not yet; it rises then), `left` until it leaves; `seen` the skills cast at it, `due` when it finishes copying each
 * one not learned yet, `learned` so far (the dots on its chest); `phase` 'watch', 'run' (into the hero's shadow, from
 * `from`) or 'sink' (back into the corner), `pt` seconds into the phase; `past` the hero as they were, the last `delay` s.
 */
export interface KidRun {
  t: number; up: number; left: number; seen: SkillKey[]; due: number[]; learned: number;
  phase: 'watch' | 'run' | 'sink'; pt: number; from: [number, number]; past: { t: number; h: Hero }[];
}

/** The shadow child in the room, or undefined. */
export const kidNow = (): Mon | undefined => W.ents.find((e) => e.prop?.kind === 'shade' && !e.remove);
/** This room has a shadow child still to be found: not in 百星井, the 修炼场 or 天洞, not once its shard is held. */
const kidHere = (): boolean => !game.well && !game.dojo && !game.train && !game.yard && !game.lake && !game.gate
  && dungeon().shade?.room === game.room && !save.flags.shards.includes(dungeon().boss);

/** The room was just cleared (logic/flow.ts): the child comes out. `make` builds a bare prop; it takes nothing from the game's random stream, so a fixed seed still replays the run. */
export function spawnKid(make: (x: number, y: number) => Mon): void {
  if (!kidHere() || kidNow()) return;
  const S = W.D.props.shade, [x, y] = S.at, e = aside(() => make(x, y));
  Object.assign(e, { w: S.body[0], h: S.body[1], face: 1, state: 'idle', inv: 0 });
  e.prop = { kind: 'shade', who: '', flag: '', line: '', hits: 0, casts: [], side: -1, t: 0, kid: { t: 0, up: -1, left: S.life, seen: [], due: [], learned: 0, phase: 'watch', pt: 0, from: [x, y], past: [] } };
  W.ents.push(e);
}

/** The hero just used skill `k` (logic/hero.ts): seen if it is a new one, near enough and the hero faces the child. */
export function kidSees(h: Hero, k: SkillKey): void {
  const e = kidNow(), r = e?.prop?.kid, S = W.D.props.shade;
  if (!e || !r || r.phase !== 'watch' || r.seen.length >= S.need || r.seen.includes(k)) return;
  const dx = e.x - h.x; if (Math.abs(dx) > S.near || dx * h.face < 0) return;
  r.seen.push(k); r.due.push(r.t + S.delay + S.act);
}

/** Its whole body is in the view as drawn (the portrait crop too). */
const onScreen = (e: Mon): boolean => { const l = shownLeft(); return e.x - e.w / 2 >= l && e.x + e.w / 2 <= l + cam.viewW; };

const phase = (r: KidRun, p: KidRun['phase']): void => { r.phase = p; r.pt = 0; };

/** One step of the child (logic/props.ts updateProp). */
export function kidStep(e: Mon, dt: number): void {
  const r = e.prop?.kid, h = W.hero, S = W.D.props.shade; if (!r || !h) return;
  r.t += dt; r.pt += dt;
  r.past.push({ t: r.t, h: { ...h } });
  while (r.past.length > 1 && r.past[1].t <= r.t - S.delay) r.past.shift();
  if (r.phase === 'sink') { if (r.pt >= S.sink) e.remove = true; return; }
  if (r.phase === 'run') {
    const k = Math.min(1, r.pt / S.run);
    e.z = 0; e.x = r.from[0] + (h.x - r.from[0]) * k; e.y = r.from[1] + (h.y - r.from[1]) * k; e.face = h.x >= r.from[0] ? 1 : -1;
    if (k >= 1) { takeShard(); burst(h.x, h.y, 2, 14, STAR, 90, 0.5, 2); e.remove = true; }
    return;
  }
  e.face = h.x >= e.x ? 1 : -1; e.z = r.past[0].h.z / 2;
  if (h.dead) { phase(r, 'sink'); return; }
  // most fights end out of sight of the corner (playtest 163): its seconds only run once it has been on screen
  if (r.up < 0 && (onScreen(e) || r.seen.length)) r.up = 0;
  if (r.up >= 0) { r.up += dt; r.left = Math.max(0, r.left - dt); }
  while (r.due.length && r.due[0] <= r.t) {
    r.due.shift(); r.learned++; r.left = Math.max(r.left, S.refill);
    burst(e.x, e.y, e.h * 0.5, 5, STAR, 50, 0.35, 1); sfx('kid');
  }
  if (r.learned >= S.need) { phase(r, 'run'); r.from = [e.x, e.y]; } else if (r.left <= 0 && !r.due.length) phase(r, 'sink'); // one it is copying is finished first
}

/** The shard is the hero's: saved at once. */
function takeShard(): void {
  const id = dungeon().boss; if (save.flags.shards.includes(id)) return;
  save.flags.shards.push(id); sfx('star'); writeSave();
}
/** The hero leaves the room (logic/flow.ts enterRoom): a child that has seen all its skills and is on its way still counts. */
export function kidLeft(): void { const r = kidNow()?.prop?.kid; if (r && r.seen.length >= W.D.props.shade.need) takeShard(); }

/** The bots with `shade` on (tests; `__game.auto(true, { shade: true })`): stand in front of the child and cast skills it has not seen. True while there is something to do. `jump`: the fast bot steps over at once. */
export function kidBot(h: Hero, jump: boolean): boolean {
  const e = kidNow(), r = e?.prop?.kid, S = W.D.props.shade; if (!e || !r || r.phase === 'sink') return false;
  inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false;
  if (r.seen.length >= S.need || !['idle', 'walk', 'run'].includes(h.state)) return true;
  const dx = e.x - h.x, stand = S.near * 0.6;
  if (Math.abs(dx) > stand + 10) { if (jump) h.x = e.x + stand; else { inp.ax = Math.sign(dx); inp.run = true; } return true; }
  if (dx * h.face < 0) { inp.ax = Math.sign(dx); return true; }
  const k = barSkills().find((q) => !r.seen.includes(q) && !skillSpec(q)?.panel && (h.cds[q] ?? 0) <= 0 && h.mp >= mpCost(q) && castable(q));
  if (k) press(k);
  return true;
}

/** `state().shade`: the child in the room (null when none). */
export function kidInfo(): { x: number; y: number; phase: string; left: number; learned: number; seen: string[] } | null {
  const e = kidNow(), r = e?.prop?.kid; return e && r ? { x: e.x, y: e.y, phase: r.phase, left: r.left, learned: r.learned, seen: [...r.seen] } : null;
}
