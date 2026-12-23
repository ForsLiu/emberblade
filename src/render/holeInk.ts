// 天洞's far ripples (BACKLOG 162, 188; docs/ART.md 天洞): layer on layer of ink, each a slow wave line with a cold cyan edge.
// They were two thousand small blocks a frame, half of everything drawn there; now they are worked out pixel by pixel into one
// picture, which goes to the canvas in one piece. The same lines at the same places.
import { ROOM, VW } from '../logic/consts';
import { g } from './gfx';
import { pixel } from './pix';

const H = ROOM.top;
let sheet: { x: CanvasRenderingContext2D; img: ImageData; px: Uint32Array } | null = null;

/** `over` laid on `under` at `k` (0 to 1), both solid. */
function mix(under: number, over: number, k: number): number {
  const q = Math.round(k * 256), rb = under & 0xff00ff, gr = under & 0xff00;
  return (0xff000000 | (rb + (((over & 0xff00ff) - rb) * q >> 8)) & 0xff00ff | (gr + (((over & 0xff00) - gr) * q >> 8)) & 0xff00) >>> 0;
}

export interface Ripple { /** Its height, how far it swings, how long its swell is, how far it has run. */ y: number; amp: number; len: number; shift: number; fill: string; alpha: number }
/** The backdrop down to the floor: `ground` all over, the `stars` [x, y, width], then each ripple over the ones behind it. */
export function drawRipplesFar(ground: string, stars: readonly (readonly [number, number, number])[], star: string, edge: string, layers: readonly Ripple[]): void {
  if (!sheet) { const c = document.createElement('canvas'); c.width = VW; c.height = H; const x = c.getContext('2d')!, img = x.createImageData(VW, H); sheet = { x, img, px: new Uint32Array(img.data.buffer) }; }
  const D = sheet.px, E = pixel(edge), S = pixel(star);
  const dot = (x: number, y: number, c: number, k: number): void => { if (x >= 0 && x < VW && y >= 0 && y < H) { const i = y * VW + x; D[i] = k >= 1 ? c : mix(D[i], c, k); } };
  D.fill(pixel(ground));
  for (const [x, y, w] of stars) for (let i = 0; i < w; i++) dot(Math.round(x) + i, y, S, 1);
  // the height of every line at every third px, once (the last one is past the edge)
  const line = layers.map(({ y, amp, len, shift }) => Float64Array.from({ length: VW / 3 + 3 }, (_, i) => { const u = i * 3 + shift; return y + Math.sin(u / len) * amp + Math.sin(u / (len * 0.43) + y) * amp * 0.35; }));
  layers.forEach(({ fill, alpha }, n) => {
    const at = line[n], F = pixel(fill), next = line[n + 1];
    // ink filled below the line, straight between points 6 px apart, down to where the next one covers it
    for (let x = 0; x < VW; x++) {
      const p = x % 6, k = (x - p) / 3, e = at[k] + (at[k + 2] - at[k]) * (p + 0.5) / 6, r = Math.floor(e), to = next ? Math.min(H, Math.ceil(Math.max(next[k], next[k + 2])) + 1) : H;
      dot(x, r, F, 1 - (e - r)); for (let i = (r + 1) * VW + x, z = to * VW; i < z; i += VW) D[i] = F;
    }
    // the edge, broken where the wave turns down, so it runs like light on ink; a second fainter lip under it
    for (let i = 0; i < VW / 3; i++) {
      const q = at[i], up = q - at[i + 1], r = Math.round(q), lip = Math.round(q + 4 + up * 2), k = alpha * (up > 0 ? 1 : 0.55);
      for (let j = 0; j < 3; j++) { dot(i * 3 + j, r, E, k); if (i % 4 < 2) dot(i * 3 + j, lip, E, alpha * 0.35); }
    }
  });
  sheet.x.putImageData(sheet.img, 0, 0); g.drawImage(sheet.x.canvas, 0, 0);
}
