// Camera nudges (SPEC M5 1d, docs/ART.md 界面·镜头): when a boss starts the wind-up of its signature move (`sig`) with
// more than half of it off the view, the camera moves over (data/view.json `camIn` s) so the whole boss shows, keeping
// the hero at least `camEdge` px inside the view (the hero wins when both do not fit); after the wind-up it goes back
// (`camOut` s). When 玛格 is let go on the 刑台 it looks over at her for `camFree` s. Nothing here locks the controls.
// The nudge is a world-px offset `cam.shift` added to where the camera follows the hero (logic/flow.ts) and to the centre
// of a cropped portrait view (render/scene.ts); `cam.viewW` is the view's width in logical px (render/screen.ts sets it).
import { ROOM, VW } from './consts';
import { game, W } from './state';
import { bossOf } from './rooms';
import { clamp } from './util';
import type { Mon } from './types';

/** `shift` px now, `goal` px it heads for, `span` px it set out to cover over `dur` s; `sig` the wind-up being watched; `free` s left looking at x `freeX`. */
export const cam = { viewW: VW, shift: 0, goal: 0, span: 0, dur: 1, sig: null as null | { e: Mon; mv: string; on: boolean }, free: 0, freeX: 0 };

/** Resets the nudge (a new room or run). */
export function resetCam(): void { Object.assign(cam, { shift: 0, goal: 0, span: 0, dur: 1, sig: null, free: 0, freeX: 0 }); }

/** More than half of [l, r] lies outside the view [vl, vl + vw]. */
export function halfOut(l: number, r: number, vl: number, vw: number): boolean {
  const w = Math.max(1, r - l), inside = Math.max(0, Math.min(r, vl + vw) - Math.max(l, vl));
  return inside < w / 2;
}

/**
 * How far (px, + to the right) to move the view [vl, vl + vw] so [l, r] is wholly inside, with the hero at `heroX` kept
 * at least `edge` px from both sides of the moved view; when both cannot be had, only as far as the hero allows.
 */
export function aimShift(heroX: number, l: number, r: number, vl: number, vw: number, edge: number): number {
  const want = r > vl + vw ? r - (vl + vw) : l < vl ? l - vl : 0;
  const lo = heroX + edge - (vl + vw), hi = heroX - edge - vl;
  return lo > hi ? (lo + hi) / 2 : clamp(want, lo, hi);
}

/** Where the landscape camera's left edge aims when it follows the hero (a little ahead of where the hero faces), before the room's ends. */
export const followAim = (h: { x: number; face: number }): number => h.x - VW * 0.45 + h.face * 24;

/** The left edge (world x) of the view when it just follows the hero: the landscape camera's aim, or a portrait crop centred on the hero. */
export function baseLeft(): number {
  const h = W.hero; if (!h) return game.camX;
  const camAim = clamp(followAim(h), 0, ROOM.w - VW);
  return cam.viewW >= VW ? camAim : clamp(h.x - cam.viewW / 2, 0, ROOM.w - cam.viewW);
}

/** Heads for `goal` px over `dur` s: the speed is set when a phase starts (moving over, going back) or the goal changes side. */
function head(goal: number, dur: number): void {
  if (dur !== cam.dur || Math.sign(goal) !== Math.sign(cam.goal)) { cam.dur = dur; cam.span = Math.max(1, Math.abs(goal - cam.shift)); }
  cam.goal = goal;
}

/** The boss winding up its signature move now, or null. */
function sigWind(): Mon | null {
  const e = game.boss;
  return e && !e.dead && e.state === 'wind' && bossOf(e).attacks[e.mv]?.sig ? e : null;
}

/** 玛格 is let go on the 刑台 at x (logic/props.ts freeCaptive): look over at her. */
export function lookAtFree(x: number): void { cam.free = W.D.view.camFree; cam.freeX = x; }

/** One step of game time: picks where the nudge heads and moves `cam.shift` toward it. */
export function camStep(dt: number): void {
  const V = W.D.view, h = W.hero; if (!h) return;
  const vl = baseLeft(), vw = cam.viewW, e = sigWind();
  if (e && (!cam.sig || cam.sig.e !== e || cam.sig.mv !== e.mv)) cam.sig = { e, mv: e.mv, on: halfOut(e.x - e.w / 2, e.x + e.w / 2, vl, vw) };
  if (!e) cam.sig = null;
  if (cam.free > 0) { cam.free -= dt; head(Math.round(aimShift(h.x, cam.freeX - V.camPad, cam.freeX + V.camPad, vl, vw, V.camEdge)), V.camIn); }
  else if (e && cam.sig?.on) head(Math.round(aimShift(h.x, e.x - e.w / 2 - V.camPad, e.x + e.w / 2 + V.camPad, vl, vw, V.camEdge)), V.camIn);
  else head(0, V.camOut);
  const step = cam.span / cam.dur * dt, d = cam.goal - cam.shift;
  cam.shift = Math.abs(d) <= step ? cam.goal : cam.shift + Math.sign(d) * step;
}
