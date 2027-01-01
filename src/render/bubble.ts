// Speech bubble (docs/ART.md 特效·对白气泡): a small deep-indigo box with a dark-gold border and white text over the
// speaker's head, its tail pointing down at them; the hero's bubble has a starlight-gold border. Drawn at screen
// resolution so the text stays sharp; the font is never smaller than MIN_CSS CSS px on any screen. Left of the words the
// speaker's 对话头像 (BACKLOG 182, render/faces.ts), 图纸 and 请帖 a small sheet of paper.
import { DARK_GOLD, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { curBubble } from '../logic/bubbles';
import { cx, S, view } from './screen';
import { drawFace, FACE, hasFace } from './faces';
import { wrapWords } from '../logic/wrap';
import { PEOPLE } from '../logic/story';
import { hudInfo, msgRect, toView } from './hud';
import { lowBubble, lowRoom } from './tide';
import { cardInfo } from './absorb';
import { ui } from '../ui/uiState';
import { showOn } from './endingShow';
import { rideSeat } from './mount';
import { bannerBox, dodgeDown, dodgeUp, type Box } from '../logic/hudDodge';

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
/** docs/ART.md: 深靛 fill; 星光金 border for the hero (the hero's mark); white text. */
const INDIGO = '#232a4a', STAR_GOLD = '#ffd36b', TEXT = '#f4f1ea';
/** Font size in logical px where the screen is big enough, the smallest CSS size allowed, padding, tail height. */
const BASE = 7, MIN_CSS = 12.5, PAD = 4, TAIL = 5;
/** Gap above the head (logical px), so a raised weapon does not cover the box. */
const HEAD_GAP = 10;

/** The bubble on screen (for tests): line key, speaker, text, box and font size in CSS px. */
export const bubbleInfo = { cur: null as null | { key: string; who: string; text: string; x: number; y: number; w: number; h: number; fontCss: number; side: -1 | 0 | 1; /** the 对话头像's side in CSS px, 0 with none */ face: number; /** whose name stands over the words, '' none */ name: string } };
/** Off view (the 训练场, BACKLOG 102): the outward arrow's width and the gap to it; the 对话头像's side in a portrait view (24 elsewhere), logical px. */
const NAME = 0.8, NAME_CSS = 10, NAME_COL = '#d8b878', ARROW = 4, GAP = 2, FACE_P = 20;

/** The boss's HP bar, with the row of lamps under it (in a portrait view they are up in the HUD's strip). */
function barBox(): Box | null {
  const b = hudInfo.bossBar && toView(hudInfo.bossBar); return b && !view.top && game.boss?.tide?.lamps.length ? { ...b, h: b.h + 11 } : b;
}
/** What a bubble keeps off (BACKLOG 143, 182): the combo count, the banner, the boss's HP bar, the arrow pointing at the boss, the pickup lines; what has just been learnt (BACKLOG 306b). Only while the HUD is drawn. */
function hudBoxes(): (Box | null)[] {
  if (game.mode !== 'play' || showOn()) return [];
  const a = hudInfo.bossArrow;
  return [hudInfo.combo, game.banner ? bannerBox(view.w, view.top) : null, barBox(), cardInfo.rect && toView(cardInfo.rect), a && { x: a.x - 13, y: a.y - 10, w: 26, h: 20 }, msgRect()];
}


/**
 * Draws a bubble with `text` whose tail points at `ax, ay` (view coordinates); `a` is its opacity. `side` −1 / 1: the
 * speaker is off the left / right of the view (the 训练场): the box keeps to that edge and a small arrow points out past it
 * in place of the tail. `low` (the camera's left edge): a line from
 * 落星镇 far below, at the bottom of the picture beside the lamp (render/tide.ts). `right`: where the room for it ends (the
 * 落星镇 panel's left edge). With a `side` the speaker's name stands small over the words (docs/ART.md 贴边气泡的名字, BACKLOG 183b).
 */
function drawBox(key: string, who: string, text: string, ax: number, ay: number, a: number, side: -1 | 0 | 1 = 0, low?: number, right = view.w): void {
  const name = side ? PEOPLE[who]?.name ?? '' : '';
  const size = Math.max(BASE, MIN_CSS / view.css), fs = size * S;
  cx.font = '700 ' + fs + 'px ' + FONT; cx.textBaseline = 'middle'; cx.textAlign = 'left';
  // the picture's own room comes on top of the 200 the words had; the whole box still fits the room there is for it
  const pic = hasFace(who) ? (view.top ? FACE_P : FACE) : 0, aside = side ? ARROW + GAP + 2 : 0, room = low !== undefined ? lowRoom() : right - 6 - aside;
  const lines = wrapWords(text, (l) => cx.measureText(l).width, (Math.min(view.w - 16, 200 + pic, room) - pic - PAD * 2) * S);
  const lh = size * 1.35, small = name ? Math.max(size * NAME, NAME_CSS / view.css) : 0, nh = small * 1.3;
  let tw = Math.max(...lines.map((l) => cx.measureText(l).width)) / S;
  if (name) { cx.font = `700 ${small * S}px ${FONT}`; tw = Math.max(tw, cx.measureText(name).width / S); cx.font = `700 ${fs}px ${FONT}`; }
  const w = pic + tw + PAD * 2, words = lines.length * lh + nh, h = Math.max(words + PAD * 2, pic);
  const from = low !== undefined ? lowBubble(low, w) : null, y0 = from ? from.bottom - h : clamp(ay - TAIL - h, view.top + 2, view.top + VH - h - 2);
  if (from) { ax = from.tail; ay = from.bottom + TAIL; }
  const x = from ? from.x : side < 0 ? 2 + aside : side > 0 ? right - 2 - aside - w : clamp(ax - w / 2, 3, right - 3 - w);
  // off the combo count and the banner (BACKLOG 143), and off 残光's card: above it where there is room, else under it (BACKLOG 160)
  const box = { x: x - 1, y: y0 - 1, w: w + 2, h: h + 2 }, avoid = hudBoxes();
  const keys = side === 1 ? keysTop(box) : null; if (keys !== null) box.y = Math.max(view.top + 1, Math.min(box.y, keys - box.h - 2)); // off the touch keys at that edge (BACKLOG 227)
  const y = (dodgeUp(box, hudInfo.card, avoid, view.top + 1) ?? dodgeDown(box, [...avoid, hudInfo.card], view.top + VH - 1)) + 1;
  const border = who === 'hero' ? STAR_GOLD : DARK_GOLD;
  cx.globalAlpha = a;
  const tx = clamp(ax, x + 5, x + w - 5), ty = y + h, tipY = Math.max(ty + 1, Math.min(ay, ty + TAIL));
  // border, then fill (the tail is a small triangle under the box)
  cx.fillStyle = border; cx.fillRect((x - 1) * S, (y - 1) * S, (w + 2) * S, (h + 2) * S);
  if (!side) { cx.beginPath(); cx.moveTo((tx - 4) * S, ty * S); cx.lineTo(tx * S, (tipY + 1) * S); cx.lineTo((tx + 4) * S, ty * S); cx.closePath(); cx.fill(); }
  else offView(side, side < 0 ? x - 1 : x + w + 1, y + h / 2, border);
  cx.fillStyle = INDIGO; cx.fillRect(x * S, y * S, w * S, h * S);
  if (!side) { cx.beginPath(); cx.moveTo((tx - 3) * S, (ty - 0.5) * S); cx.lineTo(tx * S, tipY * S); cx.lineTo((tx + 3) * S, (ty - 0.5) * S); cx.closePath(); cx.fill(); }
  if (pic) drawFace(cx, who, x * S, (y + (h - pic) / 2) * S, pic * S);
  cx.fillStyle = TEXT; const y1 = y + (h - words) / 2;
  lines.forEach((l, i) => cx.fillText(l, (x + pic + PAD) * S, (y1 + nh + lh * (i + 0.5)) * S));
  if (name) { cx.font = `700 ${small * S}px ${FONT}`; cx.fillStyle = NAME_COL; cx.fillText(name, (x + pic + PAD) * S, (y1 + nh / 2) * S); }
  cx.globalAlpha = 1;
  bubbleInfo.cur = { key, who, text, x: view.left + x * view.css, y: view.topPx + y * view.css, w: w * view.css, h: h * view.css, fontCss: size * view.css, side, face: pic * view.css, name };
}

/** The top of the touch keys `box` would lie under (landscape: they stand over the picture), view px; null when none. */
function keysTop(box: Box): number | null {
  if (!ui.touchMode || view.top) return null;
  const at = [...document.querySelectorAll<HTMLElement>('#btns .b')].filter((b) => !b.hidden).map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0), c = view.css, L = (r: DOMRect): Box => ({ x: (r.left - view.left) / c, y: (r.top - view.topPx) / c, w: r.width / c, h: r.height / c });
  const hit = at.map(L).filter((k) => k.x < box.x + box.w && k.x + k.w > box.x); // the keys in its columns: it goes above all of them, not between two
  return hit.some((k) => k.y < box.y + box.h && k.y + k.h > box.y) ? Math.min(...hit.map((k) => k.y)) : null;
}

/** Off-view bubble's arrow, from the box's outer edge `ex` pointing off the view, centred on `my`. */
function offView(side: -1 | 1, ex: number, my: number, col: string): void {
  const ax = ex + side * GAP, tip = ax + side * ARROW;
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(ax * S, (my - 3) * S); cx.lineTo(tip * S, my * S); cx.lineTo(ax * S, (my + 3) * S); cx.closePath(); cx.fill();
}

/**
 * Draws the current bubble over its speaker; `cam` is the world camera used for this frame. A speaker off the view
 * (BACKLOG 102 in the 训练场, SPEC M5 1d everywhere) keeps the bubble at that edge with an arrow.
 */
export function drawBubble(cam: number): void {
  const b = curBubble(); bubbleInfo.cur = null;
  if (!b || game.mode !== 'play') return;
  const fade = clamp(Math.min(b.t / 0.15, (b.dur - b.t) / 0.2), 0, 1);
  if (b.low) { drawBox(b.key, b.who, b.text, 0, 0, fade, 0, cam); return; } // from 落星镇 far below (BACKLOG 166)
  const e = b.ent;
  // anchor: just above the speaker's head, in view coordinates (the portrait view is cropped at x0, under a HUD strip)
  const ax = e.x - cam - view.x0, ay = view.top + e.y - e.z - e.h - (e === W.hero ? rideSeat(W.hero) || 0 : 0) - HEAD_GAP;
  const side = e !== W.hero ? (ax < 0 ? -1 : ax > view.w ? 1 : 0) : 0;
  drawBox(b.key, b.who, b.text, ax, ay, fade, side);
}

/**
 * The 落星镇 bubble (BACKLOG 27; 168: what someone remembers): `at` is the speaker's head in buffer px. On a wide screen the
 * panel and its shade cover the right of the picture: the box stays left of them, and a speaker standing under them talks
 * from that edge, like one off the view.
 */
export function drawGuideBubble(g: { key: string; who: string; text: string }, at: { x: number; y: number }): void {
  const ax = at.x - view.x0, right = townRoom(), k = g.key + '@' + Math.round(right);
  // which of the two is settled as it comes up: 老霍克 walking past the edge does not make it jump (BACKLOG 183b)
  if (settled.k !== k) { settled.k = k; settled.side = ax > right - 5 ? 1 : 0; }
  drawBox(g.key, g.who, g.text, ax, view.top + at.y - 4, 1, settled.side, undefined, right);
}
/** The 落星镇 line up now (and the room there was) and where its bubble sits. */
const settled = { k: '', side: 0 as 0 | 1 };
/** View px from the left the 落星镇 panel leaves clear: up to its edge, and to where its shade gets dark (index.html: from 38% of the window to 58%); all of it on a portrait screen, where the panel is under the picture. */
function townRoom(): number {
  if (document.body.classList.contains('portrait')) return view.w;
  const p = document.querySelector('#ovTown .panel')?.getBoundingClientRect(); if (!p?.width) return view.w;
  return Math.min(view.w, (Math.min(p.left, innerWidth * 0.46) - view.left) / view.css);
}
