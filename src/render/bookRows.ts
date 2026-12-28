// Where the sums of 时停's books stand (render/hud.ts drawBooks): side by side they would read as one, so the next one stands higher; none over the hero's face (BACKLOG 275).

/** How high a line is, px; the lines the hero's head takes up, px over the feet, and how wide it is. */
const LINE = 11, HEAD = [30, 41], WIDE = 20;
/** How high each of `l` is drawn (its middle at `x`, `w` wide, at `y` if there is room), in order; `h`: the hero's feet. */
export function bookRows(l: readonly { x: number; y: number; w: number }[], h: { x: number; y: number } | null): number[] {
  const put = h ? HEAD.map((up) => ({ x: h.x, y: h.y - up, w: WIDE })) : [];
  return l.map(({ x, y, w }) => {
    for (let i = 0; i < 12; i++) { const o = put.find((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < LINE); if (!o) break; y = o.y - LINE; }
    put.push({ x, y, w }); return y;
  });
}
