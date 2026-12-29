// What an 影舞者 wears (BACKLOG 287, docs/ART.md M10 落地·影舞者): the 刺客's close leathers in deep indigo, lined in 鸦羽紫; the two ends of the red scarf gone to indigo
// smoke that rises; a thin iron chain wound round the right forearm, its small hook hanging. His shadow lies long and black behind his feet, a line of dimmed
// star gold just inside its edge, a piece torn out at the shoulder; when he stands still it moves before he does.
import { game } from '../logic/state';
import type { Hero } from '../logic/types';
import { bitmap, type Ramp } from './figure';
import { IRON, LAMP_EDGE, SCARF, type Dress } from './heroBody';
import { bust } from './faceKit';
import { g, px } from './gfx';
import { knifeBall } from './knifeOutfit';
import { pose } from './swordCards';

export const RAVEN = '#b0679f';
const RAVEN_DK = '#6d3d66', MIST = '#343d6c', MIST_DK = '#1f2646';
/** The hero's own shadow (docs/ART.md 主角的影子): deep indigo, the gold line inside its edge. */
export const SHADE = '#232a4a', RIM = '#d8ab4a';
const NIGHT: Ramp = ['#535f96', '#343d6c', '#1f2646'];
export const RAVEN_DRESS: Dress = { coat: NIGHT, sleeve: NIGHT, legs: [NIGHT[1], NIGHT[2], NIGHT[2]], trim: RAVEN_DK };

/** Two short tails at the back of the belt, their lining out as they swing. */
export function ravenTails(x: number, by: number, sway: number): void {
  x = Math.round(x); for (let i = 0; i < 9; i++) { const s = Math.round(sway * i * 0.11 + i * 0.35); px(x - 6 - s, -15 + by + i, 4, 1, i > 6 ? RAVEN_DK : RAVEN); px(x - 7 - s, -15 + by + i, 2, 1, NIGHT[1]); if (i < 7) px(x - 3 - Math.round(s * 0.5), -15 + by + i, 3, 1, NIGHT[2]); }
}
/** Over the chest: the lapel turned out. */
export function ravenFront(x: number, by: number): void { x = Math.round(x); px(x + 2, -26 + by, 2, 5, RAVEN); px(x + 1, -27 + by, 3, 1, RAVEN); px(x + 4, -24 + by, 1, 6, RAVEN_DK); px(x - 5, -26 + by, 2, 6, RAVEN); px(x - 3, -27 + by, 1, 4, RAVEN_DK); }
/** The scarf's two tails: cloth as far as the shoulder blades, then smoke, thinning out and rising. As heroBody.ts scarfTail. */
export function smokeScarf(x: number, y: number, vx: number, vz: number, t: number, lying = false, over = false): void {
  const dir = over ? -1 : 1, pull = Math.min(1, Math.abs(vx) / 170), up = Math.max(-0.9, Math.min(1.2, -vz / 260));
  for (const [n, len, off, wide] of [[1, 9, 2, 2], [0, 14, 0, 3]] as const) {
    let sx = x, sy = y + off; const cloth = n ? 4 : 6;
    for (let i = 0; i < len; i++) {
      const k = i / len, gone = Math.max(0, i - cloth) / (len - cloth), a = lying ? -1.45 + Math.sin(i * 0.9 + n) * 0.25 : 0.95 * (1 - pull) - up * 0.8 + Math.sin(t * (4 + pull * 7) - i * 0.75 + n) * (0.22 + 0.25 * k) - (1 - pull) * k * 0.45 - gone * (1.9 - pull); // smoke goes up
      const step = 1.55 + pull * 0.55; sx -= Math.cos(a) * step * dir; sy += Math.sin(a) * step;
      if (i <= cloth) { px(sx, sy, 2, 1, SCARF[0]); px(sx, sy + 1, 2, wide - 1, n ? SCARF[2] : SCARF[1]); continue; }
      const puff = Math.sin(t * 5 - i * 1.3 + n * 2), w = Math.max(1, Math.round((1 - gone) * 3 + puff * 0.8)); if (gone > 0.6 && (i + Math.floor(t * 8)) % 2) continue;
      px(sx - w / 2, sy - w / 2, w + 1, w, gone < 0.35 && i % 2 ? SCARF[2] : gone < 0.7 ? MIST : MIST_DK);
    }
  }
}
/** The chain round the near forearm, from the shoulder (`ax`, `ay`) to the hand; its hook hangs off the wrist. */
export function armChain(ax: number, ay: number, hand: readonly [number, number], sway: number): void {
  const dx = hand[0] - ax, dy = hand[1] - ay; for (const [i, u] of [0.5, 0.68, 0.86].entries()) { const x = Math.round(ax + dx * u), y = Math.round(ay + dy * u); px(x - 1, y - 2, 2, 4, IRON[i % 2 ? 1 : 0]); px(x - 1, y + 1, 2, 1, IRON[2]); }
  const x = Math.round(ax + dx * 0.8 - sway * 0.3), y = Math.round(ay + dy * 0.8) + 3; px(x, y, 1, 3, IRON[1]); px(x, y + 3, 1, 2, IRON[0]); px(x + 1, y + 5, 2, 1, IRON[0]); px(x + 3, y + 3, 1, 2, LAMP_EDGE);
}
/** Tucked up: the 刺客's ball, a wisp of indigo smoke round it. */
export function ravenBall(): void { knifeBall(); for (let i = 0; i < 5; i++) { const a = 2.2 + i * 0.42, r = 11 + i; px(Math.cos(a) * r, Math.sin(a) * r, 4 - Math.floor(i / 2), 3 - Math.floor(i / 2), i % 2 ? MIST : MIST_DK); } px(-3, -9, 5, 2, RAVEN); }

/** The hero's outline laid flat, his head away from him: S the shade, R the gold just inside its upper edge, a the scarf; a hole at the mark; the shoulder torn off. */
export const FLAT_HERO: readonly string[] = [
  '..............SSSSSSS...........',
  '...RRRR......SSS................',
  '..SSSSSS..S.RRRRRRR.RRRRRRR.....',
  '.SSSSSSSSaaSSSSSSSSSSSSSSSSSSSS.',
  '.SSSSSSSSaaSS..SSSSSSS....SSSSS.',
  '.SSSSSSSS.SSSSSSSSSSSSRRRRRR....',
  '..SSSSSS....SSSSSSSSSSSSSSSSSSS.',
  '...SSSS......SSSS......SSSSSSSS.',
  '...............SSSSSS...........',
];
/** Under his feet: long, falling away behind him; at rest it stirs half a beat before he does. */
export function ravenShadow(h: Hero, x: number, y: number): void {
  const k = 1 - Math.min(0.6, h.z / 160), idle = h.state === 'idle', stir = idle ? Math.round(Math.sin(game.atime * 3 + 1.1) * 1.4) : 0, long = Math.round(34 * k), back = -h.face;
  for (let v = 0; v < 7; v++) { // the feet at him, then legs, body, the torn shoulder, the head
    const row = Math.abs(v - 3); for (let u = 0; u < long; u++) {
      const q = u / long, half = q < 0.35 ? 1.6 : q < 0.72 ? 3.2 : q < 0.78 ? 1.2 : 2.6 - Math.abs(q - 0.89) * 12; if (row > half) continue;
      if (v < 3 && q > 0.56 && q < 0.72 && (u + v * 2) % 5 < 4) continue; // the piece that is missing
      const edge = row > half - 1 && q > 0.2, X = x + back * u + (back < 0 ? -1 : 0) + Math.round(stir * q), Y = y - 3 + v + Math.round(-u * 0.06);
      g.globalAlpha = (edge ? 0.75 : 0.62) * (1 - q * 0.25); px(X, Y, 1, 1, edge ? (v < 3 ? RIM : '#8a6d36') : '#0d1020');
    }
  }
  g.globalAlpha = 1;
}

/** At rest he stands straight and still (docs/ART.md 动作卡：影舞者): only the shadow moves. */
export const RAVEN_IDLE = ['握10,-19 竖1.25 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18', '握10,-19 竖1.27 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18', '握10,-18 竖1.29 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-17', '握10,-19 竖1.27 倾0 沉1 扭0.2 腿4/-4 左竖2.0 左握-8,-18'].map((l) => pose(l));

/** The 对话头像: the indigo collar turned up, its lining out; a curl of smoke off the scarf. */
export function ravenBust(): void { bust(NIGHT); bitmap(2, 16, ['.ab', 'aab', 'aab', '.ab'], { a: NIGHT[0], b: RAVEN }); bitmap(19, 16, ['ba.', 'baa', 'baa', 'ba.'], { a: NIGHT[1], b: RAVEN }); }
export function ravenMist(): void { bitmap(0, 9, ['..m..', '.mM..', '.Mm..', 'mM...', '.Mm..', '..Mm.', '..MMm', '...MM'], { m: '#5a68a4', M: MIST }); }
