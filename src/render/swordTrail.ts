// The light a swing leaves (BACKLOG 238, docs/ART.md 拖影): the very path the point of the sword has just gone, filled from the
// hand out to the front edge of the hit box (`h.move`, so skill range and longer weapons carry it with them). Worked out
// from the move's clock alone: it stops with the hit-stop and is the same however often it is drawn. In the hero's own
// frame, outside his figure: no ink line, no status outline. Laid down pixel by pixel in a few steps of strength, on a sheet of its own.
import { game, save } from '../logic/state';
import { clamp } from '../logic/util';
import { keptWeapon } from '../logic/saintGear';
import type { Hero } from '../logic/types';
import { g } from './gfx';
import { pixel } from './pix';
import { GHOST } from './heroOutfit';
import { aim, floorOf, handOf, inside, leftOf, middle, swordAt, type Key, type Reach } from './swordCards';
import { clockOf, keyAt, lineOf, type Stroke } from './swordPose';
import { SHORT, swordLen } from './swordArm';
import { heroWeapon } from '../logic/saint';
import { drawMarks } from './swordMarks';
import { drawStaffMarks } from './staffMarks';

/** The grid the light is laid on, (0, 0) the hero's feet. */
export const W = 200, H = 180, OX = 60, OY = 110;
/** Colours: the core, a plain blow, a 重击, 灵阵师's (his scattered tail, his circles), 白冠 3 件's shadow (and 光剑's), 血刃's skills, 剑圣's. */
const COLS = ['', '#fff6d8', '#efe3c8', '#ffcf8a', GHOST, '#9c927e', '#e8dcb8', '#b3202a', '#ffe9b0', '#20141a', /* 魔法师 (BACKLOG 251): what cuts space, what is on fire, 雷击 (252) */ '#cdb5ff', '#ffb347', '#e6d98a'] as const;
const CORE = 1, PLAIN = 2, HEAVY = 3, SOUL = 4, SHADE = 5, SHADE_LIGHT = 6, /** the dark line outside a rim */ LINE = 9, INK = { blood: 7, soul: SOUL, gold: 8, time: 10, fire: 11, bolt: 12 } as const;
/** The bit of a cell behind the body. */
const FAR = 256;
/** Steps of strength. */
const STEPS = 12;
/** How long after the stop it is gone (s of the move's clock). */
const FADE = 0.1, FADE_HEAVY = 0.16, FADE_THIN = 0.08;
/** Each cell: 0, or colour * 16 + strength (1 to STEPS), + 256 behind the body. */
export interface Trail { cells: Uint16Array }
/** 灵阵师's tail: [how far back, how far out] of three soul sparks. */
const SPARKS = [[0.78, 0.86], [0.86, 0.62], [0.93, 0.94]] as const;
const cells = new Uint16Array(W * H);

function put(x: number, y: number, col: number, a: number, far: boolean): void {
  const X = Math.floor(x) + OX, Y = Math.floor(y) + OY, s = Math.round(a * STEPS); if (s < 1 || X < 0 || Y < 0 || X >= W || Y >= H) return;
  const i = Y * W + X, was = cells[i]; if ((was & 15) < s) cells[i] = col * 16 + s + (far ? FAR : 0);
}

type Spoke = { hand: [number, number]; out: [number, number]; far: boolean; back: boolean };
let long = 30; // from hand to point, of the weapon this stroke is done with
/** The sword at one moment of a blow, lengthened to the front edge `front` (0: it strikes nothing itself, the light ends at the point); `low`: how far below the feet a blow in the air reaches. */
function spoke(k: Key, front: number, L: { r: Reach }, low: number): Spoke {
  if (!front) { const s = swordAt(k, L.r, long, 0, low > 0); return { hand: s.hand, out: s.tip, far: inside(k, L.r), back: aim(k, L.r)[0] < -0.02 }; }
  const [cx, cy] = middle(k), at = Math.atan2(-aim(k, L.r, Math.PI / 2)[0], aim(k, L.r, 0)[0]); // the angle at which this plane reaches furthest forward
  const far = aim(k, L.r, -at)[0], most = Math.max(Math.abs(far), Math.abs(aim(k, L.r, at)[0])), len = (front - cx) / most, a = aim(k, L.r);
  let y = cy + a[1] * len; const f = low > 0 ? Infinity : save.cls === 'assassin' && k.th !== 0 ? 0 : floorOf(k, L.r);
  if (low > 0 && a[1] > 0) { const deep = Math.hypot(aim(k, L.r, 0)[1], aim(k, L.r, Math.PI / 2)[1]) * len; y = cy + a[1] * len * Math.max(1, (low - cy) / deep); }
  return { hand: handOf(k, L.r), out: [cx + a[0] * len, Math.min(y, f)], far: inside(k, L.r), back: a[0] < -0.02 };
}

/** How a weapon's light is laid (BACKLOG 241): how strong at `v` of the way from the hand (0) to the edge (1), and how thick its bright rim is at the head (px). 巨剑 a heavy sheet; 太刀 a slim crescent, the rest a breath; 双刀 a short band (both thinner and paler since BACKLOG 273); 光剑 bright all through. */
type Cloth = { rim: number; at: (v: number) => number };
const outer = (from: number, low: number, top: number) => (v: number): number => low + top * Math.max(0, (v - from) / (1 - from));
const CLOTHS = {
  plain: { rim: 2.6, at: (v) => 0.12 + 0.62 * v * v }, heavy: { rim: 4, at: (v) => 0.18 + 0.68 * v * v }, great: { rim: 5, at: (v) => 0.28 + 0.6 * v },
  tachi: { rim: 1.8, at: outer(0.78, 0.21, 0.5) }, dual: { rim: 1.6, at: outer(0.66, 0.11, 0.42) }, /** 匕首 (BACKLOG 286): an edge, and next to nothing inside it. */ knife: { rim: 2, at: (v) => (v < 0.58 ? 0 : 0.06 + 0.34 * (v - 0.58) / 0.42) }, light: { rim: 3.6, at: (v) => 0.35 + 0.5 * v },
} satisfies Record<string, Cloth>;
/** Over so many px the light comes up from nothing at the hero's own shoulder, where it does not go on behind him. */
const FEATHER = 12;
/** So far either side of him (px) are his legs and the hem of his coat. */
const LEGS = 15;

/** Lays one blow at move time `t`. */
function sweep(h: Hero, L: NonNullable<ReturnType<typeof lineOf>>, s: Stroke, t: number): void {
  const hit = s.box ? null : h.move!.hits?.filter((q) => q.box)[s.hit], box = s.box ?? hit?.box ?? L.box, heavy = s.heavy ?? (!!hit?.heavy || L.heavy);
  // 四把兵器 (BACKLOG 240): 太刀's and 双刀's thin, 太刀's gone at once, 光剑's one bright sheet; 双刀's 短剑 leaves the plainer of the two
  const w = s.w ?? null, sheet = w === 'light', cloth: Cloth = CLOTHS[save.cls === 'assassin' ? 'knife' : w ?? (h.mkey === 'flurry' ? 'tachi' : h.mkey === 'requiem' || heavy ? 'heavy' : 'plain')], thin = cloth === CLOTHS.tachi || cloth === CLOTHS.dual, fade = heavy ? FADE_HEAVY : w === 'tachi' ? FADE_THIN : FADE;
  long = s.left && save.cls !== 'assassin' ? SHORT : swordLen(w ?? (save.branch === 'saint' ? heroWeapon() : null));
  const at0 = (t: number): Key => { const k = keyAt(L, t, null); return s.left ? leftOf(k) : k; };
  if (t <= s.t0 || t >= s.t1 + fade) return;
  const gone = clamp((t - s.t1) / fade, 0, 1), head = Math.min(t, s.t1), from = s.span ? Math.max(s.t0, head - s.span) : s.t0, tail = from + (head - from) * gone * 0.8, power = 1 - gone * 0.75, col = s.left ? PLAIN : L.ink ? INK[L.ink] : heavy ? HEAVY : w && w !== 'great' ? INK.gold : PLAIN;
  const front = box ? box[1] : 0, slim = save.cls === 'assassin', staff = save.cls === 'mage', blunt = L.ink === 'bolt' /* 雷击: a chop, its light no sickle (BACKLOG 272) */, behind = (!!box && box[0] < -10) || s.kind === 'round'; if (head <= tail) return;
  if (s.kind === 'drop') { // the point going straight down (坠星斩, 冰魂阵): a needle of light standing over it
    const b = swordAt(at0(head), L.r, long, 0, h.z > 0), n = 46 * clamp((head - s.t0) / (s.at - s.t0), 0, 1) * (1 - 0.6 * gone);
    for (let v = 0; v < n; v++) { const q = 1 - v / n, w = (heavy ? 5 : 4) * q; for (let j = -Math.ceil(w); j <= w; j++) put(b.tip[0] + j, b.tip[1] - v, Math.abs(j) < 1 ? CORE : col, q * power * (1 - 0.5 * Math.abs(j) / (w + 1)), false); }
    return;
  }
  if (s.kind === 'stab') { // 突刺: a thin spindle, its point at the front edge, left where the thrust was as the sword turns away
    const till = Math.min(head, s.at), a = at0(Math.min(tail, till)), b = at0(till), x0 = handOf(a, L.r)[0], pt = swordAt(b, L.r, staff ? long : 30, 0, true).tip, x1 = !box && staff ? pt[0] + 5 : t >= s.at ? front : Math.min(front, pt[0]), y = pt[1], n = x1 - x0;
    for (let x = 0; x < n; x++) { const q = x / n, wide = (sheet ? 9 : staff ? 4 : slim ? (heavy ? 5 : 3) : 7) * Math.sin(Math.PI * Math.min(1, q * 0.62 + 0.38)) * power; for (let j = -Math.ceil(wide); j <= wide; j++) if (Math.abs(j) <= wide) put(x0 + x, y + j, Math.abs(j) < 1 ? CORE : col, (0.2 + 0.7 * q) * power * (1 - 0.5 * Math.abs(j) / (wide + 1)), false); }
    return;
  }
  const n = s.span ? 32 : 16, low = h.z > 0 && box ? Math.max(0, -box[3]) : 0, at = Array.from({ length: n + 1 }, (_, i) => spoke(at0(tail + (head - tail) * i / n), front, L, low));
  const x0 = middle(at0(head))[0], jag = save.branch === 'blood', soul = save.branch === 'rune', kept = keptWeapon();
  for (let i = 0; i < n; i++) {
    const a = at[i], b = at[i + 1]; if (!behind && (a.back || b.back)) continue; // no light behind the back but where the blow reaches there
    const len = Math.hypot(b.out[0] - a.out[0], b.out[1] - a.out[1]), m = Math.max(1, Math.ceil(len / 0.7));
    for (let j = 0; j < m; j++) {
      const q = j / m, age = 1 - (i + q) / n, hx = a.hand[0] + (b.hand[0] - a.hand[0]) * q, hy = a.hand[1] + (b.hand[1] - a.hand[1]) * q, dx = a.out[0] + (b.out[0] - a.out[0]) * q - hx, dy = a.out[1] + (b.out[1] - a.out[1]) * q - hy, R = Math.max(1, Math.hypot(dx, dy)), far = a.far;
      if (h.mkey === 'flurry' || h.mkey === 'wheel') for (const r of [R + 0.7, R + 1.4]) put(hx + dx * r / R, hy + dy * r / R, LINE, 0.55 * power * (1 - age), far); // blow on blow in a crowd turning white: the edge still reads (BACKLOG 242)
      for (let r = 0; r <= R; r += 0.7) {
        const v = r / R, x = hx + dx * v; let k = (1 - age * (blunt || (behind && !s.span) ? 0.45 : 1)) * power * (behind ? 1 : clamp((x - x0) / FEATHER, 0.2, 1)); // thinner and thinner to its tail; one that strikes behind him too stays bright all the way round
        if (jag) k *= clamp((0.6 + 0.7 * Math.abs((v * 4) % 1 - 0.5) - age) / 0.12, 0, 1); // 血刃's ends in teeth
        if (soul && age > 0.72) { if (SPARKS.some(([g0, v0]) => Math.abs(age - g0) * m * n < 1.6 && Math.abs(v - v0) * R < 1.6)) put(hx + dx * v, hy + dy * v, SOUL, 0.9 * power, far); continue; }
        const rim = R - r < Math.max(1.2, cloth.rim * (1 - age * (blunt ? 0 : behind && !s.span ? 0.45 : 1))); put(x, hy + dy * v, rim ? CORE : col, (rim ? Math.min(1, 1.5 * k) : cloth.at(v) * k) * (s.span && !thin && !far ? (Math.abs(x) < LEGS ? (rim ? 0.45 : 0.15) : rim ? 0.8 : 0.4) : 1), far); // a crescent's edge; 旋刃's near half thin, over his legs hardly there (BACKLOG 273)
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
  const t = clockOf(h, L), key = `${h.cast} ${h.mkey} ${save.branch} ${L.w} ${game.atime}`; if (last.h === h && last.mt === t && last.key === key) return { cells };
  Object.assign(last, { h, mt: t, key }); cells.fill(0); for (const s of L.strokes) sweep(h, L, s, t);
  return { cells };
}

/** The light as two pictures, behind the body and before it, each put on in one piece: some 200 rows of blocks a frame otherwise (BACKLOG 188, 241). Made once, before the first fight. */
interface Sheet { c: HTMLCanvasElement; img: ImageData; data: Uint32Array }
let sheets: [Sheet, Sheet] | null = null;
function sheet(): Sheet {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const img = c.getContext('2d')!.createImageData(W, H); return { c, img, data: new Uint32Array(img.data.buffer) };
}
/** Puts the cells of one side on its sheet and the sheet on the picture. */
function lay(T: Trail, far: boolean): void {
  const { c, img, data } = sheets![far ? 0 : 1]; let x0 = W, x1 = -1, y0 = H, y1 = -1; data.fill(0);
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
    const v = T.cells[i]; if (!v || (v >= FAR) !== far) continue;
    data[i] = ((pixel(COLS[(v >> 4) & 15]) & 0xffffff) | (Math.round((v & 15) / STEPS * 255) << 24)) >>> 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
  }
  if (x1 < 0) return; const w = x1 - x0 + 1, h = y1 - y0 + 1, sm = g.imageSmoothingEnabled;
  c.getContext('2d')!.putImageData(img, 0, 0, x0, y0, w, h); g.imageSmoothingEnabled = false; g.drawImage(c, x0, y0, w, h, x0 - OX, y0 - OY, w, h); g.imageSmoothingEnabled = sm;
}

/** Draws the part of the light behind the body (`far`), or before it, feet at (sx, sy). */
export function drawTrail(h: Hero, sx: number, sy: number, far: boolean): void {
  sheets ??= [sheet(), sheet()]; if (!lineOf(h)) return; const T = trailNow(h);
  g.save(); g.translate(sx, sy); g.scale(h.face, 1); if (T) lay(T, far); if (save.cls === 'mage') { if (!far) drawStaffMarks(h); } else if (save.cls !== 'assassin') drawMarks(h, far); g.restore();
}
