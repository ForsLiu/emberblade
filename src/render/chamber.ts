// 双弹舱 and 弹雨 (BACKLOG 220, docs/ART.md 双枪客): a bullet of two kinds, their two colours twisted into one short line; glue on fire swelling up into a
// see-through bubble; 弹雨 falling out of the two guns over the whole picture. No outline: none of it is a state of an actor.
import { ammoCol } from '../logic/ammo';
import { bubblesNow, rainNow } from '../logic/chamber';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { ROOM, VW } from '../logic/consts';
import { skillSpec } from '../logic/branch';
import type { WaveProj } from '../logic/types';
import { g, px } from './gfx';

const STAR = '#fff6d8';
/** A bullet of two kinds at (`sx`, `y`), its head there: two threads crossing over and over, aslant if it flies aslant. */
export function drawTwist(p: WaveProj, sx: number, y: number): void {
  const [a, b] = [ammoCol(p.ammo![0])!, ammoCol(p.ammo![1])!], slug = p.look === 'slug' || p.look === 'snipe', n = p.full ? 12 : slug ? 8 : 6, v = Math.hypot(p.vx, p.vy ?? 0) || 1, ux = p.vx / v, uy = (p.vy ?? 0) / v, w = Math.floor(p.t * 45), h = slug ? 2 : 1;
  for (let i = n; i >= 1; i--) { const x = Math.round(sx - ux * i * 2.6), z = Math.round(y - uy * i * 2.6), up = (i + w) % 4 < 2; px(x - 1, z - (up ? 1 + h : 0), 3, h + 1, a); px(x - 1, z + (up ? 0 : -1 - h), 3, h + 1, b); }
  px(sx - 1, y - 1 - (h >> 1), 3, 2 + h, STAR);
}

/** The glue swelling: a clear bubble round the feet and body, blown up fast, fire showing through it. */
export function drawGlue(cam: number): void {
  const l = bubblesNow(); if (!l.length) return; const C = skillSpec('twinChamber')!.awaken!.chamber!.glue, a = g.globalAlpha, glue = ammoCol('glue')!, fire = ammoCol('fire')!;
  for (const b of l) {
    const u = clamp(1 - b.left / C.fuse, 0, 1), r = 10 + 20 * u * u, x = Math.round(b.x - cam), y = Math.round(b.y - (b.m.dead ? 0 : b.m.z) - 16);
    g.globalAlpha = a * 0.35; g.fillStyle = u > 0.6 ? fire : glue; g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = a * 0.95; g.strokeStyle = glue; g.lineWidth = 2; g.stroke();
    px(x - Math.round(r * 0.55), y - Math.round(r * 0.55), 4, 3, '#ffffff'); for (let i = 0; i < 4; i++) px(x - 8 + i * 5, y + 4 - Math.round(u * 8) - ((i * 5 + Math.floor(game.atime * 30)) % 5), 3, 4, i % 2 ? fire : '#ffb347');
  }
  g.globalAlpha = a;
}

/** How many threads of it are in the air at once, how long each is, px, and how long it falls, s. */
const DROPS = 108, LONG = 17, FALL = 0.2;
/** Out of the guns over his head, fanning out over all the floor: each drop its own place, over and over; one stroke a colour. */
export function drawRain(cam: number): void {
  const q = rainNow(), h = W.hero; if (!q || !h) return; const t = h.mt, from = q.R.from, a = g.globalAlpha; if (t < from || t > q.end + FALL) return;
  const x0 = h.x - cam, y0 = h.y - (t > q.end ? q.R.z : h.z) + 4; /* the last of it falls from where he was */ g.lineWidth = 2;
  for (const [c, col] of [ammoCol(q.l[0])!, ammoCol(q.l[1] ?? q.l[0])!, STAR].entries()) {
    g.beginPath(); g.strokeStyle = col; g.globalAlpha = a * (c === 2 ? 0.9 : 0.8);
    for (let i = c; i < DROPS; i += 3) {
      const at = (t - from) / FALL + i / DROPS, k = Math.floor(at), u = at - k; if (from + (k - i / DROPS) * FALL > q.end || k < 1) continue;
      const s = Math.sin((i * 127.1 + k * 311.7) * 1.37) * 43758.5, x1 = (s - Math.floor(s)) * (VW + 60) - 30, v = Math.sin((i * 269.5 + k * 183.3) * 1.91) * 24634.6, y1 = ROOM.top + (v - Math.floor(v)) * (ROOM.bot - ROOM.top);
      const d = Math.hypot(x1 - x0, y1 - y0) || 1, w = Math.max(0, u - LONG / d); g.moveTo(x0 + (x1 - x0) * w, y0 + (y1 - y0) * w); g.lineTo(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
      if (u > 0.86) { g.moveTo(x1 - 4, y1 - 3); g.lineTo(x1, y1); g.lineTo(x1 + 4, y1 - 3); } // a splash off the floor
    }
    g.stroke();
  }
  g.globalAlpha = a; if (t > q.end) return; const f = Math.floor(t * 30) % 2; for (const d of [-9, 9]) { px(x0 + d - 4 - f, y0 - 2, 9 + f * 2, 4, ammoCol(q.l[d > 0 ? 0 : 1] ?? q.l[0])!); px(x0 + d - 2, y0 - 4 - f, 5, 9 + f * 2, '#ffd36b'); px(x0 + d - 1, y0 - 1, 3, 3, STAR); } // the fire at either gun
}
