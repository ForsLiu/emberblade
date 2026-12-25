// Many small rectangles, one fill a colour (BACKLOG 227): 300 sparks in the air, or the little pictures of the HUD, cost the
// canvas a handful of calls instead of one each. Whole layers only: within a batch a colour first seen earlier lies under.
const paths = new Map<string, Path2D>();
/** A rectangle for the batch being gathered. */
export function rect(col: string, x: number, y: number, w: number, h: number): void { let p = paths.get(col); if (!p) paths.set(col, p = new Path2D()); p.rect(x, y, w, h); }
/** Lays down what was gathered, and starts over. */
export function flush(c: CanvasRenderingContext2D): void { if (!paths.size) return; for (const [col, p] of paths) { c.fillStyle = col; c.fill(p); } paths.clear(); }
