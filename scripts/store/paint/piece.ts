// A part of a picture painted dot by dot on a canvas of its own (BACKLOG 198), as the game's own sprites are: nothing
// smoothed, an ink line round it, a rim of light on the side away from the lamp.
import { drawTo } from '../../../src/render/gfx';
import { INK_LINE, WARM_LINE } from '../../../src/render/figure';
import { Pix } from '../../../src/render/pix';
import { toCanvas } from '../../../src/render/scenePix';

export const INKED = { none: null, cold: INK_LINE, warm: WARM_LINE } as const;

export function canvas(w: number, h: number): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function ctx(c: HTMLCanvasElement): CanvasRenderingContext2D { const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; return x; }

/** `paint` (px, limb, poly … as usual) on a picture `w` × `h` with (0, 0) at (ox, oy); `line` its ink line, `rim` its rim light. */
export function piece(w: number, h: number, ox: number, oy: number, line: string | null, paint: (p: Pix) => void, rim: string | null = null): HTMLCanvasElement {
  // `null` as its line: laid down as painted, half-clear dots and all, on a real canvas
  if (line === null) { const c = canvas(w, h), x = ctx(c); x.translate(ox, oy); drawTo(x, () => paint(null as unknown as Pix)); return c; }
  const p = new Pix(w + 2, h + 2, ox + 1, oy + 1);
  drawTo(p as unknown as CanvasRenderingContext2D, () => paint(p)); p.finish(line, rim); return toCanvas(p);
}
