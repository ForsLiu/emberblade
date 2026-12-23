// The three endings' shows (BACKLOG 166b, docs/ART.md 特效《归天》《斩影》《新月》, K9): first in 天洞 where the last blow fell,
// then a picture of its own. 《归天》: the hero goes up the shaft as light, the scarf the last to come apart; over 落星镇 the
// holes in the sky shut one after another, each leaving a star, the biggest last, and the lamps below go out as it grows
// light. 《斩影》: the shadow cracks from the hollow, breaks and sinks; down in the street the doors' lamps come on one by
// one, the hole still in the sky, the hero on one knee, the mark on the chest going dim. 《新月》: from its hand the shadow
// turns silver and draws together into a crescent, the only moon in the game, that goes up over the town; the night mist
// goes back outside the gate and the hero has a shadow again. Seconds in data/endings.json `show`.
import { VH, VW } from '../logic/consts';
import { game, save, W } from '../logic/state';
import type { ChoiceRun } from '../logic/choice';
import { townView } from '../logic/town';
import { clamp } from '../logic/util';
import { heroWeapon } from '../logic/saint';
import type { Hero } from '../logic/types';
import { markAt } from './heroBody';
import { drawHero, kneelPose, type Pose } from './heroSprite';
import { ell, g, px, setTint } from './gfx';
import { drawShadowHand, glow, hollowY, star4 } from './choice';
import { drawTown, STREET } from './townScene';
import { drawYourShadow } from './yourShadow';

const INK = '#0b0d18', INK_L = '#141a3a', SMOKE = '#2b3050', CYAN = '#5fd0e0', STAR = '#fff6d8', GOLD = '#ffe9b0', SCARF = ['#ff7a2a', '#e8551f', '#b83c18'], LAMP = '#ff9a3a';
/** 《新月》's moon: silver white, not the star's gold (docs/ART.md). */
const MOON = '#e6ecf5';
/** Seconds the show stays in 天洞, and the change to its own picture takes. */
export const HERE = 2.4, TURN = 0.6;
const ease = (k: number): number => 1 - (1 - k) * (1 - k), k01 = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);

/** The show under way, or null. (It stays on its last picture until the panel is up.) */
const now = (): ChoiceRun | null => { const r = game.choice; return r && r.end && (r.phase === 'show' || r.phase === 'done') ? r : null; };
/** A picture of its own covers the whole view: no HUD, no bubble, the crop in the middle. */
export const showPicture = (): boolean => { const r = now(); return !!r && r.t + (r.phase === 'done' ? 9 : 0) >= HERE; };
export const showOn = (): boolean => !!now();

/** Drawn over the world (before the vignette). */
export function drawShow(cam: number): void {
  const r = now(); if (!r) return;
  const t = r.phase === 'done' ? 9 : r.t;
  g.save();
  if (t < HERE + TURN) { if (r.end === 'star') riseUp(r, cam, t); else if (r.end === 'cut') breakUp(r, cam, t); else turnSilver(r, cam, t); }
  g.restore();
  if (t < HERE) return;
  const k = k01(t, HERE, HERE + TURN), u = t - HERE; g.save();
  if (r.end === 'cut') { if (k < 1) { g.drawImage(g.canvas, 0, -VH * ease(k)); g.translate(0, Math.round(VH * (1 - ease(k)))); } street(u); } // the view goes down to the town
  else { g.globalAlpha = 1; if (r.end === 'star') skyShuts(u); else moonUp(u); }
  g.restore();
  if (r.end !== 'cut' && k < 1) { g.globalAlpha = 1 - k; px(0, 0, VW, VH, r.end === 'star' ? STAR : MOON); g.globalAlpha = 1; }
}

/** Ending `end`'s last picture, still but for its glimmer: behind its words, the result and the credits (BACKLOG 167). */
export function drawEndPicture(end: 'star' | 'cut' | 'moon'): void {
  g.save(); if (end === 'star') skyShuts(9 + game.time % 60); else if (end === 'cut') street(9); else moonUp(9); g.restore();
}

// ---- 《归天》
function riseUp(r: ChoiceRun, cam: number, t: number): void {
  const x = r.from.x - cam, y0 = r.from.y - r.from.z - 20, k = k01(t, 0.9, HERE), y = y0 - (y0 + 30) * k * k, a = k01(t, 0, 0.6);
  g.globalCompositeOperation = 'lighter';
  const q = g.createLinearGradient(x - 26, 0, x + 26, 0); q.addColorStop(0, 'rgba(255,246,216,0)'); q.addColorStop(0.5, `rgba(255,246,216,${0.55 * a})`); q.addColorStop(1, 'rgba(255,246,216,0)');
  g.fillStyle = q; g.fillRect(x - 26, 0, 52, r.from.y); g.globalCompositeOperation = 'source-over';
  if (t <= 0.9 && W.hero) { g.globalAlpha = k01(t, 0.2, 0.9); setTint(STAR); drawHero(W.hero, Math.round(x), Math.round(r.from.y - W.hero.z)); setTint(null); g.globalAlpha = 1; }
  if (t > 0.9) {
    glow(x, y, 34, '255,246,216', 0.9); star4(x, y, 15, 0, GOLD); star4(x, y, 9, 0, '#ffffff');
    px(x - 1, y, 2, Math.max(0, y0 - y), GOLD);
    // the scarf, the last to come apart
    for (let i = 0; i < 16; i++) { const l = i * 5 + 6, sy = y + l + k * i * 2; if (sy > r.from.y) continue; g.globalAlpha = clamp(1.3 - k - i * 0.03, 0, 1); px(x + Math.sin(i * 0.7 - t * 9) * (2 + i * 0.5 + k * 8 * (i % 3)), sy, 3, 2, SCARF[Math.min(2, Math.floor(i / 5))]); }
    g.globalAlpha = 1;
  }
  const w = k01(t, HERE - 0.4, HERE); if (w > 0) { g.globalAlpha = w; px(0, 0, VW, VH, STAR); g.globalAlpha = 1; }
}
/** The holes of the sky, far (small) to near: x, y, radius; the biggest, where the hero came from, last and in the middle. */
const HOLES: [number, number, number][] = [[118, 112, 6], [352, 120, 7], [172, 42, 9], [310, 34, 10], [96, 62, 14], [388, 70, 16], [240, 78, 44]];
/** They start to shut, one every so often (the last waits a little longer), each taking `SHUT` s. */
const FIRST = 0.5, EACH = 0.24, SHUT = 0.4, LAST = FIRST + EACH * HOLES.length + 0.1;
function skyShuts(t: number): void {
  const day = k01(t, LAST, 4.5);
  const q = g.createLinearGradient(0, 0, 0, VH); q.addColorStop(0, '#0d1020'); q.addColorStop(0.6, '#1b2342'); q.addColorStop(1, '#2c3560'); g.fillStyle = q; g.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 90; i++) { const x = (i * 137) % VW, y = (i * 71) % 190; g.globalAlpha = (0.35 + 0.25 * Math.sin(t * 2 + i)) * (1 - day * 0.5); px(x, y, 1, 1, i % 4 ? '#8a90b8' : STAR); }
  g.globalAlpha = 1;
  // it grows a little light, from the rim of the land up
  if (day > 0) { const d = g.createLinearGradient(0, 40, 0, 232); d.addColorStop(0, 'rgba(90,110,170,0)'); d.addColorStop(0.7, `rgba(120,140,190,${0.45 * day})`); d.addColorStop(1, `rgba(232,196,160,${0.55 * day})`); g.fillStyle = d; g.fillRect(0, 0, VW, VH); }
  const up = ease(k01(t, 0, 0.9));
  HOLES.forEach(([x, y, r], i) => {
    const at = i === HOLES.length - 1 ? LAST : FIRST + i * EACH, k = 1 - ease(k01(t, at, at + SHUT)), big = i === HOLES.length - 1;
    if (k > 0.02) {
      ell(x, y, r * k + 3, (r * 0.55) * k + 2, '#16304a'); ell(x, y, r * k + 1, (r * 0.55) * k + 1, CYAN); ell(x, y, r * k, r * 0.55 * k, INK);
      for (let j = 0; j < Math.ceil(r / 9); j++) { const dx = (j - Math.floor(r / 18)) * 7 * k, l = (8 + ((i * 5 + j * 7) % 14)) * k * (r / 16 + 0.4); px(x + dx - 1, y + r * 0.4 * k, 2, l, INK); }
      return;
    }
    const s = t - at - SHUT, pop = clamp(1 - s / 0.5, 0, 1);
    if (!big) { glow(x, y, 8 + pop * 16, '255,246,216', 0.5 + pop * 0.4); star4(x, y, 3.5 + r * 0.12 + pop * 5, 0, STAR); return; }
    const g0 = ease(k01(s, 0, 0.6)), tw = 1 + 0.05 * Math.sin(t * 5);
    glow(x, y, 90 * g0, '255,246,216', 0.55); star4(x, y, 40 * g0 * tw, 0, GOLD, 0.12); star4(x, y, 19 * g0 * tw, Math.PI / 4, GOLD, 0.2); star4(x, y, 14 * g0, 0, '#ffffff', 0.4);
  });
  // the hero on the way up into it
  if (t < LAST + SHUT * 0.5) { const y = VH + 10 + (78 - VH - 10) * up; glow(240, y, 26, '255,246,216', 0.9); star4(240, y, 11, 0, GOLD); star4(240, y, 6, 0, '#ffffff'); if (up < 1) for (let i = 1; i < 9; i++) { g.globalAlpha = 0.6 - i * 0.06; px(240 + Math.sin(i + t * 8), y + i * 7, 2, 4, i > 5 ? SCARF[i % 3] : GOLD); } g.globalAlpha = 1; }
  town(t);
}
/** 落星镇 small and far below: roofs, the beacon tower, its lamps going out one after another, the beacon's last. */
function town(t: number): void {
  px(0, 246, VW, 24, '#0c0f1c');
  for (let i = 0, x = 60; x < 420; i++, x += 17) {
    const h = 9 + ((i * 7) % 11), y = 247 - h; px(x, y, 16, h + 2, '#10142a'); g.fillStyle = '#0c0f1c'; g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 8, y - 8); g.lineTo(x + 18, y); g.fill();
    const out = LAST + ((i * 8) % 21) * 0.05; for (const dx of [4, 10]) if (t < out + dx * 0.02) px(x + dx, y + 4, 2, 3, LAMP);
  }
  px(236, 212, 8, 36, '#0c0f1c'); px(233, 209, 14, 3, '#0c0f1c');
  const b = 1 - k01(t, LAST + 1.1, LAST + 1.4); if (b > 0) { glow(240, 206, 16, '255,154,58', 0.7 * b); g.globalAlpha = b; px(239, 203, 3, 5, LAMP); g.globalAlpha = 1; }
}

// ---- 《斩影》
function breakUp(r: ChoiceRun, cam: number, t: number): void {
  const x = r.e.x - cam + r.e.face * 8, y = hollowY(r);
  if (t < 0.95) { // cracks running out from the hollow
    const k = k01(t, 0.05, 0.85); g.lineCap = 'round';
    for (const [c, w] of [[CYAN, 3], [STAR, 1]] as const) for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.3, n = 6; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      for (let j = 1; j <= n; j++) { const d = Math.min(j / n, k) * (30 + (i * 13) % 16), z = Math.sin(i * 5 + j * 2.6) * 4; g.lineTo(x + Math.cos(a) * d - Math.sin(a) * z, y + (Math.sin(a) * d * 1.15 + Math.cos(a) * z)); }
      g.stroke();
    }
    glow(x, y, 12 + 22 * k, '255,246,216', 0.9); star4(x, y, 7 + 5 * k, 0, '#ffffff'); return;
  }
  // broken: slabs of ink and cold light flung out, sinking into the floor
  const u = t - 0.9, foot = r.e.y;
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996, d0 = 6 + (i * 17) % 38, s = 3 + (i * 7) % 9 + (i % 4 === 0 ? 5 : 0), x0 = r.e.x - cam + Math.cos(a) * d0 * 0.7, z0 = 48 + Math.sin(a) * d0, vx = Math.cos(a) * (20 + (i * 29) % 90), vz = 60 + (i * 41) % 110;
    let z = z0 + vz * u - 190 * u * u; const sunk = Math.max(0, -z - 0); if (z < 0) z = 0; if (sunk > 34) continue;
    const px0 = x0 + vx * Math.min(u, 0.9), rot = a + u * (z > 0 ? 5 : 0) * (i % 2 ? 1 : -1), c = i % 11 === 0 ? CYAN : [INK, INK_L, SMOKE][i % 3];
    g.save(); g.translate(px0, foot + ((i % 9) - 4) * 2 - z); g.rotate(rot); g.globalAlpha = clamp(1 - sunk / 34, 0, 1); g.fillStyle = c; g.beginPath(); g.moveTo(-s, s * 0.6); g.lineTo(s * 0.2, -s); g.lineTo(s * 0.9, -s * 0.3); g.lineTo(s, s * 0.5); g.lineTo(-s * 0.2, s * 0.9); g.closePath(); g.fill(); if (i % 3 === 0) { g.strokeStyle = CYAN; g.lineWidth = 0.75; g.stroke(); } g.restore();
  }
  g.globalAlpha = clamp(1 - u / 0.8, 0, 1) * 0.8; g.strokeStyle = STAR; g.lineWidth = 2; g.beginPath(); g.ellipse(r.e.x - cam, foot, 10 + u * 170, (10 + u * 170) * 0.3, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
}
/** The hero in a picture: their outfit and scarf, the pose given, the mark on the chest `mark` bright. */
function heroAt(x: number, y: number, face: number, p: Partial<Pose>, mark = 0): void {
  const h = W.hero; if (!h) return;
  const pose: Pose = { lean: 0, bob: 0, crouch: 0, legA: 0, legB: 0, arm: 0.95, rot: 0, spin: false, speed: 0, ...p };
  drawHero({ ...h, face, state: 'idle', move: null, mkey: null, z: 0 } as Hero, x, y, (_hx, _hy, cx, cy) => { const [mx, my] = markAt(!!pose.kneel, cx, cy + 24), x = mx + 0.5, y = my + 0.5; if (mark > 0) { glow(x, y, 9 * mark, '255,233,176', 0.9 * mark); star4(x, y, 3 * mark + 0.5, 0, STAR); } }, { scar: mark <= 0, pose, hand: heroWeapon() ?? 'great', scarf: true });
}
function street(t: number): void {
  const on = k01(t, TURN, 3.7); drawTown(on, { lamps: on });
  glow(240, STREET + 40, 60, '255,150,60', 0.22 * on);
  g.globalAlpha = 0.35; ell(240, STREET + 40, 12, 3, '#000'); g.globalAlpha = 1;
  heroAt(240, STREET + 40, 1, kneelPose(), 1 - k01(t, 2, 4));
}

// ---- 《新月》
function turnSilver(r: ChoiceRun, cam: number, t: number): void {
  const e = r.e, f = e.face, x = e.x - cam, hand = k01(t, 0, 0.5), body = k01(t, 0.4, 1.4), y = hollowY(r);
  if (t < 1.5) {
    drawShadowHand(cam, hand);
    if (body > 0) {
      // from the side of the hand to the far side
      g.save(); g.beginPath(); const edge = x + f * (70 - 140 * body); if (f > 0) g.rect(edge, 0, VW * 2, VH); else g.rect(edge - VW * 2, 0, VW * 2, VH); g.clip();
      setTint(MOON); g.translate(Math.round(x), Math.round(e.y)); g.scale(f, 1); drawYourShadow(e); setTint(null); g.globalAlpha = 0.25; drawYourShadow(e); g.restore(); // the folds still show through
    }
    return;
  }
  // it draws together into a thin curve of light and goes up
  const k = ease(k01(t, 1.5, 1.95)), up = k01(t, 1.8, HERE + 0.1), my = y - (y + 30) * up * up;
  if (k < 1) { g.save(); g.globalAlpha = 1 - k; setTint(MOON); g.translate(x, y); g.scale(f * (1 - k * 0.8), 1 - k * 0.8); g.translate(0, e.y - y); drawYourShadow(e); setTint(null); g.restore(); }
  glow(x, my, 40 * k, '230,236,245', 0.7); crescent(x, my, 6 + 12 * k);
  for (let i = 0; i < 14; i++) { const u = (t * 0.9 + i / 14) % 1; g.globalAlpha = (1 - u) * k; px(x + Math.sin(i * 2.1) * (16 - u * 6), my + 12 + u * 40, 1, 2, MOON); } g.globalAlpha = 1;
  const w = k01(t, HERE - 0.35, HERE); if (w > 0) { g.globalAlpha = w; px(0, 0, VW, VH, MOON); g.globalAlpha = 1; }
}
/** The moon, a crescent of radius `r`, its horns up to the right. */
function crescent(x: number, y: number, r: number): void {
  const q = r * 0.86, d = r * 0.42, cx = (r * r - q * q + d * d) / (2 * d), a = Math.acos(cx / r), b = Math.atan2(r * Math.sin(a), cx - d);
  g.save(); g.translate(x, y); g.rotate(-0.55); g.fillStyle = MOON; g.beginPath(); g.arc(0, 0, r, a, Math.PI * 2 - a); g.arc(d, 0, q, Math.PI * 2 - b, b, true); g.closePath(); g.fill();
  g.restore();
}
function moonUp(t: number): void {
  const up = ease(k01(t, 0.3, 3)), my = 196 - 142 * up, light = k01(t, 1.4, 3.4), back = k01(t, 1.6, 4), v = townView(save).windows, X = 236;
  drawTown(v, { mist: 1 - back, behind: () => { glow(X, my, 88, '230,236,245', 0.5); crescent(X, my, 19); } });
  // the night mist over the street goes back out of the gate, on the right
  for (let i = 0; i < 16; i++) { const x = i * 32 + back * 330 + Math.sin(t + i) * 4; if (x > VW + 30) continue; g.globalAlpha = 1 - back * 0.6; g.save(); g.translate(x, STREET - 6 + (i * 13) % 58); g.scale(1, 0.32); glow(0, 0, 58, i % 3 ? '11,13,24' : '27,48,74', 0.95); g.restore(); }
  g.globalAlpha = 1;
  // moonlight on roofs, street and hero alike
  g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(X, my, 10, X, my + 60, 300); q.addColorStop(0, `rgba(120,140,180,${0.34 * light})`); q.addColorStop(1, `rgba(70,86,120,${0.1 * light})`); g.fillStyle = q; g.fillRect(0, 0, VW, VH); g.globalCompositeOperation = 'source-over';
  // a shadow of their own on the ground, away from the moon
  const x = 206, y = STREET + 38, s = k01(t, 2.6, 4.2);
  if (s > 0) { g.save(); g.globalAlpha = 0.6 * s; g.translate(x, y); g.transform(1, 0, 0.55, -0.55, 0, 0); setTint('#0a0c16'); heroAt(0, 0, 1, { lean: -1 }); setTint(null); g.restore(); }
  heroAt(x, y, 1, { lean: -1, arm: 1.35, rot: -0.1 }, 0.8);
}
