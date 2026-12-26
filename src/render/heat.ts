// 重炮手's 过热 to look at (BACKLOG 207, docs/ART.md 热量条 and 重炮手): the colour of heat, one for the bar and the vents in the
// armour, and the bar on the HUD.
import { heatLook, heatNow } from '../logic/heat';
import { emberFrom, loadLeft } from '../logic/cannonGear';
import { branchData } from '../logic/branch';
import { game } from '../logic/state';
import { cx, S } from './screen';

const STONE = '#8a8a9c', STONE_DK = '#565668', NIGHT = '#232a4a', EDGE = '#0b0810', NOTCH = '#b08d57', LAMP = '#ff8a2a', IVORY = '#efe3c8';
/** Wood brown, lamp orange, near star gold. */
const RAMP = [[0, 0x6b, 0x4a, 0x2f], [0.6, 0xff, 0x8a, 0x2a], [1, 0xff, 0xc8, 0x58]] as const;
/** The colour of heat `k` (0 to 1), in tenths: a handful of shades. */
export function heatCol(k: number): string {
  k = Math.round(Math.max(0, Math.min(1, k)) * 10) / 10; const i = k < RAMP[1][0] ? 0 : 1, a = RAMP[i], b = RAMP[i + 1], u = (k - a[0]) / (b[0] - a[0]);
  return '#' + [1, 2, 3].map((j) => Math.round(a[j] + (b[j] - a[j]) * u).toString(16).padStart(2, '0')).join('');
}
/** The share of the bar where it gets close (its notch, the whistle). */
const near = (): number => { const H = branchData()?.core?.heat; return H ? H.warn / H.max : 1; };
/** The vents in the armour now: dark when cold, black while locked. */
export const ventCol = (): string => { const L = heatLook(); return L.red > 0 ? (Math.floor(game.atime * 10) % 2 ? '#fff6d8' : '#ffc858') : L.locked ? '#1b1b22' : L.k <= 0 ? '#46301f' : L.k >= near() && Math.floor(game.atime * 8) % 2 ? '#fff6d8' : heatCol(L.k); }; // close to full they pulse starlight white

/** The bar, 34 × 4 at (x, y): filling from wood brown to lamp orange, a dark gold line where it gets close; locked, stone grey going back cell by cell. */
export function drawHeatHud(x: number, y: number): { k: number; locked: boolean; red: boolean } | null {
  const n = heatNow(), H = branchData()?.core?.heat; if (!n || !H) return null;
  const k = n.v / n.max, locked = n.lock > 0, red = n.red > 0, w = 34, R = (a: number, b: number, c: number, d: number, col: string): void => { cx.fillStyle = col; cx.fillRect(a * S, b * S, c * S, d * S); };
  R(x - 0.7, y - 0.7, w + 1.4, 5.4, EDGE); R(x, y, w, 4, NIGHT);
  if (red) { const u = heatLook().red; // 烧红 (BACKLOG 221): the whole of it lamp orange, dull from the right as the time runs out, a fine flicker round its edge
    R(x, y, w, 4, '#6b2a14'); R(x, y, w * u, 4, LAMP); R(x, y, w * u, 1.4, '#ffc858'); for (let i = 0; i < 17; i++) { const f = Math.floor(game.atime * 18 + i * 7) % 5; if (f < 2) { R(x + i * 2, y - 0.7, 1.4, 0.7, '#ffc858'); R(x + 32.6 - i * 2, y + 4, 1.4, 0.7, '#ffc858'); } }
  } else if (locked) { const cells = Math.ceil(k * 12); for (let i = 0; i < cells; i++) { R(x + (i * w) / 12, y, w / 12 - 0.5, 4, STONE_DK); R(x + (i * w) / 12, y, w / 12 - 0.5, 1.4, STONE); } }
  else for (let i = 0; i < 17 && i / 17 < k; i++) { const u = Math.min(2, (k * 17 - i) * 2); R(x + i * 2, y, u, 4, heatCol(i / 16)); cx.globalAlpha *= 0.35; R(x + i * 2, y, u, 1.2, '#fff6d8'); cx.globalAlpha /= 0.35; }
  R(x + w * near() - 0.4, y - 0.7, 0.8, 5.4, NOTCH);
  const E = emberFrom(); if (E) R(x + (w * E) / n.max - 0.4, y - 0.7, 0.8, 5.4, IVORY); // 攻城营 3 件: from here on 加特林 burns (BACKLOG 229)
  const L = loadLeft(); if (L) { R(x - 0.7, y - 2.9, w + 1.4, 1.8, EDGE); R(x, y - 2.5, w * L, 1, '#fff6d8'); } // 闷雷 is loaded: how long yet
  return { k, locked, red };
}
