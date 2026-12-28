// 元素轮转 and 元素天灾 (BACKLOG 262, docs/ART.md 魔法师的技能特效; the rules: logic/orbs.ts): orbs of three colours going round the hero, half of the way behind him; sent
// out, comets with a tail; 元素天灾: the place a shade darker (under every warning and outline), big lumps of hail, straw-yellow lightning on everybody's head, a rain of fire, one over
// another. No outline: none of it is a state of an actor. No random number is asked for.
import { LINGER, orbAt, orbsNow, stormNow, thrownAt, thrownNow, waveAt, waveMark, type Storm } from '../logic/orbs';
import { dyeNow, MARKS, type Mark } from '../logic/reaction';
import { ROOM, VH, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { onHead } from './clearView';
import { MARK_COL } from './elementOutfit';
import { cx, S } from './screen';
import { g } from './gfx';

const STAR = '#fff6d8', LAMP = '#ffb347', GOLD = '#ffd36b', FIRE_DK = '#c4501a', FROST = '#eef5ff', ICE_DK = '#7fa3dc', INK = '#0b0d18';
const hash = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };

/** The orbs of one drawing, a path a colour: however many there are, the canvas is asked a dozen times. */
class Batch {
  private l = new Map<string, Path2D>();
  put(c: string, f: number, x: number, y: number, w: number, h: number): void { const k = `${f} ${c}`; let q = this.l.get(k); if (!q) this.l.set(k, q = new Path2D()); q.rect(x, y, w, h); }
  /** Laid down, the faintest first. */
  lay(a: number): void { for (const [k, q] of [...this.l].sort(([p], [r]) => parseFloat(p) - parseFloat(r))) { const i = k.indexOf(' '); g.globalAlpha = a * Math.min(1, Number(k.slice(0, i))); g.fillStyle = k.slice(i + 1); g.fill(q); } }
}
/** One orb, 6 px, its heart lit from above; a lick, a glint or a spark by its colour. (Strengths above 1 only say what comes over what.) */
function orb(B: Batch, k: Mark, x: number, y: number, t: number, on = 1): void {
  const X = Math.round(x), Y = Math.round(y), c = MARK_COL[k], f = Math.floor(t * 9) % 2, put = (col: string, z: number, dx: number, dy: number, w: number, h: number): void => B.put(col, on < 1 ? on * (0.9 + z / 10) : z, X + dx, Y + dy, w, h);
  B.put(c, 0.3 * on, X - 5, Y - 3, 10, 6); B.put(c, 0.3 * on, X - 3, Y - 5, 6, 2); B.put(c, 0.3 * on, X - 3, Y + 3, 6, 2);
  put(c, 1, -3, -2, 6, 4); put(c, 1, -2, -3, 4, 6); put(STAR, 1.2, -1, -2, 2, 2);
  if (k === 'fire') { put(LAMP, 1.1, -1 + f, -5 - f, 1, 2); put(FIRE_DK, 1.1, -2, 1, 4, 1); } else if (k === 'ice') { put(ICE_DK, 1.1, -2, 1, 4, 1); put(FROST, 1.1, 1, -2, 1, 3); } else { put(STAR, 1.1, -4 + f * 7, -1 + f, 2, 1); put('#b8a75a', 1.1, -2, 1, 4, 1); }
}
/** Those about him: the ones behind him (`front` false), then the ones before. They fade in, and blink in their last second. */
export function drawOrbs(cam: number, front: boolean): void {
  const h = W.hero, l = orbsNow(); if (!h || h.dead || !l.length) return; const a = g.globalAlpha, B = new Batch();
  l.forEach((o, i) => { const p = orbAt(i, l.length); if (p.y >= 0 !== front) return; orb(B, o.mark, h.x - cam + p.x, h.y - h.z + p.y - p.z, game.atime + i * 0.3, o.t < 0.1 || (o.left < 1 && Math.floor(o.left * 10) % 2) ? 0.4 : 1); });
  B.lay(front ? a : a * 0.8); g.globalAlpha = a;
}
/** Those on their way, over everybody. */
export function drawThrown(cam: number): void {
  const l = thrownNow(); if (!l.length) return; const a = g.globalAlpha, B = new Batch();
  for (const o of l) {
    if (o.t < 0) { orb(B, o.mark, o.x - cam, o.y - o.z, game.atime); continue; } const c = MARK_COL[o.mark];
    for (let i = 7; i > 0; i--) { const p = thrownAt(o, i * 0.016), s = Math.max(1, Math.round(6 - i * 0.7)); B.put(i < 3 ? STAR : c, 0.85 - i * 0.1, Math.round(p.x - cam) - (s >> 1), Math.round(p.y - p.z) - (s >> 1), s, s); }
    const p = thrownAt(o); orb(B, o.mark, p.x - cam, p.y - p.z, o.t);
  }
  B.lay(a); g.globalAlpha = a;
}

/** How dark it is now, 0 to 1. */
const gloom = (q: Storm): number => (q.t < 0 ? clamp((W.hero!.mt - 0.1) / 0.2, 0, 1) : clamp((waveAt(q, q.n - 1) + LINGER - q.t) / 0.3, 0, 1));
/** The place a shade darker: laid down before the first warning. */
export function drawGloom(): void { const q = stormNow(); if (!q || !W.hero) return; const a = g.globalAlpha; g.globalAlpha = a * 0.42 * gloom(q); g.fillStyle = INK; g.fillRect(0, -12, VW, VH + 24); g.globalAlpha = a; }

/** One path a colour. */
const fill = (q: Path2D, c: string, f: number, a: number): void => { g.globalAlpha = a * f; g.fillStyle = c; g.fill(q); };
/** The lumps of a wave: where each comes down, spread over the picture and the floor; how far down it is at `u` (1: on the floor). */
const spot = (i: number, n: number, s: number): { x: number; y: number; lag: number } => ({ x: ((i + 0.2 + 0.6 * hash(i, s)) / n) * (VW + 40) - 20, y: ROOM.top + ((i * 0.618 + hash(i, s + 3) * 0.2) % 1) * (ROOM.bot - ROOM.top), lag: 0.12 * hash(i, s + 1) });
const HAIL = 34, FIRES = 26;
/** A lump of ice at (x, y), about `r` px, six corners none alike, turned `q`: its whole, the facet the light is on, the one away from it. */
function chunk(body: Path2D, lit: Path2D, dark: Path2D, x: number, y: number, r: number, s: number, q: number): void {
  const at = Array.from({ length: 6 }, (_, k): [number, number] => { const w = q + ((k + 0.7 * hash(k, s)) / 6) * Math.PI * 2, d = r * (0.62 + 0.62 * hash(k, s + 5)); return [x + Math.cos(w) * d, y + Math.sin(w) * d * 1.15]; });
  const face = (p: Path2D, l: readonly (readonly [number, number])[]): void => { l.forEach(([X, Y], k) => (k ? p.lineTo(X, Y) : p.moveTo(X, Y))); p.closePath(); };
  face(body, at); const up = at.reduce((b, p, k) => (p[0] + p[1] < at[b][0] + at[b][1] ? k : b), 0), low = (up + 3) % 6, c = [x + r * 0.1, y + r * 0.1] as const; face(lit, [at[up], at[(up + 1) % 6], c]); face(dark, [at[low], at[(low + 1) % 6], c]);
}
function hail(t: number, fall: number, s: number, a: number): void {
  const body = new Path2D(), lit = new Path2D(), dark = new Path2D(), tail = new Path2D(), bits = new Path2D(); let late = 0;
  for (let i = 0; i < HAIL; i++) {
    const p = spot(i, HAIL, s), u = (t + p.lag * 0.6) / fall, r = 4.5 + 9 * hash(i, s + 2) ** 1.6; if (u < 0) continue; // many small ones, a few as big as a head
    if (u < 1) { const x = Math.round(p.x - 46 * (1 - u)), y = Math.round(p.y - 250 * (1 - u)) - r; if (onHead(x, y)) continue; chunk(body, lit, dark, x, y, r, i + s, i + t * (hash(i, 9) - 0.5) * 14); for (let k = 1; k < 2 + (i % 3); k++) tail.rect(x - k * 4 - r * 0.4, y - r - k * 16 - 8 * hash(i, k), 1, 5 + 14 * hash(i, k + 3)); continue; }
    const v = (u - 1) * fall / LINGER; if (v >= 1) continue; late = Math.max(late, v); for (let k = 0; k < 6; k++) { const d = (hash(k, i + s) * 2 - 1) * (7 + 26 * v), up = 60 * v * (0.3 + hash(k, i)) - 62 * v * v, z = Math.max(1, r * (0.3 + 0.6 * hash(k, i + 7)) * (1 - v)), X = Math.round(p.x + d), Y = Math.round(p.y + (k % 3) * 2 - Math.max(0, up)); bits.moveTo(X, Y); bits.lineTo(X + z * 1.1, Y - z * 0.4); bits.lineTo(X + z * (0.2 + 0.6 * hash(k, i + 2)), Y - z * 1.3); bits.closePath(); }
  }
  fill(tail, MARK_COL.ice, 0.6, a); fill(body, MARK_COL.ice, 1, a); fill(dark, ICE_DK, 1, a); fill(lit, FROST, 0.8, a); fill(bits, MARK_COL.ice, 0.9 * (1 - late * late), a);
}
function fires(t: number, fall: number, s: number, a: number): void {
  const L = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], lick = new Path2D(), heart = new Path2D(); let late = 0;
  for (let i = 0; i < FIRES; i++) {
    const p = spot(i, FIRES, s), u = (t + p.lag * 0.6) / fall; if (u < 0) continue;
    if (u < 1) { const x = p.x + 60 * (1 - u), y = p.y - 250 * (1 - u); if (onHead(x, y)) continue; [[7, 46], [5, 34], [3, 20], [2, 9]].forEach(([w, l], k) => { L[k].moveTo(x - w, y - 5); L[k].quadraticCurveTo(x, y + w, x + w, y - 5); L[k].lineTo(x + l * 0.26 + Math.sin(t * 50 + i) * 3, y - l); L[k].closePath(); }); continue; }
    const v = (u - 1) * fall / LINGER; if (v >= 1) continue; late = Math.max(late, v); for (let k = 0; k < 5; k++) { const h = Math.round((4 + (k === 2 ? 4 + 9 * hash(i, 6) : 0) + 9 * hash(k, i) + 4 * ((Math.floor(t * 16) + k) % 2)) * (1 - v)), x = Math.round(p.x + (hash(k, i + 4) * 2 - 1) * (6 + 7 * hash(i, 8))), y = Math.round(p.y + (k % 2) * 2); lick.rect(x - 2, y - Math.round(h * 0.55), 5, Math.round(h * 0.55)); lick.rect(x - 1, y - Math.round(h * 0.8), 3, Math.round(h * 0.3)); lick.rect(x, y - h, 1, Math.round(h * 0.3)); heart.rect(x - 1, y - Math.round(h * 0.4), 3, Math.round(h * 0.4)); heart.rect(x, y - Math.round(h * 0.55), 1, 3); }
  }
  [FIRE_DK, MARK_COL.fire, LAMP, GOLD].forEach((c, k) => fill(L[k], c, k ? 0.95 : 0.7, a)); fill(lick, MARK_COL.fire, 0.95 * (1 - late * late), a); fill(heart, GOLD, 0.95 * (1 - late * late), a);
}
/** The lightning: a forked bolt on the head of each it strikes, as 雷击's; thin broken ones between them, none of them closed. For a moment before, only feelers from the top. */
function net(q: Storm, t: number, fall: number, s: number, a: number, cam: number, struck: boolean): void {
  const u = (t - fall) / 0.24; if (u < -0.4 || u >= 1) return; const big = new Path2D(), thin = new Path2D();
  const down = (p: Path2D, x1: number, y1: number, seed: number, far: number, w: number): void => {
    const x0 = x1 + (hash(seed, s) - 0.5) * 70, n = 8, at: [number, number][] = []; for (let i = 0; i <= n * far; i++) at.push([x0 + ((x1 - x0) * i) / n + (i && i < n ? (hash(i, seed + s) - 0.5) * w : 0), (y1 * i) / n]);
    at.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    for (const i of [3, 5]) { const o = at[i], d = hash(i, seed + 4) < 0.5 ? -1 : 1; if (!o) continue; thin.moveTo(o[0], o[1]); thin.lineTo(o[0] + d * 11, o[1] + 9); thin.lineTo(o[0] + d * 9, o[1] + 17); thin.lineTo(o[0] + d * 22, o[1] + 29); }
  };
  for (let i = 0; i < 7; i++) down(thin, ((i + 0.2 + 0.6 * hash(i, s + 2)) / 7) * VW, ROOM.top + hash(i, s + 6) * (ROOM.bot - ROOM.top), i + 30, u < 0 ? 0.25 + 0.4 * (1 + u / 0.4) : i % 2 ? 1 : 0.65, 30);
  if (struck) q.on.forEach((m, i) => { const x = m.x - cam; down(big, x, m.y - m.top, i, 1, 26); big.lineTo(x, m.y); for (const d of [-1, 1]) { thin.moveTo(x, m.y); thin.lineTo(x + d * 8, m.y + 2); thin.lineTo(x + d * 15, m.y - 1 + 3 * hash(i, 8)); } });
  const on = u < 0 ? 0.5 : (1 - u * u) * (Math.floor(u * 8) % 3 === 2 ? 0.55 : 1); g.lineJoin = 'miter';
  for (const [p, w, c, f] of [[big, 11, MARK_COL.thunder, 0.3], [thin, 1.5, MARK_COL.thunder, 0.7], [big, 5, MARK_COL.thunder, 1], [big, 2, STAR, 1]] as const) { g.globalAlpha = a * f * on; g.strokeStyle = c; g.lineWidth = w; g.stroke(p); }
}
/** What comes down, over everybody. */
export function drawStorm(cam: number): void {
  const q = stormNow(); if (!q || q.t < 0) return; const a = g.globalAlpha;
  for (let i = 0; i < q.n; i++) { const t = q.t - (waveAt(q, i) - q.R.fall); if (t < -0.1 || t > q.R.fall + LINGER) continue; const k = waveMark(i), s = i * 13 + (q.cast % 50); if (k === 'thunder') net(q, t, q.R.fall, s, a, cam, q.i === i + 1); else (k === 'ice' ? hail : fires)(t, q.R.fall, s, a); }
  g.globalAlpha = a;
}

/** The orbs on the HUD, in the place of the three dots (docs/ART.md 法球): a cell a colour, how many after it; the colour his 飞弹 carry now a size bigger in a ring of starlight, there with no orb of it too. (`x`, `y`): the first, logical px. `T`: how the HUD writes. Their end; null: none about him. */
export function drawOrbsHud(x: number, y: number, T: (txt: string, x: number, y: number) => number): number | null {
  const l = orbsNow(), dye = dyeNow()?.mark; if (!l.length) return null;
  for (const k of MARKS) {
    const n = l.filter((o) => o.mark === k).length, on = k === dye; if (!n && !on) continue;
    for (const [r, c] of on ? [[5.2, INK], [4.4, STAR], [3.4, INK], [2.9, MARK_COL[k]]] as const : [[3.4, INK], [2.5, MARK_COL[k]]] as const) { cx.fillStyle = c; cx.beginPath(); cx.arc(x * S, y * S, r * S, 0, Math.PI * 2); cx.fill(); } cx.fillStyle = STAR; cx.beginPath(); cx.arc((x - 0.8) * S, (y - 0.8) * S, 0.9 * S, 0, Math.PI * 2); cx.fill();
    x += on ? 6 : 5; x += (n ? T('×' + n, x, y) : -2) + 7;
  }
  return x - 7;
}
/** The icon of the 觉醒 (docs/ART.md 元素轮转的觉醒图标): a whole ring of three colours, each swelling to a point where it meets the next, a grain of starlight in the middle. (`x`, `y`): canvas px; `u`: one logical px. */
export function cycleIcon(x: number, y: number, u: number): void {
  cx.strokeStyle = INK; cx.lineWidth = 3.4 * u; cx.beginPath(); cx.arc(x, y, 3.2 * u, 0, Math.PI * 2); cx.stroke();
  MARKS.forEach((k, i) => { const q = -Math.PI / 2 + (i * Math.PI * 2) / 3, e = q + (Math.PI * 2) / 3; cx.strokeStyle = MARK_COL[k]; cx.lineWidth = 1.7 * u; cx.beginPath(); cx.arc(x, y, 3.2 * u, q, e + 0.04); cx.stroke(); });
  MARKS.forEach((k, i) => { const e = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / 3, c = Math.cos(e), s = Math.sin(e); cx.fillStyle = MARK_COL[k]; cx.beginPath(); cx.moveTo(x + c * 1.7 * u, y + s * 1.7 * u); cx.lineTo(x + c * 4.9 * u, y + s * 4.9 * u); cx.lineTo(x + c * 3.2 * u - s * 2 * u, y + s * 3.2 * u + c * 2 * u); cx.closePath(); cx.fill(); });
  cx.fillStyle = STAR; cx.fillRect(x - 0.7 * u, y - 0.7 * u, 1.4 * u, 1.4 * u);
}
