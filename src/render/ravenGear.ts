// What an 影舞者's own gear looks like at work (BACKLOG 300, docs/ART.md 套装和史诗的特效·刺客的; the rules: logic/ravenGear.ts, logic/shade.ts): 鸦羽's black feather beside a 背刺, a hook in each of a
// row and the half turn they are spun through; 影之牙's second stab, the same one in deep indigo. No random number is asked for.
import { game, W } from '../logic/state';
import { FANG_SEEN, fangsNow, plumesNow, PLUME_SEEN } from '../logic/ravenGear';
import { hookNow } from '../logic/shade';
import { clamp } from '../logic/util';
import { g, px } from './gfx';
import { RAVEN, RIM, SHADE } from './ravenOutfit';

const INK = '#0b0d18', FEATHER = '#1b1a2c', LIT = '#5a63a8', STAR = '#fff6d8';
/** One feather, its quill along +x, 13 px: broad vanes cut slantwise, a violet sheen along the quill. */
const VANE: readonly (readonly [number, number])[] = [[1, 1], [2, 2], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 2], [9, 2], [10, 1], [11, 1]];
function feather(x: number, y: number, a: number, k: number): void {
  g.save(); g.globalAlpha = k; g.translate(Math.round(x), Math.round(y)); g.rotate(a);
  for (const [u, w] of VANE) px(u - 7, -w - 1, 1, w * 2 + 1, RAVEN); for (const [u, w] of VANE) px(u - 7, -w, 1, w * 2 - 1, FEATHER); px(-8, 0, 13, 1, LIT); px(-2, 1, 4, 1, RAVEN); px(-1, -2, 1, 1, RAVEN); g.restore();
}
/** Over everybody: the feathers coming down, the shadow's stabs, those a hook has spun round. */
export function drawRavenGear(cam: number): void {
  const now = game.atime, h = W.hero; if (!h) return;
  for (const q of plumesNow()) { const u = clamp((now - q.at) / PLUME_SEEN, 0, 1); feather(q.x - cam + q.way * (6 + 10 * u) + Math.sin(u * 9) * 5, q.y - q.z + (q.z - 3) * u * u, Math.sin(u * 9 + 1) * 0.7 + 0.5, clamp((1 - u) * 4, 0, 1)); }
  for (const [i, q] of fangsNow().entries()) {
    if (!q.hit) continue; const m = q.m, t = now - q.at, a = clamp(1 - t / FANG_SEEN, 0, 1), f = q.face, z = m.z + Math.min(m.h * 0.6, 34), w = m.w * 0.5, n = Math.round((w + 20) * clamp(t / 0.05, 0.4, 1)), X = m.x - cam - f * 8, Y = m.y - z + ((i % 3) - 1) * 6 /* several in a heap are several */, l = (dx: number, len: number, hh: number, c: string): void => px(f > 0 ? X + dx : X - dx - len, Y - hh / 2, len, hh, c);
    g.globalAlpha = 0.35 + 0.65 * a; for (const [u, hh] of [[0, 5], [0.45, 4], [0.75, 2]] as const) { const d = Math.round(n * u); px(f > 0 ? X + d : X - n, Y - hh, n - d, hh, SHADE); } px(f > 0 ? X : X - n, Y, n, 1, RIM); l(n, 3, 2, RIM); px(f > 0 ? X + 2 : X - n + 6, Y - 2, n - 8, 1, LIT); g.globalAlpha = 1; // in at the back, out in front: a flat blade of shadow drawn out to a point, the thin gold along its edge
  }
  const H = hookNow(h), Q = H?.row; if (!H || !Q || !H.m || !h.move?.hook) return; const u = clamp((h.mt - H.at) / h.move.hook.drag, 0, 1), since = H.gone === null ? 0 : (h.mt - H.gone) / 0.14; if (since >= 1) return;
  for (const { m } of Q.on) { // spun half round like a top: a ring of streaks about its middle
    if (m.dead || (H.self && m === H.m)) continue; const x = m.x - cam, y = m.y - m.z - m.h * 0.45, rx = m.w / 2 + 6, turn = u * Math.PI * 1.6; g.globalAlpha = 0.9 * (1 - since);
    for (const s of [0, Math.PI]) for (let i = 0; i < 9; i++) { const a = turn + s - i * 0.13; px(x + Math.cos(a) * rx - 1, y + Math.sin(a) * rx * 0.32 - 1, i < 3 ? 3 : 2, 2, i < 2 ? STAR : i < 5 ? RAVEN : SHADE); } g.globalAlpha = 1;
  }
}
/** A hook stuck in `m` on the way of the chain, pulled the way `dir`. */
export function hookIn(x: number, y: number, dir: number): void { for (const [o, a, b] of [[1, INK, INK], [0, '#e6ebf2', '#ffd36b']] as const) { px(x - 2 - o, y - 1 - o, 4 + 2 * o, 3 + 2 * o, a); px(x + (dir > 0 ? 1 : -3) - o, y + 1 - o, 2 + 2 * o, 5 + 2 * o, a); px(x + (dir > 0 ? -2 : 0) - o, y + 5 - o, 3 + 2 * o, 2 + 2 * o, b); } }
