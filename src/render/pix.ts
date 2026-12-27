// Figures drawn pixel by pixel (BACKLOG 176, docs/ART.md M6 统一重画): a small software picture that stands in for the canvas
// context while a sprite is painted with the usual px/ell and g.save/translate/rotate/scale. Nothing in it is smoothed, so
// a turned sword keeps hard pixels and few colours; when the painting is done the figure gets its 1 px ink line round the
// silhouette and a rim light on the side away from the light. Kept for one drawn frame: a status outline draws a sprite
// ten times over, the painting happens once. No DOM here (render/figure.ts puts it on a canvas).

/** '#rrggbb' or 'rgb(r,g,b)' as a little-endian ABGR pixel. */
const known = new Map<string, number>();
let lastC = '', lastV = 0;
export function pixel(c: string): number {
  if (c === lastC) return lastV; lastC = c; lastV = parsed(c); return lastV;
}
function parsed(c: string): number {
  let v = known.get(c); if (v !== undefined) return v;
  let r = 0, gr = 0, b = 0;
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); r = n >> 16; gr = (n >> 8) & 255; b = n & 255; }
  else [r, gr, b] = (c.match(/\d+/g) ?? ['0', '0', '0']).map(Number);
  v = (0xff000000 | (b << 16) | (gr << 8) | r) >>> 0; known.set(c, v); return v;
}
const mixPix = (under: number, over: number, k: number): number => {
  let out = 0xff000000; for (const s of [0, 8, 16]) { const u = (under >>> s) & 255; out |= Math.round(u + (((over >>> s) & 255) - u) * k) << s; }
  return out >>> 0;
};
/** How light a pixel is, 0 to 1. */
const luma = (p: number): number => ((p & 255) * 0.3 + ((p >>> 8) & 255) * 0.59 + ((p >>> 16) & 255) * 0.11) / 255;

/** Rim light is laid only on cloth and iron darker than this: never over a face, the hair or a blade. */
const RIM_UNDER = 0.42;

type Mat = [number, number, number, number, number, number];

/** The part of CanvasRenderingContext2D the sprites use, painted into a pixel buffer `w` × `h` with (0, 0) at (ox, oy). */
export class Pix {
  readonly data: Uint32Array;
  /** 1 where the rim light may fall (painted while `cloth` is on). */
  private readonly soft: Uint8Array;
  cloth = true;
  fillStyle = '#000000'; strokeStyle = '#000000'; lineWidth = 1; lineCap = 'butt'; globalAlpha = 1; globalCompositeOperation = 'source-over';
  private m: Mat; private stack: { m: Mat; a: number; f: string; s: string; lw: number }[] = [];
  /** The points of the path being built: only outlines of ellipses and straight lines (what the sprites draw). */
  private path: [number, number, boolean][] = [];
  private x0 = 0; private y0 = 0; private x1 = -1; private y1 = -1;

  constructor(readonly w: number, readonly h: number, readonly ox: number, readonly oy: number, data?: Uint32Array) {
    this.data = data ?? new Uint32Array(w * h); this.soft = new Uint8Array(w * h); this.m = [1, 0, 0, 1, ox, oy]; this.clear();
  }
  clear(): void {
    // only what was painted (and its ink line) needs wiping
    for (let y = Math.max(0, this.y0 - 1); y <= Math.min(this.h - 1, this.y1 + 1); y++) { const i = y * this.w, a = i + Math.max(0, this.x0 - 1), b = i + Math.min(this.w, this.x1 + 2); if (b > a) { this.data.fill(0, a, b); this.soft.fill(0, a, b); } }
    this.m = [1, 0, 0, 1, this.ox, this.oy]; this.stack = []; this.globalAlpha = 1; this.cloth = true;
    this.x0 = this.w; this.y0 = this.h; this.x1 = -1; this.y1 = -1;
  }
  save(): void { this.stack.push({ m: [...this.m], a: this.globalAlpha, f: this.fillStyle, s: this.strokeStyle, lw: this.lineWidth }); }
  restore(): void { const s = this.stack.pop(); if (s) { this.m = s.m; this.globalAlpha = s.a; this.fillStyle = s.f; this.strokeStyle = s.s; this.lineWidth = s.lw; } }
  translate(x: number, y: number): void { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(x: number, y: number): void { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(a: number): void { const [p, q, r, s] = this.m, c = Math.cos(a), n = Math.sin(a); this.m[0] = p * c + r * n; this.m[1] = q * c + s * n; this.m[2] = r * c - p * n; this.m[3] = s * c - q * n; }

  /** How far down the screen a step along x and one along y go now: what hangs has to know (render/epicStaffs.ts). No getTransform: a sprite's own picture is told by having none. */
  fall(): [number, number] { return [this.m[1], this.m[3]]; }

  private put(x: number, y: number, c: number): void {
    if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return; // a pixel's room is left for the ink line
    const i = y * this.w + x, k = this.globalAlpha;
    if (k < 0.999) { if (this.data[i]) c = mixPix(this.data[i], c, k); else if (k < 0.5) return; }
    this.data[i] = c; this.soft[i] = this.cloth ? 1 : 0;
    if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y;
  }
  /** Every pixel whose middle `inside` (in local units) holds, within the local box. */
  private scan(x: number, y: number, w: number, h: number, c: number, inside: (u: number, v: number) => boolean): void {
    const [a, b, p, q, e, f] = this.m, det = a * q - b * p; if (!det) return;
    let lx = Infinity, ly = Infinity, hx = -Infinity, hy = -Infinity;
    for (const [u, v] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { const X = a * u + p * v + e, Y = b * u + q * v + f; lx = Math.min(lx, X); hx = Math.max(hx, X); ly = Math.min(ly, Y); hy = Math.max(hy, Y); }
    for (let Y = Math.floor(ly); Y <= Math.ceil(hy); Y++) for (let X = Math.floor(lx); X <= Math.ceil(hx); X++) {
      const dx = X + 0.5 - e, dy = Y + 0.5 - f; if (inside((q * dx - p * dy) / det, (a * dy - b * dx) / det)) this.put(X, Y, c);
    }
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    const E = 1e-6, [a, b, p, q, e, f] = this.m;
    // whole pixels, solid (nearly every block): straight into the picture
    if (b === 0 && p === 0 && (a === 1 || a === -1) && q === 1 && this.globalAlpha >= 0.999 && Number.isInteger(x + e) && Number.isInteger(w) && Number.isInteger(y + f) && Number.isInteger(h) && Number.isInteger(x) && Number.isInteger(y)) {
      const xa = a === 1 ? x + e : e - x - w, l = xa < 1 ? 1 : xa, r = Math.min(this.w - 1, xa + w), t = Math.max(1, y + f), o = Math.min(this.h - 1, y + f + h); if (l >= r || t >= o) return;
      const c = pixel(this.fillStyle), soft = this.cloth ? 1 : 0, D = this.data, S = this.soft; for (let Y = t; Y < o; Y++) for (let i = Y * this.w + l, z = Y * this.w + r; i < z; i++) { D[i] = c; S[i] = soft; }
      if (l < this.x0) this.x0 = l; if (r - 1 > this.x1) this.x1 = r - 1; if (t < this.y0) this.y0 = t; if (o - 1 > this.y1) this.y1 = o - 1; return;
    }
    // not turned: rows and columns apart, the same pixels as `scan` finds
    if (b === 0 && p === 0 && a && q) {
      const c = pixel(this.fillStyle), xa = a * x + e, xb = a * (x + w) + e, ya = q * y + f, yb = q * (y + h) + f, solid = this.globalAlpha >= 0.999, soft = this.cloth ? 1 : 0;
      let l = Math.max(1, Math.floor(Math.min(xa, xb)) - 1), r = Math.min(this.w - 2, Math.ceil(Math.max(xa, xb)) + 1), t = Math.max(1, Math.floor(Math.min(ya, yb)) - 1), o = Math.min(this.h - 2, Math.ceil(Math.max(ya, yb)) + 1);
      const inX = (X: number): boolean => { const u = (X + 0.5 - e) / a; return u >= x - E && u < x + w - E; }, inY = (Y: number): boolean => { const v = (Y + 0.5 - f) / q; return v >= y - E && v < y + h - E; };
      while (l <= r && !inX(l)) l++; while (r >= l && !inX(r)) r--; while (t <= o && !inY(t)) t++; while (o >= t && !inY(o)) o--;
      if (l > r || t > o) return;
      if (!solid) { for (let Y = t; Y <= o; Y++) for (let X = l; X <= r; X++) this.put(X, Y, c); return; }
      for (let Y = t; Y <= o; Y++) { const i = Y * this.w; this.data.fill(c, i + l, i + r + 1); this.soft.fill(soft, i + l, i + r + 1); }
      if (l < this.x0) this.x0 = l; if (r > this.x1) this.x1 = r; if (t < this.y0) this.y0 = t; if (o > this.y1) this.y1 = o;
      return;
    }
    this.scan(x, y, w, h, pixel(this.fillStyle), (u, v) => u >= x - E && u < x + w - E && v >= y - E && v < y + h - E);
  }
  beginPath(): void { this.path = []; }
  closePath(): void { /* outlines only */ }
  moveTo(x: number, y: number): void { this.path.push([x, y, true]); }
  lineTo(x: number, y: number): void { this.path.push([x, y, false]); }
  arc(x: number, y: number, r: number, a0: number, a1: number): void { this.ellipse(x, y, r, r, 0, a0, a1); }
  ellipse(x: number, y: number, rx: number, ry: number, _rot: number, a0: number, a1: number): void {
    const n = Math.max(8, Math.ceil(Math.max(rx, ry) * 7)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; this.path.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry, i === 0]); }
  }
  /** Fills the path as one polygon. */
  fill(): void {
    const P = this.path; if (P.length < 3) return;
    const [a, b, p, q, e, f] = this.m;
    // not turned: row by row between the crossings, the same pixels as `scan` finds (measured in local units like it, mirrored too)
    if (b === 0 && p === 0 && a && q) {
      const c = pixel(this.fillStyle), ys = P.map((o) => o[1] * q + f), cross: number[] = [];
      for (let Y = Math.max(1, Math.floor(Math.min(...ys))); Y <= Math.min(this.h - 2, Math.ceil(Math.max(...ys))); Y++) {
        const v = (Y + 0.5 - f) / q; cross.length = 0;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > v !== P[j][1] > v) cross.push((P[j][0] - P[i][0]) * (v - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]);
        cross.sort((s, t) => s - t);
        for (let i = 0; i + 1 < cross.length; i += 2) {
          const s = cross[i] * a + e, t = cross[i + 1] * a + e;
          for (let X = Math.max(1, Math.floor(Math.min(s, t)) - 1); X <= Math.min(this.w - 2, Math.ceil(Math.max(s, t))); X++) { const u = (X + 0.5 - e) / a; if (u >= cross[i] && u < cross[i + 1]) this.put(X, Y, c); }
        }
      }
      return;
    }
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
    this.scan(x, y, Math.max(...xs) - x, Math.max(...ys) - y, pixel(this.fillStyle), (u, v) => {
      let on = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > v !== P[j][1] > v && u < (P[j][0] - P[i][0]) * (v - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) on = !on;
      return on;
    });
  }
  /** Lines come out 1 px thin whatever lineWidth says up to 1.5, else that many. */
  stroke(): void {
    const c = pixel(this.strokeStyle), [a, b, p, q, e, f] = this.m, r = Math.max(0, Math.round(this.lineWidth) - 1);
    let X = 0, Y = 0;
    for (const [u, v, first] of this.path) {
      const nx = a * u + p * v + e, ny = b * u + q * v + f, n = first ? 1 : Math.max(1, Math.ceil(Math.hypot(nx - X, ny - Y) * 1.5));
      for (let i = 1; i <= n; i++) { const k = first ? 1 : i / n, x = Math.floor(first ? nx : X + (nx - X) * k), y = Math.floor(first ? ny : Y + (ny - Y) * k); for (let j = 0; j <= r; j++) for (let l = 0; l <= r; l++) this.put(x + j - (r >> 1), y + l - (r >> 1), c); }
      X = nx; Y = ny;
    }
  }

  /**
   * Turns all that is painted so far by `a` radians round (x, y), hard pixels kept (before `finish`): far cheaper for a big
   * figure tipped over than painting every block of it turned.
   */
  turn(a: number, x: number, y: number): void {
    if (!a || this.x1 < 0) return;
    const { w, h } = this, c = Math.cos(a), s = Math.sin(a), X = x + this.ox, Y = y + this.oy, bx = this.x0, by = this.y0, bw = this.x1 - bx + 1, bh = this.y1 - by + 1, was = new Uint32Array(bw * bh), soft = new Uint8Array(bw * bh);
    for (let j = 0; j < bh; j++) { const i = (by + j) * w + bx; was.set(this.data.subarray(i, i + bw), j * bw); soft.set(this.soft.subarray(i, i + bw), j * bw); this.data.fill(0, i, i + bw); this.soft.fill(0, i, i + bw); }
    const at = [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].map(([u, v]) => [X + (u - X) * c - (v - Y) * s, Y + (u - X) * s + (v - Y) * c]), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
    this.x0 = w; this.y0 = h; this.x1 = -1; this.y1 = -1;
    for (let q = Math.max(1, Math.floor(Math.min(...ys))); q <= Math.min(h - 2, Math.ceil(Math.max(...ys))); q++) for (let p = Math.max(1, Math.floor(Math.min(...xs))); p <= Math.min(w - 2, Math.ceil(Math.max(...xs))); p++) {
      const dx = p + 0.5 - X, dy = q + 0.5 - Y, u = Math.floor(X + dx * c + dy * s) - bx, v = Math.floor(Y - dx * s + dy * c) - by; if (u < 0 || v < 0 || u >= bw || v >= bh || !was[v * bw + u]) continue;
      const i = q * w + p; this.data[i] = was[v * bw + u]; this.soft[i] = soft[v * bw + u]; if (p < this.x0) this.x0 = p; if (p > this.x1) this.x1 = p; if (q < this.y0) this.y0 = q; if (q > this.y1) this.y1 = q;
    }
  }

  /** The painted part, ink line included: x, y, width, height (width 0 or less: nothing). */
  box(): [number, number, number, number] { return [this.x0 - 1, this.y0 - 1, this.x1 - this.x0 + 3, this.y1 - this.y0 + 3]; }

  /** The rim light (1 px of `rim` down the right and lower right edge of the cloth, away from the light), then the ink line round it all. */
  finish(ink: string, rim: string | null): void {
    const { w, data } = this, line = pixel(ink);
    if (this.x1 < 0) return;
    if (rim) {
      const c = pixel(rim), lit: number[] = [];
      for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) { const i = y * w + x; if (data[i] && this.soft[i] && !data[i + 1] && data[i - 1] && luma(data[i]) < RIM_UNDER) lit.push(i); }
      for (const i of lit) data[i] = c;
    }
    const edge: number[] = [];
    for (let y = this.y0 - 1; y <= this.y1 + 1; y++) for (let x = this.x0 - 1; x <= this.x1 + 1; x++) {
      const i = y * w + x; if (!data[i] && ((x > 0 && data[i - 1]) || (x < w - 1 && data[i + 1]) || (y > 0 && data[i - w]) || data[i + w])) edge.push(i);
    }
    for (const i of edge) data[i] = line;
  }
}
