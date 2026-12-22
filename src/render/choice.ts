// 天洞's last blow (BACKLOG 166b, docs/ART.md 首领·你的影子 倒下以后, 物件·天洞的星光, 影子的手): while 你的影子 kneels the ink of the
// whole floor runs into its chest; once the hero lets go, its long arm comes down in front with the hand on the floor (open,
// a faint ember in the palm that spreads as silver grey with each knock; or, with too few 影子碎片, a shut fist) and a shaft
// of starlight falls from the top of the picture, a slow four-pointed star hanging in it. No words, no arrows.
import { ENDINGS } from '../logic/endings';
import { bossOf } from '../logic/rooms';
import { spotOf, type ChoiceRun } from '../logic/choice';
import { game } from '../logic/state';
import type { Actor } from '../logic/types';
import { clamp } from '../logic/util';
import { ell, g, px } from './gfx';
import { inkIn } from './tide';

const INK = '#0b0d18', SKIN = '#1c2444', SKIN_L = '#303c68', CYAN = '#5fd0e0', STAR = '#fff6d8', GOLD = '#ffe9b0', EMBER = '#b08d57', SILVER = '#c9ced8';
const SEE = new Set<ChoiceRun['phase']>(['lit', 'show']);
/** Seconds the hand and the light take to come. */
const COME = ENDINGS.choice.come;
const ease = (k: number): number => 1 - (1 - k) * (1 - k);
/** Seconds since they lit up. */
const since = (r: ChoiceRun): number => (r.phase === 'lit' ? r.t : r.phase === 'show' ? COME : 0);

/** The floor layer: the ink drawn in while it kneels. */
export function drawChoiceFloor(cam: number): void {
  const r = game.choice; if (!r || SEE.has(r.phase) || r.phase === 'done') return;
  inkIn(r.e.x - cam + r.e.face * 6, hollowY(r), r.age, clamp(r.age / ENDINGS.choice.still, 0.2, 0.8));
}

/** A four-pointed star, turned by `a`. */
export function star4(x: number, y: number, r: number, a: number, c: string, slim = 0.3): void {
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 8; i++) { const q = a + i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? r * slim : r; if (i) g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); else g.moveTo(x + Math.cos(q) * d, y + Math.sin(q) * d); }
  g.closePath(); g.fill();
}
/** A soft round light. */
export function glow(x: number, y: number, r: number, rgb: string, a: number): void {
  const q = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** The starlight, behind everyone: the shaft (as wide as docs/ART.md's 24 px) down to the floor, its pool, the star, motes going up. */
export function drawStarlight(cam: number): void {
  const r = game.choice; if (!r || !SEE.has(r.phase)) return;
  const s = spotOf(r, 'star'), x = Math.round(s.x - cam), y = s.y, t = game.atime;
  // struck somewhere else, it goes back up
  const k = ease(clamp(since(r) / COME, 0, 1)) * (r.end && r.end !== 'star' ? 1 - clamp(r.t / 0.8, 0, 1) : 1), h = y * k; if (k <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[30, 0.16], [24, 0.22], [9, 0.3]] as const) {
    const q = g.createLinearGradient(0, 0, 0, y); q.addColorStop(0, `rgba(255,246,216,${a * 1.6})`); q.addColorStop(1, `rgba(255,233,176,${a * 0.7})`);
    g.fillStyle = q; g.beginPath(); g.moveTo(x - w * 0.35, 0); g.lineTo(x + w * 0.35, 0); g.lineTo(x + w / 2, h); g.lineTo(x - w / 2, h); g.closePath(); g.fill();
  }
  if (k >= 1) { g.save(); g.translate(x, y); g.scale(1, 0.3); glow(0, 0, 30, '255,246,216', 0.5); g.restore(); }
  g.restore();
  const lean = Math.sin(r.sway * 14) * 5 * Math.max(0, 1 - r.sway / 0.8);
  const sy = y - 60 * k - (1 - k) * y + Math.sin(t * 1.6) * 1.5;
  glow(x + lean, sy, 24, '255,246,216', 0.55 * k);
  star4(x + lean, sy, 13, t * 0.5, GOLD); star4(x + lean, sy, 8, t * 0.5, '#ffffff');
  for (let i = 0; i < 9; i++) { const u = (t * 0.28 + i / 9) % 1; g.globalAlpha = k * Math.sin(Math.PI * u) * 0.9; px(x + Math.sin(i * 2.3 + u * 4) * 9, y - u * 58, i % 3 ? 1 : 2, i % 3 ? 1 : 2, STAR); }
  g.globalAlpha = 1;
}

/** One finger or the thumb: `pts` from the palm out, dark with the cold edge. */
function finger(pts: [number, number][], w: number, c: string, edge: string): void {
  const run = (lw: number, col: string): void => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  run(w + 2, edge); run(w, c);
}
/** Its hand on the floor and the long arm to it, `silver` 0 to 1 of the way back to grey (the knocks; all of it in 《新月》). */
export function drawShadowHand(cam: number, silver?: number): void {
  const r = game.choice; if (!r || !SEE.has(r.phase)) return;
  const s = spotOf(r, 'hand'), f = r.e.face, k = ease(clamp(since(r) / COME, 0, 1)), t = game.atime, x0 = r.e.x - cam + f * 14, y0 = s.y - 62;
  const x = x0 + (s.x - cam - f * 14 - x0) * k, y = y0 + (s.y - 8 - y0) * k, share = silver ?? r.hits / ENDINGS.choice.hand.hits;
  const skin = SKIN, edge = share >= 1 ? '#ffffff' : CYAN;
  // shoulder, elbow, a thinner wrist
  const ex = x0 + (x - x0) * 0.42, ey = Math.min(y0 + 4, y - 26 * k), seg = (w: number, u: number, c: string): void => {
    g.strokeStyle = c; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke();
    g.lineWidth = u; g.beginPath(); g.moveTo(ex, ey); g.lineTo(x, y); g.stroke();
  };
  seg(16, 11, edge); seg(13.5, 8.5, skin); if (silver) { g.globalAlpha = silver; seg(13.5, 8.5, SILVER); g.globalAlpha = 1; }
  g.save(); g.translate(0, -3); seg(3, 2, share >= 1 ? '#f4f7fb' : SKIN_L); g.restore();
  g.save(); g.translate(Math.round(s.x - cam - f * 14 + (x - (s.x - cam - f * 14))), Math.round(y + 8)); g.scale(f, 1);
  if (r.open) {
    // resting on the back of the hand, open: thumb up behind, four fingers spread toward the light, each bent once
    const curl = Math.sin(t * 1.5) * 0.05, paint = (c: string, l: string, e: string): void => {
      for (const [a, len, w] of [[2.35, 17, 6], [0.12, 21, 5.5], [0.5, 25, 6], [0.9, 27, 6], [1.35, 24, 6]] as const) {
        const q = a + curl, bx = 8 + Math.cos(a) * 9, by = -8 - Math.sin(a) * 5, m = len * 0.55, k2 = q + (a > 2 ? -0.35 : 0.35);
        finger([[bx, by], [bx + Math.cos(q) * m, by - Math.sin(q) * m], [bx + Math.cos(q) * m + Math.cos(k2) * (len - m), by - Math.sin(q) * m - Math.sin(k2) * (len - m)]], w, c, e);
      }
      ell(8, -8, 16, 9, e); ell(8, -8, 15, 8, c); ell(8, -10, 11, 4.5, l);
    };
    paint(skin, SKIN_L, edge);
    if (share > 0) { g.save(); g.beginPath(); g.rect(38 - 60 * Math.min(1, share), -50, 80, 60); g.clip(); paint(SILVER, '#dfe5ee', '#ffffff'); g.restore(); } // from the fingertips
    const e = 0.65 + 0.25 * Math.sin(t * 3); glow(9, -11, 14, share > 0 ? '255,246,216' : '176,141,87', e); ell(9, -10, 5.5, 2.6, share > 0 ? STAR : EMBER);
  } else {
    // shut tight; a blow only shuts it tighter
    const q = clamp(1 - r.clench / 0.25, 0, 1), w = 17 - q * 2, sh = q * Math.sin(t * 70) * 1;
    ell(8 + sh, -11, w + 1.5, 12.5, CYAN); ell(8 + sh, -11, w, 11, SKIN); ell(5 + sh, -15, w * 0.55, 4, SKIN_L);
    for (let i = 0; i < 4; i++) { finger([[12 + sh, -19 + i * 5], [21 + sh - q * 2, -18 + i * 5], [15 + sh, -15.5 + i * 5]], 3.6, i % 2 ? SKIN : SKIN_L, INK); }
    finger([[3 + sh, -5], [12 + sh, -4], [18 + sh, -8]], 4, SKIN_L, INK);
  }
  // ink running off between the fingers
  for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i * 0.27) % 1; g.globalAlpha = (1 - u) * (1 - Math.min(1, share)); px(2 + i * 8, -3 + u * 7, 2, 3, INK); }
  g.globalAlpha = 1; g.restore();
}
/** Who is not drawn: 你的影子 broken or gone, the hero gone up (render/endingShow.ts). */
export function choiceHides(e: Actor): boolean {
  const r = game.choice; if (!r || r.phase !== 'show' && r.phase !== 'done') return false;
  if (e.kind === 'hero') return r.end === 'star' && r.t > 0.9;
  return e === r.e && (r.end === 'cut' ? r.t > 0.9 : r.end === 'moon' && r.t > 1.5);
}
/** Its hollow while it kneels: dark; starlight white once lit, flashing under a light blow. */
export function hollowNow(e: Actor): 'dark' | 'lit' | 'flash' | null {
  const r = game.choice; if (!r || r.e !== e) return null;
  return !SEE.has(r.phase) ? 'dark' : r.flash < 0.18 ? 'flash' : 'lit';
}
/** The weak spot's height on the kneeling body, px (tests and the show). */
export const hollowY = (r: ChoiceRun): number => r.e.y - bossOf(r.e).weak[1] + 39;
