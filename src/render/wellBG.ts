// 百星井's rooms (BACKLOG 150, docs/ART.md 场景·百星井): each room keeps its dungeon's middle ground and ground, but the far
// layer is the shaft's wall — deep indigo and night-ink rough stone, slanting timber braces, star dust in the cracks (a few
// dots, then thin lines from floor 5, glowing veins from floor 10); floors 1–2 see a little night sky through the 井口
// (a ring of stars, a small sky hole, no moon). From floor 4 half the middle ground (the floor's seed picks the side) is
// another dungeon's silhouette behind a thin cold cyan crack, and a thin 夜雾 lies along the bottom; from floor 8 the
// ground is pieced from the two as well. Two shaft walls run down the edges of the screen with old, unlit lamp hooks.
// Everything here is read from logic/wellLook.ts (the floor as built), never from the game's random stream.
import { ROOM, VW, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { wellLook, type WellLook, type WellShape } from '../logic/wellLook';
import { g, px, ell } from './gfx';
import { view } from './screen';
import { floorBanner } from '../logic/well';

// docs/ART.md palette: 夜墨, 深靛, 石墙灰, 木褐, 星光金, 冷青
const INK = '#0b0d18', INDIGO = '#232a4a', STONE = '#4a4a5a', WOOD = '#6b4a2f', WOOD_D = '#3e2a1a', GOLD = '#ffd36b', GOLD_L = '#fff3d6', CYAN = '#5fd0e0';
const STONES = ['#161a2e', '#1b2038', '#141729', '#20263f', '#191d33'];
/** The far wall scrolls slower than the middle ground (render/background.ts, 0.6). */
const FAR = 0.3, MID = 0.6;
const farC = document.createElement('canvas');
let farKey = -1;

/** Tests: the last frame's seam and visible columns (buffer px), null when nothing bled in. */
export const wellDrawn = { seam: null as number | null, x0: 0, w: VW };

/** The look of the room now (null outside the well). */
export const lookNow = (): WellLook | null => (game.well ? wellLook(game.well.floor, game.room, W.D) : null);

/** A floor's banner from floor `bleed` on: a thin cold cyan line under it (docs/ART.md 下井的 HUD: this floor has started to come apart). */
export const floorLine = (text: string): boolean => !!game.well && text === floorBanner(game.well.d) && !!lookNow()?.line;

/** The shaft's far wall for this floor, drawn once per floor (its stones, braces and dust from the floor's own number). */
function farWall(L: WellLook): void {
  const key = L.key ^ (L.d << 3);
  if (key === farKey) return;
  farKey = key;
  const FW = Math.ceil(VW + (ROOM.w - VW) * FAR) + 16, FH = ROOM.top + 2;
  farC.width = FW; farC.height = FH;
  const f = farC.getContext('2d')!, r = makeLcg(L.key || 1);
  const gr = f.createLinearGradient(0, 0, 0, FH); gr.addColorStop(0, INK); gr.addColorStop(1, INDIGO); f.fillStyle = gr; f.fillRect(0, 0, FW, FH);
  // rough stone: rows of uneven blocks, dark seams, a grey lip here and there
  for (let y = 0; y < FH;) {
    const rh = 9 + Math.floor(r() * 9);
    for (let x = -Math.floor(r() * 20); x < FW;) {
      const bw = 14 + Math.floor(r() * 26);
      f.globalAlpha = 0.55 + (y / FH) * 0.35; f.fillStyle = STONES[Math.floor(r() * STONES.length)]; f.fillRect(x + 1, y + 1, bw - 2, rh - 2);
      if (r() < 0.25) { f.fillStyle = STONE; f.globalAlpha = 0.35; f.fillRect(x + 2, y + 1, bw - 5, 1); }
      x += bw;
    }
    f.globalAlpha = 1; f.fillStyle = INK; f.fillRect(0, y, FW, 1);
    y += rh;
  }
  // slanting timber braces: a post and a strut leaning off it, every so often
  for (let x = 40 + Math.floor(r() * 40); x < FW; x += 120 + Math.floor(r() * 50)) {
    const lean = r() < 0.5 ? 1 : -1;
    f.fillStyle = WOOD_D; f.fillRect(x - 3, 0, 6, FH); f.fillStyle = WOOD; f.fillRect(x - 2, 0, 4, FH); f.fillStyle = WOOD_D; f.fillRect(x - 2, 0, 1, FH);
    for (let y = 20 + Math.floor(r() * 20); y < FH - 30; y += 70) {
      f.strokeStyle = WOOD_D; f.lineWidth = 5; f.beginPath(); f.moveTo(x, y); f.lineTo(x + lean * 46, y + 40); f.stroke();
      f.strokeStyle = WOOD; f.lineWidth = 3; f.stroke();
      f.fillStyle = '#2a2630'; f.fillRect(x - 1, y - 1, 3, 3); // the iron pin
    }
  }
  // star dust in the cracks: more and brighter the deeper (docs/ART.md: dots → thin lines → glowing veins)
  const bright = Math.min(1, 0.45 + L.d * 0.04), dots = [12, 30, 46][L.dust];
  for (let i = 0; i < dots; i++) { f.globalAlpha = bright * (0.5 + r() * 0.5); f.fillStyle = r() < 0.2 ? GOLD_L : GOLD; f.fillRect(Math.floor(r() * FW), Math.floor(r() * FH), 1, 1); }
  const vein = (len: number, glow: boolean): void => {
    let x = r() * FW, y = 20 + r() * (FH - 30);
    const pts: [number, number][] = [[x, y]], n = Math.ceil(len / 6);
    for (let k = 0; k < n; k++) { x += 4 + r() * 4; y += r() * 5 - 2.5; pts.push([x, y]); }
    const line = (w: number, c: string, a: number): void => { f.globalAlpha = a; f.strokeStyle = c; f.lineWidth = w; f.beginPath(); pts.forEach(([a1, b1], k) => (k ? f.lineTo(a1, b1) : f.moveTo(a1, b1))); f.stroke(); };
    if (glow) { line(6, GOLD, 0.12 * bright); line(3, GOLD, 0.3 * bright); }
    line(1, glow ? GOLD_L : GOLD, bright);
  };
  if (L.dust >= 1) for (let i = 0; i < 14; i++) vein(16 + r() * 24, false); // floor 5 on: thin lines along the cracks
  if (L.dust >= 2) for (let i = 0; i < Math.round(FW / 45); i++) vein(90 + r() * 140, true); // floor 10 on: glowing veins across the wall
  f.globalAlpha = 1;
}

/** Floors 1–2: the 井口 far overhead, a small round of night sky — a ring of stars and a small sky hole in the middle. No moon. */
function sky(cam: number): void {
  const x = Math.round(VW / 2 - cam * 0.1);
  const y = 16;
  ell(x, y, 74, 28, '#141a3a'); ell(x, y, 68, 24, INK);
  for (let i = 0; i < 14; i++) { const a = Math.PI * 2 * i / 14; px(x + Math.cos(a) * 52, y + Math.sin(a) * 16, 1, 1, '#c9d2ee'); }
  ell(x, y, 9, 6, INDIGO); ell(x, y, 7, 5, '#050509');
  for (const dx of [-3, 1, 4]) px(x + dx, y + 4, 1, 3 + (dx & 3), INDIGO); // ink dripping from the hole
}

/** One dungeon's silhouette (docs/ART.md 场景 table), night ink with a cold cyan rim, at `x` standing on `base`. */
function shape(s: WellShape, x: number, base: number, i: number): void {
  const fill = (a: number, b: number, w: number, h: number): void => { px(a, b, w, h, INK); px(a, b, w, 1, CYAN); };
  g.globalAlpha = 0.9;
  if (s === 'trees' || s === 'bones') { // 黑泥洼's dead trees / 灰烬林's bone-like ones
    const h = 60 + (i % 3) * 14; fill(x - 2, base - h, 5, h);
    for (let k = 0; k < 3; k++) { const y = base - h + 10 + k * 14, d = (k % 2 ? 1 : -1) * (s === 'bones' ? 12 : 16); fill(Math.min(x, x + d), y, Math.abs(d), 2); fill(x + d - (d > 0 ? 2 : 0), y - 6, 2, 6); }
  } else if (s === 'timber') { fill(x - 18, base - 56, 4, 56); fill(x + 14, base - 56, 4, 56); fill(x - 22, base - 60, 44, 5); } // 旧矿坑's supports
  else if (s === 'gears') { const r = 16 + (i % 2) * 8; ell(x, base - 30, r + 3, r + 3, CYAN); ell(x, base - 30, r + 2, r + 2, INK); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; px(x + Math.cos(a) * (r + 3) - 2, base - 30 + Math.sin(a) * (r + 3) - 2, 4, 4, INK); } ell(x, base - 30, 4, 4, INDIGO); }
  else if (s === 'pillars') { fill(x - 6, base - 70, 12, 70); fill(x - 9, base - 74, 18, 4); fill(x + 20, base - 54, 2, 10); ell(x + 21, base - 42, 5, 3, INK); } // 黄铜大厅's columns and a chandelier
  else if (s === 'gate') { fill(x - 30, base - 64, 60, 64); for (let k = 0; k < 5; k++) fill(x - 30 + k * 14, base - 70, 8, 6); px(x - 10, base - 40, 20, 40, INDIGO); } // 王道关's wall and gate
  else if (s === 'spire') { for (let k = 0; k < 6; k++) fill(x - 8 + k, base - 90 + k * 12, 16 - k * 2 + k * 4, 12); ell(x + 2, base - 50, 8, 8, INDIGO); } // 星塔
  else if (s === 'arches') { fill(x - 24, base - 60, 6, 60); fill(x + 18, base - 60, 6, 60); g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); g.arc(x, base - 60, 21, Math.PI, 0); g.stroke(); for (let k = 0; k < 4; k++) px(x - 4, base - 56 + k * 5, 2, 3, STONE); } // 审判庭's arches and chains
  else if (s === 'crystal') { for (let k = 0; k < 3; k++) fill(x - 20 + k * 14, base - 20 - k * 12, 26, 4); } // 星阶's steps
  else if (s === 'frames') { fill(x - 16, base - 58, 2, 58); fill(x + 14, base - 58, 2, 58); fill(x - 16, base - 58, 32, 2); for (let k = 0; k < 4; k++) px(x, base - 56 + k * 4, 2, 3, STONE); } // 观星台's ritual frames
  else if (s === 'ripples') { g.strokeStyle = CYAN; g.lineWidth = 1; for (let k = 0; k < 4; k++) { const r = 34 - k * 7; ell(x, base - 12, r, r * 1.5, k % 2 ? INDIGO : INK); g.beginPath(); g.ellipse(x, base - 12, r, r * 1.5, 0, Math.PI, 0); g.stroke(); } } // 天洞's ripples, one arc inside another
  g.globalAlpha = 1;
}

/** Where the two dungeons meet: near the middle of what is on screen (a portrait view shows only part of the buffer), sliding a little as the camera moves; on screen at every camera. */
export const seamAt = (cam: number): number => Math.round(view.x0 + view.w / 2 + ((ROOM.w - VW) / 2 - cam) * MID * 0.5 * view.w / VW);

/** The screen columns [a, b) the other dungeon takes (null: none), and where the middle ground's crack is. */
function bleedSpan(L: WellLook, seam: number): [number, number] | null {
  if (L.bleed === null) return null;
  return L.side === 'l' ? [-1, seam] : [seam, VW + 1];
}

/**
 * The room's backdrop: the shaft's far wall, then `back` (the dungeon's middle ground and ground, render/background.ts and
 * the dungeons' own scenery) kept below the wall's top `mid` and out of the half the other dungeon takes, then that
 * dungeon's silhouettes and the crack, the pieced ground, the side walls and the 夜雾 along the bottom.
 */
export function drawWellBG(cam: number, back: () => void): void {
  const L = lookNow(); if (!L) { back(); return; }
  const Lk = W.D.well.look, ground = ROOM.top - 4;
  farWall(L); g.drawImage(farC, -Math.round(cam * FAR), 0);
  if (L.sky) sky(cam);
  const seam = seamAt(cam), span = bleedSpan(L, seam);
  Object.assign(wellDrawn, { seam: span ? seam : null, x0: view.x0, w: view.w });
  g.save(); g.beginPath();
  if (span) { const [a, b] = L.side === 'l' ? [seam, VW] : [0, seam]; g.rect(a, Lk.mid, b - a, VH - Lk.mid); g.rect(span[0], ground, span[1] - span[0], VH - ground); }
  else g.rect(0, Lk.mid, VW, VH - Lk.mid);
  g.clip(); back(); g.restore();
  // the middle ground's top edge: a ragged rock lip where the far wall shows above it
  for (let x = 0; x < VW; x += 6) { const h = 2 + ((x * 7 + L.key) % 5); if (!span || x < span[0] || x >= span[1]) px(x, Lk.mid - 1, 6, h, INK); }
  if (span && L.shape) {
    const from = Math.max(span[0], -40), to = Math.min(span[1], VW + 40), off = -((cam * MID) % 90);
    for (let x = off, i = 0; x < VW + 90; x += 90, i++) if (x + 30 > from && x - 30 < to) shape(L.shape, x + 45, ground, i);
    // the crack: a thin jagged cold cyan line down the seam, a faint glow either side
    g.globalAlpha = 0.25; px(seam - 2, Lk.mid, 5, ground - Lk.mid, CYAN); g.globalAlpha = 1;
    for (let y = Lk.mid; y < ground; y += 4) px(seam + ((y * 13 + L.key) % 3) - 1, y, 1, 4, CYAN);
  }
  if (L.floorMix) floorMix(L, cam, ground);
  sides(L, ground);
  fog(L);
}

/** From floor 8: the other dungeon's half of the ground, darker, in big slabs, with a crack along the join. */
function floorMix(L: WellLook, cam: number, ground: number): void {
  const seam = seamAt(cam), [a, b] = L.side === 'l' ? [0, seam] : [seam, VW];
  if (b <= a) return;
  g.globalAlpha = 0.45; px(a, ground, b - a, VH - ground, INK); g.globalAlpha = 0.18;
  const rows = [ground + 6, ground + 20, ground + 40, ground + 66, VH];
  for (let i = 0; i < rows.length - 1; i++) {
    px(a, rows[i], b - a, 1, CYAN);
    const tw = 44 + i * 14;
    for (let x = -((cam + i * 17) % tw) + Math.floor(a / tw) * tw; x < b; x += tw) if (x >= a) px(x, rows[i] + 1, 1, rows[i + 1] - rows[i] - 1, CYAN);
  }
  g.globalAlpha = 1;
  if (seam > 0 && seam < VW) for (let y = ground; y < VH; y += 3) px(seam + ((y * 7) % 3) - 1, y, 1, 3, CYAN);
}

/** The two shaft walls down the edges of what is on screen, with the 掘井队's old lamp hooks (unlit: fire only on the 井灯). */
function sides(L: WellLook, ground: number): void {
  const w = W.D.well.look.wall;
  for (const x of [view.x0, view.x0 + view.w - w]) {
    const inner = x === view.x0 ? x + w - 2 : x;
    px(x, 0, w, VH, INK);
    for (let y = (L.key % 9); y < VH; y += 11) { px(x + 1, y, w - 2, 1, '#05060c'); px(x + 2 + ((y * 5) % (w - 6)), y + 2, 3, 1, INDIGO); }
    px(inner, 0, 2, VH, INDIGO);
    const dir = x === view.x0 ? 1 : -1;
    for (let y = 40; y < ground; y += 58) {
      const hx = dir > 0 ? x + w : x - 6;
      px(hx, y, 6, 2, '#2a2630'); px(dir > 0 ? hx + 4 : hx, y, 2, 6, '#2a2630');
      px(dir > 0 ? hx + 2 : hx - 2, y + 6, 6, 7, '#2a2630'); px(dir > 0 ? hx + 3 : hx - 1, y + 7, 4, 5, '#3a3440');
    }
  }
}

/** From floor 4: a thin 夜雾 along the bottom of the screen (night ink, a cold cyan edge), under everyone. */
function fog(L: WellLook): void {
  if (!(L.fog > 0)) return;
  const top = VH - L.fog, t = game.atime;
  // all of it inside the band (docs/ART.md: at most 12 px): fading in at the top, darkest at the bottom
  const gr = g.createLinearGradient(0, top, 0, VH);
  gr.addColorStop(0, 'rgba(20,40,56,.35)'); gr.addColorStop(0.4, 'rgba(11,13,24,.75)'); gr.addColorStop(1, 'rgba(11,13,24,.97)');
  g.fillStyle = gr; g.fillRect(0, top, VW, L.fog);
  // slow drifting billows inside the band, a cold cyan rim on their tops
  g.save(); g.beginPath(); g.rect(0, top, VW, L.fog); g.clip();
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 61 + t * (6 + (i % 3) * 3)) % (VW + 80)) - 40, ry = Math.max(2, L.fog * 0.45), by = top + ry + 1 + Math.sin(t * 0.7 + i), rx = 22 + (i % 4) * 8;
    g.globalAlpha = 0.5; ell(bx, by, rx, ry, INK); g.globalAlpha = 0.3; g.strokeStyle = CYAN; g.lineWidth = 1; g.beginPath(); g.ellipse(bx, by, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  }
  g.restore();
  g.globalAlpha = 0.45;
  for (let x = 0; x < VW; x += 2) px(x, Math.round(top + 1.5 + Math.sin(x * 0.07 + t * 0.8) * 1.5), 2, 1, CYAN);
  g.globalAlpha = 1;
}
