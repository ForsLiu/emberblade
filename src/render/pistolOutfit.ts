// What 双枪客 wears (BACKLOG 209, docs/ART.md M8 落地·双枪客): a short scarlet cape to the waist that flies with every move, the
// hat pushed off and hanging on the back by its cord, bare star-white hair, leather trousers, spurs with a glint, a revolver in
// either hand, five coloured rounds in a row on the belt. And the ball of a 前滚翻. The hair, scarf, mark, lantern are 诺瓦's.
import { AMMO } from '../logic/data';
import { game } from '../logic/state';
import { ammoCol, kindsNow } from '../logic/ammo';
import { HAIR, LAMP_EDGE, LEATHER, MARK, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, type Ramp } from './figure';
import { g, px } from './gfx';
import { HIDE } from './gunnerOutfit';
import type { Pose } from './heroPose';

export const CAPE: Ramp = ['#e8707e', '#c8455a', '#7c2238'];
export const PISTOL_DRESS: Dress = { coat: [CAPE[2], LEATHER[1], LEATHER[1]], sleeve: HAIR, legs: [LEATHER[0], LEATHER[1], LEATHER[1]], trim: LEATHER[1] };
/** The hat's light edge is the brass's sand (24 colours a sprite). */
const PAL = { a: LAMP_EDGE, b: HIDE[1], c: HIDE[2], R: CAPE[0], r: CAPE[1], q: CAPE[2], B: LAMP_EDGE, H: HAIR[0], L: HAIR[1], D: HAIR[2], i: INK_LINE };

/** The hat on the back, seen half from the side, under the cape's edge. */
function hatBack(x: number, by: number, s: number): void {
  bitmap(x - 15 - s, -34 + by, [
    '.......aa..', '......abb..', '.......abb.', '.......abb.', '..aaa..abb.', '.abbbaiabb.', 'aabbbbiabb.', 'abbbbbiabb.', '.cbbbbiabb.', 'aabbbbiabb.', 'abbbbbiabb.', '.bbbbciabb.',
    '..ccc..abb.', '.......abb.', '......abbc.', '.....abbc..', '......cc...'], PAL); // a hat hung by its cord: the brim edge on, both ends curled, the crown out behind with its dent and a dark band (a disc read as a shield, playtest 209)
}
/** Flown up this far it is blown open (滞空射击, BACKLOG 242; `Pose.flare`). */
const OPEN = 2.5;
/** The cape thrown up by the air under him (BACKLOG 273: a half round over his head was a parachute): one piece of cloth still held at the collar, blown up and out behind him, wider to its hem; slow folds
 * run along it from the collar out, the hem waves and has two tears in it. */
function blown(x: number, y: number): void {
  const t = game.atime * 11, n = 13;
  for (let i = 0; i < n; i++) { // laid side by side with no gap from the lowest, straight out behind, to the highest beside his head
    const v = i / (n - 1), a = Math.PI + 0.12 + v * 1.02, l = 25 - 5 * v + 2.5 * Math.sin(t + v * 5) - (i === 4 || i === 9 ? 5 : 0), fold = Math.sin(v * 9 - 0.6), sag = 3 * Math.sin(t * 0.8 + v * 4);
    const c: Ramp = fold > 0.35 ? CAPE : fold > -0.4 ? [CAPE[1], CAPE[1], CAPE[2]] : [CAPE[2], CAPE[2], CAPE[2]], sx = x - 3 + v * 4, sy = y + 3 - v * 4, mx = sx + Math.cos(a) * l * 0.5, my = sy + Math.sin(a) * l * 0.5 + 2 + sag * 0.4;
    limb(sx, sy, mx, my, 2, 3, c); limb(mx, my, sx + Math.cos(a) * l, sy + Math.sin(a) * l + sag * 0.6, 3, 4, c);
  }
  px(x - 3, y, 7, 2, CAPE[0]); // the collar it hangs by
}
/** The cape behind: from the shoulders to the waist, in three folds, each a little later than the last; `f`: how it flies. */
export function cape(x: number, by: number, sway: number, f: { back: number; up: number }): void {
  x = Math.round(x); if (f.up >= OPEN) { hatBack(x, by - 2, 0); blown(x - 1, -29 + by); return; }
  const s = Math.max(-2, sway) * 0.8, up = Math.max(0, f.up);
  for (let i = 2; i >= 0; i--) {
    const ex = x - 6 - i * 2.6 - s * (0.5 + i * 0.3) - f.back * (5 + i * 2) - up * 3, ey = -16 - i + by - f.back * (3 + i * 1.5) - up * (7 + i * 2);
    limb(x - 2 - i, -28 + by, ex, ey, 5, 7, i === 1 ? CAPE : [CAPE[1], CAPE[2], CAPE[2]]);
  }
  hatBack(x, by - Math.round(up * 2), Math.round(f.back * 3 + s * 0.4));
}
/** Its collar and the fold over the near shoulder. */
export function capeFront(x: number, by: number): void { bitmap(Math.round(x) - 6, -30 + by, ['.RRRRRRrr..', 'RRrrrrrrrq.', 'Rrrrrrrrrqq', 'rrrrq..qrrq', 'rrqq....qq.', 'rq.........'], PAL); }
/** Spurs: one bright point behind either heel. */
export function spurs(p: Pose): void { if (!p.kneel) for (const [f, l] of [[2 + p.legA * 0.9, p.liftA ?? 0], [-3 + p.legB * 0.9, p.liftB ?? 0]]) { const x = Math.round(f) - 4, y = Math.round(-3 - l); px(x, y, 2, 1, LAMP_EDGE); px(x, y - 1, 1, 1, MARK); } }
/** The five rounds on the belt, up the panel's order; the kind loaded is lit (both, in 双弹舱). Drawn over the figure: light, no ink line. */
export function beltRounds(x: number, by: number): void {
  x = Math.round(x); const now = kindsNow(), a = g.globalAlpha;
  AMMO.forEach((id, i) => { const on = now.includes(id); g.globalAlpha = a * (on ? 1 : 0.6); px(x - 4 + i * 2, -16 + by, 1, 2, ammoCol(id)!); if (on) { px(x - 4 + i * 2, -17 + by, 1, 1, TIP); } });
  g.globalAlpha = a;
}

/** 前滚翻, about the middle of the ball: a corner of the cape flung out behind it, both guns tucked in. */
export function pistolBall(eye: string): void {
  bitmap(-19, -10, ['.....RRRRr......', '..RRRrrrrrr.....', 'RRrrrrrrrrrr....', '.rrrrrrrrrrr....', '..qrrrrrrrrr....', '....qqrrrrrr....', '......qqqrrr....'], PAL);
  bitmap(-9, -10, [
    '....RRRrr..........',
    '..RRrrrrHHWH.......',
    '.RRrrHHWHHLHHW.....',
    '.RrrrHLHHLHHLH.....',
    '.rrrHHLLHHLHLHW....',
    '.rrrHHLrsSeSH......',
    'RrrrrrrkrsSSS......',
    'RrrrrrkkkPPP.......',
    'rrrrrrrrmmPPPP.....',
    'rrrrrrrmMMmPPPP....',
    'qrrrrrrrmmPPPppGG..',
    'qrrrrrrPPPPpppGGG..',
    'qqrrrqPPPppppqkk...',
    '.qqqqPPPpppkkkkk...',
    '.qqqqPPppkkkkkk....',
    '..qqqPPPkkkkk......',
    '....pPPpkkk........',
    '......ppkk.........',
  ], { ...PAL, W: TIP, s: SKIN[1], S: SKIN[0], e: eye, k: LEATHER[1], P: HIDE[1], p: HIDE[2], m: MARK, M: TIP, G: '#8a8a9c', r: CAPE[1] });
  px(1, -4, 5, 2, SCARF[1]); px(1, -4, 3, 1, SCARF[0]);
}
