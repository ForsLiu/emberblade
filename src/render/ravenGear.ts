// What an 影舞者's own gear looks like at work (BACKLOG 300, docs/ART.md 套装和史诗的特效·刺客的; the rules: logic/ravenGear.ts, logic/shade.ts): 鸦羽's black feather beside a 背刺, a hook in each of a
// row and the half turn they are spun through; 影之牙's second stab, the same one in deep indigo. No random number is asked for.
import { game, W } from '../logic/state';
import { FANG_SEEN, fangsNow, plumesNow, PLUME_SEEN } from '../logic/ravenGear';
import { hookNow } from '../logic/shade';
import { clamp } from '../logic/util';
import { flush, rect } from './batch';
import { g, px } from './gfx';
import { RAVEN, RIM, SHADE } from './ravenOutfit';

const INK = '#0b0d18', FEATHER = '#1b1a2c', LIT = '#7f8ad0', EDGE = '#b89ad6', BLADE = '#3a4a8a', STAR = '#fff6d8';
/** One feather, its quill along +x, 17 px: broad vanes cut slantwise, black, a pale violet edge all round, or it is lost on the floor. */
const VANE: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 3], [9, 3], [10, 2], [11, 2], [12, 1]];
function feather(x: number, y: number, a: number, k: number): void {
  g.save(); g.globalAlpha = k; g.translate(Math.round(x), Math.round(y)); g.rotate(a);
  for (const [u, w] of VANE) { rect(EDGE, u - 8, -w - 1, 2, w * 2 + 2); rect(FEATHER, u - 7, -w, 1, w * 2); } rect(LIT, -11, 0, 16, 1); rect(FEATHER, -1, 3, 1, 3); flush(g); g.restore();
}
/** One stab of the shadow's: his own thrust in deep indigo, a long blade drawn out to a point, up through the body from his side; star gold along the one edge. `u`: how far out it is. */
function stab(x: number, y: number, face: number, l: number, u: number, k: number): void {
  g.save(); g.globalAlpha = k; g.translate(Math.round(x), Math.round(y)); g.scale(face, 1); g.rotate(-0.2); g.translate(-l * 0.65 * (1 - u), 0);
  for (let i = 0; i < l; i++) { const v = i / l, w = v < 0.3 ? 1 + v * 7 : 3.2 * (1 - v) / 0.7; rect(INK, i - l / 2, -w - 1, 1, w * 2 + 2); rect(BLADE, i - l / 2, -w, 1, w * 2); if (v > 0.12) rect(RIM, i - l / 2, w - 1, 1, 1); if (v > 0.3 && v < 0.85) rect(LIT, i - l / 2, -w * 0.5, 1, 1); }
  rect(STAR, l / 2 - 1, -1, 3, 1); flush(g); g.restore();
}
/** Over everybody: the feathers coming down, the shadow's stabs, those a hook has spun round. */
export function drawRavenGear(cam: number): void {
  const now = game.atime, h = W.hero; if (!h) return;
  for (const q of plumesNow()) { const u = clamp((now - q.at) / PLUME_SEEN, 0, 1); feather(q.x - cam + q.way * (14 + 10 * u) + Math.sin(u * 9) * 5, q.y - q.z + (q.z - 3) * u * u, Math.sin(u * 9 + 1) * 0.7 + 0.5, clamp((1 - u) * 4, 0, 1)); }
  for (const [i, q] of fangsNow().entries()) {
    if (!q.hit) continue; const m = q.m, t = now - q.at; stab(m.x - cam, m.y - m.z - Math.min(m.h * 0.42, 26) + ((i % 3) - 1) * 5 /* several in a heap are several */, q.face, Math.round(Math.min(m.w, 40) + 26), clamp(t / 0.05, 0.3, 1), clamp((FANG_SEEN - t) / 0.12, 0, 1));
  }
  const H = hookNow(h), Q = H?.row; if (!H || !Q || !H.m || !h.move?.hook) return; const u = clamp((h.mt - H.at) / h.move.hook.drag, 0, 1), since = H.gone === null ? 0 : (h.mt - H.gone) / 0.14; if (since >= 1) return;
  for (const { m } of Q.on) { // spun half round like a top: a ring of streaks about its middle
    if (m.dead || (H.self && m === H.m)) continue; const x = m.x - cam, y = m.y - m.z - m.h * 0.45, rx = m.w / 2 + 6, turn = u * Math.PI * 1.6; g.globalAlpha = 0.9 * (1 - since);
    for (const s of [0, Math.PI]) for (let i = 0; i < 9; i++) { const a = turn + s - i * 0.13; rect(i < 2 ? STAR : i < 5 ? RAVEN : SHADE, Math.round(x + Math.cos(a) * rx - 1), Math.round(y + Math.sin(a) * rx * 0.32 - 1), i < 3 ? 3 : 2, 2); } flush(g); g.globalAlpha = 1;
  }
}
/** A hook stuck in `m` on the way of the chain, pulled the way `dir`. */
export function hookIn(x: number, y: number, dir: number): void { for (const [o, a, b] of [[1, INK, INK], [0, '#e6ebf2', '#ffd36b']] as const) { px(x - 2 - o, y - 1 - o, 4 + 2 * o, 3 + 2 * o, a); px(x + (dir > 0 ? 1 : -3) - o, y + 1 - o, 2 + 2 * o, 5 + 2 * o, a); px(x + (dir > 0 ? -2 : 0) - o, y + 5 - o, 3 + 2 * o, 2 + 2 * o, b); } }
