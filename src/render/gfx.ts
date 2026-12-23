// The 480×270 off-screen pixel buffer the world is drawn into, and its pixel helpers.
import { VW, VH } from '../logic/consts';

export const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH;
const main = buf.getContext('2d')!;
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

export function px(x: number, y: number, w: number, h: number, c: string): void { g.fillStyle = TINT || (SHADES ? SHADES(c) : c); g.fillRect(Math.round(x), Math.round(y), w, h); }
export function ell(x: number, y: number, rx: number, ry: number, c: string): void { g.fillStyle = TINT || (SHADES ? SHADES(c) : c); g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.fill(); }
