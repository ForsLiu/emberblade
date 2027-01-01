// 训练场 (BACKLOG 49, docs/ART.md 训练场 and the three masters' cards): the guild's back yard (the 修炼场 yard, which now
// has the weapon racks and the beacon tower too: render/yard.ts) with the wooden door back to the guild on the right, and the three
// masters standing left of their posts. The masters wear none of the hero's starlight white-gold (docs/ART.md).
import { DARK_GOLD, ROOM, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { STORY } from '../logic/story';
import { signUp } from '../logic/train';
import { TXT } from '../logic/text';
import { clamp } from '../logic/util';
import type { Mon } from '../logic/types';
import { g, px, ell, drawTo } from './gfx';
import { BALES, drawYard } from './yard';
import { tone, type Ramp } from './figure';
import { view } from './screen';
import { T } from './hud';
import { GUN_MASTERS } from './gunMasters';
import { MAGE_MASTERS } from './mageMasters';
import { drawHerShadow, KNIFE_MASTERS } from './knifeMasters';
import { aside, drawOldDragon, KNIGHT_MASTERS, lampLit } from './knightMasters';

/** Where on the fence 渡鸦夫人's shadow sits: clear of her and of her bubble. */
const SHADOW = 198;
const GATE: Ramp = ['#7c5c3c', '#54402c', '#33261c'], WOOD = '#6b4a2e', WOOD_L = '#8a6340', WOOD_D = '#4a321e', IRON = '#4a4a55';
/** 乌尔夫: blood red tattoos, wolf pelt in stone-wall grey and deep indigo, wood-brown belts, red bandages. */
const BLOOD = '#b3202a', PELT = '#5f5d6b', PELT_D = '#3a3a52', INDIGO = '#2a2a4a', BEARD = '#d6d2c8', SKIN = '#c89068', SKIN_D = '#a8704c';
/** 莫甘: stone grey and deep indigo robe, the ghost-blue lantern (#bcd7ff, not lamp orange), rust-brown old swords. */
const ROBE = '#55525e', ROBE_D = '#3e3c48', GHOST = '#bcd7ff', RUST = '#7a4a2a', RUST_L = '#9a6440', CHIN = '#d8d0c8', MUD = '#3a3026';
/** 凯瑟琳: ivory and a bright star-tower blue, dark gold crest, grey-white (not starlight) silver hair. */
const IVORY = '#e8e0cc', IVORY_D = '#bdb4a0', BLUE = '#4a6ad0', BLUE_D = '#34489a', SILVER = '#c8c8d0', SILVER_D = '#9a9aa6', STEEL = '#a8acb8';

/** The wooden door back to the guild, at the right end of the yard. */
function door(cam: number): void {
  const x = Math.round(ROOM.w - 34 - cam), y = ROOM.top - 1; if (x < -60 || x > VW + 60) return;
  for (const q of [-29, 21]) tone(x + q, y - 72, 8, 73, GATE); tone(x - 33, y - 80, 66, 9, GATE); px(x - 21, y - 71, 42, 72, '#1a1310');
  for (let i = 0; i < 4; i++) { tone(x - 20 + i * 10, y - 70, 9, 70, [WOOD, WOOD_D, '#33241a']); for (let j = 0; j < 3; j++) px(x - 17 + i * 10, y - 60 + j * 21 + i * 3, 1, 9, WOOD_D); } // planks
  for (const j of [-58, -18]) { px(x - 20, y + j, 36, 4, IRON); px(x - 20, y + j, 36, 1, '#7a7a88'); ell(x + 15, y + j + 2, 3, 3, IRON); for (let i = 0; i < 4; i++) px(x - 17 + i * 9, y + j + 2, 1, 1, '#9a9aa8'); }
  ell(x + 13, y - 35, 3, 3, '#7a7a88'); ell(x + 13, y - 35, 1, 1, '#1a1310');
}

/**
 * The board by the door (SPEC M3.6 5., docs/STORY.md M3.6 转职): a small wooden board on a post at `train.sign`, with
 * its words in small print over it (界面小字, not a bubble), right-aligned so they stay clear of the door. Only while
 * 拜师 cannot happen yet.
 */
function sign(cam: number): void {
  // the board itself always stands (background, docs/ART.md 训练场): about 16 × 12, wood brown, dark gold nails; only its words go once 拜师 can happen
  const x = Math.round(STORY.train.sign - cam), y = ROOM.top + 4; if (x < -200 || x > VW + 60) return;
  px(x - 1, y - 22, 3, 22, WOOD_D); px(x - 8, y - 30, 16, 12, WOOD); px(x - 8, y - 30, 16, 1, WOOD_L); px(x - 8, y - 19, 16, 1, WOOD_D);
  for (let i = 0; i < 2; i++) px(x - 5, y - 26 + i * 3, 10 - i * 4, 1, '#2a2018'); // scratched lines on the board
  px(x - 7, y - 29, 1, 1, DARK_GOLD); px(x + 6, y - 29, 1, 1, DARK_GOLD); px(x - 7, y - 21, 1, 1, DARK_GOLD); px(x + 6, y - 21, 1, 1, DARK_GOLD);
}
/**
 * The board's words, in small print over the scene at screen resolution (like the bubbles, so they stay sharp on any
 * screen), right-aligned to the board's right edge so they stay clear of the door.
 */
export function drawTrainSign(cam: number): void {
  if (!signUp() || game.train?.near === 'ivy') return; // beside 艾薇 her post comes from right under it (BACKLOG 290)
  const x = Math.round(STORY.train.sign - cam) - view.x0, y = view.top + ROOM.top + 4 - 38; if (x < -200 || x > view.w + 200) return;
  T(TXT.trainSign, x + 8, y, Math.max(7, 9 / view.css), '#efe6d2', 'right', 700);
}

/** The 训练场 backdrop: the yard (sky, rooftops, beacon tower, fence with lamps, weapon racks, sand), the door and the board. */
export function drawTrainBG(cam: number): void { const old = W.ents.some((e) => e.prop?.who === 'roland'); drawYard(cam, old ? lampLit() : 1); if (old) drawOldDragon(cam); door(cam); sign(cam); angry(cam); if (W.ents.some((e) => e.prop?.who === 'corva')) drawHerShadow(SHADOW - cam, ROOM.top); }
/** 伊莎贝拉 worked up (BACKLOG 272, docs/ART.md): while she speaks, one end of the straw bales behind her smokes and the other is white with frost. */
function angry(cam: number): void {
  const b = game.talk[0], who = b && (b.ent as Mon).prop; if (who?.kind !== 'master' || who.who !== 'isabella') return; const x = BALES[0] - cam, y = ROOM.top, a = g.globalAlpha, t = game.atime;
  for (let i = 0; i < 5; i++) px(x + 1 + i * 2, y - 14 + ((i * 5) % 9), 2, 2, i % 2 ? '#ff8a2a' : '#3a2a20'); // charred, glowing
  for (let i = 0; i < 6; i++) { const u = (t * 0.7 + i / 6) % 1, s = 3 + Math.round(u * 5); g.globalAlpha = a * 0.75 * (1 - u); px(x + 3 - u * 24 + Math.sin(u * 5 + i) * 3 - s / 2, y - 14 - u * 18, s, s, i % 2 ? '#6a6a7a' : '#8d8496'); } g.globalAlpha = a;
  for (let i = 0; i < 9; i++) { const h = 3 + (i * 5) % 4; px(x + 17 + i * 1.5, y - 27 + (i > 7 ? 12 : 0), 2, h, i % 3 ? '#e4f0ff' : '#bcd7ff'); } for (let i = 0; i < 6; i++) px(x + 23 + (i * 3) % 7, y - 13 + i * 2, 2, 1, '#e4f0ff');
}

/** 乌尔夫 (about 42): wolf pelt with the head as a hood, red blood tattoos, white beard in two braids, arms crossed, the bandaged jagged greatsword on his back. */
function ulf(x: number, y: number): void {
  // the jagged greatsword across the back, wrapped in red bandages
  g.save(); g.translate(x - 4, y - 26); g.rotate(-0.5);
  px(-2, -20, 5, 34, '#8a8a96'); for (let i = 0; i < 5; i++) px(3, -18 + i * 6, 2, 3, '#8a8a96');
  for (let i = 0; i < 4; i++) px(-2, -14 + i * 7, 5, 2, BLOOD);
  px(-1, 14, 3, 6, WOOD_D); g.restore();
  // legs, wide apart
  px(x - 9, y - 14, 6, 14, INDIGO); px(x + 3, y - 14, 6, 14, INDIGO); px(x - 10, y - 2, 7, 2, '#241a14'); px(x + 3, y - 2, 7, 2, '#241a14');
  // body and the pelt over the shoulders
  px(x - 10, y - 30, 20, 17, SKIN_D); px(x - 10, y - 16, 20, 3, WOOD); // belt
  px(x - 12, y - 32, 24, 8, PELT); px(x - 13, y - 26, 4, 16, PELT_D); px(x + 9, y - 26, 4, 16, PELT_D);
  // arms crossed on the chest, tattooed
  px(x - 9, y - 24, 18, 5, SKIN); px(x - 7, y - 23, 3, 1, BLOOD); px(x + 3, y - 22, 3, 1, BLOOD);
  // head: tattoos across the face, the beard in two braids
  ell(x, y - 36, 5, 5, SKIN); px(x - 4, y - 38, 3, 1, BLOOD); px(x + 1, y - 38, 3, 1, BLOOD); px(x - 1, y - 36, 2, 3, BLOOD);
  px(x + 2, y - 37, 1, 1, '#1a1014');
  px(x - 4, y - 33, 8, 3, BEARD); px(x - 3, y - 30, 2, 6, BEARD); px(x + 1, y - 30, 2, 6, BEARD); px(x - 3, y - 25, 2, 1, BLOOD); px(x + 1, y - 25, 2, 1, BLOOD);
  // the wolf head as a hood: ears, snout over the brow
  px(x - 7, y - 44, 14, 5, PELT); px(x - 6, y - 47, 3, 3, PELT); px(x + 3, y - 47, 3, 3, PELT); px(x + 4, y - 42, 6, 3, PELT_D); px(x + 8, y - 42, 2, 1, '#1a1014');
}

/** 莫甘 (about 38): low grey hood with only a pale chin showing, the ghost-blue spirit lantern with a faint turning face, a bundle of old swords on the back. */
function morgan(x: number, y: number): void {
  // the bundle of old swords strapped to the back, fanned over the shoulder: rusty blades with their tips up, cross-guards
  // and hilts at the bottom, one strap across (Q62: the old bundle read as a rack, not as swords)
  for (const [a, dx] of [[-0.42, -3], [-0.18, 0], [0.08, 3]] as const) {
    g.save(); g.translate(x - 2 + dx, y - 18); g.rotate(a);
    px(-1, -40, 3, 30, RUST); px(-1, -40, 1, 30, RUST_L); px(0, -42, 1, 2, RUST_L); // the blade and its tip
    px(-4, -10, 9, 2, RUST_L); px(0, -8, 2, 7, WOOD_D); px(-1, -1, 4, 2, RUST); // guard, hilt, pommel
    g.restore();
  }
  px(x - 6, y - 32, 12, 2, WOOD_D);
  // the robe, mud on the hem
  g.fillStyle = ROBE; g.beginPath(); g.moveTo(x - 6, y - 30); g.lineTo(x + 6, y - 30); g.lineTo(x + 9, y); g.lineTo(x - 9, y); g.fill();
  px(x - 9, y - 3, 18, 3, MUD); px(x - 1, y - 26, 2, 24, ROBE_D);
  // the hood pulled low: only the pale chin
  ell(x, y - 33, 6, 6, ROBE_D); px(x - 6, y - 33, 12, 4, ROBE); px(x - 2, y - 29, 5, 2, CHIN);
  // the arm out front holding the lantern
  px(x + 4, y - 26, 6, 3, ROBE); px(x + 9, y - 25, 1, 5, '#2a2a30');
  const lx = x + 10, ly = y - 15, f = game.frozen ? 0 : Math.sin(game.atime * 2);
  g.globalCompositeOperation = 'lighter';
  const rg = g.createRadialGradient(lx, ly, 1, lx, ly, 12); rg.addColorStop(0, 'rgba(188,215,255,.35)'); rg.addColorStop(1, 'rgba(188,215,255,0)');
  g.fillStyle = rg; g.fillRect(lx - 12, ly - 12, 24, 24); g.globalCompositeOperation = 'source-over';
  px(lx - 3, ly - 4, 6, 8, '#2a2a30'); px(lx - 2, ly - 3, 4, 6, GHOST);
  // the faint face inside, slowly turning
  g.globalAlpha = 0.6; px(lx - 1 + Math.round(f), ly - 2, 1, 1, INDIGO); px(lx + Math.round(f), ly - 2, 1, 1, INDIGO); px(lx - 1 + Math.round(f), ly, 2, 1, INDIGO); g.globalAlpha = 1;
}

/** 凯瑟琳 (about 42): silver hair in a high bun, ivory and blue academy coat with a white-crown crest on the shoulder, very upright, a hand on the rapier at her hip. */
function katherine(x: number, y: number): void {
  px(x - 4, y - 14, 3, 14, BLUE_D); px(x + 1, y - 14, 3, 14, BLUE_D); px(x - 5, y - 2, 4, 2, '#241a14'); px(x + 1, y - 2, 4, 2, '#241a14');
  // the coat: ivory with blue panels, a neat hem
  px(x - 6, y - 32, 12, 20, IVORY); px(x - 6, y - 14, 12, 2, IVORY_D); px(x - 2, y - 32, 4, 18, BLUE); px(x - 6, y - 32, 12, 2, BLUE_D);
  // the white crown crest on the shoulder: ivory crown on dark gold
  px(x - 6, y - 31, 4, 4, DARK_GOLD); px(x - 5, y - 30, 2, 1, IVORY); px(x - 5, y - 29, 1, 1, IVORY);
  // the rapier at the hip, her hand on the hilt
  g.save(); g.translate(x + 5, y - 16); g.rotate(0.9); px(0, -1, 18, 1, STEEL); g.restore();
  px(x + 3, y - 19, 4, 3, DARK_GOLD); px(x + 4, y - 22, 3, 7, IVORY); px(x + 4, y - 17, 2, 2, SKIN);
  // head, straight back; the high bun
  ell(x, y - 36, 4, 5, SKIN); px(x - 4, y - 41, 8, 3, SILVER); px(x - 4, y - 38, 2, 5, SILVER_D); px(x + 1, y - 36, 1, 1, '#1a1014');
  // the bun sits right on the hair (Q62: there was a gap between them)
  px(x - 2, y - 43, 4, 3, SILVER); ell(x - 1, y - 45, 3, 3, SILVER); px(x - 2, y - 46, 2, 1, SILVER_D);
}

const MASTERS: Record<string, (x: number, y: number) => void> = { ulf, morgan, katherine }, masterOf = (who: string) => MASTERS[who] ?? GUN_MASTERS[who] ?? MAGE_MASTERS[who] ?? KNIFE_MASTERS[who] ?? KNIGHT_MASTERS[who]; // (looked up when asked: BACKLOG 265b)
/** px a tall one stands below the 拜师 panel's card: 赛勒斯 (62), 雷纳德 and 维克多 show from the knees up. */
const SUNK: Record<string, number> = { cyrus: 21, reynard: 22, victor: 22 };

/** Draws a 训练场 master (prop kind 'master') with the foot at `sx, sy`; false for other props. */
export function drawMaster(e: Mon, sx: number, sy: number): boolean {
  const d = e.prop?.kind === 'master' ? masterOf(e.prop.who) : undefined; if (!d) return false;
  const h = W.hero, hid = !!h && h.y < e.y && Math.abs(h.x - e.x) < e.w / 2 + 8; // the hero behind them shows through (BACKLOG 272: hidden from head to foot)
  g.save(); if (hid) g.globalAlpha *= 0.45; const [dx, face] = e.prop!.who === 'roland' ? aside(e.face) : [0, e.face]; g.translate(sx + dx, 0); g.scale(face, 1); g.translate(-sx, 0); d(sx, sy); g.restore();
  return true;
}

/**
 * Picking a master (BACKLOG 49b, docs/ART.md 动作的视觉 · 转职): for the `lock` s of the change of outfit a ring of the
 * branch colour bursts out across the floor around the hero, with a fading column of the same colour.
 */
export function drawPickRing(cam: number): void {
  const r = game.train, h = W.hero; if (!r || !h || r.lock <= 0 || !r.real) return;
  const col = W.D.branches[r.real]?.col; if (!col) return;
  const T = STORY.train.lock, u = clamp(1 - r.lock / T, 0, 1), x = Math.round(h.x - cam), y = Math.round(h.y);
  g.save();
  g.globalAlpha = 0.35 * (1 - u); g.fillStyle = col; g.fillRect(x - 10, y - 60, 20, 60);
  for (const [k, w] of [[1, 3], [0.7, 1.5]] as const) {
    const rr = 8 + 70 * u * k;
    g.globalAlpha = 0.9 * (1 - u); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, rr, rr * 0.32, 0, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

/** A master standing, facing right, on the 拜师 panel card (about 40 px; `ctx` cleared first). */
export function drawMasterCard(ctx: CanvasRenderingContext2D, who: string, w: number, h: number): boolean {
  ctx.clearRect(0, 0, w, h);
  const d = masterOf(who); if (d) drawTo(ctx, () => d(w / 2, h - 3 + (SUNK[who] ?? 0))); return !!d;
}
