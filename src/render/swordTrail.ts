// The light a swing leaves (BACKLOG 238, docs/ART.md 拖影): the very path the point of the sword has just gone, filled from the
// hand out to the front edge of the hit box (`h.move`, so skill range and longer weapons carry it with them). Worked out
// from the move's clock alone: it stops with the hit-stop and is the same however often it is drawn. In the hero's own
// frame, outside his figure: no ink line, no status outline. Laid down pixel by pixel in a few steps of strength.
import { game, save } from '../logic/state';
import { clamp } from '../logic/util';
import { keptWeapon } from '../logic/saintGear';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';
import { GHOST } from './heroOutfit';
import { aim, floorOf, handOf, inside, middle, swordAt, type Key, type Reach } from './swordCards';
import { keyAt, lineOf, type Stroke } from './swordPose';

/** The grid the light is laid on, (0, 0) the hero's feet. */
export const W = 200, H = 180, OX = 60, OY = 110;
/** Colours: the core, a plain blow, a 重击, 灵阵师's scattered tail, 白冠 3 件's shadow (and 光剑's). */
const COLS = ['', '#fff6d8', '#efe3c8', '#ffcf8a', GHOST, '#9c927e', '#e8dcb8'] as const;
const CORE = 1, PLAIN = 2, HEAVY = 3, SOUL = 4, SHADE = 5, SHADE_LIGHT = 6;
/** Steps of strength. */
const STEPS = 6;
/** How long after the stop it is gone (s of the move's clock). */
const FADE = 0.1, FADE_HEAVY = 0.16;
/** Each cell: 0, or colour * 16 + strength (1 to STEPS), + 128 behind the body. */
export interface Trail { cells: Uint8Array }
/** 灵阵师's tail: [how far back, how far out] of three soul sparks. */
const SPARKS = [[0.78, 0.86], [0.86, 0.62], [0.93, 0.94]] as const;
const cells = new Uint8Array(W * H);

function put(x: number, y: number, col: number, a: number, far: boolean): void {
  const X = Math.floor(x) + OX, Y = Math.floor(y) + OY, s = Math.round(a * STEPS); if (s < 1 || X < 0 || Y < 0 || X >= W || Y >= H) return;
  const i = Y * W + X, was = cells[i]; if ((was & 15) < s) cells[i] = col * 16 + s + (far ? 128 : 0);
}

type Spoke = { hand: [number, number]; out: [number, number]; far: boolean; back: boolean };
/** The sword at one moment of a blow, lengthened to the front edge `front`; `low`: how far below the feet a blow in the air reaches. */
function spoke(k: Key, front: number, L: { r: Reach }, low: number): Spoke {
  const [cx, cy] = middle(k), at = Math.atan2(-aim(k, L.r, Math.PI / 2)[0], aim(k, L.r, 0)[0]); // the angle at which this plane reaches furthest forward
  const far = aim(k, L.r, -at)[0], most = Math.max(Math.abs(far), Math.abs(aim(k, L.r, at)[0])), len = (front - cx) / most, a = aim(k, L.r);
  let y = cy + a[1] * len; const f = low > 0 ? Infinity : floorOf(k, L.r);
  if (low > 0 && a[1] > 0) { const deep = Math.hypot(aim(k, L.r, 0)[1], aim(k, L.r, Math.PI / 2)[1]) * len; y = cy + a[1] * len * Math.max(1, (low - cy) / deep); }
  return { hand: handOf(k, L.r), out: [cx + a[0] * len, Math.min(y, f)], far: inside(k, L.r), back: a[0] < -0.02 };
}

/** Lays one blow at move time `t`. */
function sweep(h: Hero, L: NonNullable<ReturnType<typeof lineOf>>, s: Stroke, t: number): void {
  const hit = h.move!.hits?.filter((q) => q.box)[s.hit], box = hit?.box, heavy = !!hit?.heavy, fade = heavy ? FADE_HEAVY : FADE;
  if (t <= s.t0 || t >= s.t1 + fade) return;
  const gone = clamp((t - s.t1) / fade, 0, 1), head = Math.min(t, s.t1), tail = s.t0 + (s.t1 - s.t0) * gone * 0.8, power = 1 - gone * 0.75, col = heavy ? HEAVY : PLAIN;
  const front = box ? box[1] : 0, behind = !!box && box[0] < -10; if (head <= tail) return;
  if (s.stab) { // 突刺: a thin spindle, its point at the front edge, left where the thrust was as the sword turns away
    const till = Math.min(head, hit!.t), a = keyAt(L, Math.min(tail, till), null), b = keyAt(L, till, null), x0 = handOf(a, L.r)[0], pt = swordAt(b, L.r, 30, 0, true).tip, x1 = t >= hit!.t ? front : Math.min(front, pt[0]), y = pt[1], n = x1 - x0;
    for (let x = 0; x < n; x++) { const q = x / n, w = 7 * Math.sin(Math.PI * Math.min(1, q * 0.62 + 0.38)) * power; for (let j = -Math.ceil(w); j <= w; j++) if (Math.abs(j) <= w) put(x0 + x, y + j, Math.abs(j) < 1 ? CORE : col, (0.2 + 0.7 * q) * power * (1 - 0.5 * Math.abs(j) / (w + 1)), false); }
    return;
  }
  const n = 16, low = h.z > 0 && box ? Math.max(0, -box[3]) : 0, at = Array.from({ length: n + 1 }, (_, i) => spoke(keyAt(L, tail + (head - tail) * i / n, null), front, L, low));
  const jag = save.branch === 'blood', soul = save.branch === 'rune', kept = keptWeapon();
  for (let i = 0; i < n; i++) {
    const a = at[i], b = at[i + 1]; if (!behind && (a.back || b.back)) continue; // no light behind the back but where the blow reaches there
    const len = Math.hypot(b.out[0] - a.out[0], b.out[1] - a.out[1]), m = Math.max(1, Math.ceil(len / 0.7));
    for (let j = 0; j < m; j++) {
      const q = j / m, age = 1 - (i + q) / n, hx = a.hand[0] + (b.hand[0] - a.hand[0]) * q, hy = a.hand[1] + (b.hand[1] - a.hand[1]) * q, dx = a.out[0] + (b.out[0] - a.out[0]) * q - hx, dy = a.out[1] + (b.out[1] - a.out[1]) * q - hy, R = Math.max(1, Math.hypot(dx, dy)), far = a.far;
      for (let r = 0; r <= R; r += 0.7) {
        const v = r / R, band = Math.floor(v * 6);
        if (age > (jag ? 0.6 + 0.35 * Math.abs((v * 4) % 1 - 0.5) * 2 : 0.72) && (jag || band % 2 === 0)) continue; // the tail breaks up: strands, 血刃's teeth
        if (soul && age > 0.72) { if (SPARKS.some(([g0, v0]) => Math.abs(age - g0) * m * n < 1.6 && Math.abs(v - v0) * R < 1.6)) put(hx + dx * v, hy + dy * v, SOUL, 0.9 * power, far); continue; }
        const rim = R - r < 1.2 && age < 0.7; put(hx + dx * v, hy + dy * v, rim ? CORE : col, rim ? power : (0.2 + 0.65 * v) * (1 - 0.8 * age) * power, far);
      }
      if (kept) for (const [x0, x1, c] of kept === 'great' ? [[1.02, 1.25, SHADE]] : kept === 'tachi' ? [[1.12, 1.15, SHADE]] : kept === 'dual' ? [[0.6 + 0.5 * age, 0.63 + 0.5 * age, SHADE], [1.1 - 0.5 * age, 1.13 - 0.5 * age, SHADE]] : [[1.02, 1.1, SHADE_LIGHT]])
        for (let v = x0; v <= x1; v += 0.7 / R) put(hx + dx * v, hy + dy * v, c, (kept === 'dual' ? 0.9 : 0.5) * power * (1 - 0.6 * age), far); // 白冠 3 件: the shadow of the weapon put away
    }
  }
}

const last = { h: null as Hero | null, mt: -1, key: '' };
/** The light of the hero's swing now, or null: none. */
export function trailNow(h: Hero): Trail | null {
  const L = lineOf(h); if (!L || !L.strokes.length) return null;
  const key = `${h.cast} ${h.mkey} ${save.branch} ${game.atime}`; if (last.h === h && last.mt === h.mt && last.key === key) return { cells };
  Object.assign(last, { h, mt: h.mt, key }); cells.fill(0); for (const s of L.strokes) sweep(h, L, s, h.mt);
  return { cells };
}

const DIRT = '#8a7a78', DIRT_DK = '#5d4e57';
/** Dirt thrown up where a 重劈 lands or a 冲刺斩 digs its feet in: counted from the move's clock, it asks no random number. */
function dirt(h: Hero): void {
  if ((h.mkey !== 'atk3' && h.mkey !== 'dash') || h.z > 0) return; const L = lineOf(h), s = L?.strokes.at(-1); if (!L || !s) return;
  const t = h.mt - (h.mkey === 'atk3' ? L.keys.find((k) => k.hit === s.hit)!.t : s.t1), q = t / 0.24; if (q <= 0 || q >= 1) return;
  const slam = h.mkey === 'atk3', x0 = slam ? 44 : 14, a = g.globalAlpha; g.globalAlpha = a * (1 - q);
  for (let i = 0; i < (slam ? 9 : 6); i++) { const v = ((i * 37 + h.cast * 11) % 10) / 10, vx = slam ? -26 + i * 9 : 30 + i * 12, up = 34 + v * 50; px(x0 + vx * t * (slam ? 1.4 : 1), -Math.max(0, up * t - 190 * t * t) - 1, i % 3 ? 2 : 1, i % 3 ? 2 : 1, i % 2 ? DIRT : DIRT_DK); }
  g.globalAlpha = a;
}
/** Draws the part of the light behind the body (`far`), or before it, feet at (sx, sy). */
export function drawTrail(h: Hero, sx: number, sy: number, far: boolean): void {
  const T = trailNow(h); if (!T) return;
  g.save(); g.translate(sx, sy); g.scale(h.face, 1); const a0 = g.globalAlpha;
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W;) {
    const c = T.cells[i + x]; if (!c || (c >= 128) !== far) { x++; continue; }
    let n = 1; while (x + n < W && T.cells[i + x + n] === c) n++;
    g.globalAlpha = a0 * (c & 15) / STEPS; px(x - OX, y - OY, n, 1, COLS[(c >> 4) & 7]); x += n;
  }
  g.globalAlpha = a0; if (!far) dirt(h); g.restore();
}
