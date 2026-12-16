// BACKLOG 24 visuals: the training post (docs/ART.md 物件·木桩), the star core flying into the hero (物件·星核, 特效·吸收星核)
// and the skill card (docs/STORY.md M2 用的文案·吸收星核).
import { fmt, TXT } from '../logic/text';
import { DARK_GOLD, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { corePos } from '../logic/absorb';
import { skillSpec } from '../logic/branch';
import type { Mon } from '../logic/types';
import type { SkillKey } from '../logic/data';
import { keyLabel } from '../logic/skillbar';
import { g, px, ell } from './gfx';
import { ui } from '../ui/uiState';
import { cx, view } from './screen';
import { barBox, R, T } from './hud';

/** Starlight colors (docs/ART.md): the core is stardust, so it may wear them. */
const STAR_GOLD = '#ffd36b', STAR_WHITE = '#fff6d8';

/** Training post: a stake in the ground with a crossbar arm, straw padding and a strip of red cloth; `sx, sy` is its foot. */
export function drawDummy(e: Mon, sx: number, sy: number): void {
  const H = e.h, wob = e.flash > 0 ? Math.round(Math.sin(e.flash * 90)) : 0, x = sx + wob;
  px(sx - 5, sy - 2, 10, 2, '#3a2a1c');
  px(x - 2, sy - H, 4, H, '#6b4a2e'); px(x - 2, sy - H, 1, H, '#8a6340');
  px(x - 11, sy - H + 9, 22, 3, '#6b4a2e'); px(x - 11, sy - H + 9, 22, 1, '#8a6340');
  px(x - 5, sy - H + 6, 10, 20, '#a8894a'); px(x - 5, sy - H + 6, 2, 20, '#c4a560'); px(x + 3, sy - H + 6, 2, 20, '#8a6f3a');
  for (let i = 0; i < 4; i++) px(x - 5, sy - H + 9 + i * 5, 10, 1, '#8a6f3a');
  px(x - 5, sy - H + 15, 10, 3, '#a83232'); px(x + 4, sy - H + 16, 3, 5, '#a83232');
}

/** The star core in the world layer: a faceted shard, white-gold with a white centre and a soft glow. */
export function drawCore(cam: number): void {
  const p = corePos(); if (!p) return;
  const sx = p.x - cam, sy = p.y - p.z, r = 4 * p.s, tw = 0.6 + 0.4 * Math.sin(game.atime * 30);
  g.globalAlpha = 0.25 * tw; ell(sx, sy, r * 2.4, r * 2.4, STAR_GOLD); g.globalAlpha = 1;
  g.fillStyle = STAR_GOLD; g.beginPath(); g.moveTo(sx, sy - r * 1.4); g.lineTo(sx + r, sy); g.lineTo(sx, sy + r * 1.4); g.lineTo(sx - r, sy); g.closePath(); g.fill();
  px(sx - Math.max(1, r * 0.4), sy - Math.max(1, r * 0.4), Math.max(1, Math.round(r * 0.8)), Math.max(1, Math.round(r * 0.8)), STAR_WHITE);
}

/** What the skill card says now (for tests), null when it is not shown. */
export const cardInfo = {
  lines: null as [string, string] | null,
  /** The card's box in CSS px and its skill keys, left to right (the skill info shows over it, BACKLOG 77); null when not shown. */
  rect: null as { x: number; y: number; w: number; h: number } | null, keys: [] as SkillKey[],
};

/** Skill card in the middle of the view: 学会：{技能名} and 按 {键} 试试 (点 on touch); fades out after `card` s. */
export function drawCard(): void {
  const c = game.card; cardInfo.lines = null; cardInfo.rect = null;
  if (!c || game.mode !== 'play') return;
  const sk = skillSpec(c.key), dur = W.D.absorb.card, a = clamp(Math.min((c.rt ?? 0) / W.D.view.cardIn, (dur - c.t) / 0.6), 0, 1); // fades in on real time, also in slow motion (SPEC M5 1d)
  // after picking a master the card lists every skill learned, joined with 、 (docs/STORY.md 拜师面板; BACKLOG 49b)
  const ks = c.keys ?? [c.key], name = c.keys ? ks.map((k) => skillSpec(k)?.name ?? '').join('、') : sk?.name ?? '';
  // the key is the slot it sits in on the bar (BACKLOG 83); a full bar left it in the skill page
  const keys = ks.map(keyLabel).filter(Boolean).join('、');
  const lines: [string, string] = [fmt(TXT.skillLearned, { name }), c.full || !keys ? TXT.barFull : fmt(ui.touchMode ? TXT.skillTryTouch : TXT.skillTry, { key: keys })];
  cardInfo.lines = lines;
  // between the banner and the door hint; in the 训练场 low in the view, under the masters' bubbles (Q62: it covered them in portrait)
  // on the desktop its right edge stays left of the skill bar (M4: after 拜师 it touched the bar's top-left slot)
  const w = 150, h = 34, y = view.top + (game.train ? VH - h - 8 : VH * 0.39), bar = barBox();
  const x = !ui.touchMode && y + h > bar.top ? Math.max(4, Math.min(view.w / 2 - w / 2, bar.left - 6 - w)) : view.w / 2 - w / 2;
  cardInfo.rect = { x: view.left + x * view.css, y: view.topPx + y * view.css, w: w * view.css, h: h * view.css }; cardInfo.keys = ks;
  cx.globalAlpha = a;
  R(x - 1, y - 1, w + 2, h + 2, DARK_GOLD); R(x, y, w, h, 'rgba(14,10,24,.92)');
  T(lines[0], x + w / 2, y + 13, 12, '#efe6d8', 'center', 900);
  T(lines[1], x + w / 2, y + 27, 7, '#ffb347', 'center', 800);
  cx.globalAlpha = 1;
}
