// HUD drawn at screen resolution on top of the scaled pixel buffer: bars, gold, wave, combo, skill slots, numbers, banners.
import { fmt, TXT } from '../logic/text';
import { TIER_COL, VW, VH } from '../logic/consts';
import type { SkillKey } from '../logic/data';
import { game, W, save } from '../logic/state';
import { clamp, fmtTime } from '../logic/util';
import { curEquip, weaponLv } from '../logic/gear';
import { lastRoom, monName, rooms } from '../logic/rooms';
import type { NumKind } from '../logic/types';
import { ui } from '../ui/uiState';
import { cx, S } from './screen';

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
  T(D.hero.name, 30, 9, 6.5, '#efe6d8', 'left', 800);
  bar(30, 14, 112, 6, hero.hp / hero.maxHp, '#d83a3a', '#ff8a7a'); T(Math.ceil(hero.hp) + ' / ' + hero.maxHp, 145, 17, 5, '#ffd6d0', 'left', 700);
  bar(30, 22, 112, 3, hero.mp / hero.maxMp, '#3a6ad8', '#9cc2ff'); T(Math.floor(hero.mp) + ' / ' + hero.maxMp, 145, 23.5, 5, '#cfe0ff', 'left', 700);
  const eq = curEquip();
  T(fmt(TXT.hudGold, { gold: save.gold }), 7, 34, 5.5, '#ffd23f', 'left', 800);
  T('+' + weaponLv() + ' ' + eq.name, 7, 42, 5.5, TIER_COL[eq.tier] || '#ffffff', 'left', 800);
  T(fmt(TXT.hudRoom, { room: game.room + 1, rooms: rooms().length, time: fmtTime(game.stats.t) }), 7, 50, 5, '#cbbfd6', 'left', 700);
  let f = game.boss && !game.boss.remove ? game.boss : game.focus; if (f && f.remove) f = null;
  if (f) {
    const M = D.monsters[f.kind], bx = 164, by = 8, bw = 170;
    if (f.kind === 'boss') {
      const bars = Math.max(1, ((M.bars ?? 0) | 0) || 1), per = f.maxHp / bars, rem = Math.max(0, f.hp), layer = Math.max(0, Math.ceil(rem / per)), k = layer ? (rem - (layer - 1) * per) / per : 0;
      const cols = ['#4caf50', '#3a8dde', '#9b5de5', '#f0a030', '#d83a3a'], c = cols[(layer + cols.length - 1) % cols.length], under = layer > 1 ? cols[(layer + cols.length - 2) % cols.length] : '#2a2133';
      R(bx - 1, by - 1, bw + 2, 9, '#0b0810'); R(bx, by, bw, 7, under); R(bx, by, bw * k, 7, c); R(bx, by, bw * k, 2, 'rgba(255,255,255,.35)');
      T(monName('boss'), bx + 3, by + 3.5, 5.5, '#ffffff', 'left', 800); T('×' + layer, bx + bw - 3, by + 3.5, 6, '#ffd23f', 'right', 900);
      const sk = f.state === 'groggy' ? 1 : clamp(f.stag / (M.stagger || 1), 0, 1); R(bx - 1, by + 9, bw + 2, 4, '#0b0810'); R(bx, by + 10, bw * sk, 2, f.state === 'groggy' ? '#fff3a8' : '#ffd23f');
      T(f.state === 'groggy' ? TXT.hudStaggerFull : TXT.hudStagger, bx + bw + 4, by + 11, 5, '#ffd23f', 'left', 800);
    } else { bar(bx, by, bw, 6, f.hp / f.maxHp, '#d83a3a', '#ff8a7a'); T(M.name, bx + 3, by + 3, 5, '#ffffff', 'left', 800); }
  }
  if (game.combo > 1) { const p = 1 + game.comboPop * 0.4; T(String(game.combo), 452, 96, 16 * p, '#ffd23f', 'right', 900); T(TXT.hudCombo, 454, 110, 6.5, '#ffb347', 'right', 800); }
  if (!ui.touchMode) {
    const ks: SkillKey[] = ['A', 'S', 'D', 'F'], x0 = VW / 2 - 60, y0 = VH - 29;
    ks.forEach((k, i) => {
      const sk = D.skills[k]; if (!sk) return; const x = x0 + i * 31, y = y0, lack = hero.mp < sk.mp, cd = hero.cds[k] || 0;
      R(x, y, 27, 25, 'rgba(11,8,16,.86)'); cx.strokeStyle = lack ? '#7a3030' : '#5a4a6a'; cx.lineWidth = Math.max(1, S * 0.6); cx.strokeRect(x * S, y * S, 27 * S, 25 * S);
      T(String(sk.name).slice(0, 3), x + 13.5, y + 11, 5.5, lack ? '#8f8296' : '#efe6d8', 'center', 800); T(k, x + 2.5, y + 4.5, 4.5, '#ffb347', 'left', 900); T(String(sk.mp), x + 25, y + 21, 4.5, lack ? '#ff7a7a' : '#8ab4ff', 'right', 800);
      if (cd > 0) { const fr = clamp(cd / sk.cd, 0, 1); R(x, y + 25 * (1 - fr), 27, 25 * fr, 'rgba(4,2,8,.7)'); T(String(Math.ceil(cd)), x + 13.5, y + 13, 8, '#ffffff', 'center', 900); }
    });
    if (game.stats.t < 25) T(TXT.hudKeys, VW / 2, VH - 36, 5, 'rgba(239,230,216,.78)', 'center', 700);
  }
}

const NUM_COL: Record<NumKind, string> = { dmg: '#ffd23f', crit: '#ff7a2a', hurt: '#ff4d4d', heal: '#6dff9a', mp: '#7ab8ff', gold: '#ffe066', note: '#efe6d8' };
export function drawNums(): void {
  for (const n of W.nums) {
    const a = 1 - clamp((n.t - 0.55) / 0.4, 0, 1); if (a <= 0) continue; cx.globalAlpha = a;
    const pop = n.t < 0.08 ? 1.35 : 1, base = n.kind === 'crit' ? 12 : n.kind === 'hurt' ? 10 : n.kind === 'note' ? 7 : 9, yy = n.y - n.z - 8 - n.t * 30;
    T(n.v, n.x - game.camX, yy, base * pop, NUM_COL[n.kind] || '#ffffff', 'center', 900);
    if (n.kind === 'crit' && n.t < 0.5) T(TXT.hudCrit, n.x - game.camX, yy - 12, 6, '#ffd9a0', 'center', 800);
  }
  cx.globalAlpha = 1;
}

export function drawBanner(): void {
  if (game.banner) { const b = game.banner, a = b.t < 0.2 ? b.t / 0.2 : b.t > 1.7 ? 1 - (b.t - 1.7) / 0.5 : 1, sc = b.t < 0.2 ? 1.3 - b.t * 1.5 : 1; cx.globalAlpha = clamp(a, 0, 1); T(b.text, VW / 2, 96, 16 * sc, '#ffdcae', 'center', 900); cx.globalAlpha = 1; }
  game.msgs.forEach((m, i) => { cx.globalAlpha = clamp(m.t > 2.6 ? 1 - (m.t - 2.6) / 0.6 : 1, 0, 1); T(m.text, VW / 2, (game.boss ? 40 : 30) + i * 11, 7, m.col, 'center', 800); });
  cx.globalAlpha = 1;
  if (game.doorOpen && game.mode === 'play') { cx.globalAlpha = 0.55 + 0.45 * Math.sin(game.time * 5); T(lastRoom() ? TXT.hudDoor : TXT.hudDoorNext, VW - 110, 150, 8, '#ffdcae', 'center', 800); cx.globalAlpha = 1; }
}
