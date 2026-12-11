// 镇门 (docs/ART.md 场景·镇门, BACKLOG 37): outside 落星镇's arch at night. On the left the town wall and the gate, warm lamp
// light inside it; the townsfolk stand in it holding lamps (half of them turned away when few are lit). On the right
// 雷纳德 (ivory and dark-gold armor, white cape, short blond hair, tower shield with an unlit holy lantern) and four
// paladins in a block moving as one. Between them the white banner pole with the church pennant and the sealed letter.
// Ivory and dark gold stand in for the armor's "white gold": starlight white-gold belongs to the hero (docs/ART.md 颜色).
import { DARK_GOLD, LAMP_ORANGE, ROOM, VH } from '../logic/consts';
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import type { Mon } from '../logic/types';
import { drawTo, g, px, ell } from './gfx';
import { drawSky } from './townScene';
import { drawFolk } from './townPeople';
import { drawLitPerson } from './props';
import { letterWobble } from '../logic/gate';

const IVORY = '#e8dcc0', IVORY_D = '#b8ab90', CAPE = '#ece6d6', CAPE_D = '#c9c2b0', BLOND = '#d8b45a', SKIN = '#d9a27a';
const LANTERN_OFF = '#6a6858', WOOD = '#e6dfcf', WOOD_D = '#b9b09c', WAX = '#8a2a2a', LETTER = '#e9dfc4';
const STONE = '#2f2a38', STONE_L = '#3d3648', STONE_D = '#1d1924';
/** The arch opening (world x) and its top. */
const ARCH = [14, 190], ARCH_TOP = 104;

const gateC = document.createElement('canvas');
let ready = false;

/** The world layer, drawn once: far hills, the town wall and the arch with lamp light inside, the road. */
function prerenderGate(): void {
  gateC.width = ROOM.w; gateC.height = VH;
  const rnd = makeLcg(37);
  drawTo(gateC.getContext('2d')!, () => {
    // far hills under the night sky
    g.fillStyle = '#120f1c'; g.beginPath(); g.moveTo(0, ROOM.top);
    for (let x = 0; x <= ROOM.w; x += 40) g.lineTo(x, 150 + Math.sin(x * 0.011) * 10 + Math.sin(x * 0.037) * 4);
    g.lineTo(ROOM.w, ROOM.top); g.fill();
    // the town wall and its two gate towers
    px(0, 84, 210, ROOM.top - 84, STONE);
    for (let y = 88; y < ROOM.top; y += 8) for (let x = (y / 8) % 2 ? 0 : 7; x < 210; x += 14) { px(x, y, 13, 1, STONE_L); px(x, y + 7, 13, 1, STONE_D); }
    for (let x = 0; x < 210; x += 12) px(x, 78, 8, 6, STONE);
    px(204, 84, 6, ROOM.top - 84, STONE_D);
    // the arch: warm light inside (the town's lamps), stone voussoirs around
    const [a0, a1] = ARCH, mid = (a0 + a1) / 2, r = (a1 - a0) / 2;
    g.fillStyle = '#3a2618'; g.beginPath(); g.moveTo(a0, ROOM.top); g.lineTo(a0, ARCH_TOP + r * 0.35); g.ellipse(mid, ARCH_TOP + r * 0.35, r, r * 0.35, 0, Math.PI, 0); g.lineTo(a1, ROOM.top); g.fill();
    const gr = g.createLinearGradient(0, ARCH_TOP, 0, ROOM.top); gr.addColorStop(0, 'rgba(255,138,42,.10)'); gr.addColorStop(1, 'rgba(255,138,42,.32)');
    g.fillStyle = gr; g.fillRect(a0, ARCH_TOP, a1 - a0, ROOM.top - ARCH_TOP);
    // houses seen through the arch: dark gables with lit windows
    for (let i = 0; i < 5; i++) { const x = a0 + 8 + i * 34; px(x, 140 - (i % 2) * 8, 26, ROOM.top - 140 + (i % 2) * 8, '#24180f'); px(x + 9, 150 - (i % 2) * 8, 5, 5, LAMP_ORANGE); }
    g.strokeStyle = STONE_L; g.lineWidth = 3; g.beginPath(); g.ellipse(mid, ARCH_TOP + r * 0.35, r + 2, r * 0.35 + 2, 0, Math.PI, 0); g.stroke();
    // the road: cobbles inside the gate, packed earth outside, stones scattered
    px(0, ROOM.top - 4, ROOM.w, VH - ROOM.top + 4, '#2a2230');
    for (let y = ROOM.top; y < VH; y += 6) for (let x = (y / 6) % 2 ? 0 : 5; x < 210; x += 10) px(x, y, 8, 4, '#352c3c');
    for (let i = 0; i < 90; i++) { const x = 210 + rnd() * (ROOM.w - 210), y = ROOM.top + rnd() * (VH - ROOM.top); px(x, y, 2 + Math.floor(rnd() * 3), 1, rnd() < 0.5 ? '#3a3142' : '#1f1a26'); }
  });
  ready = true;
}

/** The gate backdrop: the night sky (no moon), then the world layer at the camera. */
export function drawGateBG(cam: number): void {
  if (!ready) prerenderGate();
  drawSky();
  g.drawImage(gateC, -Math.round(cam), 0);
}

/** A hand lamp (lit: lamp orange with a small glow). */
function lamp(x: number, y: number): void {
  const f = game.frozen ? 0 : Math.sin(game.atime * 9 + x) * 0.5;
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(x, y, 1, x, y, 10); rg.addColorStop(0, 'rgba(255,150,60,.35)'); rg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rg; g.fillRect(x - 10, y - 10, 20, 20); g.globalCompositeOperation = 'source-over';
  px(x - 2, y - 2, 4, 5, '#3a2a1a'); px(x - 1, y - 1 - f, 2, 3, LAMP_ORANGE);
}

/** A townsperson holding a lamp (玛格 has her lamplighting pole); facing -1 when turned away. */
function folk(e: Mon, x: number, y: number): void {
  const who = e.prop!.who;
  if (who === 'reynard') { knight(e, x, y, true); return; }
  if (who === 'paladin') { knight(e, x, y, false); return; }
  // turned away (fewer than five lit): back to the scene, in the shadow of the arch, lamp lowered behind the body
  const away = e.face < 0;
  if (away) g.globalAlpha = 0.55;
  if (!drawFolk(who, x, y, e.face)) drawLitPerson(who, x, y, e.face);
  g.globalAlpha = 1;
  if (who !== 'mag' && !away) lamp(x + 7 * e.face, y - Math.round(e.h * 0.45));
}

/** 雷纳德 (`lord`, about 62 tall: bare head, short blond hair) or one of his paladins (about 40, helmeted); sprites face right. */
function knight(e: Mon, x: number, y: number, lord: boolean): void {
  const h = e.h, walk = e.state === 'leave', s = walk ? Math.round(Math.sin(game.atime * 10) * 2) : 0; // the row walks in step
  const u = h / 40, r = (v: number): number => Math.round(v * u);
  g.save(); g.translate(x, 0); g.scale(e.face, 1); g.translate(-x, 0);
  // white cape behind, flaring towards the hem
  g.fillStyle = CAPE_D; g.beginPath(); g.moveTo(x - r(3), y - h * 0.76); g.lineTo(x - r(9), y - r(2)); g.lineTo(x - r(1), y - r(3)); g.lineTo(x + r(1), y - h * 0.76); g.fill();
  px(x - r(4), y - h * 0.76, r(3), h * 0.5, CAPE);
  // legs (greaves, dark-gold knee caps)
  px(x - r(4), y - h * 0.32, r(3), h * 0.32 + Math.min(0, s), IVORY_D); px(x + r(1), y - h * 0.32, r(3), h * 0.32 - Math.max(0, s), IVORY);
  px(x - r(4), y - h * 0.2, r(3), 1, DARK_GOLD); px(x + r(1), y - h * 0.2, r(3), 1, DARK_GOLD);
  // breastplate: dark-gold collar and belt, a sun line down the middle
  px(x - r(5), y - h * 0.72, r(10), h * 0.42, IVORY); px(x + r(3), y - h * 0.72, r(2), h * 0.42, IVORY_D);
  px(x - r(5), y - h * 0.72, r(10), 1, DARK_GOLD); px(x - r(5), y - h * 0.33, r(10), r(2), DARK_GOLD); px(x, y - h * 0.68, 1, h * 0.3, DARK_GOLD);
  px(x - r(6), y - h * 0.74, r(4), r(3), IVORY_D); px(x + r(2), y - h * 0.74, r(4), r(3), IVORY_D);
  // head
  if (lord) { ell(x, y - h * 0.82, r(4), r(4), SKIN); px(x - r(4), y - h * 0.9, r(8), r(2), BLOND); px(x - r(4), y - h * 0.88, r(2), r(3), BLOND); px(x + r(2), y - h * 0.82, 1, 1, '#2a1a14'); }
  else { ell(x, y - h * 0.84, r(4), r(5), IVORY); px(x - 1, y - h * 0.93, 2, h * 0.14, DARK_GOLD); px(x, y - h * 0.86, r(4), 1, '#1a1622'); }
  // tower shield on the front arm, an unlit holy lantern set in it
  const sx = x + r(5), top = y - h * 0.62, sh = h * 0.5, sw = r(5);
  px(x + r(3), y - h * 0.66, r(3), r(6), IVORY_D);
  px(sx, top, sw, sh, IVORY); px(sx, top, sw, 1, DARK_GOLD); px(sx, top + sh - 1, sw, 1, DARK_GOLD); px(sx + sw - 1, top, 1, sh, IVORY_D);
  px(sx + 1, top + sh * 0.3, sw - 2, r(3), LANTERN_OFF); px(sx + 1, top + sh * 0.3, sw - 2, 1, DARK_GOLD);
  g.restore();
}

/** The white banner pole: the church pennant at its top (ivory, dark-gold trim); standing, or cut (a stump, the rest lying). */
function pole(e: Mon, x: number, y: number): void {
  const h = e.h;
  if (e.state === 'broken') {
    px(x - 2, y - 10, 4, 10, WOOD); px(x + 1, y - 10, 1, 10, WOOD_D);
    px(x + 6, y - 3, h - 14, 3, WOOD); px(x + 6, y - 1, h - 14, 1, WOOD_D);
    px(x + h - 12, y - 7, 9, 6, IVORY); px(x + h - 12, y - 1, 9, 1, DARK_GOLD);
    return;
  }
  px(x - 2, y - h, 4, h, WOOD); px(x + 1, y - h, 1, h, WOOD_D);
  // cracks from the hits so far
  for (let i = 0; i < e.prop!.hits; i++) px(x - 2, y - 20 - i * 6, 3, 1, '#6a6050');
  ell(x, y - h - 1, 2, 2, DARK_GOLD);
  const wave = game.frozen ? 0 : Math.round(Math.sin(game.atime * 3) * 1);
  px(x + 2, y - h + 2, 12, 8 + wave, IVORY); px(x + 2, y - h + 2, 12, 1, DARK_GOLD); px(x + 7, y - h + 4, 3, 3, DARK_GOLD);
}

/** The sealed letter (a sun-marked wax seal): nailed on the pole, falling or lying on the road once cut, gone once kept. */
function letter(e: Mon, x0: number, y: number): void {
  if (e.state === 'kept') return;
  const x = x0 + Math.round(letterWobble()); // the hint shake near the pole (BACKLOG 54)
  const w = e.w, h = e.h;
  px(x - w / 2, y - h, w, h, LETTER); px(x - w / 2, y - h, w, 1, '#fff7e0'); px(x - w / 2, y - 1, w, 1, '#b9ad90');
  px(x - 1, y - h / 2 - 1, 3, 3, WAX); px(x, y - h / 2, 1, 1, DARK_GOLD);
  if (e.state === 'idle') px(x0, y - h - 1, 1, 2, '#6a6050'); // the nail
}

/** Draws a gate prop (folk, pole, letter) with its foot at `sx, sy`; false for other props. */
export function drawGateProp(e: Mon, sx: number, sy: number): boolean {
  const k = e.prop?.kind;
  if (k === 'folk') folk(e, sx, sy); else if (k === 'pole') pole(e, sx, sy); else if (k === 'letter') letter(e, sx, sy); else return false;
  return true;
}
