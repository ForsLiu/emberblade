// 钻地 (BACKLOG 325, docs/CLASS.md 龙骑士): with 火花 a drill he goes down into the floor, runs along under it to the feet of the nearest there is and comes up through them. Under the floor nothing touches him (the skill's
// `inv`) and nobody sees him, only the floor heaved up where he is (render/dragonDrill.ts). Whoever he went for has fallen meanwhile: where it lay. A wall or the shut door stops him as it does on foot. Numbers: `forms.drill.burrow` of `dragonBreath`.
import { sfx } from './state';
import { blast } from './blast';
import { burst, dust, shake } from './fx';
import { petFoe } from './pet';
import { roomX } from './physics';
import type { MoveSpec } from './data';
import type { Hero, Mon } from './types';

const B = { cast: -1, x0: 0, y0: 0, x: 0, y: 0, m: null as Mon | null, out: false, tick: 0 };
export function resetBurrow(): void { Object.assign(B, { cast: -1, m: null, out: false }); }
/** Another room (he went in under the open door): he comes up where he stands in it, `h` being there already. */
export function burrowLeaves(h: Hero): void { if (under(h) !== null) Object.assign(B, { x0: h.x, y0: h.y, x: h.x, y: h.y, m: null }); }
/** Where he went down (the furrow). */
export const dugFrom = (): { x: number; y: number } => ({ x: B.x0, y: B.y0 });
/** How far along he is under the floor, 0 to 1; null: he is not under it (the drawing). */
export function under(h: Hero): number | null {
  const K = h.state === 'move' ? h.move?.burrow : undefined; return K && !B.out && B.cast === h.cast && h.mt >= K.down && h.mt < K.up ? (h.mt - K.down) / (K.up - K.down) : null;
}
/** Each step of it, `t` s in. */
export function burrowStep(h: Hero, d: MoveSpec, t: number): void {
  const K = d.burrow; if (!K || t < K.down || !h.mkey) return;
  if (B.cast !== h.cast) { const m = petFoe(h, K); Object.assign(B, { cast: h.cast, x0: h.x, y0: h.y, x: m ? m.x : roomX(h.x + h.face * K.plain), y: m ? m.y : h.y, m, out: false, tick: 0 }); dust(h.x, h.y, 8); sfx('digIn'); }
  if (B.out) return; if (B.m && !B.m.dead && !B.m.remove) { B.x = B.m.x; B.y = B.m.y; } else B.m = null;
  const u = Math.min(1, (t - K.down) / (K.up - K.down)), e = u * u * (3 - 2 * u); h.vx = h.vy = 0; h.x = roomX(B.x0 + (B.x - B.x0) * e); h.y = B.y0 + (B.y - B.y0) * e; if (Math.abs(B.x - B.x0) > 2) h.face = B.x > B.x0 ? 1 : -1;
  if (t >= K.up) {
    B.out = true; const big = (d as { big?: number }).big ?? 1; blast(h, K.blast, { big, src: h.mkey, cast: h.cast }); shake(4); sfx('digOut'); dust(h.x, h.y, 14); burst(h.x, h.y, 10, 12, '#ff8a2a', 150, 0.4, 3); burst(h.x, h.y, 6, 10, '#6b4a2f', 130, 0.5, 4);
  } else if (Math.floor(u * 8) > B.tick) { B.tick = Math.floor(u * 8); dust(h.x, h.y, 3); }
}
