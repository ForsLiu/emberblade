// HUD drawn at screen resolution on top of the scaled pixel buffer: bars, gold, wave, combo, skill slots, numbers, banners.
import { AIL_COL } from './ailments';
import { fill, fmt, TXT } from '../logic/text';
import { DARK_GOLD, TIER_COL, VH, type MobKind } from '../logic/consts';
import { game, W, save } from '../logic/state';
import { clamp, fmtTime } from '../logic/util';
import { curEquip, weaponLv } from '../logic/gear';
import { bossOf, lastRoom, rooms } from '../logic/rooms';
import type { NumKind } from '../logic/types';
import { ui } from '../ui/uiState';
import { cx, S, view } from './screen';
import { $ } from '../ui/dom';
import { learnedSkills } from '../logic/absorb';
import { heroLv, lvOk, maxLv, need, skillLv } from '../logic/level';
import { heroName } from '../logic/story';
import { branchName, skillSpec } from '../logic/branch';
import { drawCircleHud } from './rune';
import { drawChainHud } from './saint';
import { cdText } from '../logic/skillKey';
import { hpCost } from '../logic/blood';

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
/** Outlined text at logical coordinates. */
export function T(txt: string, x: number, y: number, size: number, col: string, align?: CanvasTextAlign, weight?: number): void {
  const fs = Math.max(9, Math.round(size * S)); cx.font = (weight || 700) + ' ' + fs + 'px ' + FONT; cx.textAlign = align || 'left'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'; cx.lineWidth = Math.max(2, fs * 0.2); cx.strokeStyle = 'rgba(8,5,12,.92)'; cx.strokeText(txt, x * S, y * S); cx.fillStyle = col; cx.fillText(txt, x * S, y * S);
}
/** Filled rectangle at logical coordinates. */
export function R(x: number, y: number, w: number, h: number, c: string): void { cx.fillStyle = c; cx.fillRect(x * S, y * S, w * S, h * S); }
function bar(x: number, y: number, w: number, h: number, k: number, c1: string, c2: string): void { R(x - 1, y - 1, w + 2, h + 2, '#0b0810'); R(x, y, w, h, '#2a2133'); const kk = clamp(k, 0, 1); R(x, y, w * kk, h, c1); R(x, y, w * kk, Math.max(1, h * 0.4), c2); }

export function drawHUD(): void {
  const hero = W.hero, D = W.D;
  if (!hero) return;
  R(5, 5, 22, 22, '#0b0810'); R(6, 6, 20, 20, '#2e2440'); R(11, 11, 10, 10, '#f0c09a'); R(10, 8, 12, 4, '#e9e3da'); R(9, 10, 3, 6, '#e9e3da'); R(18, 14, 2, 2, '#20141a'); R(10, 21, 12, 3, '#ff6a2a');
  const nm = heroName(); T(nm, 30, 9, 6.5, '#efe6d8', 'left', 800);
  // Lv next to the name (BACKLOG 61), then the branch (BACKLOG 44; 剑士 before changing class)
  let nx = 30 + cx.measureText(nm).width / S + 4; const lvT = fill(TXT.level.lv, { 等级: heroLv() }); T(lvT, nx, 9, 5.5, STAR_GOLD, 'left', 800);
  nx += cx.measureText(lvT).width / S + 4; T(branchName(), nx, 9, 5, '#cbbfd6', 'left', 700);
  bar(30, 14, 112, 6, hero.hp / hero.maxHp, '#d83a3a', '#ff8a7a'); T(Math.ceil(hero.hp) + ' / ' + hero.maxHp, 145, 17, 5, '#ffd6d0', 'left', 700);
  bar(30, 22, 112, 3, hero.mp / hero.maxMp, '#3a6ad8', '#9cc2ff'); T(Math.floor(hero.mp) + ' / ' + hero.maxMp, 145, 23.5, 5, '#cfe0ff', 'left', 700);
  expBar(30, 26.5, 112);
  // 灵阵师: one ring per circle on the ground (BACKLOG 47), ×N after six of them (BACKLOG 81)
  const nCircles = drawCircleHud(114, 33); if (nCircles) T(fmt(TXT.hudCount, { count: nCircles }), 114 + (W.D.branches.rune.core?.circle?.hud ?? 0) * 8 - 2, 35, 5, '#bcd7ff', 'left', 800);
  // 剑圣: one sword per 连斩心得 stack (BACKLOG 48), ×N after six of them (BACKLOG 81)
  const nChain = drawChainHud(112, 35.5); if (nChain) T(fmt(TXT.hudCount, { count: nChain }), 112 + (W.D.branches.saint.core?.chain?.hud ?? 0) * 7 - 1, 35.5, 5, '#fff6d8', 'left', 800);
  const eq = curEquip();
  T(fmt(TXT.hudGold, { gold: save.gold }), 7, 34, 5.5, '#ffd23f', 'left', 800);
  T('+' + weaponLv() + ' ' + eq.name, 7, 42, 5.5, TIER_COL[eq.tier] || '#ffffff', 'left', 800);
  if (!game.gate && !game.dojo && !game.train) T(fmt(TXT.hudRoom, { room: game.room + 1, rooms: rooms().length, time: fmtTime(game.stats.t) }), 7, 50, 5, '#cbbfd6', 'left', 700);
  let f = game.boss && !game.boss.remove ? game.boss : game.focus; if (f && (f.remove || f.end === 'lit' || f.end === 'leave')) f = null;
  hudInfo.bossBar = null;
  if (f) {
    // portrait: the bar sits centred at the top of the world, under the hero panel strip
    const bw = 170, bx = view.top ? (view.w - bw) / 2 : 182, by = view.top + (view.top ? 4 : 8);
    hudInfo.bossBar = { x: view.left + (bx - 1) * view.css, y: view.topPx + (by - 1) * view.css, w: (bw + 2) * view.css, h: 9 * view.css };
    if (f.kind === 'boss') {
      const bars = Math.max(1, (bossOf(f).bars | 0) || 1), per = f.maxHp / bars, rem = Math.max(0, f.hp), layer = Math.max(0, Math.ceil(rem / per)), k = layer ? (rem - (layer - 1) * per) / per : 0;
      const cols = ['#4caf50', '#3a8dde', '#9b5de5', '#f0a030', '#d83a3a'], c = cols[(layer + cols.length - 1) % cols.length], under = layer > 1 ? cols[(layer + cols.length - 2) % cols.length] : '#2a2133';
      R(bx - 1, by - 1, bw + 2, 9, '#0b0810'); R(bx, by, bw, 7, under); R(bx, by, bw * k, 7, c); R(bx, by, bw * k, 2, 'rgba(255,255,255,.35)');
      T(fill(TXT.level.bar, { 等级: f.lv, 名字: bossOf(f).name }), bx + 3, by + 3.5, 5.5, '#ffffff', 'left', 800); T('×' + layer, bx + bw - 3, by + 3.5, 6, '#ffd23f', 'right', 900);
    } else { bar(bx, by, bw, 6, f.hp / f.maxHp, '#d83a3a', '#ff8a7a'); T(f.kind === 'post' ? TXT.dojo.post : fill(TXT.level.bar, { 等级: f.lv, 名字: D.monsters[f.kind as MobKind].name }), bx + 3, by + 3, 5, '#ffffff', 'left', 800); }
  }
  if (game.combo > 1) { const p = 1 + game.comboPop * 0.4; T(String(game.combo), view.w - 28, view.top + 96, 16 * p, '#ffd23f', 'right', 900); T(TXT.hudCombo, view.w - 26, view.top + 110, 6.5, '#ffb347', 'right', 800); }
  if (ui.touchMode) hudInfo.keyRects = {};
  else {
    const ks = learnedSkills(), x0 = view.w / 2 - ks.length * 15.5 + 2, y0 = view.top + VH - 29;
    hudInfo.lvKeys = []; hudInfo.keys = {}; hudInfo.keyRects = {};
    ks.forEach((k, i) => {
      // only learned skills get a slot (BACKLOG 24); below the skill's level it is greyed with Lv in the corner (BACKLOG 61)
      const sk = skillSpec(k); if (!sk) return; const x = x0 + i * 31, y = y0, low = !game.dojo && !lvOk(k), lack = low || hero.mp < sk.mp, cd = hero.cds[k] || 0;
      hudInfo.keyRects[k] = { x: view.left + x * view.css, y: view.topPx + y * view.css, w: 27 * view.css, h: 25 * view.css }; // the skill info's hover (BACKLOG 77)
      R(x, y, 27, 25, 'rgba(11,8,16,.86)'); cx.strokeStyle = low ? '#3a3344' : lack ? '#7a3030' : '#5a4a6a'; cx.lineWidth = Math.max(1, S * 0.6); cx.strokeRect(x * S, y * S, 27 * S, 25 * S);
      T(String(sk.name).slice(0, 3), x + 13.5, y + 11, 5.5, lack ? '#8f8296' : '#efe6d8', 'center', 800); T(k, x + 2.5, y + 4.5, 4.5, low ? '#8f8296' : '#ffb347', 'left', 900);
      if (low) { T(fill(TXT.level.lv, { 等级: skillLv(k) }), x + 25, y + 21, 4.5, '#8f8296', 'right', 800); hudInfo.lvKeys.push(k); return; }
      // the cost in the corner: MP in blue; a skill paid in HP shows the HP it takes in red instead of MP 0, both when it takes both (BACKLOG 76)
      const hp = hpCost(hero, k), mpT = sk.mp || !hp ? String(sk.mp) : '', hpT = hp ? String(hp) : '';
      if (mpT) T(mpT, x + 25, y + 21, 4.5, lack ? '#ff7a7a' : '#8ab4ff', 'right', 800);
      if (hpT) T(hpT, mpT ? x + 2.5 : x + 25, y + 21, 4.5, HP_RED, mpT ? 'left' : 'right', 800);
      const cdT = cdText(cd); hudInfo.keys[k] = { mp: mpT, hp: hpT, hpCol: hpT ? HP_RED : '', cd: cdT };
      if (cd > 0) { const fr = clamp(cd / sk.cd, 0, 1); R(x, y + 25 * (1 - fr), 27, 25 * fr, 'rgba(4,2,8,.7)'); T(cdT, x + 13.5, y + 13, 8, '#ffffff', 'center', 900); }
    });
    if (game.stats.t < 25) T(TXT.hudKeys, view.w / 2, view.top + VH - 36, 5, 'rgba(239,230,216,.78)', 'center', 700);
  }
}

/** HP costs on the skill keys (BACKLOG 76); the touch buttons use the same red in index.html. */
const HP_RED = '#ff5a5a';
/** Star gold: the hero's colour (docs/ART.md 经验条, 升级). */
const STAR_GOLD = '#ffd36b';
/**
 * The EXP bar (BACKLOG 61, docs/ART.md 经验条): 2 px under the HP and MP bars, deep indigo, filled in star gold; it flashes
 * once when it fills (a level up); at the level cap it shows full.
 */
function expBar(x: number, y: number, w: number): void {
  const lv = heroLv(), k = lv >= maxLv() ? 1 : clamp(save.exp / need(lv), 0, 1);
  if (lv !== hudInfo.expLv) { if (hudInfo.expLv) hudInfo.expFlash = game.time; hudInfo.expLv = lv; }
  const fl = clamp(1 - (game.time - hudInfo.expFlash) / 0.4, 0, 1);
  R(x - 0.5, y - 0.5, w + 1, 3, '#0b0810'); R(x, y, w, 2, '#232a4a'); R(x, y, w * k, 2, STAR_GOLD);
  if (fl > 0) { cx.globalAlpha = fl; R(x, y, w, 2, '#fff6d8'); cx.globalAlpha = 1; }
  hudInfo.exp = k;
}

/** Damage-over-time ticks (BACKLOG 45): one size smaller, in the ailment's colour. */
const AIL_COL_NUM = { bleed: AIL_COL.bleed, burn: AIL_COL.burn, poison: AIL_COL.poison };
const NUM_COL: Record<NumKind, string> = { lvup: STAR_GOLD, dmg: '#ffd23f', crit: '#ff7a2a', hurt: '#ff4d4d', heal: '#6dff9a', mp: '#7ab8ff', gold: '#ffe066', note: '#efe6d8', brk: '#fff6d8', ...AIL_COL_NUM };
export function drawNums(): void {
  for (const n of W.nums) {
    const a = 1 - clamp((n.t - 0.55) / 0.4, 0, 1); if (a <= 0) continue; cx.globalAlpha = a;
    const pop = n.t < 0.08 ? 1.35 : 1, base = n.kind === 'crit' ? 12 : n.kind === 'hurt' ? 10 : n.kind === 'note' ? 7 : n.kind === 'brk' ? 13 : n.kind === 'lvup' ? 11 : n.kind in AIL_COL_NUM ? 7 : 9, yy = view.top + n.y - n.z - 8 - n.t * 30, xx = n.x - game.camX - view.x0;
    T(n.v, xx, yy, base * pop, NUM_COL[n.kind] || '#ffffff', 'center', 900);
    if (n.kind === 'crit' && n.t < 0.5) T(TXT.hudCrit, xx, yy - 12, 6, '#ffd9a0', 'center', 800);
  }
  cx.globalAlpha = 1;
}

export function drawBanner(): void {
  hudInfo.banner = null;
  if (game.banner) {
    // portrait: the narrow view puts the boss's speech bubble where the banner would be, so the banner goes to the
    // bottom edge of the scene there (BACKLOG 54)
    const b = game.banner, a = b.t < 0.2 ? b.t / 0.2 : b.t > 1.7 ? 1 - (b.t - 1.7) / 0.5 : 1, sc = b.t < 0.2 ? 1.3 - b.t * 1.5 : 1, by = view.top ? view.top + VH - 18 : 96;
    cx.globalAlpha = clamp(a, 0, 1); T(b.text, view.w / 2, by, 16 * sc, '#ffdcae', 'center', 900); cx.globalAlpha = 1;
    hudInfo.banner = { y: view.topPx + (by - 11) * view.css, h: 22 * view.css };
  }
  game.msgs.forEach((m, i) => { cx.globalAlpha = clamp(m.t > 2.6 ? 1 - (m.t - 2.6) / 0.6 : 1, 0, 1); T(m.text, view.w / 2, view.top + (game.boss ? 40 : 30) + i * 11, 7, m.col, 'center', 800); });
  cx.globalAlpha = 1;
  // the hint shows only when the door takes the hero: not while a star core is still to be absorbed (logic/flow.ts)
  if (game.doorOpen && game.mode === 'play' && !game.absorb) { cx.globalAlpha = 0.55 + 0.45 * Math.sin(game.time * 5); T(lastRoom() ? TXT.hudDoor : TXT.hudDoorNext, view.w - 110, view.top + 150, 8, '#ffdcae', 'center', 800); cx.globalAlpha = 1; }
}

/** Last boss pointer drawn (view coordinates, dir 'l' | 'r' | 'd'), for tests; null when none. */
export const hudInfo = {
  bossArrow: null as { x: number; y: number; dir: 'l' | 'r' | 'd' } | null,
  /** The top bar (boss or focused monster) in CSS px, null when none was drawn. */
  bossBar: null as { x: number; y: number; w: number; h: number } | null,
  /** The banner text's band (top and height in CSS px, full width), null when none was drawn. */
  banner: null as { y: number; h: number } | null,
  /** BACKLOG 61: the EXP bar's fill (0–1), the level it last showed and when it last filled up; the skill keys greyed for their level. */
  exp: 0, expLv: 0, expFlash: -9, lvKeys: [] as string[],
  /** BACKLOG 76: what each desktop skill key last showed (MP cost, HP cost and its colour, cooldown), '' when nothing. */
  keys: {} as Record<string, { mp: string; hp: string; hpCol: string; cd: string }>,
  /** BACKLOG 77: each desktop skill key's box in CSS px (the skill info shows while the mouse is over one). */
  keyRects: {} as Record<string, { x: number; y: number; w: number; h: number }>,
};
/**
 * Touch layouts: when the boss is off the view or its body centre is behind the touch buttons, a small dark gold
 * arrow on the view edge (or just above the buttons) points at it.
 */
export function drawBossArrow(): void {
  hudInfo.bossArrow = null;
  const b = game.boss;
  if (!ui.touchMode || game.mode !== 'play' || !b || b.remove || b.dead) return;
  const bx = b.x - game.camX - view.x0, by = view.top + b.y - b.z - b.h / 2;
  let a: { x: number; y: number; dir: 'l' | 'r' | 'd' } | null = null;
  // more than half the body out of view counts as off screen
  if (bx < 0 || bx > view.w) a = { x: bx < 0 ? 4 : view.w - 4, y: clamp(by, view.top + 24, view.top + VH - 12), dir: bx < 0 ? 'l' : 'r' };
  else {
    const r = $('btns').getBoundingClientRect();
    if (r.width > 0) {
      const lx = (r.left - view.left) / view.css, ly = (r.top - view.topPx) / view.css, lw = r.width / view.css, lh = r.height / view.css;
      if (bx >= lx && bx <= lx + lw && by >= ly && by <= ly + lh) a = { x: clamp(bx, 8, view.w - 8), y: Math.max(view.top + 12, ly - 4), dir: 'd' };
    }
  }
  if (!a) return;
  hudInfo.bossArrow = a;
  const s = 8, p = [[0, 0], [-s * 1.4, -s], [-s * 1.4, s]], ang = a.dir === 'l' ? Math.PI : a.dir === 'd' ? Math.PI / 2 : 0;
  cx.globalAlpha = 0.75 + 0.25 * Math.sin(game.atime * 8);
  cx.beginPath();
  p.forEach(([px, py], i) => { const x = (a!.x + px * Math.cos(ang) - py * Math.sin(ang)) * S, y = (a!.y + px * Math.sin(ang) + py * Math.cos(ang)) * S; if (i) cx.lineTo(x, y); else cx.moveTo(x, y); });
  cx.closePath(); cx.lineJoin = 'round'; cx.lineWidth = Math.max(2, S * 0.8); cx.strokeStyle = 'rgba(8,5,12,.92)'; cx.stroke(); cx.fillStyle = DARK_GOLD; cx.fill();
  cx.globalAlpha = 1;
}
