// Boss `marks` moves (BACKLOG 28, SPEC M2 数据改动): a row of spots on the ground that go off one after another. The spots
// are placed (and drawn, render/warnings.ts) at the very start of the wind-up, exactly where they will hit; nothing moves
// them afterwards. `from`: `self` measured from the boss's front, `hero` from the hero's feet, `floor` spread over the
// whole floor every `step` px with `safe` gaps `safeW` wide left open.
import { LAMP_ORANGE, ROOM } from './consts';
import { W, sfx } from './state';
import { random } from './rng';
import { clamp, rnd } from './util';
import { dbgPush, dust, shake } from './fx';
import { hitTarget } from './combat';
import { inEllipse, type Ellipse } from './zones';
import { aimOf } from './face';
import type { BossAttack } from './data';
import type { Mark, Mon } from './types';

/** Night ink and its cold cyan edge (docs/ART.md 老霍克 落雾). */
export const FOG_INK = '#0b0d18', FOG_EDGE = '#5fd0e0';

/** The ground a spot hits: `radius` wide, `hitDepth` deep (the drawn circle is this same ellipse). */
export const markZone = (m: Mark, A: BossAttack): Ellipse => ({ x: m.x, y: m.y, rx: A.radius ?? 0, ry: A.hitDepth ?? 0 });

/**
 * Centres of the `safe` gaps of a `floor` move: random, inside the room, never overlapping each other. With `safeNear`
 * the first one is centred within that many px left or right of the hero (BACKLOG 54: one gap is always in sight).
 */
export function gaps(A: BossAttack, heroX: number): number[] {
  const w = A.safeW ?? 0, out: number[] = [];
  if (A.safeNear !== undefined && (A.safe ?? 0) > 0) out.push(clamp(heroX + (random() * 2 - 1) * A.safeNear, w / 2 + 20, ROOM.w - w / 2 - 20));
  for (let tries = 0; out.length < (A.safe ?? 0) && tries < 50; tries++) {
    const c = w / 2 + 20 + random() * (ROOM.w - w - 40);
    if (out.every((o) => Math.abs(o - c) >= w * 1.5)) out.push(c);
  }
  return out;
}

/** Where the spots of move A go, and when each goes off (s into the attack): `delay` for the first, `stagger` apart. */
export function placeMarks(e: Mon, A: BossAttack): Mark[] {
  const h = aimOf(e), mid = (ROOM.top + ROOM.bot) / 2, at = (i: number) => (A.delay ?? 0) + i * (A.stagger ?? 0);
  let pts: [number, number][];
  if (A.from === 'floor') {
    const step = A.step || 56, r = A.radius ?? 0, open = gaps(A, h.x), w = A.safeW ?? 0;
    pts = [];
    // (judged where the spot really lands: the last one is pulled in from the wall, BACKLOG 54)
    for (let x = step / 2; x < ROOM.w; x += step) { const sx = clamp(x, 20, ROOM.w - 20); if (open.every((c) => Math.abs(sx - c) >= w / 2 + r)) pts.push([sx, mid]); }
  } else {
    const [bx, by, f] = A.from === 'hero' ? [h.x, h.y, 1] : [e.x, e.y, e.face];
    // a spot beyond the wall is left out, not pulled in on top of the others (playtest 170: by the wall one move hit two or
    // three times through what looked like one circle); with none left inside, the first lies at the wall
    const all = (A.marks ?? []).map(([mx, my], i) => ({ x: bx + f * mx, y: clamp(by + my, ROOM.top, ROOM.bot), at: at(i), done: false })), inside = all.filter((m) => m.x >= 0 && m.x <= ROOM.w);
    if (A.follow) return all.slice(0, 1); // the others as the hero walks (followMarks)
    return inside.length ? inside : all.slice(0, 1).map((m) => ({ ...m, x: clamp(m.x, 20, ROOM.w - 20) }));
  }
  return pts.map(([x, y], i) => ({ x: clamp(x, 20, ROOM.w - 20), y: clamp(y, ROOM.top, ROOM.bot), at: at(i), done: false }));
}

/** A `follow` move (你的影子's 雷击, BACKLOG 270), `t` s after its wind-up began: the next spots, each laid under the hero `stagger` s after the last (so each is warned of as long as the first), and the same ones for its 慢半拍. */
export function followMarks(e: Mon, A: BossAttack, t: number): void {
  const n = A.follow && !e.ghost ? A.marks!.length : 0, h = aimOf(e), gap = A.stagger ?? 0;
  while (e.mk.length < n && t >= e.mk.length * gap) {
    const m: Mark = { x: h.x, y: clamp(h.y, ROOM.top, ROOM.bot), at: (A.delay ?? 0) + e.mk.length * gap, done: false };
    e.mk.push(m); if (e.echo && e.echo.t < 0) e.echo.g.mk.push({ ...m });
  }
}

/** One step of the attack after the wind-up: each spot goes off at its time; the move ends after the last one. */
export function marksAct(e: Mon, A: BossAttack, done: () => void): void {
  const h = W.hero;
  for (const m of e.mk) {
    if (m.done || e.st < m.at) continue;
    m.done = true;
    const z = markZone(m, A);
    if (A.part === '夜雾' || A.part.startsWith('影')) fogBurst(z); else if (A.part === '小炮') shellBurst(z); else barLand(z);
    dbgPush(z.x - z.rx, z.x + z.rx, z.y, z.ry, 0, A.top ?? 0, 1, 0.25);
    if (h && !h.dead && inEllipse(z, h.x, h.y) && h.z < (A.top ?? 0)) hitTarget(e, h, A.hit, m.x);
  }
  if (e.mk.every((m) => m.done)) done();
}

/** Ink puffs and a cyan edge where a spot goes off. */
function fogBurst(z: Ellipse): void {
  shake(2); sfx('slam');
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'smoke', x: z.x + rnd(-z.rx, z.rx) * 0.8, y: z.y, z: rnd(0, 10), vx: rnd(-15, 15), vz: rnd(10, 30), life: 0.6, max: 0.6, size: rnd(4, 8), col: FOG_INK });
  W.parts.push({ t: 'ringfx', x: z.x, y: z.y, z: 0, r: z.rx * 0.5, vr: 60, life: 0.3, max: 0.3, col: FOG_EDGE });
}

/** A shell of 鲍尔's 炮火覆盖 bursts (BACKLOG 34): a lamp-orange blast and smoke (docs/ART.md: cannon blasts are lamp orange). */
function shellBurst(z: Ellipse): void {
  shake(2); sfx('boom'); dust(z.x, z.y, 4);
  W.parts.push({ t: 'ringfx', x: z.x, y: z.y, z: 0, r: z.rx * 0.4, vr: 90, life: 0.25, max: 0.25, col: LAMP_ORANGE });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'ember', x: z.x + rnd(-z.rx, z.rx) * 0.6, y: z.y, z: rnd(2, 10), vx: rnd(-50, 50), vz: rnd(30, 90), life: 0.4, max: 0.4, size: 2, col: i % 2 ? LAMP_ORANGE : '#ffb347', g: 300 });
}

/** An iron bar from the cage drives into the floor (哈罗德 铁栏, BACKLOG 30): dust and iron chips. */
function barLand(z: Ellipse): void {
  shake(3); sfx('slam'); dust(z.x, z.y, 6);
  for (let i = 0; i < 5; i++) W.parts.push({ t: 'spark', x: z.x, y: z.y, z: rnd(2, 8), vx: rnd(-60, 60), vz: rnd(40, 110), life: 0.4, max: 0.4, size: 2, col: '#6a6e78', g: 420 });
}
