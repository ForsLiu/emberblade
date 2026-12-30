// BACKLOG 141 (docs/ART.md 界面·战斗里的装备一排, SPEC M5.5 1a): the gear row under the buffs (armor set, accessory set,
// 史诗 weapon) and the name tag over the hero when one of them goes off. What it shows comes from logic/gearHud.ts.
import { W, game } from '../logic/state';
import { DARK_GOLD } from '../logic/consts';
import { cellFlash, cellLabel, gearCells, gearTags, type GearCell } from '../logic/gearHud';
import { phaseTurn } from '../logic/elementGear';
import { MARKS } from '../logic/reaction';
import { clamp } from '../logic/util';
import { MARK_COL } from './elementOutfit';
import { puzzled } from './rows';
import { cx, S, view } from './screen';
import { hudInfo, R, T } from './hud';

const IVORY = '#efe6d8', EPIC_GOLD = '#ffd23f', STARLIGHT = '#fff6d8', DOT_OFF = '#3a3058', BG = 'rgba(11,8,16,.62)';
/** The smallest HUD words on a portrait phone, CSS px. */
export const MIN_CSS = 8;
/** A cell's box in CSS px (e2e: it must not cover the bars, the skill keys or the boss bar). */
export type Box = { x: number; y: number; w: number; h: number };
export const gearRowInfo = { cells: [] as (Box & { id: string; /** its words' size in CSS px, 0 with none */ font: number })[] };

/** A small 4-point star of `r` px centred on (x, y). */
function star(x: number, y: number, r: number, col: string): void {
  cx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, d = i % 2 ? r * 0.35 : r; cx.lineTo((x + Math.cos(a) * d) * S, (y + Math.sin(a) * d) * S); }
  cx.closePath(); cx.fillStyle = col; cx.fill();
}
/** A set's 7×7 mark at (x, y) top-left: filled, or a hollow ring for an accessory set. */
function mark(x: number, y: number, col: string, ring?: boolean, pip?: string): void {
  if (!ring) { R(x - 0.5, y - 0.5, 8, 8, '#0b0810'); R(x, y, 7, 7, col); if (pip) R(x + 2, y + 2, 3, 3, pip); return; }
  cx.beginPath(); cx.arc((x + 3.5) * S, (y + 3.5) * S, 2.6 * S, 0, Math.PI * 2); cx.lineWidth = 1.6 * S; cx.strokeStyle = col; cx.stroke();
}
/**
 * One piece-count dot: filled in the set's colour when lit; else a hollow deep-indigo dot, or for a set listed in
 * view.goldDots (灰烬: a stone-grey mark the indigo would vanish against, docs/ART.md) a thin, dim dark gold ring.
 */
function dot(x: number, y: number, col: string, lit: boolean, gold: boolean): void {
  cx.beginPath(); cx.arc(x * S, y * S, 1.3 * S, 0, Math.PI * 2);
  if (lit) { cx.fillStyle = col; cx.fill(); return; }
  if (gold) { const a = cx.globalAlpha; cx.globalAlpha = a * 0.6; cx.lineWidth = Math.max(1, 0.45 * S); cx.strokeStyle = DARK_GOLD; cx.stroke(); cx.globalAlpha = a; return; }
  cx.lineWidth = Math.max(1, 0.6 * S); cx.strokeStyle = DOT_OFF; cx.stroke();
}

/** The gear row from (x, y) top-left, left to right; returns the right edge. Narrow views (portrait) drop the names. */
export function drawGearRow(x: number, y: number): number {
  const narrow = view.w < W.D.view.narrow; gearRowInfo.cells = [];
  for (const c of gearCells()) { const w = drawCell(c, x, y, narrow); x += w + 3; }
  return x;
}
function drawCell(c: GearCell, x: number, y: number, narrow: boolean): number {
  const H = 11, size = narrow ? Math.max(5.5, MIN_CSS / view.css) : 4.5; // portrait: a size up (playtest 141), never under 8 CSS px (docs/ART.md 竖屏 HUD 的小字, BACKLOG 183b)
  const text = cellLabel(c, narrow);
  cx.font = `800 ${Math.max(9, Math.round(size * S))}px sans-serif`; // width estimate before drawing (T sets the real font)
  const lead = c.kind === 'epic' ? 7 : 9, tw = text ? cx.measureText(text).width / S : 0, w = Math.ceil(lead + tw + (text ? 3 : 0));
  R(x, y, w, H, BG);
  cx.globalAlpha = c.dim ? 0.42 : 1;
  const turn = c.kind === 'epic' && !c.dim ? phaseTurn() : null;
  if (c.kind === 'epic') star(x + 3.5, y + (turn === null ? H / 2 : 4.4), 2.6, EPIC_GOLD);
  else {
    mark(x + 1, y + 1, c.mark ?? IVORY, c.ring, W.D.sets[c.id]?.pip);
    const gold = W.D.view.goldDots.includes(c.id);
    c.tiers.forEach((t, i) => dot(x + 2.5 + i * 3.6 + (c.ring ? 0.5 : 0), y + 9.6, c.mark ?? IVORY, c.lit.includes(t), gold));
  }
  if (turn !== null) MARKS.forEach((k, i) => { const lit = i < turn; cx.beginPath(); cx.arc((x + 2.5 + i * 3.6) * S, (y + 9.4) * S, 1.4 * S, 0, Math.PI * 2); cx.fillStyle = lit ? MARK_COL[k] : DOT_OFF; cx.fill(); }); // 三相: how many of the three are lit
  if (text) T(text, x + (turn === null ? lead : Math.max(lead, 8)), y + (c.kind === 'epic' ? (turn === null ? H / 2 : 4.4) : 4.6), size, IVORY, 'left', 800);
  cx.globalAlpha = 1;
  const f = cellFlash(c);
  if (f > 0) { // starlight over the cell and round its edge (the edge shows on a starlight-marked set too)
    cx.globalAlpha = f * 0.45; R(x, y, w, H, STARLIGHT); cx.globalAlpha = f;
    R(x - 1, y - 1, w + 2, 1, STARLIGHT); R(x - 1, y + H, w + 2, 1, STARLIGHT); R(x - 1, y, 1, H, STARLIGHT); R(x + w, y, 1, H, STARLIGHT); cx.globalAlpha = 1;
  }
  gearRowInfo.cells.push({ id: c.id, x: view.left + x * view.css, y: view.topPx + y * view.css, w: w * view.css, h: H * view.css, font: text ? size * view.css : 0 });
  return w;
}

/** How much higher they go, px, while somebody beside him has a mark over the head: clear of it (playtest 305). */
export const tagLift = (h: { x: number; y: number }): number => (W.ents.some((e) => puzzled(e) && Math.abs(e.x - (h.x - 34)) < 48 && Math.abs(e.y - h.y) < 30) ? 16 : 0);
/** The name tags over the hero's head, a little to the left, fading over view.fxTag.life s; drawn under the numbers. */
export function drawGearTags(): void {
  const h = W.hero; if (!h) return;
  const tags = gearTags(), life = W.D.view.fxTag.life;
  const lift = tagLift(h);
  tags.forEach((g, i) => {
    const t = game.atime - g.at, a = 1 - clamp((t - life * 0.5) / (life * 0.5), 0, 1); if (a <= 0) return;
    const x = h.x - game.camX - view.x0 - 12, y = view.top + h.y - h.z - 50 - lift - t * 10 - (tags.length - 1 - i) * 8;
    cx.globalAlpha = a;
    T(g.text, x, y, view.w < W.D.view.narrow ? 6 : 5, IVORY, 'right', 800);
    const w = cx.measureText(g.text).width / S;
    if (g.star) star(x - w - 4, y, 2.4, EPIC_GOLD); else if (g.mark) mark(x - w - 8, y - 3.5, g.mark, g.ring, g.pip);
  });
  cx.globalAlpha = 1;
}

/** A line under the status whose info is up (BACKLOG 272): the row shuffles while it stays with that one. */
export function drawRead(): void {
  const r = hudInfo.read, b = r && hudInfo.states.find((s) => s.id === r.id && s.who === r.who); if (!b) return;
  const x = (b.x - view.left) / view.css, y = (b.y + b.h - view.topPx) / view.css; R(x - 0.5, y - 0.5, b.w / view.css + 1, 2, '#0b0810'); R(x, y, b.w / view.css, 1, IVORY);
}
