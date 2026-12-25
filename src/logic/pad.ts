// The gamepad in a fight (BACKLOG 175, SPEC M6 15.), as pure steps over snapshots: ui/pad.ts reads the browser's Gamepad API
// once a frame and hands it over. The layout is data/pad.json: stick and cross walk (the stick pushed all the way runs, as
// does the cross tapped twice), the four face buttons are the fixed moves, and with RB, RT, LB or LT held the slots of the bar.
import { game, W } from './state';
import { arrowDown, inp, press, tap, type Action } from './input';
import { slotSkill } from './skillbar';
import { letGo, pointDir, selectAgain, unpoint, type Dir } from './swap';
import { CROSS } from './padSchema';

/** One reading: the left stick and which buttons are down. */
export interface PadNow { x: number; y: number; down: boolean[] }
export const REST: PadNow = { x: 0, y: 0, down: [] };

/** The buttons that went down since `was`. */
export const pressed = (was: PadNow, now: PadNow): number[] => now.down.flatMap((d, i) => (d && !was.down[i] ? [i] : []));
/** The way the cross or the stick points, the cross first; null: neither. */
export function dirOf(p: PadNow): Dir | null {
  for (const d of ['up', 'down', 'left', 'right'] as const) if (p.down[CROSS[d]]) return d;
  const ax = Math.abs(p.x), ay = Math.abs(p.y); if (Math.max(ax, ay) < W.D.pad.menu.flick) return null;
  return ax >= ay ? (p.x < 0 ? 'left' : 'right') : p.y < 0 ? 'up' : 'down';
}
/** Something on the pad is being used (a stick at rest drifts a little: that is not). */
export const touched = (p: PadNow): boolean => p.down.some(Boolean) || Math.hypot(p.x, p.y) > W.D.pad.dead;

/** The action each face button went down as: letting it go ends that one, whatever else is held by then. */
const as = new Map<number, Action>();
/** The direction that just picked a weapon: it does not walk the hero until let go. */
let spent = false;

/** The slots of the group whose button is held in the fight now, or null (BACKLOG 183b: they light up on the bar). */
export const heldSlots = { now: null as readonly number[] | null };
const groupOf = (p: PadNow): { hold: number; slots: number[] } | undefined => W.D.pad.groups.find((x) => p.down[x.hold]);

/** What face button `b` does now: the slot of the group whose button is held, else its fixed move; null: nothing. */
export function faceAction(p: PadNow, b: number): Action | null {
  const P = W.D.pad, g = groupOf(p);
  if (g) { const s = g.slots[P.faces.indexOf(b)]; return s === undefined ? null : slotSkill(s); }
  return (['atk', 'jump', 'roll', 'back'] as const).find((a) => P.buttons[a] === b) ?? null;
}

/** One frame of the fight: `play` false lets go of everything (a panel is up, or the pad is gone). `ms`: the clock of the double tap. */
export function padFight(was: PadNow, now: PadNow, play: boolean, ms: number): void {
  for (const [b, a] of as) if (!now.down[b] || !play) { inp.held[a] = false; as.delete(b); }
  for (const [s, b] of [[-1, CROSS.left], [1, CROSS.right]]) if (was.down[b] && !now.down[b] && tap.runDir === s) tap.runDir = 0; // let go of, whatever is up
  const d = dirOf(now); if (!d) spent = false;
  heldSlots.now = play ? groupOf(now)?.slots ?? null : null;
  if (!play) { inp.pad = null; unpoint('pad'); return; }
  if (!d) letGo('pad'); else if (d !== dirOf(was) && pointDir(d)) spent = true; // back in the middle: what it pointed at is picked (BACKLOG 235)
  for (const b of pressed(was, now)) {
    if (!W.D.pad.faces.includes(b)) continue;
    const a = faceAction(now, b); if (a && !selectAgain(a)) { as.set(b, a); inp.held[a] = true; press(a); }
  }
  walk(was, now, ms);
}

function walk(was: PadNow, now: PadNow, ms: number): void {
  const cx = (now.down[CROSS.right] ? 1 : 0) - (now.down[CROSS.left] ? 1 : 0), cy = (now.down[CROSS.down] ? 1 : 0) - (now.down[CROSS.up] ? 1 : 0);
  if (!spent) for (const s of [-1, 1] as const) {
    const b = s < 0 ? CROSS.left : CROSS.right;
    if (now.down[b] && !was.down[b]) arrowDown(s, ms);
  }
  if (spent) inp.pad = null;
  else if (cx || cy) inp.pad = { x: cx, y: cy, run: tap.runDir !== 0 && cx === tap.runDir };
  else inp.pad = stick(now.x, now.y);
}
/** The stick as the hero's axes: nothing within `dead`, a run past `run` when it points along the ground. */
function stick(x: number, y: number): typeof inp.pad {
  const m = Math.hypot(x, y), P = W.D.pad; if (m <= P.dead) return null;
  const k = m > 1 ? 1 / m : 1; return { x: x * k, y: y * k, run: m > P.run && Math.abs(x * k) > RUN_ALONG };
}
/** How much of a stick's push has to be along the ground to run (the touch joystick's, logic/input.ts). */
const RUN_ALONG = 0.55;

/** The hold of a direction in a menu: at once, again after `first` s, then every `next` s. */
export const nav = { dir: null as Dir | null, left: 0 };
/** The direction to move the focus this frame (`dt` real seconds), or null. */
export function navStep(p: PadNow, dt: number): Dir | null {
  const d = dirOf(p), M = W.D.pad.menu;
  if (d !== nav.dir) { nav.dir = d; nav.left = M.first; return d; }
  if (!d || (nav.left -= dt) > 0) return null;
  nav.left += M.next; return d;
}
/** A direction already held as a menu comes up, or as the pad is first seen: it waits `first` s like one just pushed. */
export function navRest(p: PadNow): void { nav.dir = dirOf(p); nav.left = W.D.pad.menu.first; }
/** The fight is being played: the pad walks and fights; a panel or a menu up: it moves the focus. */
export const fighting = (panel: boolean): boolean => game.mode === 'play' && !panel;
