// Ailments on a monster (BACKLOG 45, docs/ART.md 异常状态): a row of 7×7 icons over the head, particles on the body, a
// translucent ice block, chains from the ground. None of it is an outline (docs/PILLARS.md 状态提示): no white, armor red or yellow.
import { fireK } from '../logic/dragonGear';
import { petals } from '../logic/venomGear';
import { leapDip } from '../logic/hudDodge';
import { save, W, game } from '../logic/state';
import { sortsOn } from '../logic/venom';
import { sinsOn } from '../logic/sins'; import { drawLocks5, drawSpeck, locksFull, LOCKS } from './sins';
import { blooms, flower, specks, stem } from './venomFx';
import { drawTwitch } from './venomArts';
import { AILMENTS, held, slowLayers } from '../logic/afflict';
import { isElite, statusOf } from '../logic/status';
import { reactCore } from '../logic/reaction';
import { linkedAll } from '../logic/bloodLink';
import { linkDefCut } from '../logic/frenzy';
import { marked } from '../logic/thunderFlaw';
import { IVORY } from './thunderFx';
import type { Ailment } from '../logic/data';
import type { Mon } from '../logic/types';
import { g, px } from './gfx';
import { flush, rect } from './batch';

import { blinded } from '../logic/back';
import { batDip } from './mobs4';
import { AIL_COL } from './numLook';
export { AIL_COL };
/** Icon outline: 夜空蓝, the deep night blue. */
const ICON_EDGE = '#141a2e';
/** An icon in the row over the head: an ailment, or 鲜血链接's tie (BACKLOG 94, docs/ART.md: a drop of blood hung on a chain link). */
type Icon = Ailment | 'link' | 'mark';
const LINK_COL = '#b3202a';
/** 雷印's ivory (docs/ART.md 异常状态). */
const MARK_COL = IVORY;
const ICONS: Record<Icon, string[]> = {
  mark: ['..##.', '.##..', '#####', '..##.', '.##..'], // 雷印 (BACKLOG 134): a small zigzag bolt
  link: ['..#..', '.###.', '..#..', '.#.#.', '..#..'],
  slow: ['..#..', '..#..', '#.#.#', '.###.', '..#..'],
  freeze: ['#.#.#', '.###.', '##.##', '.###.', '#.#.#'],
  bind: ['.###.', '#...#', '#...#', '#...#', '.###.'],
  bleed: ['..#..', '.###.', '.###.', '#####', '.###.'],
  burn: ['..#..', '.##..', '.###.', '#####', '.###.'],
  poison: ['..##.', '..##.', '#....', '##.#.', '##...'],
  break: ['##.##', '#.#.#', '##.##', '.#.#.', '..#..'],
  shock: ['#...#', '.#...', '.###.', '...#.', '#...#'], // 感电 (BACKLOG 252; 271: not 冰冻's snowflake; 272: nor a skewed cross): a jag of a spark, its four corners struck off it
  blind: ['....#', '.###.', '#.#.#', '.###.', '#....'], // 致盲 (BACKLOG 285): an eye struck through
  feeble: ['..#..', '#####', '..#..', '..##.', '...##'], // 虚弱 (BACKLOG 322): a broken sword, its point bent down
  fear: ['.###.', '#.#.#', '#####', '#####', '.#.#.'], // 恐惧: a face that is two round eyes
  numb: ['#.#.#', '#.#.#', '.#.#.', '#.#.#', '#.#.#'], // 麻痹 (BACKLOG 288): three jagged lines side by side
};

/** 3×5 digits for how many 飞刀 stick in somebody (BACKLOG 284) and for the slow layer count (docs/ART.md 冰魂阵叠层: 1 to 4, small ghost-blue figures). */
export const DIGITS: Record<string, string[]> = {
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '##.'],
};

/** Stable 0–1 noise for particle `i` of a monster (no randomness drawn while rendering). */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Under the sprite: slow's cold ring at the feet, thicker with more layers (BACKLOG 86). */
export function drawAilUnder(e: Mon, sx: number, sy: number): void {
  if (!e.fx?.slow || e.dead) return;
  const n = slowLayers(e), r = e.w * 0.7 + 4 + n, a = Math.min(0.75, 0.2 + 0.1 * n + 0.1 * Math.sin(e.anim * 4));
  g.globalAlpha = a; g.fillStyle = AIL_COL.slow; g.beginPath(); g.ellipse(sx, sy + e.z - leapDip(e), r, r * 0.3, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
}

/** Over the sprite: ice block, chains, particles and the icon row. */
export function drawAilOver(e: Mon, sx: number, sy: number): void {
  // 鲜血链接 (BACKLOG 94): a tied enemy shows its icon in the row even with no ailment
  if (e.dead || (!e.fx && !e.coat && !e.noted && !linkedAll().includes(e) && !marked(e))) return;
  const fx = e.fx ?? {};
  const w = e.w + 6, h = e.h + 4, t = game.atime;
  if (fx.freeze) {
    // a filled block, its edge a lighter fill strip (not a stroke)
    g.globalAlpha = 0.3; px(sx - w / 2, sy - h, w, h, AIL_COL.freeze);
    g.globalAlpha = 0.7; px(sx - w / 2, sy - h, w, 2, AIL_COL.freeze); px(sx - w / 2, sy - h, 2, h, AIL_COL.freeze); px(sx + w / 2 - 2, sy - h, 2, h, AIL_COL.freeze);
    g.globalAlpha = 0.55; px(sx - w / 2 + 4, sy - h + 5, 2, Math.max(4, h * 0.4), AIL_COL.freeze);
    g.globalAlpha = 1;
  }
  if (fx.bind && fx.bind.src !== 'beartrap' /* (it has the trap on its foot, render/traps.ts) */ && fx.bind.src !== 'chains' /* (round its body, render/drill.ts) */) {
    // chains from the floor on both sides, wound round the legs
    const gy = sy + e.z - leapDip(e), legY = sy - Math.min(12, e.h * 0.3);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const f = i / 4, x = sx + s * (e.w / 2 + 8) * (1 - f) + s * 2, y = gy + (legY - gy) * f;
      px(x - 2, y - 2, 4, 4, ICON_EDGE); px(x - 1, y - 1, 2, 2, AIL_COL.bind);
    }
    px(sx - e.w / 2 - 1, legY - 1, e.w + 2, 3, ICON_EDGE); px(sx - e.w / 2, legY, e.w, 1, AIL_COL.bind);
  }
  if (marked(e)) markArc(e, sx, sy, t);
  if (blinded(e)) sandy(e, sx, sy); // (a boss: gone once it can turn, its icon stays)
  if (fx.shock) bristle(e, sx, sy, t);
  if (fx.fear && held(e)) { const up = Math.floor(game.atime * 11) % 2, w = Math.round(e.w / 2) + 4, y = Math.round(sy - e.h); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) rect('#a690ba' /* (not the lock's own: a batch lays one colour at a time, and its black would cover it) */, Math.round(sx + d * (w + (i % 2) * 2 + up)), y + i * 4, 2, 3); } // 恐惧 (BACKLOG 331): a shaken line either side of its head
  if (fx.numb) drawTwitch(e, sx, sy); // BACKLOG 295
  motes(e, sx, sy, t);
  icons(e, sx, sy);
}

/** 雷印 (BACKLOG 134): now and then a 1 px arc crawls over the body, in the mark's ivory. */
function markArc(e: Mon, sx: number, sy: number, t: number): void {
  const f = Math.floor(t * 8); if (f % 3) return;
  const x = sx + (hash(f, 3) - 0.5) * e.w, y = sy - e.h * (0.3 + 0.5 * hash(f, 5));
  for (let i = 0; i < 4; i++) px(x + i, y + (i % 2 ? 1 : 0) - (i > 1 ? 1 : 0), 1, 1, MARK_COL);
}

/** 致盲 (BACKLOG 285): sand caked over the eyes (data/view.json `eyes`: where they are), ragged at the ends, grains running off it. */
function sandy(e: Mon, sx: number, sy: number): void {
  const E = W.D.view.eyes[e.kind === 'boss' ? e.bid : e.kind] ?? [2, Math.round(e.h * 0.9), 9]; if (e.state === 'down') return; let [u, v] = E; const w = E[2];
  if (e.kind === 'bat' && (e.state === 'bite' || e.state === 'recover')) { const [dx, dy] = batDip(e); u += dx; v -= dy; } // it swoops, its feet stay
  const x = Math.round(sx + e.face * u - w / 2), y = Math.round(sy - v) - 1;
  rect(ICON_EDGE, x - 1, y - 1, w + 2, 5); rect(AIL_COL.blind, x, y, w, 3); // (a fill a colour: a whole room is blind in 瘟疫之潮, the canvas budget, BACKLOG 298)
  for (let i = 0; i < w; i++) { const n = hash(i, 21); if (n > 0.55) rect('#efe0bd', x + i, y - 1, 1, 1); if (n < 0.45) rect(AIL_COL.blind, x + i, y + 3, 1, 1); if (n > 0.3 && n < 0.6) rect('#8f7a52', x + i, y + 1, 1, 1); }
  for (const [d, k] of [[-2, 0], [-3, 2], [w + 1, 1], [w + 2, 3]] as const) rect(AIL_COL.blind, x + d, y + k, 1, 1);
  for (let i = 0; i < 4; i++) { const p = (game.atime * 1.3 + hash(i, 9)) % 1; rect(AIL_COL.blind, Math.round(x + hash(i, 4) * w), Math.round(y + 4 + p * 10), 1, 1); }
  flush(g);
}

/** 感电 (BACKLOG 252): hair and hems stand on end, twitching now and then; a flash of them each time it takes its share. */
function bristle(e: Mon, sx: number, sy: number, t: number): void {
  const lit = t - (e.fx!.shock!.last ?? -Infinity) < 0.12, f = Math.floor(t * 9), twitch = f % 4 === 0 ? 1 : 0, l = (lit ? 5 : 3) + twitch, w = e.w / 2, h = e.h;
  for (let i = 0; i < 4; i++) { const x = sx + (i - 1.5) * e.w * 0.22; for (let k = 0; k < l; k++) px(x + (i < 2 ? -k * 0.5 : k * 0.5), sy - h - 1 - k, 1, 1, lit ? '#f6f2c4' : AIL_COL.shock); }
  for (const s of [-1, 1]) for (const u of [0.35, 0.65]) for (let k = 0; k < l; k++) px(sx + s * (w + k), sy - h * u - (k >> 1), 1, 1, lit ? '#f6f2c4' : AIL_COL.shock);
}

/** 灼烧 (BACKLOG 271: sparks of one pixel were lost on anybody orange or dark): little flames lick up the body, a light heart in each, deep night blue behind them. */
function flames(e: Mon, sx: number, sy: number, t: number): void {
  const n = Math.max(4, Math.min(14, Math.round(e.w * e.h / 260))), tall = fireK(e.fx?.burn?.src ?? null) > 1 ? 4 : 0; // 红鳞 3 件 (BACKLOG 340): her fire stands higher
  const lick = (i: number, p: number): void => { // broad below, running out to a tip that bends to and fro, each its own height, the dark behind it of the same shape (BACKLOG 272: straight in a dark box they were candles)
    const x = Math.round(sx + (hash(i, 11) - 0.5) * e.w * 0.9), y = Math.round(sy - e.h * (0.1 + 0.75 * hash(i, 5)) - p * 9), h = (p < 0.6 ? 6 + Math.floor(hash(i, 23) * 5) : 4) + tall, s = Math.floor(t * 9 + i * 1.7) % 2 ? 1 : -1;
    for (let v = 0; v < h; v++) { const u = v / (h - 1), w = u < 0.15 ? 3 : u < 0.5 ? 5 : u < 0.75 ? 3 : 1, X = x - (w >> 1) + (u > 0.8 ? 2 * s : u > 0.5 ? s : 0), Y = y - v; rect(ICON_EDGE, X - 1, Y, w + 2, 1); rect(AIL_COL.burn, X, Y, w, 1); if (w > 3) rect('#ffb884', x - 1, Y, w - 3, 1); }
    rect(ICON_EDGE, x - 1, y + 1, 3, 1);
  };
  const at = Array.from({ length: n }, (_, i) => (t * 1.1 + hash(i, 4)) % 1);
  // the whole ones in one go, then those going out at one depth: a fill a colour, not four a flame (the canvas budget, draw188)
  at.forEach((p, i) => { if (p < 0.7) lick(i, p); }); flush(g);
  g.globalAlpha = 0.5; at.forEach((p, i) => { if (p >= 0.7) lick(i, p); }); flush(g);
  g.globalAlpha = 1;
}
function motes(e: Mon, sx: number, sy: number, t: number): void {
  const fx = e.fx ?? {};
  const kinds: [Ailment, number][] = [['bleed', 1], ['burn', -1], ['poison', -1], ['break', 1]];
  for (const [k, dir] of kinds) {
    if (!fx[k]) continue;
    if (k === 'burn') { flames(e, sx, sy, t); continue; }
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.9 + hash(i, k.length)) % 1, x = sx + (hash(i, 7 + k.length) - 0.5) * e.w;
      const base = dir > 0 ? sy - e.h * 0.7 : sy - e.h * 0.2, y = base + dir * p * e.h * 0.6;
      g.globalAlpha = 1 - p;
      if (k === 'poison') { px(x - 1, y - 1, 3, 3, ICON_EDGE); px(x, y, 1, 1, AIL_COL.poison); px(x - 1, y, 1, 1, AIL_COL.poison); }
      else if (k === 'break') px(x, y, 2, 1, AIL_COL.break);
      else px(x, y, 2, 2, AIL_COL[k]);
    }
  }
  g.globalAlpha = 1;
}

function icons(e: Mon, sx: number, sy: number): void {
  const fx = e.fx ?? {}, max = W.D.status.icons, tied = linkedAll().includes(e), mk = marked(e);
  // 血誓部 5 件 (BACKLOG 135, docs/ART.md): a tied enemy whose defense 暴走 cuts shows the broken shield too
  const cut = tied && !fx.break && linkDefCut(e) > 0, extra = (tied ? 1 : 0) + (mk ? 1 : 0) + (cut ? 1 : 0);
  // the 鲜血链接 icon (BACKLOG 94) always shows while tied: it takes the last place in the row (the shield the one before)
  const five = save.branch === 'venom' ? sortsOn(e) : []; // a 毒牙 sees the flower in place of those five (BACKLOG 288)
  const sins = save.branch === 'judge' ? sinsOn(e) : [], locks = sins.length > 0, all = locks && locksFull(e); // a 惩戒骑士 sees the locks in place of those five (BACKLOG 322)
  const on: Icon[] = AILMENTS.filter((k) => fx[k] && !(five as string[]).includes(k) && !(sins as string[]).includes(k)).sort((a, b) => (fx[b]!.time - fx[b]!.age) - (fx[a]!.time - fx[a]!.age)).slice(0, Math.max(0, max - extra));
  if (cut) on.push('break');
  if (tied) on.push('link');
  if (mk) on.push('mark'); // 雷印 (BACKLOG 134) always shows while it lasts: it takes a place at the end of the row
  const left = five.length || save.branch !== 'venom' ? 0 : e.taint?.left ?? 0, bare = left > 0 && blooms(e); // 余毒 (BACKLOG 308): pale, blinking for its last second
  if (bare) { flush(g); g.globalAlpha = left < 1 && Math.sin(left * 22) < 0 ? 0.25 : 0.7; stem(Math.round(sx) - (on.length ? 14 + on.length * 4 : 5), Math.round(sy - e.h - (isElite(e) && statusOf(e) === 'armor' ? 23 : 12) - 7) - (on.length ? 4 : -1)); flush(g); g.globalAlpha = 1; }
  if (!on.length && !five.length && !locks) return;
  // slow's layer count (BACKLOG 86) hangs off the icon's bottom right corner: that icon takes 3 px more room
  const digit = (k: Icon) => (k === 'slow' ? DIGITS[String(slowLayers(e))] : undefined), wide = (k: Icon) => (digit(k) ? 11 : 8);
  const shield = isElite(e) && statusOf(e) === 'armor', y0 = Math.round(sy - e.h - (shield ? 23 : 12) - 7), hot = !!reactCore();
  let x = Math.round(sx - (on.reduce((n, k) => n + wide(k), five.length ? 14 : all ? LOCKS + 3 : locks ? 7 : 0) - 1) / 2); if (locks) { if (all) { drawLocks5(e, x, y0 + 1); x += LOCKS + 3; } else { drawSpeck(x + 2, y0 + 1); x += 7; } } if (five.length) { (blooms(e) ? flower : specks)(petals(e, five), x + 1, y0 + (on.length || shield ? -4 : 1)); x += 14; }
  for (const k of on) {
    const f = hot && (k === 'burn' || k === 'slow' || k === 'shock') ? fx[k] : undefined, y = y0 - (f && f.age < 0.16 ? Math.round(4 * Math.sin(f.age / 0.16 * Math.PI)) : 0); // 元素师 (BACKLOG 252): a mark just put on jumps
    rect(ICON_EDGE, x, y, 7, 7); // the whole row a fill a colour, not one a pixel (the canvas budget, BACKLOG 275)
    ICONS[k].forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '#') rect(k === 'link' ? LINK_COL : k === 'mark' ? MARK_COL : AIL_COL[k], x + 1 + c, y + 1 + r, 1, 1); });
    const d = digit(k);
    if (d) { // a 夜空蓝 patch with the small ghost-blue figure
      rect(ICON_EDGE, x + 6, y + 3, 5, 7);
      d.forEach((row, r) => { for (let c = 0; c < 3; c++) if (row[c] === '#') rect(AIL_COL.slow, x + 7 + c, y + 4 + r, 1, 1); });
    }
    x += wide(k);
  }
  flush(g);
}
