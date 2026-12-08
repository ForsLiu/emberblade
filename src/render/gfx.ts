// The 480×270 off-screen pixel buffer the world is drawn into, and its pixel helpers.
import { VW, VH } from '../logic/consts';

export const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH;
export const g = buf.getContext('2d')!;
/** When set, every px/ell draws in this colour (white hit flash). */
let TINT: string | null = null;
export function setTint(c: string | null): void { TINT = c; }

export function px(x: number, y: number, w: number, h: number, c: string): void { g.fillStyle = TINT || c; g.fillRect(Math.round(x), Math.round(y), w, h); }
export function ell(x: number, y: number, rx: number, ry: number, c: string): void { g.fillStyle = TINT || c; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.fill(); }
