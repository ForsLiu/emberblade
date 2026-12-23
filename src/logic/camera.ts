// Camera nudges (SPEC M5 1d, docs/ART.md 界面·镜头): when a boss starts the wind-up of its signature move (`sig`) with
// more than half of it off the view, the camera moves over (data/view.json `camIn` s) so the whole boss shows, keeping
// the hero at least `camEdge` px inside the view (the hero wins when both do not fit); after the wind-up it goes back
// (`camOut` s). When 玛格 is let go on the 刑台 (SPEC M5.5 1c, QUESTIONS Q145) 玛格 wins on every screen: over `camFreeIn` s
// the view moves just enough for her and the 刑台's post (`camPad` px either side) to show, the hero off it for a moment
// if both do not fit; it follows her where she walks until `camFree` s after the release, then comes back over
// `camFreeOut` s. Nothing here locks the controls. The nudge is a world-px offset `cam.shift` added to where the camera
// follows the hero (logic/flow.ts, which skips its easing while 玛格 is looked at) and to the centre of a cropped portrait
// view (render/scene.ts); `cam.viewW` is the view's width in logical px (render/screen.ts sets it).
import { ROOM, VW } from './consts';
import { game, W } from './state';
import { bossOf } from './rooms';
import { choiceSpan } from './choice';
import { clamp } from './util';
import type { Mon } from './types';

/**
 * `shift` px now, `goal` px it heads for, `span` px it set out to cover over `dur` s; `sig` the wind-up being watched;
 * `free` s left looking at 玛格 (`freeE`, let go by the post at `freeX`), then `back` s left coming back from her.
 */
export const cam = { viewW: VW, shift: 0, goal: 0, span: 0, dur: 1, sig: null as null | { e: Mon; mv: string; on: boolean }, free: 0, freeX: 0, freeE: null as Mon | null, back: 0, enter: null as Mon | null };

/** Resets the nudge (a new room or run). */
export function resetCam(): void { Object.assign(cam, { shift: 0, goal: 0, span: 0, dur: 1, sig: null, free: 0, freeX: 0, freeE: null, back: 0, enter: null }); }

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

/** The left edge (world x) of what is drawn now: the camera's view, or the portrait crop of it (render/scene.ts followView aims at baseLeft() + shift). */
export function shownLeft(): number {
  return cam.viewW >= VW ? game.camX : game.camX + clamp(Math.round(baseLeft() + cam.shift - game.camX), 0, VW - cam.viewW);
}

/** Heads for `goal` px over `dur` s: the speed is set when a phase starts (moving over, going back) or the goal changes side. */
function head(goal: number, dur: number): void {
  if (dur !== cam.dur || Math.sign(goal) !== Math.sign(cam.goal)) { cam.dur = dur; cam.span = Math.max(1, Math.abs(goal - cam.shift)); }
  cam.goal = goal;
}

/** The boss winding up its signature move now, or null. */
export function sigWind(): Mon | null {
  const e = game.boss;
  return e && !e.dead && e.state === 'wind' && bossOf(e).attacks[e.mv]?.sig ? e : null;
}

/** 玛格 (`e`) is let go on the 刑台 by its post at x (logic/props.ts freeCaptive): look over at her. */
export function lookAtFree(x: number, e: Mon | null = null): void { cam.free = W.D.view.camFree; cam.freeX = x; cam.freeE = e; cam.back = 0; }

/** Boss `e` comes in (logic/flow.ts): while its big words are up a portrait view leans over to it (BACKLOG 183b). */
export function lookAtEnter(e: Mon): void { cam.enter = e; }

/** The camera is looking at 玛格 let go, or coming back from her (logic/flow.ts draws the view right where the nudge is, no easing). */
export const lookingFree = (): boolean => cam.free > 0 || cam.back > 0;

/** How far (px) to move the view [vl, vl + vw] so [l, r] is wholly inside, the least move; the hero is not kept (Q145). */
export function spanShift(l: number, r: number, vl: number, vw: number): number {
  if (r - l > vw) return (l + r) / 2 - (vl + vw / 2);
  return r > vl + vw ? r - (vl + vw) : l < vl ? l - vl : 0;
}

/** The boss coming in is still announced, in a portrait view ("首领来袭"; its rage's words are not this). */
function entering(): boolean {
  const e = cam.enter; if (!e) return false;
  if (e.dead || e !== game.boss || !game.banner?.boss || cam.viewW >= VW) { cam.enter = null; return false; }
  return true;
}

/** One step of game time: picks where the nudge heads and moves `cam.shift` toward it. */
export function camStep(dt: number): void {
  const V = W.D.view, h = W.hero; if (!h) return;
  const vl = baseLeft(), vw = cam.viewW, e = sigWind();
  if (e && (!cam.sig || cam.sig.e !== e || cam.sig.mv !== e.mv)) cam.sig = { e, mv: e.mv, on: halfOut(e.x - e.w / 2, e.x + e.w / 2, vl, vw) };
  if (!e) cam.sig = null;
  if (cam.free > 0) {
    cam.free -= dt; if (cam.free <= 0) cam.back = V.camFreeOut;
    const m = cam.freeE && W.ents.includes(cam.freeE) ? cam.freeE.x : cam.freeX;
    head(Math.round(spanShift(Math.min(m, cam.freeX) - V.camPad, Math.max(m, cam.freeX) + V.camPad, vl, vw)), V.camFreeIn);
  } else if (cam.back > 0) { cam.back -= dt; head(0, V.camFreeOut); }
  else if (e && cam.sig?.on) head(Math.round(aimShift(h.x, e.x - e.w / 2 - V.camPad, e.x + e.w / 2 + V.camPad, vl, vw, V.camEdge)), V.camIn);
  else if (entering()) { const b = cam.enter!; head(Math.round(aimShift(h.x, b.x - b.w / 2 - V.camPad, b.x + b.w / 2 + V.camPad, vl, vw, V.camEdge)), V.camIn); }
  else {
    const s = choiceSpan(); // 天洞 (BACKLOG 166b): all three spots in the view, until the hero moves
    if (s) head(Math.round(spanShift(s[0] - V.camPad, s[1] + V.camPad, vl, vw)), V.camIn); else head(0, V.camOut);
  }
  const d = cam.goal - cam.shift;
  let step = cam.span / cam.dur * dt;
  // looking at 玛格: there `camFreeIn` s after the release whatever the hero does meanwhile (turning round moves the view he is followed by 48 px)
  if (cam.free > 0) step = Math.max(step, Math.abs(d) * dt / Math.max(dt, V.camFreeIn - (V.camFree - cam.free)));
  cam.shift = Math.abs(d) <= step ? cam.goal : cam.shift + Math.sign(d) * step;
  // all three spots of 天洞 have been in the view once (a landscape camera eases after the nudge): they are not looked at again
  const s = choiceSpan(), l = shownLeft(); if (s && cam.shift === cam.goal && s[0] >= l && s[1] <= l + vw) game.choice!.seen = true;
}
