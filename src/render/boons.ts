// 残光 (BACKLOG 152, docs/ART.md 物件·残光, 残光的特效, 界面·残光一排 and 残光的说明卡): the shards floating up after a
// 巡井 floor (a pointed shard of starlight, white core and starlight-gold rim, its 3×3 mark inside, a short trail; taken,
// it flies into the hero's chest; the others sink), the card over the nearest one, the HUD's row of marks, and what the
// first four boons draw (星尾's star and its burst, 追光's thin light, 迸光's and 重落's rings flat on the floor). The hero's
// own light: starlight white and gold, no outline; the branch boons (154) bring their branch's colour.
import { drawGunBoons } from './boonGun';
import { drawMageBoons } from './boonMage';
import { drawKnifeBoons } from './boonKnife';
import { cheered } from '../logic/boonMage';
import { game, W } from '../logic/state';
import { TXT } from '../logic/text';
import { boonLines, boonsOn, nearShard } from '../logic/boons';
import { boonFx } from '../logic/boonHits';
import { boonMv, inChain } from '../logic/boonMoves';
import { backCol, boonBr } from '../logic/boonBranch';
import { chargeNow } from '../logic/draw';
import type { Hero } from '../logic/types';
import { extraBig } from '../logic/extraHit';
import type { Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { g, px, setTint } from './gfx';
import { star4 } from './choice';
import { drawHero } from './heroSprite';
import { cx, S, view } from './screen';
import { hudInfo, R, T, mark } from './hud';

const GOLD = '#e8c872', WHITE = '#fff6d8', IVORY = '#efe6d8', INDIGO = '#1a1530', DARK_GOLD = '#b08d57';
/** Branch boons' mark colours (docs/ART.md 残光的特效): 血刃 blood red, 灵阵师 ghost blue-white, 剑圣 starlight white. */
const BRANCH_COL: Record<string, string> = { blood: '#c0303a', rune: '#bcd7ff', saint: WHITE, cannon: '#ff8a2a', clock: '#b06e30', pistol: '#c8455a', element: '#e6d98a', summon: '#3fcf6e', chrono: '#9b6bff', raven: '#b0679f', venom: '#b6e04a', hunter: '#86a35c', paladin: '#f2b48a', judge: '#7d92c4', dragon: '#e06a50' };
/** Each mark's 3×3 cells (row by row, '#' lit), docs/ART.md 残光的特效; the 枪手's 5×5 in the same room, too fine for three (BACKLOG 227). */
const GLYPHS: Record<string, string> = {
  tail: '..#/.#./#..', arrow: '.#./..#/.#.', rays: '#.#/.#./#.#', down: '.#./###/...', shield: '###/#.#/.#.', crack: '#.#/.#./##.', chevrons: '#.#../.#.#./..#.#/.#.#./#.#..',
  dots: '.../###/...', drop: '.#./###/.#.', link: '##./#.#/.##', loop: '###/#.#/##.', eye: '###/#.#/###', slashes: '..#/.#./#.#', sheath: '.#./.#./###',
  flames: '..#../.##../.###./##.##/.###.', dial: '.###./##..#/#.#.#/#..##/.###.', cog: '#.#.#/.###./##.##/.###./#.#.#', key: '##.##/#####/..#../..##./..#..', six: '..#../#...#/...../#...#/..#..', backArrow: '.#./##./.#.',
  sparks: '#...#/##.##/...../..#../.###.', rounds: '.##../.##../...../##.##/##.##', wave: '...../.#.../#.#.#/...#./.....', nest: '..#../#####/.###./..#../#...#', pair: '#...#/...../#...#/#...#/#...#', slip: '###../#.##./#..##/#...#/#####',
  crossed: '#...#/.#.../..#../...#./#...#', bloom: '#####/#####/.###./...../#.#.#', hookDrop: '.##../#..#./..##./.####/..##.', plum: '..#../#...#/...../.#.#./.....', rings: '###../#.#../#####/..#.#/..###', fork: '#.#.#/.###./..#../..#../..#..',
};
/** The colour of boon `id`'s light and mark. */
export const boonCol = (id: string): string => { const b = W.D.well.boons[id]; return (b?.branch && BRANCH_COL[b.branch]) || GOLD; };

const cells = (id: string): string[] => (GLYPHS[W.D.well.boons[id]?.glyph ?? ''] ?? '###/###/###').split('/');
/** Boon `id`'s 3×3 mark with cells of `c` px from (x, y) top-left, on the world buffer. */
function glyphWorld(id: string, x: number, y: number, c: number, col: string): void {
  const rows = cells(id), n = rows.length; if (n > 3) c = 1;
  rows.forEach((r, j) => { for (let i = 0; i < n; i++) if (r[i] === '#') px(x + i * c, y + j * c, c, c, col); });
}
/** Boon `id`'s mark on its own small canvas (the pause menu's column): 7×7, a dark square with the 3×3 mark. */
export function boonMark(id: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 7; c.height = 7; const k = c.getContext('2d')!;
  k.fillStyle = '#0b0810'; k.fillRect(0, 0, 7, 7); k.fillStyle = boonCol(id);
  const rows = cells(id), n = rows.length, u = n > 3 ? 1 : 2; rows.forEach((r, j) => { for (let i = 0; i < n; i++) if (r[i] === '#') k.fillRect(1 + i * u, 1 + j * u, u, u); });
  return c;
}
/** The same mark on the screen layer (HUD units). */
function glyphHud(id: string, x: number, y: number, c: number, col: string): void {
  const rows = cells(id), n = rows.length; c *= 3 / n;
  const lit = (i: number, j: number): boolean => id !== 'applause' || cheered(j < 2 ? 'steam' : i < 2 ? 'shatter' : 'overload'); // 满堂彩 (BACKLOG 269): a circle for each reaction seen, the others dim
  rows.forEach((r, j) => { for (let i = 0; i < n; i++) if (r[i] === '#') R(x + i * c, y + j * c, c, c, lit(i, j) ? col : '#6b6448'); });
}

/** A shard (a 'boon' prop) at screen (sx, sy) on the floor: the shard floats `e.z` up, its mark inside, a trail below. */
export function drawShard(e: Mon, sx: number, sy: number): void {
  const id = e.prop!.who, col = boonCol(id), y = sy - e.z, k = e.state === 'sink' ? Math.max(0, 1 - e.st / W.D.well.gear.boonSink) : e.state === 'taken' ? Math.max(0, 1 - e.st / 0.4) : 1;
  for (let i = 0; i < 4; i++) { g.globalAlpha = k * (0.55 - i * 0.12); px(sx - 1, y + 5 + i * 3, 3 - (i > 1 ? 1 : 0), 3, i ? col : WHITE); } // the short trail of light, fading
  g.globalAlpha = k;
  g.fillStyle = col; g.beginPath(); g.moveTo(sx, y - 12); g.lineTo(sx + 7, y + 5); g.lineTo(sx - 7, y + 5); g.closePath(); g.fill();
  g.fillStyle = WHITE; g.beginPath(); g.moveTo(sx, y - 9); g.lineTo(sx + 5, y + 3); g.lineTo(sx - 5, y + 3); g.closePath(); g.fill();
  glyphWorld(id, sx - 3, y - 3, 2, '#3a2a10');
  if (nearShard() === e) { g.globalAlpha = 0.22 + 0.12 * Math.sin(game.atime * 8); g.fillStyle = GOLD; g.beginPath(); g.arc(sx, y - 2, 12, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
}

/** A blade of light lying along its flight, tip at `x` going `f`: `len` long, `half` its half height a third of the way back, the light it draws `tail` px behind it. */
function flat(x: number, y: number, f: number, len: number, half: number, tail: number, col: string, a: number): void {
  const blade = (l: number, h: number): void => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - f * l * 0.2, y - h, x - f * l * 0.42, y - h); g.lineTo(x - f * l, y); g.lineTo(x - f * l * 0.42, y + h * 0.7); g.closePath(); g.fill(); };
  if (tail > 0) { const q = g.createLinearGradient(x - f * len * 0.5, 0, x - f * (len + tail), 0); q.addColorStop(0, col); q.addColorStop(1, 'rgba(232,200,114,0)'); g.globalAlpha = a * 0.55; g.fillStyle = q; g.fillRect(f > 0 ? x - len - tail : x + len * 0.5, y - 1, len * 0.5 + tail, 2); }
  g.globalAlpha = a; g.fillStyle = col; blade(len, half); g.fillStyle = WHITE; blade(len * 0.8, half * 0.5); g.globalAlpha = 1;
}
/** World layer, over the crowd: 星尾's stars (blinking), 追光's lights, the rings flat on the floor. */
export function drawBoonFx(cam: number): void {
  drawGunBoons(cam); drawMageBoons(cam); drawKnifeBoons(cam); // the 枪手's (BACKLOG 224), the 魔法师's (269), the 刺客's (303)
  for (const s of boonFx.stars) { if (Math.floor(game.atime * 12) % 2) continue; px(s.x - cam - 1, s.y - 4, 3, 3, GOLD); px(s.x - cam, s.y - 5, 1, 5, WHITE); }
  const b = W.D.well.boons.chaseLight as unknown as { range: number };
  for (const l of boonFx.lights) {
    const x = Math.round(l.x + l.face * l.went - cam), y = l.y - 16, fade = Math.max(0.55, 1 - l.went / (b.range * extraBig())), x0 = l.x - cam;
    // it takes off behind the hero: a star flares there and its light runs on from it (BACKLOG 183)
    const off = clamp(1 - l.went / 110, 0, 1); if (off > 0) { g.globalAlpha = off; star4(x0, y, 5 + 9 * off, 0, GOLD, 0.22); star4(x0, y, 3 + 5 * off, 0, WHITE, 0.25); }
    flat(x, y, l.face, 24, 3, Math.min(l.went, 46), GOLD, fade);
  }
  // 回锋 (BACKLOG 153): a long blade of star white (about 40 high), gold edge, fading as it goes its 220 px
  const rp = W.D.well.boons.riposte as unknown as { range: number };
  for (const l of boonMv.blades) {
    const x = Math.round(l.x + l.face * l.went - cam), y = l.y - 18, fade = Math.max(0.35, 1 - l.went / (rp.range * extraBig()));
    g.globalAlpha = 0.3 * fade; px(l.face > 0 ? x - 40 : x, y - 1, 40, 3, WHITE);
    g.globalAlpha = fade; g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, 6, 21, 0, l.face > 0 ? -Math.PI / 2 : Math.PI / 2, l.face > 0 ? Math.PI / 2 : Math.PI * 1.5); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.ellipse(x - l.face, y, 4, 19, 0, l.face > 0 ? -Math.PI / 2 : Math.PI / 2, l.face > 0 ? Math.PI / 2 : Math.PI * 1.5); g.fill(); g.globalAlpha = 1;
  }
  // 蓄锋 (BACKLOG 154): the lights after the cut, star white, each fainter than the one before
  for (const l of boonBr.edge) {
    if (l.wait > 0) continue;
    const x = Math.round(l.x + l.face * l.went - cam), y = l.y - 16 - (l.i % 3 - 1) * 5, fade = Math.max(0.5, 1 - l.went / l.far) * (1 - 0.18 * l.i);
    flat(x, y, l.face, 34, 4.5, Math.min(l.went, 40), GOLD, fade); // a blade flying level, not a post (BACKLOG 183)
  }
  // 回阵 (BACKLOG 154): each circle on its way back glows at the hero's chest in its colour, dropping to the feet at the end
  const h = W.hero;
  if (h && !h.dead) boonBr.back.forEach((p, i) => {
    const drop = Math.max(0, 1 - p.left / 0.3), z = (h.z + h.h * 0.6) * (1 - drop), x = h.x - cam + h.face * 12 + (i - (boonBr.back.length - 1) / 2) * 8; // just in front of the chest, clear of the coat
    const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; // light, not paint
    g.globalAlpha = 0.35; g.fillStyle = backCol(p); g.beginPath(); g.arc(x, h.y - z - 6, 9, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.75 + 0.2 * Math.sin(game.atime * 10); g.beginPath(); g.arc(x, h.y - z - 6, 4.5, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; px(x - 1, h.y - z - 7, 2, 2, WHITE); g.globalCompositeOperation = op;
  });
  // 蓄锋: a small white-gold ring on the sheath for each light gathered (three drawn at most)
  const ch = chargeNow();
  if (h && ch?.edge && boonsOn().includes('edgeHold')) for (let i = 0; i < Math.min(3, ch.edge); i++) {
    g.strokeStyle = i % 2 ? GOLD : WHITE; g.lineWidth = 1.5; g.beginPath(); g.ellipse(h.x - cam - h.face * (6 + i * 4), h.y - h.z - 15, 3, 5, 0, 0, Math.PI * 2); g.stroke();
  }
  for (const r of boonFx.rings) {
    const k = r.t / r.max, rr = r.r * (0.3 + 0.7 * k);
    g.globalAlpha = 1 - k; g.strokeStyle = r.col ?? GOLD; g.lineWidth = r.w; g.beginPath(); g.ellipse(r.x - cam, r.y, rr, rr * 0.35, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
}

/** The HUD's row of 残光 marks from (x, y) (right of the gear row; the next line when it runs out of room). */
export function drawBoonRow(x: number, y: number): void {
  const on = boonsOn(); if (!on.length || !game.well) return;
  let at = x, row = y;
  for (const id of on) {
    if (at + 9 > view.w - 4) { at = 112; row += 10; }
    R(at - 0.5, row + 1.5, 8, 8, 'rgba(11,8,16,.62)'); glyphHud(id, at + 0.5, row + 2.5, 2, boonCol(id)); mark('boon', at - 1, row + 1, 10, 9, id); at += 10;
  }
}

/** The card over the shard nearest the hero (docs/ART.md 残光的说明卡): name, effect (two lines at most), 打一下，吸进来。; kept on screen. */
export function drawBoonCard(cam: number): void {
  hudInfo.card = null;
  const e = nearShard(); if (!e || game.mode !== 'play') return;
  const id = e.prop!.who, lines = boonLines(id), name = W.D.well.boons[id]?.name ?? '';
  const size = Math.max(5, 6.5 / view.css), lh = size + 2.5;
  cx.font = `700 ${Math.round(size * S)}px sans-serif`;
  const w = Math.max(120, ...[name, ...lines, TXT.well.boonTake].map((t) => cx.measureText(t).width / S + 10)), h = lh * (lines.length + 2) + 6;
  const x = Math.max(4, Math.min(view.w - w - 4, e.x - cam - view.x0 - w / 2)), y = Math.max(view.top + 2, view.top + e.y - e.z - 34 - h); // clear of the shard (its tip is 12 up)
  hudInfo.card = { x: x - 1, y: y - 1, w: w + 2, h: h + 2 }; // a speech bubble keeps off it (render/bubble.ts, BACKLOG 160)
  R(x - 1, y - 1, w + 2, h + 2, DARK_GOLD); R(x, y, w, h, INDIGO);
  T(name, x + 5, y + 3 + size / 2, size, GOLD, 'left', 800);
  lines.forEach((l, i) => T(l, x + 5, y + 3 + lh * (i + 1) + size / 2, size, IVORY, 'left', 700));
  cx.globalAlpha = 0.6; T(TXT.well.boonTake, x + 5, y + 3 + lh * (lines.length + 1) + size / 2, size * 0.9, IVORY, 'left', 600); cx.globalAlpha = 1;
}

/** 连冲 (BACKLOG 153, docs/ART.md 残光的特效): behind the hero in an added dash, three starlight-gold afterimages, fainter further back; drawn before the hero. */
export function drawDashTrail(h: Hero, sx: number, sy: number): void {
  if (!inChain(h) || !h.move?.lunge || h.mt > h.move.lunge[1]) return; // only while it moves: stopped, nothing trails
  const a0 = g.globalAlpha; setTint(GOLD); // the hero's own shape, sword and scarf and all (BACKLOG 183)
  for (let i = 3; i >= 1; i--) { g.globalAlpha = a0 * (0.75 - i * 0.17); drawHero(h, Math.round(sx - h.face * i * 19), sy); }
  setTint(null); g.globalAlpha = a0;
}
/** 碎星 (BACKLOG 153): over a skill cell's cooldown cover (HUD units, `ch` the cover's height), thin starlight-gold glints flowing down. */
export function drawShatterCell(x: number, y: number, w: number, ch: number): void {
  if (boonMv.shatter <= 0 || ch <= 0) return;
  for (let i = 0; i < 3; i++) {
    const f = (game.atime * 1.6 + i / 3) % 1, gy = y + f * ch;
    cx.globalAlpha = 0.7 * (1 - Math.abs(f - 0.5)); R(x + 1 + ((i * 7) % Math.max(1, w - 3)), gy, 1.5, Math.min(5, ch), GOLD); R(x, gy, w, 1.2, GOLD);
  }
  cx.globalAlpha = 1;
}
