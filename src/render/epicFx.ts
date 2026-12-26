// 流星雨 and 回旋 (BACKLOG 133, docs/ART.md 套装和史诗的特效): 流星雨's swords are thin white-gold blades falling slantwise
// from above, each like a star with a short tail; landing, one sticks in for a blink and scatters into stardust (the sparks
// come from logic/epics.ts) with a small ring flashing on the floor. 回旋's blade is a short white-gold arc of light with blunt
// ends going round the hero on the floor ellipse; after its last lap it scatters into motes (logic). Drawn from
// logic/epics.ts epicsNow() (the same numbers the hits use).
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { epicsNow } from '../logic/epics';
import { perClass } from '../logic/heroClass';
import { flameLife, flamesNow } from '../logic/cannonGear';
import { VW } from '../logic/consts';
import type { FireTrail } from '../logic/data';
import { g, px } from './gfx';
import { drawThunderFx } from './thunderFx';

/** The hero's white-gold (docs/ART.md 剑士分支的技能特效) and its pale core. */
const STAR_WG = '#ffe9b0', CORE = '#fffbe8';
/** How long a sword falls (s), and from how far up and to the side (px). */
const FALL = 0.16, UP = 150, SIDE = 70;
/** How long a landed sword stands, and its ring flashes (s). */
const STICK = 0.08, FLASH = 0.25;

/** On the floor: each landed sword's small ring of light (as wide and as deep as it strikes: a round on the floor). */
export function drawEpicFloor(cam: number): void {
  perClass(FLOORS)(cam);
}
/** 流星雨 by class (BACKLOG 212): 礼花 go off in the air, the floor only burns (焚城); a 魔法师's comes with its 史诗 (BACKLOG 257). */
const FLOORS: Record<string, (cam: number) => void> = { swordsman: swordRings, gunner: flames, mage: () => {} };
function swordRings(cam: number): void {
  for (const s of epicsNow().rain) {
    const k = (s.age - s.at) / FLASH; if (k < 0 || k > 1) continue;
    const r = Math.max(1, s.r * (0.5 + 0.5 * k));
    // a faint fill and a bright edge, so it reads on the brown floor (playtest 133)
    g.globalAlpha = 0.25 * (1 - k); g.fillStyle = STAR_WG; g.beginPath(); g.ellipse(s.x - cam, s.y, r, r, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1 - k; g.strokeStyle = CORE; g.lineWidth = 3; g.stroke();
  }
  g.globalAlpha = 1;
}

/** 焚城 (BACKLOG 221): the line of fire on the floor, tongues about 6 px high, lower and lower as it burns down. */
function flames(cam: number): void {
  const L = flameLife(), D = Math.round((W.D.epics.fireTrail as FireTrail).depth * 0.4), t = Math.floor(game.atime * 12);
  for (const f of flamesNow()) {
    const x = Math.round(f.x - cam), y = Math.round(f.y) + (Math.round(f.x / 12) % 2 ? 3 : -3); if (x < -8 || x > VW + 8) continue;
    const k = clamp((f.left / L) * 1.25, 0.15, 1); g.globalAlpha = 0.5 * k; for (const o of [-1, 1]) px(x - 6, y + o * D - 1, 12, 3, '#6b2a14'); g.globalAlpha = 1;
    for (const o of [-1, 1]) for (let i = 0; i < 3; i++) { // two rows, as wide apart as it burns (BACKLOG 229); each a low foot and a thin tip that leans now one way, now the other
      const q = (t * (i + 1) + f.x * 5 + i * 7 + o * 3 + 3) % 5, h = Math.max(1, Math.round((2 + q * 1.3) * k)), u = x - 6 + i * 4, v = y + o * D; px(u, v - Math.min(2, h), 4, Math.min(2, h), '#e0661e');
      if (h > 2) { px(u + 1, v - h + 1, 2, h - 2, '#ff8a2a'); px(u + 1 + (q & 1), v - h - 1, 1, 2, '#ff8a2a'); px(u + 1, v - 2, 2, 2, '#ffc858'); }
    }
  }
}
/** A thin sword pointing along (dx, dy) with its tip at (x, y): blade, a small guard, the grip; `tail` its streak behind. */
function sword(x: number, y: number, dx: number, dy: number, tail: number, a: number): void {
  const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, L = 16;
  g.globalAlpha = a; g.lineCap = 'round';
  if (tail > 0) {
    const gr = g.createLinearGradient(x, y, x - ux * (L + tail), y - uy * (L + tail));
    gr.addColorStop(0, 'rgba(255,251,232,1)'); gr.addColorStop(1, 'rgba(255,233,176,0)');
    g.strokeStyle = gr; g.lineWidth = 4; g.beginPath(); g.moveTo(x - ux * L, y - uy * L); g.lineTo(x - ux * (L + tail), y - uy * (L + tail)); g.stroke();
  }
  g.strokeStyle = STAR_WG; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * L, y - uy * L); g.stroke();
  g.strokeStyle = CORE; g.lineWidth = 1; g.beginPath(); g.moveTo(x - ux * 2, y - uy * 2); g.lineTo(x - ux * (L - 2), y - uy * (L - 2)); g.stroke();
  const gx = x - ux * L, gy = y - uy * L; // the guard across the blade, the grip beyond it
  g.strokeStyle = STAR_WG; g.lineWidth = 2; g.beginPath(); g.moveTo(gx - uy * 4, gy + ux * 4); g.lineTo(gx + uy * 4, gy - ux * 4); g.stroke();
  g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - ux * 4, gy - uy * 4); g.stroke();
  // the tip glints like a star (playtest 133: it should read as a falling star, not a little cross)
  g.fillStyle = CORE; g.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4); g.fillStyle = STAR_WG; g.fillRect(Math.round(x - 4), Math.round(y - 0.5), 8, 1); g.fillRect(Math.round(x - 0.5), Math.round(y - 4), 1, 8);
  g.globalAlpha = 1; g.lineCap = 'butt';
}

/** 礼花 (BACKLOG 212, docs/ART.md): a little spark goes up, then a flower of coloured paper and sparks `r` px round; scarf red, dark gold and ivory by turns. */
const PAPER = [['#e8551f', '#efe3c8'], ['#c9a24a', '#e8551f'], ['#efe3c8', '#c9a24a']] as const, RISE = 0.12, BLOOM = 0.3;
function firework(x: number, y: number, t: number, r: number, n: number): void {
  if (t < -RISE || t > BLOOM) return; const z = 22;
  if (t < 0) { const k = 1 + t / RISE; px(x - 1, y - z * k - 1, 2, 3, STAR_WG); return; }
  const k = t / BLOOM, d = r * (1 - (1 - k) ** 3), [a, b] = PAPER[n % 3], w = k < 0.12 ? 1 : k < 0.6 ? 3 : 2; g.globalAlpha = 1 - k * k;
  for (let i = 0; i < 12; i++) { const q = (i / 12) * Math.PI * 2 + n, X = x + Math.cos(q) * d, Y = y - z + Math.sin(q) * d * 0.9 + 10 * k * k; px(X - 2, Y - 2, w + 1, w + 1, a); px(x + Math.cos(q) * d * 0.7 - 1, y - z + Math.sin(q) * d * 0.63 + 8 * k * k - 1, 3, 2, i % 2 ? b : a); if (i % 2) px(x + Math.cos(q + 0.26) * d * 0.4, y - z + Math.sin(q + 0.26) * d * 0.36, 2, 2, b); }
  g.globalAlpha = 1;
}
/** 流萤 (BACKLOG 212): a bullet of light going round with a thin tail of star gold. */
function fireflies(cam: number): void {
  const h = W.hero; if (!h) return;
  for (const b of epicsNow().orbit) {
    const cx = b.x - cam, cy = b.y - (h.z + 16), fade = clamp((b.lap * b.laps - b.age) / 0.15, 0, 1), at = (a: number): [number, number] => [cx + Math.cos(a) * b.r, cy + Math.sin(a) * b.depth];
    for (let i = 14; i > 0; i--) { const [x, y] = at(b.a - b.dir * i * 0.09); g.globalAlpha = fade * (1 - i / 15) * 0.8; px(x - 1, y - 1, i < 6 ? 2 : 1, i < 6 ? 2 : 1, i < 8 ? '#ffd36b' : STAR_WG); }
    const [x, y] = at(b.a); g.globalAlpha = fade * 0.35; px(x - 4, y - 4, 8, 8, '#ffd36b'); g.globalAlpha = fade; px(x - 3, y - 2, 6, 4, '#ffd36b'); px(x - 2, y - 1, 4, 2, '#ffffff');
  }
  g.globalAlpha = 1;
}
/** Over the crowd: 流星雨's falling and landed swords; 回旋's blades going round. */
export function drawEpicFx(cam: number): void {
  drawThunderFx(cam); // 雷鸣's bolts (BACKLOG 134)
  perClass(OVER)(cam);
}
const OVER: Record<string, (cam: number) => void> = { swordsman: swords, gunner: (cam) => { epicsNow().rain.forEach((s, i) => firework(s.x - cam, s.y, s.age - s.at, s.r, i)); fireflies(cam); }, mage: () => {} };
function swords(cam: number): void {
  const E = epicsNow();
  for (const s of E.rain) {
    const t = s.age - (s.at - FALL); if (t < 0 || s.age > s.at + STICK) continue;
    const dx = -s.face * SIDE, k = clamp(t / FALL, 0, 1), x = s.x - cam + dx * (1 - k), y = s.y - UP * (1 - k);
    // falling it trails a short tail; landed it stands slanted in the floor, its tip a little under
    sword(x, y + (k >= 1 ? 3 : 0), -dx, UP, k < 1 ? 40 : 0, 1);
  }
  const h = W.hero; if (!h) return;
  for (const b of E.orbit) {
    const cx = b.x - cam, cy = b.y - (h.z + 16), span = 0.5, fade = clamp((b.lap * b.laps - b.age) / 0.15, 0, 1);
    g.save(); g.lineCap = 'round';
    const arc = (w: number, col: string, a: number): void => { g.globalAlpha = a * fade; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(cx, cy, b.r, b.depth, 0, b.a - span, b.a + span); g.stroke(); };
    arc(6, 'rgba(255,233,176,0.35)', 1); arc(3, STAR_WG, 0.95); arc(1, CORE, 1);
    g.restore(); g.globalAlpha = 1;
  }
}
