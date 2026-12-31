// What an 影舞者 wears (BACKLOG 287, docs/ART.md M10 落地·影舞者): the 刺客's close leathers in deep indigo, lined in 鸦羽紫; the two ends of the red scarf gone to indigo
// smoke that rises; a thin iron chain wound round the right forearm, its small hook hanging. His shadow lies long and black behind his feet, a line of dimmed
// star gold just inside its edge, a piece torn out at the shoulder; when he stands still it moves before he does.
import { game } from '../logic/state';
import type { Hero } from '../logic/types';
import { bitmap, INK_LINE, type Ramp } from './figure';
import { IRON, SCARF, scarfTail, type Dress } from './heroBody';
import { bust } from './faceKit';
import { g, px } from './gfx';
import { knifeBall } from './knifeOutfit';
import { pose } from './swordCards';

export const RAVEN = '#b0679f';
const MIST = '#343d6c';
/** The hero's own shadow (docs/ART.md 主角的影子): deep indigo, the gold line inside its edge. */
export const SHADE = '#232a4a', RIM = '#d8ab4a';
const NIGHT: Ramp = ['#535f96', '#343d6c', '#1f2646'];
export const RAVEN_DRESS: Dress = { coat: NIGHT, sleeve: NIGHT, legs: [NIGHT[1], NIGHT[2], NIGHT[2]], trim: NIGHT[2] };

/** Two short tails at the back of the belt, their lining out as they swing. */
export function ravenTails(x: number, by: number, sway: number): void {
  x = Math.round(x); for (let i = 0; i < 9; i++) { const s = Math.round(sway * i * 0.11 + i * 0.35); px(x - 6 - s, -15 + by + i, 4, 1, i > 7 ? NIGHT[1] : RAVEN); px(x - 7 - s, -15 + by + i, 2, 1, NIGHT[1]); if (i < 7) px(x - 3 - Math.round(s * 0.5), -15 + by + i, 3, 1, NIGHT[2]); }
}
/** Over the chest: the lapel turned out. */
export function ravenFront(x: number, by: number): void { x = Math.round(x); px(x + 2, -26 + by, 2, 5, RAVEN); px(x + 1, -27 + by, 3, 1, RAVEN); px(x + 4, -24 + by, 1, 6, NIGHT[1]); px(x - 5, -26 + by, 2, 6, RAVEN); px(x - 3, -27 + by, 1, 4, NIGHT[1]); }
/** The scarf's two tails: cloth as far as the shoulder blades, then smoke, thinning out and rising. As heroBody.ts scarfTail. */
export function smokeScarf(x: number, y: number, vx: number, vz: number, t: number, lying = false, over = false): void {
  if (whole.on) { scarfTail(x, y, vx, vz, t, lying, over); return; }
  const dir = over ? -1 : 1, pull = Math.min(1, Math.abs(vx) / 170), up = Math.max(-0.9, Math.min(1.2, -vz / 260));
  for (const [n, len, off, wide] of [[1, 9, 2, 2], [0, 14, 0, 3]] as const) {
    let sx = x, sy = y + off; const cloth = n ? 4 : 6;
    for (let i = 0; i < len; i++) {
      const k = i / len, gone = Math.max(0, i - cloth) / (len - cloth), a = lying ? -1.45 + Math.sin(i * 0.9 + n) * 0.25 : 0.95 * (1 - pull) - up * 0.8 + Math.sin(t * (4 + pull * 7) - i * 0.75 + n) * (0.22 + 0.25 * k) - (1 - pull) * k * 0.45;
      const b = gone > 0 ? a + (-1.25 + pull * 1.05 + Math.sin(t * 3 - i * 0.7 + n * 2) * 0.45 - a) * Math.min(1, gone * 3) : a, step = (1.55 + pull * 0.55) * (gone > 0 ? 1.25 : 1); /* smoke goes up */ sx -= Math.cos(b) * step * dir; sy += Math.sin(b) * step;
      if (i <= cloth) { px(sx, sy, 2, 1, SCARF[0]); px(sx, sy + 1, 2, wide - 1, n ? SCARF[2] : SCARF[1]); continue; }
      const puff = Math.sin(t * 5 - i * 1.3 + n * 2), w = Math.max(1, Math.round((1 - gone) * 3 + puff * 0.8)); if (i % 3 === 0 || (gone > 0.6 && (i + Math.floor(t * 8)) % 2)) continue; // in puffs, gaps between
      px(sx - w / 2, sy - w / 2, w + 1, w, gone < 0.25 ? SCARF[2] : gone < 0.8 ? NIGHT[0] : MIST);
    }
  }
}
/** His shadow has the scarf whole and red (docs/ART.md 主角的影子), no smoke: in outline its puffs were a string of gold dashes (BACKLOG 305). */
export const whole = { on: false };
/** The chain round the near forearm, from the shoulder (`ax`, `ay`) to the hand: dark iron, one lit px a turn, or the arm is a third blade; a loop of it hangs from the elbow back to the wrist, and off the wrist the hook, larger than life. */
export function armChain(ax: number, ay: number, hand: readonly [number, number], sway: number): void {
  const dx = hand[0] - ax, dy = hand[1] - ay, X = Math.round(ax + dx * 0.72 - sway * 0.3), Y = Math.round(ay + dy * 0.72) + 2;
  for (const u of [0.42, 0.62, 0.82]) { const x = Math.round(ax + dx * u), y = Math.round(ay + dy * u); px(x - 2, y - 2, 4, 3, INK_LINE); px(x - 1, y - 1, 2, 1, IRON[2]); px(x - 1, y - 2, 1, 1, IRON[0]); }
  px(X - 1, Y, 3, 8, INK_LINE); px(X - 6, Y + 5, 8, 8, INK_LINE); for (let i = 0; i < 3; i++) px(X + (i % 2), Y + i * 2, 1, 2, i % 2 ? IRON[2] : IRON[1]); // link by link; then the hook, its point back at him
  px(X - 1, Y + 6, 2, 4, IRON[0]); px(X - 4, Y + 10, 4, 2, IRON[0]); px(X - 5, Y + 7, 2, 4, IRON[1]); px(X - 5, Y + 6, 1, 2, IRON[0]); // two px thick, or at 1x it is no hook (BACKLOG 305d)
}
/** Tucked up: the 刺客's ball, a wisp of indigo smoke round it. */
export function ravenBall(blade?: () => void): void {
  knifeBall(blade); for (let i = 0; i < 9; i++) { const a = 1.9 + i * 0.36, r = 10 + i * 0.35, w = 6 - Math.floor(i / 2); /* one trail, close about him: loose puffs each had a white line round them in his 无敌 (BACKLOG 305d) */ px(Math.cos(a) * r - w / 2, Math.sin(a) * r - w / 2, w, Math.max(1, w - 1), i < 2 ? SCARF[2] : i % 2 ? NIGHT[0] : MIST); }
  px(-4, -9, 7, 3, RAVEN); px(-3, -9, 5, 1, '#d79ac8'); for (let i = 0; i < 4; i++) px(4 + (i % 2), -4 + i * 2, 2, 2, i % 2 ? IRON[2] : IRON[0]); // the lining out, the chain round the arm that holds his knees
}

/** The hero's outline laid flat, his head at the left: S the shade, R and r the gold just inside its edge (r: the lower one), a the scarf; a hole at the mark; one shoulder and arm torn off. */
export const FLAT_HERO: readonly string[] = [
  '....................................',
  '.................................RR.',
  '....RRR.....................RRRRRSSR',
  '..RRSSSRR......R........RRRRSSSSSrrr',
  '.RSSSSSSSaaR.........RRRSSSSSrrrr...',
  '.RSSSSSSSaaSR..R.....RSSrrrrr.......',
  '.RSSSSSSSaaSSSR...RRRSSR............',
  '.RSSSSSSSaaSSSSSSSSSSSSSRRRRR.......',
  '.rSSSSSSSr.aSSSSSSrrrrrrSSSSSRRRR...',
  '..rrSSSrr..raSSSSR......rrrrSSSSSRRR',
  '....rrr......rrrSSRRR.......rrrrrSSr',
  '................rrrSSR...........rr.',
  '...................rrr..............',
];
/** Pixels of one kind side by side in a row of it: one stroke each, not one a pixel (BACKLOG 293): `u0` to `u1` in row `v`. */
export const FLAT_RUNS: readonly { c: string; v: number; u0: number; u1: number }[] = FLAT_HERO.flatMap((r, v) => [...r.matchAll(/([^.])\1*/g)].map((m) => ({ c: m[1], v, u0: m.index, u1: m.index + m[0].length - 1 })));
/** How flat it lies under his own feet. */
const FLAT = 1;
const LONG = FLAT_HERO[0].length, MID = Math.floor(FLAT_HERO.length / 2);
/** Under his feet: his outline, long, falling away behind him, the gold all round it, fainter on the lower edge; at rest it stirs half a beat before he does. */
export function ravenShadow(h: Hero, x: number, y: number): void {
  const k = 1 - Math.min(0.6, h.z / 160), stir = h.state === 'idle' ? Math.sin(game.atime * 3 + 1.1) * 1.6 : 0, back = -h.face;
  const at = (u: number): number => Math.round(x + back * (u * k + 3) + (back < 0 ? -1 : 0) + (stir * u) / LONG);
  for (const { c, v, u0, u1 } of FLAT_RUNS) { const a = at(LONG - 1 - u0), b = at(LONG - 1 - u1); const gold = c === 'R'; /* (one line, as the 影印's: BACKLOG 308) */ g.globalAlpha = gold ? 0.8 : 1; px(Math.min(a, b), y + (v - MID) * FLAT, Math.abs(a - b) + 1, 1, gold ? RIM : c === 'a' ? SCARF[2] : '#2c3660'); }
  g.globalAlpha = 1;
}

/** At rest he stands straight and still (docs/ART.md 动作卡：影舞者): only the shadow moves. */
export const RAVEN_IDLE = ['握10,-19 竖1.25 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18', '握10,-19 竖1.27 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18', '握10,-18 竖1.29 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-17', '握10,-19 竖1.27 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18'].map((l) => pose(l));

/** The 对话头像: the indigo collar turned up, its lining out; a curl of smoke off the scarf. */
export function ravenBust(): void { bust(NIGHT); bitmap(2, 16, ['.ab', 'aab', 'aab', '.ab'], { a: NIGHT[0], b: RAVEN }); bitmap(19, 16, ['ba.', 'baa', 'baa', 'ba.'], { a: NIGHT[1], b: RAVEN }); }
export function ravenMist(): void { bitmap(0, 9, ['..m..', '.mM..', '.Mm..', 'mM...', '.Mm..', '..Mm.', '..MMm', '...MM'], { m: '#5a68a4', M: MIST }); }
