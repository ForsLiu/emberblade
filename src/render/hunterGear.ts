// What a 猎人's own gear looks like at work (BACKLOG 302, docs/ART.md 套装和史诗的特效·刺客的; the rules: logic/hunterGear.ts, logic/traps.ts): 灰林猎人's small traps, 8 px, springing open where the arrows came down; the bell
// at 诱饵's wrist, a trap spinning along the floor like a kicked can; 追星's three arrows, each with a thin tail of star gold; 罗网's net up on both sides and down over them. No random number is asked for.
import { game, W } from '../logic/state';
import { VW } from '../logic/consts';
import { has } from '../logic/afflict';
import { flyLift } from '../logic/fx';
import { clamp } from '../logic/util';
import { belled, netsNow, NET_SEEN, smallArmed, SMALL_SHUT, smallNow, starsNow, type Small } from '../logic/hunterGear';
import { trapsNow } from '../logic/traps';
import { flush, rect } from './batch';
import { g } from './gfx';
import { pot } from './hunterArts';
import { arrow, jaws } from './traps';

const INK = '#0b0d18', STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', MOSS = '#86a35c', STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#b98f4a', ROPE = '#cfd3d6', ROPE_DK = '#777d86', ROPE_LIT = '#a6abb0', LEAD = '#8a90a0';

/** A small one shut at (`x`, `y`); `u` of its time gone, 1: no more of it. */
function small(x: number, y: number, u: number): void { if (u >= 1) return; rect(INK, x - 3, y - 6, 6, 8); for (const s of [-1, 1]) { rect(STEEL, x + (s > 0 ? 1 : -2), y - 5, 1, 5); rect(STEEL_LT, x + (s > 0 ? 0 : -1), y - 4, 1, 1); } rect(MOSS, x - 2, y, 4, 1); }
/** … and on somebody's foot still: it goes with it, as a 捕兽夹 does (BACKLOG 309: trodden on from as far off as one, it lay beside whom it held). */
const bitten = (q: Small): boolean => !!q.bit?.held && !q.bit.m.dead && !q.bit.m.remove && has(q.bit.m, 'bind');
function held(cam: number): void { for (const q of smallNow()) if (bitten(q)) small(Math.round(q.bit!.m.x - cam) + (q.x < q.bit!.m.x ? -3 : 3), Math.round(q.bit!.m.y), 0); flush(g); }
/** On the floor, under everybody: a net that has come down; the small traps, lying open (going pale in turns in the last half second) or shut and gone. */
export function drawSmall(cam: number): void {
  nets(cam, true);
  const pale: (() => void)[] = [];
  for (const q of smallNow()) {
    const x = Math.round(q.x - cam), y = Math.round(q.y); if (x < -8 || x > VW + 8) continue;
    if (q.bit) { if (!q.bit.held) small(x, y, (q.t - q.bit.at) / SMALL_SHUT); continue; }
    const k = smallArmed(q) ? 1 : clamp(q.t / q.K.set, 0, 1), hop = Math.round(5 * Math.sin(k * Math.PI)), r = 1 + Math.round(3 * k), one = (): void => { rect(INK, x - r - 1, y - 3 - hop, 2 * r + 2, 5); rect(STEEL, x - r, y - 1 - hop, 2 * r, 1); for (let i = -r; i < r; i += 2) rect(STEEL_LT, x + i, y - 2 - hop, 1, 1); rect(MOSS, x - r, y - hop, 1, 1); rect(MOSS, x + r - 1, y - hop, 1, 1); rect(GOLD, x, y - 1 - hop, 1, 1); };
    if (q.K.time - q.t < 0.6 && Math.floor(q.t * 8) % 2) pale.push(one); else one();
  }
  flush(g); if (pale.length) { g.globalAlpha = 0.35; for (const f of pale) f(); flush(g); g.globalAlpha = 1; }
}
/** One kicked, on its way: turning over as it goes, a strip of dust after it. */
function kicked(cam: number): void {
  for (const q of trapsNow()) if (q.slide) {
    const L = q.slide, u = clamp(L.t / L.fly, 0, 1), d = q.dir, x = Math.round(q.x - cam), y = Math.round(q.y), spin = Math.floor(u * 9) % 3, hop = Math.round(3 * Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u));
    for (let i = 1; i < 7; i++) { const w = Math.max(1, Math.round((8 - i) * (1 - u))); rect(i % 2 ? '#6a5a62' : '#cfc8cc', x - d * (6 + i * 5) - 1, y - 1 + (i % 3), w, 1 + (i < 3 ? 1 : 0)); }
    if (q.S.blast) pot(q, x, y - hop, 1); else if (spin === 1) { const Y = y - 3 - hop; for (const [o, c] of [[1, INK], [0, STEEL]] as const) for (let i = -5; i <= 5; i++) rect(c, x + Math.round(i * 0.8 * d) - o, Y + i - o, 3 + 2 * o, 1 + 2 * o); for (let i = -4; i <= 4; i += 2) for (const s of [-1, 1]) rect(STEEL_LT, x + Math.round(i * 0.8 * d) + (s > 0 ? 3 : -1), Y + i, 1, 1); rect(GOLD, x, Y, 2, 1); } else jaws(x, y - hop, spin ? 0.5 : 1); // (aslant, on its edge, one time in three)
  } flush(g);
}
/** The bell at his wrist, a glint at each step. */
function bell(cam: number): void {
  const h = W.hero; if (!h || h.dead || !belled() || (h.state !== 'walk' && h.state !== 'run')) return; const u = (h.anim * 2.4) % 1, x = Math.round(h.x - cam - h.face * 7), y = Math.round(h.y - h.z - 17 + Math.sin(u * Math.PI * 2));
  rect(INK, x - 2, y - 2, 4, 5); rect(GOLD, x - 1, y - 1, 2, 2); rect(GOLD_DK, x - 1, y + 1, 2, 1); rect(INK, x - 1, y + 2, 1, 1); if (u < 0.28) { rect(STAR, x - 1, y - 1, 1, 1); for (const [p, q] of [[-4, -3], [3, -4], [4, 0]]) rect(GOLD, x + p, y + q, 1, 1); } flush(g);
}
/** 追星's arrows on their way, each the way it goes; the tail thins and dims. */
function stars(cam: number): void {
  for (const p of starsNow()) {
    const n = p.was.length; for (const o of [1, 0]) for (let i = n - 1; i > 0; i--) { const a = p.was[i], b = p.was[i - 1], w = i < 3 ? 2 : 1, m = Math.max(3, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3)) /* no gap for the ink to show in, however fast (BACKLOG 305c) */; for (let k = 0; k < m; k++) { const x = Math.round(a.x + ((b.x - a.x) * k) / m - cam), y = Math.round(a.y + ((b.y - a.y) * k) / m - p.z); if (o) { if (i < 6) rect(INK, x - 1, y - 1, w + 3, w + 2); } else rect(i < 4 ? STAR : i < 8 ? GOLD : GOLD_DK, x, y, 3, w); } } flush(g);
    g.save(); g.translate(Math.round(p.x - cam), Math.round(p.y - p.z)); g.rotate(p.dir); arrow(13); g.restore(); const x = Math.round(p.x - cam), y = Math.round(p.y - p.z); rect(GOLD, x - 1, y - 2, 3, 5); rect(GOLD, x - 2, y - 1, 5, 3); rect('#ffffff', x, y - 1, 1, 3); rect('#ffffff', x - 1, y, 3, 1); flush(g);
  }
}
/** How long a net is on its way up and over, s. */
const OVER = 0.16;
/** 罗网: the net up from either side and down flat on the floor, its lead weights round the hem; over each it has caught a sack of it drawn tight, till they are let go. */
function nets(cam: number, floor: boolean): void {
  for (const q of netsNow()) {
    const t = game.atime - q.at, u = clamp(t / OVER, 0, 1), a = clamp((NET_SEEN - t) / 0.2, 0, 1), x = q.x - cam;
    if (a > 0 && floor === u >= 1) {
      g.globalAlpha = 0.9 * a; const up = 46 * Math.sin(u * Math.PI), wide = q.r * (0.35 + 0.65 * u), at = (i: number, j: number): [number, number] => { const v = (i / 5) * wide, w = (j / 3) * q.ry * u, s = Math.sqrt(Math.max(0, 1 - (i / 5) ** 2)); return [Math.round(x + v), Math.round(q.y + w * s - up * (1 - Math.abs(Math.abs(i / 5) - 0.6)) - (u < 1 ? 0 : 1))]; };
      const line = (p: [number, number], r: [number, number], c: string): void => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(r[0] - p[0]), Math.abs(r[1] - p[1])) / 2)); for (let k = 0; k <= n; k++) rect(c, Math.round(p[0] + ((r[0] - p[0]) * k) / n), Math.round(p[1] + ((r[1] - p[1]) * k) / n), 2, 1); };
      for (let j = -3; j <= 3; j++) for (let i = -5; i < 5; i++) { line(at(i, j), at(i + 1, Math.max(-3, Math.min(3, j + ((i + j) % 2 ? 1 : -1)))), (i + j) % 2 ? ROPE : ROPE_DK); }
      for (let i = 0; i < 12; i++) { const w = (i / 12) * Math.PI * 2, X = Math.round(x + Math.cos(w) * wide), Y = Math.round(q.y + Math.sin(w) * q.ry * u - up * 0.4); rect(INK, X - 2, Y - 2, 5, 5); rect(LEAD, X - 1, Y - 1, 3, 3); rect(STEEL_LT, X - 1, Y - 1, 1, 1); } flush(g); g.globalAlpha = 1;
    }
    if (u < 1 || floor) continue; for (const m of q.on) {
      if (m.dead || m.remove || !has(m, 'bind')) continue; const h = (m.state === 'down' ? 14 : m.h) + 3, w = m.w / 2 + 5, X = m.x - cam, Y = m.y - m.z - flyLift(m) + 2, half = (v: number): number => w * (v > 0.85 ? 1 - (v - 0.85) * 3.4 : 0.92 + 0.12 * Math.sin(v * 9)), n = Math.ceil(h / 2);
      for (const o of [1, 0]) for (let k = 0; k <= n; k++) { const v = k / n, y = Math.round(Y - h * v), r = half(v); for (const s of [-1, 1]) { if (k % 3 === 0) rect(o ? INK : ROPE_DK, Math.round(X + s * r) - o, y - o, 2 + 2 * o, 1 + 2 * o); } for (const s of [-1, 1]) for (let z = 0; z < 3; z++) { const c = ((((k * 2 * s + z * 14) % 42) + 42) % 42) / 21 - 1; if (o === 0) rect(s > 0 ? ROPE_LIT : ROPE_DK, Math.round(X + c * r), y, 1, 2); } } // (a lattice of slanting threads)
      for (const s of [-1, 0, 1]) { const b = Math.round(X + s * w * 0.9), y = Math.round(Y); rect(INK, b - 2, y - 2, 5, 5); rect(LEAD, b - 1, y - 1, 3, 3); }
    }
  } flush(g); // (all the sacks at once: a fill a colour)
}
/** Over everybody. */
export function drawHunterGear(cam: number): void { nets(cam, false); held(cam); kicked(cam); bell(cam); stars(cam); }
