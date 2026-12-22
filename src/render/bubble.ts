// Speech bubble (docs/ART.md 特效·对白气泡): a small deep-indigo box with a dark-gold border and white text over the
// speaker's head, its tail pointing down at them; the hero's bubble has a starlight-gold border. Drawn at screen
// resolution so the text stays sharp; the font is never smaller than MIN_CSS CSS px on any screen.
import { DARK_GOLD, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { curBubble } from '../logic/bubbles';
import { cx, S, view } from './screen';
import { drawMasterMini } from './train';
import { drawTownMini } from './townPeople';
import { hudInfo } from './hud';
import { lowBubble } from './tide';
import { bannerBox, dodgeDown, dodgeUp } from '../logic/hudDodge';
import type { Actor } from '../logic/types';

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
/** docs/ART.md: 深靛 fill; 星光金 border for the hero (the hero's mark); white text. */
const INDIGO = '#232a4a', STAR_GOLD = '#ffd36b', TEXT = '#f4f1ea';
/** Font size in logical px where the screen is big enough, the smallest CSS size allowed, padding, tail height. */
const BASE = 7, MIN_CSS = 12.5, PAD = 4, TAIL = 5;
/** Gap above the head (logical px), so a raised weapon does not cover the box. */
const HEAD_GAP = 10;

/** The bubble on screen (for tests): line key, speaker, text, box and font size in CSS px. */
export const bubbleInfo = { cur: null as null | { key: string; who: string; text: string; x: number; y: number; w: number; h: number; fontCss: number; side: -1 | 0 | 1 } };
/** Off view (the 训练场, BACKLOG 102): the outward arrow's width, the likeness's side and the gaps between them, logical px. */
const ARROW = 4, PIC = 12, GAP = 2;

/** Splits the text into one line per sentence, then breaks lines wider than `maxW` (canvas px) between characters; a mark never starts a line, it hangs on the end of the one before (playtest 163). */
function wrap(text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const sent of text.match(/[^。！？]+[。！？]*/g) ?? [text]) {
    let line = '';
    for (const ch of sent) { if (line && !'，。！？、；：…'.includes(ch) && cx.measureText(line + ch).width > maxW) { out.push(line); line = ''; } line += ch; }
    if (line) out.push(line);
  }
  return out;
}

/**
 * Draws a bubble with `text` whose tail points at `ax, ay` (view coordinates); `a` is its opacity. `side` −1 / 1: the
 * speaker is off the left / right of the view (the 训练场): the box keeps to that edge, a small arrow points out past it
 * and the speaker's 12 px likeness (`pic`) sits beside the arrow, in place of the tail. `low` (the camera's left edge): a line from
 * 落星镇 far below, at the bottom of the picture beside the lamp (render/tide.ts). `right`: where the room for it ends (the
 * 落星镇 panel's left edge).
 */
function drawBox(key: string, who: string, text: string, ax: number, ay: number, a: number, side: -1 | 0 | 1 = 0, pic?: Mini, low?: number, right = view.w): void {
  const size = Math.max(BASE, MIN_CSS / view.css), fs = size * S;
  cx.font = '700 ' + fs + 'px ' + FONT; cx.textBaseline = 'middle'; cx.textAlign = 'left';
  const lines = wrap(text, Math.min(view.w - 16, 200) * S - PAD * 2 * S);
  const lh = size * 1.35, tw = Math.max(...lines.map((l) => cx.measureText(l).width)) / S;
  const w = tw + PAD * 2, h = lines.length * lh + PAD * 2;
  const aside = ARROW + GAP + PIC + GAP + 2, from = low !== undefined ? lowBubble(low, w) : null, y0 = from ? from.bottom - h : clamp(ay - TAIL - h, view.top + 2, view.top + VH - h - 2);
  if (from) { ax = from.tail; ay = from.bottom + TAIL; }
  const x = from ? from.x : side < 0 ? 2 + aside : side > 0 ? right - 2 - aside - w : clamp(ax - w / 2, 3, right - 3 - w);
  // off the combo count and the banner (BACKLOG 143), and off 残光's card: above it where there is room, else under it (BACKLOG 160)
  const box = { x: x - 1, y: y0 - 1, w: w + 2, h: h + 2 }, avoid = [hudInfo.combo, game.banner ? bannerBox(view.w, view.top) : null];
  const y = (dodgeUp(box, hudInfo.card, avoid, view.top + 1) ?? dodgeDown(box, [...avoid, hudInfo.card], view.top + VH - 1)) + 1;
  const border = who === 'hero' ? STAR_GOLD : DARK_GOLD;
  cx.globalAlpha = a;
  const tx = clamp(ax, x + 5, x + w - 5), ty = y + h, tipY = Math.max(ty + 1, Math.min(ay, ty + TAIL));
  // border, then fill (the tail is a small triangle under the box)
  cx.fillStyle = border; cx.fillRect((x - 1) * S, (y - 1) * S, (w + 2) * S, (h + 2) * S);
  if (!side) { cx.beginPath(); cx.moveTo((tx - 4) * S, ty * S); cx.lineTo(tx * S, (tipY + 1) * S); cx.lineTo((tx + 4) * S, ty * S); cx.closePath(); cx.fill(); }
  else offView(side, side < 0 ? x - 1 : x + w + 1, y + h / 2, border, pic);
  cx.fillStyle = INDIGO; cx.fillRect(x * S, y * S, w * S, h * S);
  if (!side) { cx.beginPath(); cx.moveTo((tx - 3) * S, (ty - 0.5) * S); cx.lineTo(tx * S, tipY * S); cx.lineTo((tx + 3) * S, (ty - 0.5) * S); cx.closePath(); cx.fill(); }
  cx.fillStyle = TEXT;
  lines.forEach((l, i) => cx.fillText(l, (x + PAD) * S, (y + PAD + lh * (i + 0.5)) * S));
  cx.globalAlpha = 1;
  bubbleInfo.cur = { key, who, text, x: view.left + x * view.css, y: view.topPx + y * view.css, w: w * view.css, h: h * view.css, fontCss: size * view.css, side };
}

/**
 * Off-view bubble's side pieces, from the box's outer edge `ex` outward: the speaker's likeness in a small dark-gold framed
 * square, then the arrow pointing off the view (both centred on `my`).
 */
function offView(side: -1 | 1, ex: number, my: number, col: string, pic?: Mini): void {
  const px0 = side < 0 ? ex - GAP - PIC : ex + GAP, py = Math.round(my - PIC / 2);
  cx.fillStyle = col; cx.fillRect((px0 - 1) * S, (py - 1) * S, (PIC + 2) * S, (PIC + 2) * S);
  cx.fillStyle = INDIGO; cx.fillRect(px0 * S, py * S, PIC * S, PIC * S);
  pic?.(px0, py, PIC, side < 0 ? 1 : -1); // facing the box
  const ax = side < 0 ? px0 - 1 - GAP : px0 + PIC + 1 + GAP, tip = ax + side * ARROW;
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(ax * S, (my - 3) * S); cx.lineTo(tip * S, my * S); cx.lineTo(ax * S, (my + 3) * S); cx.closePath(); cx.fill();
}

/** Draws a speaker's small likeness into the `size` px box at x, y (logical px of the screen canvas), facing `face`. */
type Mini = (x: number, y: number, size: number, face: 1 | -1) => void;
/** Draws `e`'s likeness (head and shoulders, half size) into a box of the screen canvas; render/scene.ts supplies it. */
export type ActorMini = (ctx: CanvasRenderingContext2D, e: Actor, x: number, y: number, size: number, k: number) => void;

/**
 * Draws the current bubble over its speaker; `cam` is the world camera used for this frame. A speaker off the view
 * (BACKLOG 102 in the 训练场, SPEC M5 1d everywhere) keeps the bubble at that edge with an arrow and their likeness
 * (a master's own small picture, anyone else drawn by `mini`).
 */
export function drawBubble(cam: number, mini?: ActorMini): void {
  const b = curBubble(); bubbleInfo.cur = null;
  if (!b || game.mode !== 'play') return;
  const fade = clamp(Math.min(b.t / 0.15, (b.dur - b.t) / 0.2), 0, 1);
  if (b.low) { drawBox(b.key, b.who, b.text, 0, 0, fade, 0, undefined, cam); return; } // from 落星镇 far below (BACKLOG 166)
  const e = b.ent;
  // anchor: just above the speaker's head, in view coordinates (the portrait view is cropped at x0, under a HUD strip)
  const ax = e.x - cam - view.x0, ay = view.top + e.y - e.z - e.h - HEAD_GAP;
  const side = e !== W.hero ? (ax < 0 ? -1 : ax > view.w ? 1 : 0) : 0;
  const who = (e as { prop?: { who?: string } }).prop?.who ?? '';
  const pic: Mini | undefined = !side ? undefined : (x, y, size, face) => { if (!drawMasterMini(cx, who, x, y, size, S, face)) mini?.(cx, e, x, y, size, S); };
  drawBox(b.key, b.who, b.text, ax, ay, fade, side, pic);
}

/**
 * The 落星镇 bubble (BACKLOG 27; 168: what someone remembers): `at` is the speaker's head in buffer px. On a wide screen the
 * panel and its shade cover the right of the picture: the box stays left of them, and a speaker standing under them talks
 * from that edge, like one off the view.
 */
export function drawGuideBubble(g: { key: string; who: string; text: string }, at: { x: number; y: number }): void {
  const ax = at.x - view.x0, right = townRoom(), side = ax > right - 5 ? 1 : 0;
  drawBox(g.key, g.who, g.text, ax, view.top + at.y - 4, 1, side, side ? (x, y, size, face) => drawTownMini(cx, g.who, x, y, size, S, face) : undefined, undefined, right);
}
/** View px from the left the 落星镇 panel leaves clear: up to its edge, and to where its shade gets dark (index.html: from 38% of the window to 58%); all of it on a portrait screen, where the panel is under the picture. */
function townRoom(): number {
  if (document.body.classList.contains('portrait')) return view.w;
  const p = document.querySelector('#ovTown .panel')?.getBoundingClientRect(); if (!p?.width) return view.w;
  return Math.min(view.w, (Math.min(p.left, innerWidth * 0.46) - view.left) / view.css);
}
