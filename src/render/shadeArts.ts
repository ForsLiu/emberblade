// 缚链, 影分身 and 影杀 (BACKLOG 294, docs/ART.md 主角的影子, 刺客的技能特效): the iron chain slung from one to the next, a blow running along it link by link; the hero's shadow got up off the floor, thin as
// paper, a line of dimmed gold just inside its edge, the scarf its one colour, a shoulder torn out; the feet lit of whoever 影杀 is for, a shadow up behind each. The rules: logic/chain.ts, logic/decoy.ts.
import { game, save, W } from '../logic/state';
import { clamp } from '../logic/util';
import { chainGone, chainNow } from '../logic/chain';
import { decoyGone, decoyHud, decoyNow, killed, killMarks, type Decoy, type Stab } from '../logic/decoy';
import type { Hero, Mon } from '../logic/types';
import { HERO_FRAME, INK_LINE, pictureOf } from './figure';
import { IRON, SCARF } from './heroBody';
import { drawHero } from './heroSprite';
import { flush, rect } from './batch';
import { drawTo, g, px } from './gfx';
import { arc } from './imprint';
import { pixel } from './pix';
import { RAVEN, RIM, whole } from './ravenOutfit';
import { cx, S } from './screen';
import { chainThick } from '../logic/ravenGear';
import { twinNow } from '../logic/twinShade';

const BODY = '#2c3660', EDGE = '#141a34', STAR = '#fff6d8', GOLD = '#ffd36b';
/** How many shadows are drawn at once, the nearest; what they do is done all the same. */
const SHOWN = 6;
const { w: FW, h: FH, ox: OX, oy: OY } = HERO_FRAME;

/** His own picture as a sheet of shadow: painted again only when he stands otherwise. */
interface Sheet { x: CanvasRenderingContext2D; img: ImageData; key: string; of: object }
const page = (): Sheet => { const c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d')!; return { x, img: x.createImageData(FW, FH), key: '', of: {} }; };
/** Both made before the first fight: none in the middle of one (BACKLOG 188). */
const sheets = { decoy: page(), kill: page(), /** 影缚's, and himself in the dark of 影葬 (BACKLOG 297, render/twinShade.ts) */ twin: page(), dark: page(), /** 错身's (BACKLOG 303) */ past: page(), /** what stands over the 影印 (BACKLOG 308) */ print: page() };
/** Torn out of it: the far shoulder with the arm under it, its edge ragged; an empty star at the mark. Px from the feet. */
const torn = (u: number, v: number): boolean => (u >= -13 && u <= -4 - ((v * 7) & 1) && v >= -28 && v <= -18 + ((u * 5) & 1)) || (Math.abs(u - 1) + Math.abs(v + 22) <= 2);
/** Red enough to be the scarf's. */
const scarf = (p: number): boolean => { const r = p & 255, q = (p >>> 8) & 255, b = (p >>> 16) & 255; return r > 130 && r > q * 1.8 && r > b * 1.8; };
/** The picture `data` (HERO_FRAME) in shadow, into `out`. */
export function shadowOf(data: Uint32Array, out: Uint32Array, /** the line just inside its edge */ rim: string = RIM): void {
  const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < FW && y < FH && !!data[y * FW + x] && (!torn(x - OX, y - OY) || scarf(data[y * FW + x])), at = (x: number, y: number): boolean => has(x, y) && has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1);
  const B = pixel(BODY), E = pixel(EDGE), R = pixel(rim), C = pixel(SCARF[0]), LINE = pixel(INK_LINE); // (his own lines stay: arms, legs and blades part, not one lump, BACKLOG 305)
  for (let y = 0, i = 0; y < FH; y++) for (let x = 0; x < FW; x++, i++) out[i] = !has(x, y) ? 0 : scarf(data[i]) ? C : !at(x, y) || data[i] === LINE ? E : !(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1)) ? R : B;
}
/** That of the hero doing `as`, standing the way +x. */
export function sheet(id: keyof typeof sheets, h: Hero, as: Partial<Hero>): HTMLCanvasElement {
  const s = sheets[id], key = `${as.state} ${as.mkey ?? ''} ${as.cast ?? 0} ${Math.floor((as.mt ?? 0) * 40)} ${as.anim ?? 0} ${(as.vz ?? 0) > 0}`; if (s.key === key) return s.x.canvas; s.key = key;
  const b: Hero = { ...h, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, flash: 0, inv: 0, anim: 0, st: 0, move: null, mkey: null, mt: 0, ...as }; s.x.clearRect(0, 0, FW, FH); whole.on = true; drawTo(s.x, () => drawHero(b, OX, OY, undefined, undefined, true)); whole.on = false;
  const p = pictureOf(b); s.x.clearRect(0, 0, FW, FH); if (p) { shadowOf(p.data, new Uint32Array(s.img.data.buffer), id === 'past' ? RAVEN : RIM); s.x.putImageData(s.img, 0, 0); } return s.x.canvas;
}
/** Himself as he stood when he left his 影印 (BACKLOG 308, docs/ART.md 影印): one can see through it, its scarf the most of it; from the knees down it goes into the floor. */
export function ghost(h: Hero): HTMLCanvasElement {
  const s = sheets.print, arms = `${save.worn.weapon} ${save.bag[save.worn.weapon]?.id ?? ''}`; if (arms !== held) { held = arms; s.key = ''; } /* another dagger in his hand */ const was = s.key, c = sheet('print', h, { state: 'idle' }); if (s.key === was) return c;
  const l = new Uint32Array(s.img.data.buffer), red = pixel(SCARF[0]), rim = pixel(RIM), low = OY - KNEE; for (let i = 0; i < l.length; i++) if (l[i]) { const y = Math.floor(i / FW), k = l[i] === red ? 0.6 : l[i] === rim ? 0.4 : 0.35; l[i] = ((l[i] & 0xffffff) | (Math.round(255 * k * (y < low ? 1 : Math.max(0, 1 - (y - low) / KNEE))) << 24)) >>> 0; }
  s.x.putImageData(s.img, 0, 0); return c;
}
const KNEE = 12; let held = '';
/** Up at (`x`, `y`) on the screen, `wide` of its breadth, `tall` of its height, bent `lean` px at the head. */
export function up(c: HTMLCanvasElement, x: number, y: number, face: number, wide: number, tall: number, lean = 0, z0 = 0, z1 = FH): void {
  if (wide <= 0.02 || tall <= 0.02) return; const sm = g.imageSmoothingEnabled; g.save(); g.imageSmoothingEnabled = false; g.translate(Math.round(x), Math.round(y)); g.transform(1, 0, -lean / 40, 1, 0, 0); g.scale(face * wide, tall); g.drawImage(c, 0, z0, FW, z1 - z0, -OX, z0 - OY, FW, z1 - z0); g.restore(); g.imageSmoothingEnabled = sm;
}

/** Getting up, coming down, s. */
const RISE = 0.2, FALL = 0.5;
/** Beside 影缚's it is the pale one: which of the two he changes places with is plain (BACKLOG 305). */
const PALE = 0.5;
/** In its row among everybody: the 影分身. */
export const decoyRow = (): number | null => decoyNow()?.y ?? decoyGone()?.y ?? null;
/** As it stands at this moment: doing what he does, bent by a blow, blinking when it is nearly gone. */
function stance(h: Hero, d: Readonly<Decoy>, t: number): { c: HTMLCanvasElement; sway: number; wide: number; k: number } {
  const on = d.act && d.act.cast === h.cast && h.state === 'move' ? d.act : null, hit = d.hit ? clamp(1 - (t - d.hit.at) / 0.35, 0, 1) : 0, last = d.left < 1 && Math.sin(d.left * 22) < -0.3;
  return { c: sheet('decoy', h, on ? { state: 'move', move: on.move, mkey: on.key, mt: h.mt, cast: on.cast } : { state: 'idle' }), sway: Math.sin(t * 2.6) * 1.2 + (hit ? d.hit!.dir * 11 * hit * Math.cos((1 - hit) * 9) : 0), wide: 1 - 0.3 * hit, k: (last ? 0.55 : 1) * (twinNow() ? PALE : 1) };
}
export function drawDecoy(cam: number): void {
  const h = W.hero, d = decoyNow(), t = game.atime; if (!h) return;
  if (d) {
    const u = clamp((t - d.born) / RISE, 0, 1), { c, sway, wide, k } = stance(h, d, t), X = d.x - cam;
    g.globalAlpha = 0.5; for (let i = -1; i < 2; i++) px(X - 13 + Math.abs(i) * 4, d.y + i, 26 - Math.abs(i) * 8, 1, EDGE); g.globalAlpha = k; up(c, X, d.y, d.face, u < 1 ? Math.max(0.08, Math.abs(Math.cos((1 - u) * Math.PI * 1.5))) : wide, 0.15 + 0.85 * u, sway); g.globalAlpha = 1; return;
  }
  const o = decoyGone(), k = o ? (t - o.at) / FALL : 1; if (!o || k >= 1 || k < 0) return; const c = sheet('decoy', h, { state: 'idle' });
  g.globalAlpha = clamp((1 - k) * 1.8, 0, 1); for (const [z0, z1, dx] of [[OY - 46, OY - 34, -10], [OY - 34, OY - 23, 12], [OY - 23, OY - 11, -6], [OY - 11, OY + 4, 5]]) up(c, o.x - cam + dx * k, o.y + (OY - z1) * k * k, o.face, 0.75 * Math.cos(k * 6 + z0), 1, dx * k, z0, z1); g.globalAlpha = 1;
}

/** Two or more standing over the 影分身: once more over them, see-through. */
export function drawDecoyOver(cam: number): void {
  const h = W.hero, d = decoyNow(); if (!h || !d || game.atime - d.born < RISE || W.ents.filter((e) => !e.dead && e.kind !== 'prop' && e.y >= d.y && e.y - d.y < 30 && Math.abs(e.x - d.x) < e.w / 2 + 8).length < 2) return;
  const { c, sway, wide, k } = stance(h, d, game.atime); g.globalAlpha = 0.45 * k; up(c, d.x - cam, d.y, d.face, wide, 1, sway); g.globalAlpha = 1;
}

/** So long a shadow of 影杀 stays up before it sinks again, s; the blade is out for the first of it. */
const STAY = 0.3, SINK = 0.18, OUT = 0.16;
const nearest = (l: Stab[], h: Hero): Stab[] => (l.length <= SHOWN ? l : [...l].sort((a, b) => Math.abs(a.m.x - h.x) - Math.abs(b.m.x - h.x)).slice(0, SHOWN));
/** On the floor: whom it is for, lit before it lands: half a ring at the back of each who has it to him; the one struck from the front, a hair of it on his side. */
export function drawKillMarks(cam: number): void {
  const h = W.hero, K = h && killMarks(h); if (!K) return; const k = clamp(K.u * 2.5, 0, 1);
  for (const { m, back, face } of K.on) { const x = m.x - cam, y = m.y, rx = (m.w / 2 + 9) * (1.5 - 0.5 * k), ry = Math.max(5, rx * 0.36), side = back ? face : Math.sign(m.x - h.x) || 1, a0 = side < 0 ? -Math.PI / 2 : Math.PI / 2, a1 = a0 + Math.PI;
    g.globalAlpha = 0.7 * k; arc(x, y + 1, rx + 2, ry + 1, a0, a1, '#1a1024', back ? 5 : 2); g.globalAlpha = k; arc(x, y, rx, ry, a0, a1, RAVEN, back ? 4 : 1); if (back) arc(x, y, rx, ry, a0, a1, '#e7a5d8', 1); g.globalAlpha = 1; }
}
/** Over everybody: the shadows, each at the back of its own, the blade through to the front; the first of them as the fist closes. */
export function drawKills(cam: number): void {
  const h = W.hero; if (!h) return; const M = killMarks(h), L = killed(), t = L ? game.atime - L.at : 9, rise = M ? clamp((M.u - 0.55) / 0.45, 0, 1) : 1, on = M ? (rise > 0 ? M.on : []) : L && t >= 0 && t < STAY + SINK ? L.on : []; if (!on.length) return;
  stabs(on, h, M ? rise : null, t, cam);
}
/** Those of 影缚 and 影葬 (BACKLOG 297), `t` s after they struck. */
export function drawStabs(l: Stab[], h: Hero, t: number, cam: number): void { if (l.length && t >= 0 && t < STAY + SINK) stabs(l, h, null, t, cam); }
/** `rise`: how far up they are before it lands; null: it has, `t` s ago. */
function stabs(on: Stab[], h: Hero, rise: number | null, t: number, cam: number): void {
  const S0 = W.D.skills.slipBehind, c = sheet('kill', h, { state: 'move', mkey: 'slipBehind', move: S0, mt: rise !== null ? 0.11 : 0.14, cast: h.cast }), down = rise !== null ? 0 : clamp((t - STAY) / SINK, 0, 1);
  for (const q of nearest(on, h)) {
    const f = q.back ? q.face : Math.sign(q.m.x - h.x) || 1, x = q.m.x - f * (q.m.w / 2 + 11) - cam, y = q.m.y; up(c, x, y, f, rise !== null ? 0.3 + 0.7 * rise : 1, rise !== null ? rise : 1 - down);
    if (rise === null && t < OUT) { const z = Math.min(q.m.h * 0.6, 34), a = clamp(1 - t / OUT, 0, 1), n = Math.round(12 + 12 * a), X = q.m.x - cam + f * q.m.w * 0.3, l = (dx: number, w: number, hh: number, col: string): void => px(f > 0 ? X + dx : X - dx - w, y - z - hh / 2, w, hh, col); g.globalAlpha = 0.4 + 0.6 * a; l(-4, n + 4, 4, GOLD); l(-2, n + 6, 2, STAR); l(n + 2, 4, 1, STAR); g.globalAlpha = 1; }
  }
}

/** How far up him a hook has whoever it has, px. */
export const HEAD_LINK = 22;
const mid = (m: Mon): { x: number; y: number } => ({ x: m.x, y: m.y - m.z - m.h * 0.48 });
/** Links from one point to another, hanging `sag` px; `lit`: how bright at that share of the way. */
export function links(a: { x: number; y: number }, b: { x: number; y: number }, sag: number, cam: number, lit?: (u: number) => boolean, /** 断链 2 件 (BACKLOG 300): a size up */ thick = false): void {
  const px = (u: number, v: number, w: number, h: number, c: string): void => rect(c, Math.round(u), Math.round(v), w, h); const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 5)); for (let i = 0; i <= n; i++) { const u = i / n, x = a.x + (b.x - a.x) * u - cam, y = a.y + (b.y - a.y) * u + sag * 4 * u * (1 - u), on = lit?.(u); if (thick) { px(x - 3, y - 2, 6, 5, on ? RAVEN : '#0b0d18'); if (i % 2) px(x - 2, y - 1, 4, 3, on ? STAR : IRON[0]); else px(x - 2, y, 4, 2, on ? STAR : IRON[1]); continue; } px(x - 2, y - 1, 4, 3, '#0b0d18'); if (i % 2) px(x - 1, y - 1, 3, 2, on ? STAR : IRON[0]); else px(x - 2, y, 4, 1, on ? GOLD : IRON[1]); } flush(g);
}
/** So many on it are a heap: only their locks, and the chain where there is room to see it (BACKLOG 305). */
const HEAP = 5;
/** How long a blow takes along the chain, s. */
const PASS = 0.2;
export function drawLinks(cam: number): void {
  const h = W.hero, C = chainNow(), t = game.atime; if (!h) return; const sk = W.D.skills.linkChain, hitAt = sk.hits![0].t, casting = h.state === 'move' && h.mkey === 'linkChain' && h.move ? h.mt : null, reach = h.move?.hits?.[0].box[1] ?? 0, hand = { x: h.x + h.face * 14, y: h.y - h.z - 23 };
  if (casting !== null && casting > hitAt * 0.45 && casting < hitAt + 0.12) { // swung out flat from beside him, its head running on ahead
    const u = clamp((casting - hitAt * 0.45) / (hitAt * 0.55), 0, 1), off = clamp((casting - hitAt) / 0.12, 0, 1); g.globalAlpha = 1 - off * 0.8; links(hand, { x: h.x + h.face * (20 + (reach - 20) * u), y: h.y - 24 + 16 * Math.sin(u * Math.PI) }, 10 * Math.sin(u * 2.4), cam); const X = h.x + h.face * (20 + (reach - 20) * u) - cam; px(X - 2, h.y - 26 + 16 * Math.sin(u * Math.PI), 5, 5, RIM); g.globalAlpha = 1;
  }
  if (C) {
    const P = C.pulse && t - C.pulse.at < PASS + 0.1 ? C.pulse : null, front = P ? (t - P.at) / PASS : 0, fx = P?.from.x ?? 0, span = P ? Math.max(1, ...P.to.map((m) => Math.abs(m.x - fx))) : 1, seen = t - C.born, dim = C.left < 1 && Math.sin(C.left * 22) < -0.3 ? 0.4 : 1, taut = clamp(1 - seen / 0.3, 0, 1);
    const heap = C.on.length >= HEAP; g.globalAlpha = dim; C.on.forEach((m, i) => {
      const own = P && C.on.length === 1 && front < 1; // back on itself (BACKLOG 308): the links about it light one after another
      const a = mid(m), next = C.on[i + 1], w = heap ? 0 : Math.min(m.w, 40); for (let x = -w / 2; x < w / 2; x += 4) { px(a.x + x - cam, a.y + 2 * Math.sin((x / w) * Math.PI + Math.PI / 2), 3, 3, '#0b0d18'); px(a.x + x - cam, a.y + 2 * Math.sin((x / w) * Math.PI + Math.PI / 2), 3, 2, own && Math.abs((x + w / 2) / Math.max(1, w) - front) < 0.3 ? STAR : IRON[Math.abs(x / 4) % 2 ? 0 : 1]); }
      px(a.x - 3 - cam, a.y + 3, 6, 6, '#0b0d18'); px(a.x - 2 - cam, a.y + 4, 4, 4, P && Math.abs(Math.abs(m.x - fx) / span - front) < 0.3 ? STAR : RIM); px(a.x - 1 - cam, a.y + 5, 1, 2, '#0b0d18'); // the lock
      if (next && !(heap && next.x - m.x < 16)) { const b = mid(next); links(a, b, (1 - taut) * Math.min(16, Math.abs(b.x - a.x) * 0.16 + 3), cam, P ? (u) => Math.abs(Math.abs(a.x + (b.x - a.x) * u - fx) / span - front) < (chainThick() ? 0.34 : 0.22) : undefined, chainThick()); }
    }); g.globalAlpha = 1; return;
  }
  const o = chainGone(), k = o ? (t - o.at) / 0.3 : 1; if (!o || k >= 1 || k < 0) return; g.globalAlpha = 1 - k; o.pts.forEach((p, i) => { const b = o.pts[i + 1]; if (b) links({ x: p.x, y: p.y + 26 * k * k }, { x: b.x, y: b.y + 26 * k * k }, 8, cam); }); g.globalAlpha = 1;
}

/** The mark on the HUD (docs/ART.md 影分身（M10）), its middle at (`x`, `y`), logical px: a shadow on its feet, its time running back round it. */
export function drawDecoyHud(x: number, y: number): { left: number } | null {
  const q = decoyHud(); if (!q) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect((x + u) * S, (y + v) * S, w * S, h * S); };
  cx.fillStyle = '#0b0d18'; cx.beginPath(); cx.arc(x * S, y * S, 5.2 * S, 0, Math.PI * 2); cx.fill(); for (const [k, c] of [[1, '#4a3a5a'], [clamp(q.left / q.of, 0, 1), RIM]] as const) { cx.strokeStyle = c; cx.lineWidth = 1.1 * S; cx.beginPath(); cx.arc(x * S, y * S, 4.4 * S, -Math.PI / 2 - Math.PI * 2 * k, -Math.PI / 2); cx.stroke(); }
  r(-1, -3.2, 2, 2, '#9aabea'); r(-1.4, -1.2, 2.8, 2.4, '#9aabea'); r(-1.4, 1.2, 1, 2, '#9aabea'); r(0.4, 1.2, 1, 2, '#9aabea'); r(-3, -1.3, 2, 0.9, SCARF[0]); r(1.6, -1, 1.6, 0.7, '#9aabea'); return { left: q.left };
}
