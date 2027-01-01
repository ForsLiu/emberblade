// 雷鸣's bolt (BACKLOG 134, docs/ART.md 套装和史诗的特效): the moment 拔刀术's charge fills, an ivory `#efe3c8` bolt drops
// straight from the top of the screen onto the nearest enemy's head, lit for 3 frames (no flicker, so it is never taken
// for a boss's weak spot blinking), and a ring of fine arcs in the same colour cracks out on the floor. It lands on an
// enemy, so it is not the hero's white-gold. Drawn from logic/thunderFlaw.ts thunderFlawNow() (where the hit landed).
import { thunderFlawNow } from '../logic/thunderFlaw';
import { save } from '../logic/state';
import { clamp } from '../logic/util';
import { g } from './gfx';

/** 雷印's and the bolt's ivory (docs/ART.md 异常状态: not white, not yellow, not the star white-gold). */
export const IVORY = '#efe3c8';
/** The bolt is lit 3 frames; the floor arcs last a little longer (s). */
const LIT = 3 / 60, ARCS = 0.3;
/** Stable 0–1 noise (no randomness drawn while rendering). */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };

/** Over the crowd: each bolt while lit, and its floor arcs. */
export function drawThunderFx(cam: number): void {
  for (const [n, b] of thunderFlawNow().bolts.entries()) {
    if (b.age < 0 || b.age > ARCS) continue;
    const x = b.x - cam, top = b.y - b.z - b.h - 2, seed = Math.round(b.x + b.y);
    if (b.age <= LIT) {
      // a zigzag from the top of the screen, a wide soft glow under a bright core
      const pts: [number, number][] = []; const segs = 9;
      for (let i = 0; i <= segs; i++) { const y = (top * i) / segs; pts.push([x + (i === 0 || i === segs ? 0 : (hash(i, seed) - 0.5) * 18), y]); }
      for (const [w, a] of [[7, 0.35], [3, 1]] as const) {
        g.globalAlpha = a; g.strokeStyle = IVORY; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath();
        pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
      }
      g.globalAlpha = 1; g.strokeStyle = '#fffaf0'; g.lineWidth = 1; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
    }
    // fine arcs cracking out on the floor round its feet
    const k = clamp(b.age / ARCS, 0, 1), r = 10 + 26 * k;
    g.globalAlpha = 1 - k; g.strokeStyle = IVORY; g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + hash(i, seed + n) * 0.5, c = Math.cos(a), s = Math.sin(a);
      g.beginPath(); g.moveTo(x + c * r * 0.4, b.y + s * r * 0.4 * 0.32);
      g.lineTo(x + c * r * 0.7 + s * 3, b.y + (s * r * 0.7 - c * 3) * 0.32); g.lineTo(x + c * r, b.y + s * r * 0.32); g.stroke();
    }
    if (save.cls === 'knight') for (const o of [0, 0.35]) { const q = (k - o) / 0.65; if (q <= 0 || q > 1) continue; const R = 16 + 46 * q; g.globalAlpha = 1 - q; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, j = R * (1 + 0.1 * (hash(i % 24, seed) - 0.5) * 2); (i ? g.lineTo : g.moveTo).call(g, x + Math.cos(a) * j, b.y + Math.sin(a) * j * 0.4); } g.stroke(); } // 滚雷 (BACKLOG 328): its feet roll out twice
    g.globalAlpha = 1;
  }
}
