// The 480×270 off-screen pixel buffer the world is drawn into, and its pixel helpers.
import { VW, VH } from '../logic/consts';
import { dbg } from '../logic/state';

export const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH;
/** The canvases drawn into every frame, and whether each smooths what it scales. */
const kept: [CanvasRenderingContext2D, boolean][] = [];
/** The context of a canvas drawn into every frame: one `cleanCanvases` puts right. */
export function frameCtx(c: HTMLCanvasElement, smooth = true): CanvasRenderingContext2D { const x = c.getContext('2d')!; x.imageSmoothingEnabled = smooth; kept.push([x, smooth]); return x; }
const main = frameCtx(buf);
/** The context px/ell and the sprites draw into: the world buffer, or another canvas inside `drawTo`. */
export let g = main;
/** Runs `fn` with every drawing helper pointed at `ctx` (same 480×270 coordinates). */
export function drawTo(ctx: CanvasRenderingContext2D, fn: () => void): void { const prev = g; g = ctx; try { fn(); } finally { g = prev; } }
/** When set, every px/ell draws in this colour (white hit flash). */
let TINT: string | null = null;
export function setTint(c: string | null): void { TINT = c; }
/** A tint is on (a status outline or hit-flash pass paints one flat colour). */
export const tinted = (): boolean => TINT !== null;
/** When set (你的影子, BACKLOG 164), every px/ell colour goes through it: the hero's sprite in shades of ink. A tint wins over it. */
let SHADES: ((c: string) => string) | null = null;
export function setShades(f: ((c: string) => string) | null): void { SHADES = f; }
/** The shading on now, and a colour through it (render/figure.ts paints a sprite once per shading). */
export const shadesNow = (): ((c: string) => string) | null => SHADES;
export const shadeOf = (c: string): string => (SHADES ? SHADES(c) : c);
/** Counts drawn frames (render/scene.ts): a figure painted in this one is not painted again. */
export const frame = { n: 0 };
/** The tint colour on now, or null (for strokes, which px/ell's tint does not reach). */
export const tintColor = (): string | null => TINT;

/** Deeper than any drawing nests its `save()`s; a `restore()` too many does nothing. */
const SAVES = 64;
/** After a frame that threw half way (BACKLOG 186): every canvas back to the state a frame starts from, the picture on it kept. */
export function cleanCanvases(): void {
  TINT = null; SHADES = null;
  for (const [x, smooth] of kept) {
    for (let i = 0; i < SAVES; i++) x.restore();
    x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.setLineDash([]);
    Object.assign(x, { globalAlpha: 1, globalCompositeOperation: 'source-over', imageSmoothingEnabled: smooth, lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', textAlign: 'start', textBaseline: 'alphabetic' });
  }
}
/** Tests (`__game.fault`): while `dbg.fault` counts down, a frame leaves every canvas in a mess and throws. */
export function faultNow(): void {
  if (!dbg.fault) return;
  dbg.fault--; TINT = '#ff00ff'; SHADES = () => '#00ff00';
  for (const [x, smooth] of kept) { x.save(); x.beginPath(); x.rect(0, 0, 9, 9); x.clip(); x.save(); x.rotate(0.3); Object.assign(x, { globalAlpha: 0.2, globalCompositeOperation: 'xor', imageSmoothingEnabled: !smooth, lineWidth: 7 }); }
  throw new Error('fault');
}

/** Which way is down the screen, along x and y as they lie now inside a sprite's own picture (render/pix.ts `fall`): what hangs, hangs that way. */
export function hang(): [number, number] { const f = (g as unknown as { fall?: () => unknown }).fall?.(); return Array.isArray(f) ? (f as [number, number]) : [0, 1]; }
export function px(x: number, y: number, w: number, h: number, c: string): void { g.fillStyle = TINT || (SHADES ? SHADES(c) : c); g.fillRect(Math.round(x), Math.round(y), w, h); }
export function ell(x: number, y: number, rx: number, ry: number, c: string): void { g.fillStyle = TINT || (SHADES ? SHADES(c) : c); g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.fill(); }
