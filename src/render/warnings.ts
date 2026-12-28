// Ground warnings for enemy attacks (BACKLOG 19). Every shape comes from logic/zones.ts, the same functions the hit checks
// use, so what is drawn is exactly where the attack lands.
import { dbg, game, W } from '../logic/state';
import { ROOM, ROOM_EDGE, VH, VW, WARN_LIT, WARN_RED as RED } from '../logic/consts';
import { clamp } from '../logic/util';
import { blastZone, shotLane, smashX, type Ellipse, type Lane } from '../logic/zones';
import { guardLine } from '../logic/ironGuard';
import { isElite } from '../logic/status';
import { wallLine } from '../logic/weather';
import { doorOn } from '../logic/portal';
import { g } from './gfx';
import { drawBeam } from './harold';
import { bossMove, type PullWarning } from '../logic/boss';
import { bossWarnings } from '../logic/echo';
import { coversRoom } from '../logic/tide';
import { drawSlamCrack } from './clockGolem';
import { hornBand } from './mobs4';
import { chainBand, drawInk } from './mobs6';

/** Dungeons (by boss) with a floor so dark that a warning's lines are a step brighter (docs/ART.md 画面让路 3). */
const DARK = new Set(['augustine', 'shadow']);
/** The colour of a warning's lines: only the lines, never the fill. */
export const lineCol = (): string => (!dbg.noClear && DARK.has(W.D.dungeons[game.dungeon]?.boss ?? '') ? WARN_LIT : RED);
/** Only the lines are being drawn, over the hero's own things (render/clearView.ts), and how many so far. */
let lines = false, drawn = 0;
/** A warning's fill: on the floor, under everybody. */
const fill = (alpha: number, x: number, y: number, w: number, h: number): void => { if (lines) return; g.globalAlpha = alpha; g.fillStyle = RED; g.fillRect(x, y, w, h); };
/** A warning's line as a thin block. */
const bar = (alpha: number, x: number, y: number, w: number, h: number): void => { drawn++; g.globalAlpha = alpha; g.fillStyle = lineCol(); g.fillRect(x, y, w, h); };
/** A warning's frame. */
function frame(alpha: number, L: Lane, cam: number, width = 1): void { drawn++; g.globalAlpha = alpha; g.strokeStyle = lineCol(); g.lineWidth = width; g.strokeRect(L.x0 - cam + 0.5, L.y - L.depth + 0.5, L.x1 - L.x0 - 1, L.depth * 2 - 1); }
/** The lines of every warning on the floor now, without the fills, into the canvas being drawn on; how many there were. */
export function drawWarningLines(cam: number): number { lines = true; drawn = 0; try { drawWarnings(cam); } finally { lines = false; } return drawn; }

function ellipse(z: Ellipse, cam: number, inside: number, line: number, width = 1): void {
  g.beginPath(); g.ellipse(z.x - cam, z.y, z.rx, z.ry, 0, 0, Math.PI * 2);
  if (!lines) { g.globalAlpha = inside; g.fillStyle = RED; g.fill(); } drawn++; g.globalAlpha = line; g.strokeStyle = lineCol(); g.lineWidth = width; g.stroke(); g.globalAlpha = 1;
}

/** A 火枪劫匪 aim line: the exact strip the bullet hits, with a brighter centre line, `k` 0 → 1 brighter as it comes. `from`: a bullet's, the way it comes from; past a 铁卫 (BACKLOG 227) or a 冰墙 (259) in its way only a trace is left. `chain`: a chain's, which a 铁卫 does not stop. */
function aimLine(L: Lane, cam: number, k: number, from?: number, chain = false): void {
  const cut = from === undefined ? null : [chain ? null : guardLine(L, from), wallLine(L, from), chain ? null : doorLine(L, from)].filter((c): c is number => c !== null).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0] ?? null;
  if (cut !== null) { const near = from! > cut; fill(0.05 + 0.05 * k, (near ? L.x0 : cut) - cam, L.y - L.depth, near ? cut - L.x0 : L.x1 - cut, L.depth * 2); L = near ? { ...L, x0: cut } : { ...L, x1: cut }; }
  fill(0.12 + 0.18 * k, L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
  bar(0.5 + 0.5 * k, L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1); g.globalAlpha = 1;
}

/** The floor a 处刑斩 hits (logic/victor.ts executeFall: everything outside [x0, x1], full depth), brighter as the blade comes. */
function floorWarning([a, b]: [number, number], k: number, cam: number): void {
  const d = ROOM.bot - ROOM.top;
  // a strip pushed against a wall stays open to the wall (no one can stand in the last ROOM_EDGE px; SPEC M4 7.)
  if (a <= ROOM_EDGE) a = 0; if (b >= ROOM.w - ROOM_EDGE) b = ROOM.w;
  fill(0.14 + 0.24 * k, -cam, ROOM.top, a, d); fill(0.14 + 0.24 * k, b - cam, ROOM.top, ROOM.w - b, d);
  bar(0.6 + 0.4 * k, a - cam - 1, ROOM.top, 2, d); bar(0.6 + 0.4 * k, b - cam - 1, ROOM.top, 2, d); g.globalAlpha = 1;
}

/** 摘星's warning: a red band over the floor from the hero to the orb (while it can pull), the blast box edged, brighter as it comes. */
function pullWarning(w: PullWarning, cam: number, ink: boolean): void {
  const L = w.box, k = w.k; if (w.reach) ellipse(w.reach, cam, 0.06 + 0.06 * k, 0.4 + 0.3 * k); // 引力井: how far it drags from (BACKLOG 270)
  if (w.from) {
    const { from: a, to: b } = w, len = Math.hypot(b.x - a.x, b.y - a.y) || 1, half = ink ? 9 : 6, nx = -(b.y - a.y) / len * half, ny = (b.x - a.x) / len * half;
    if (!lines) { g.globalAlpha = (ink ? 0.24 : 0.12) + 0.18 * k; g.fillStyle = RED; g.beginPath();
    g.moveTo(a.x - cam + nx, a.y + ny); g.lineTo(b.x - cam + nx, b.y + ny); g.lineTo(b.x - cam - nx, b.y - ny); g.lineTo(a.x - cam - nx, a.y - ny); g.closePath(); g.fill(); }
    drawn++; g.globalAlpha = 0.5 + 0.5 * k; g.strokeStyle = lineCol(); g.lineWidth = 1; g.beginPath(); g.moveTo(a.x - cam, a.y); g.lineTo(b.x - cam, b.y); g.stroke();
    // 你的影子's 暴走 (BACKLOG 183): both edges drawn, and arrowheads running along it to where it drags
    if (ink) {
      g.beginPath(); for (const s of [1, -1]) { g.moveTo(a.x - cam + nx * s, a.y + ny * s); g.lineTo(b.x - cam + nx * s, b.y + ny * s); } g.stroke();
      const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len; g.lineWidth = 2.5;
      for (let d = (game.atime * 70) % 22; d < len - 4; d += 22) { const x = a.x - cam + ux * d, y = a.y + uy * d; g.beginPath(); g.moveTo(x - ux * 6 + nx * 0.7, y - uy * 6 + ny * 0.7); g.lineTo(x, y); g.lineTo(x - ux * 6 - nx * 0.7, y - uy * 6 - ny * 0.7); g.stroke(); }
    }
  }
  fill(0.14 + 0.24 * k, L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
  frame(0.6 + 0.4 * k, L, cam, k > 0.8 ? 2 : 1); g.globalAlpha = 1;
}

/** Where on the strip `L` a shot from `from` goes into a 传送门 (BACKLOG 261), or null. */
const doorLine = (L: Lane, from: number): number | null => doorOn(from, from <= (L.x0 + L.x1) / 2 ? L.x1 : L.x0, L.y);
/** Strip `L` of something coming from `from`, no farther than a 冰墙 in its way (BACKLOG 259), or, not a chain, a 传送门 (261). */
const upTo = (L: Lane, from: number, chain: boolean): Lane => { const c = wallLine(L, from) ?? (chain ? null : doorLine(L, from)); return c === null ? L : from > c ? { ...L, x0: c } : { ...L, x1: c }; };

/** A charge's strip (石像鬼's horns, 晶甲虫's ram, 墨影's 影跃). */
function band(L: Lane, k: number, cam: number): void {
  fill(0.1 + 0.18 * k, L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
  bar(0.5 + 0.4 * k, L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1); frame(0.5 + 0.4 * k, L, cam); g.globalAlpha = 1;
}

/** Bomb blast areas (thrown: from release; slammed: from the wind-up start; until they go off), 火枪劫匪 aim lines (from the aim to the bullet's end), a boss's charge aim line (`dash`), a cart's strip (`roller`: from the wind-up until the cart hits the wall), a beam's strip (`beam`: red while aimed, the cold cyan beam while it fires), shock-ring reach (`ring`) and ground spots (`marks`). */
export function drawWarnings(cam: number): void {
  if (!lines) for (const p of W.projs) if (p.k === 'bomb' && p.pool) drawInk(p, cam); // 夜魇's ink pool (BACKLOG 110) wells up under its marked circle
  for (const p of W.projs) if (p.k === 'bomb') { const k = clamp(p.t / p.T, 0, 1); ellipse(blastZone(p.tx, p.ty, p.A), cam, 0.3 + 0.15 * k, 0.7 + 0.3 * k); }
  for (const p of W.projs) if (p.k === 'shot' || p.k === 'cart' || p.k === 'chain' && !p.hitHero) aimLine(p.lane, cam, 1, p.k === 'cart' ? undefined : p.x, p.k === 'chain');
  // 时之残影's 倒放 (BACKLOG 108): the first strike's box stays on the floor until the same spot is struck again
  for (const p of W.projs) if (p.k === 'rewind') { aimLine(p.lane, cam, clamp(p.t / p.T, 0, 1)); frame(0.8, p.lane, cam); g.globalAlpha = 1; }
  for (const e of W.ents) {
    // a 火枪劫匪's aim line from the moment it raises the gun (the direction is locked then) until it fires
    if (e.kind === 'gunner' && e.state === 'aim' && !e.hitDone && !e.dead) { const A = W.D.monsters.gunner.attacks.shot; aimLine(shotLane(e, A), cam, clamp(e.st / A.wind, 0, 1), e.x); }
    // an imp's slam shows its blast circle from the moment it raises the bomb (wind-up + fuse ≥ 0.9 s, PILLARS 远程落点)
    if (e.kind === 'imp' && e.state === 'smash' && !e.hitDone && !e.dead) { const A = W.D.monsters.imp.attacks.smash; ellipse(blastZone(smashX(e, A), e.y, A), cam, 0.3, 0.7); }
    if (e.kind === 'golem' && !lines) drawSlamCrack(e, cam);
    if (e.kind === 'gargoyle' || e.kind === 'beetle' || e.kind === 'inkshade') { const b = hornBand(e); if (b) band(isElite(e) ? b.lane : upTo(b.lane, e.x, true), b.k, cam); } // 石像鬼's horn charge: the aim band from the start of the wind-up
    if (e.kind === 'inquisitor') { const b = chainBand(e); if (b) aimLine(b.lane, cam, b.k, e.x, true); } // 审判官's chain: the aim band from the start of the wind-up
    if (e.kind !== 'boss') continue;
    // (慢半拍's own, BACKLOG 165, come with their `k` and `t`: the pale shadow's clock, not the boss's)
    const blink = Math.floor(e.st * 10) % 2 === 0;
    for (const w of bossWarnings(e)) if ('lane' in w && w.fire) { if (!lines) drawBeam(w.lane, cam, w.t ?? e.st, w.t === undefined ? bossMove(e)?.col : undefined, e.bid === 'harold' ? { x: e.x, dir: e.cdir } : undefined); }
    else if ('lane' in w) {
      const D = bossMove(e)?.do, L = D === 'chain' || D === 'orb' ? upTo(w.lane, e.x, D === 'chain') : w.lane, k = w.k ?? clamp(e.st / (bossMove(e)?.wind || 1), 0, 1);
      fill(0.1 + 0.15 * k, L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
      bar(0.5 + 0.4 * k, L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1); frame(0.5 + 0.4 * k, L, cam); g.globalAlpha = 1;
    } else if ('ring' in w && coversRoom(w.ring.rx)) { // 夜潮 (BACKLOG 166): the whole floor and nothing above it, no flicker over so much of the picture
      g.save(); g.beginPath(); g.rect(0, ROOM.top - 2, VW, VH); g.clip(); ellipse(w.ring, cam, 0.12 + 0.12 * clamp(e.st / (bossMove(e)?.wind || 1), 0, 1), 0.6, 2); g.restore();
    } else if ('ring' in w) ellipse(w.ring, cam, blink ? 0.2 : 0.12, blink ? 1 : 0.6, 2);
    // 处刑斩 (BACKLOG 111): the whole floor red but the open strip behind him, edged in a brighter line on both sides
    else if ('floor' in w) floorWarning(w.floor.safe, w.floor.k, cam);
    // 摘星 (BACKLOG 119): the band from the hero to the orb while it pulls, and the blast box in front of him (both logic/pluck.ts)
    else if ('pull' in w) pullWarning(w.pull, cam, e.bid === 'shadow');
    // `marks` spots: the exact circles from the start of the wind-up, brighter as each one's moment comes
    else for (const m of w.marks) ellipse(m.z, cam, 0.12 + 0.28 * m.k, 0.5 + 0.5 * m.k, m.k > 0.8 ? 2 : 1);
  }
}
