// 铁卫 (BACKLOG 215, SPEC M8 枪手技能总表, docs/CLASS.md 发条师): the big one that walks in front of the hero. As the hero attacks
// it closes its long arms on whoever is in front of it: struck, dragged in, held a moment (束缚 by its own rules, data/status.json;
// a boss is neither moved nor held). A bullet or an orb that meets its body is gone; blows up close and what comes down from
// above go past it. In 齐射 it rushes up and brings its fists down. Numbers: data/skills.json `ironGuard`.
import { game, W, sfx } from './state';
import { ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { hitTarget } from './combat';
import { afflict, tierOf } from './afflict';
import { blast } from './blast';
import { firstBlow, foe, gap, machinesUp, pick, striking, type Machine } from './machines';
import { musterNow } from './muster';
import { volleyHit } from './clockGear';
import type { MachineSpec } from './data';
import type { Hero, Mon } from './types';

type Iron = Extract<MachineSpec, { kind: 'guard' }>;
/** As close as this to where it is going it stands. */
const THERE = 3;
/** Not the hero's 出手: getting out of the way, filling the 弹巢. */
const IDLE = ['back', 'roll', 'reload'];

/** The hero is in the middle of an attack or a skill (not the one that set `q` down). */
const attacks = (h: Hero, q: Machine): boolean => !h.dead && h.state === 'move' && !!h.mkey && !IDLE.includes(h.mkey) && h.cast !== q.cast;
/** Whom its arms would close on now; in 总动员 on both sides of it (BACKLOG 219). */
const inArms = (q: Machine, G: Iron['grab']): Mon[] => W.ents.filter((m) => foe(m) && m.z < G.top * q.big && Math.abs(m.y - q.y) <= G.deep * q.big && (!!musterNow() || (m.x - q.x) * q.face + m.w / 2 >= 0) && gap(q, m) <= G.reach * q.big);

/** Each step. `dt`: its own clock, faster just after it was wound; `real`: the game's. */
export function guardStep(q: Machine, M: Iron, h: Hero, dt: number, real: number): void {
  const G = M.grab; q.next = Math.max(0, q.next - dt);
  if (q.volley) { charge(q, G.chest, h, real); return; }
  if (q.grab) { hold(q, G, h, real); return; }
  if (q.next <= 1e-9 && attacks(h, q)) {
    q.face = h.face; if (inArms(q, G).length) { q.next = G.every; q.grab = { t: 0, got: null }; return; }
  }
  // in front of the hero, whichever way they turn, `back` px behind their row: a 炮台 there and whoever they fight are drawn over it
  const x = clamp(h.x + h.face * M.ahead, 20, ROOM.w - 20), y = clamp(h.y - M.back, ROOM.top, ROOM.bot), d = Math.hypot(x - q.x, y - q.y);
  if (d > THERE) { const s = Math.min(1, (M.speed * dt) / d); if (Math.abs(x - q.x) > THERE) q.face = Math.sign(x - q.x); q.x += (x - q.x) * s; q.y += (y - q.y) * s; q.ran += Math.min(d, M.speed * dt); } else q.face = h.face;
}
/** The arms close: after `wind` s those in them are struck and bound, then dragged in over `time` s. */
function hold(q: Machine, G: Iron['grab'], h: Hero, dt: number): void {
  const g = q.grab!; g.t += dt; if (g.t < G.wind - 1e-9) return;
  if (!g.got) {
    sfx('clamp'); shake(2); g.got = [];
    const both = !!musterNow(); dbgPush(q.face > 0 && !both ? q.x : q.x - G.reach * q.big, q.face > 0 || both ? q.x + G.reach * q.big : q.x, q.y, G.deep * q.big, 0, G.top * q.big, 0, 0.25);
    for (const m of inArms(q, G)) {
      if (!striking(() => hitTarget(h, m, G.hit, q.x, q.src, q.cast)) || m.dead) continue;
      afflict(m, 'bind', q.src, G.bind);
      const T = m.kind === 'post' || m.kind === 'dummy' ? 'boss' /* a post stays put */ : tierOf(m), side = both ? Math.sign(m.x - q.x) || q.face : q.face, dx = q.x + side * (G.chest + m.w / 2) - m.x, dy = q.y - m.y, d = Math.hypot(dx, dy), far = G.pull * (T === 'boss' ? 0 : T === 'elite' ? G.elite : 1);
      if (d > 0 && far > 0 && dx * side < 0) { const k = Math.min(1, far / d); g.got.push({ m, dx: dx * k, dy: dy * k }); } // one already at its chest stays
    }
  }
  const u = g.t - G.wind, k = (Math.min(G.time, u) - Math.max(0, u - dt)) / G.time;
  for (const { m, dx, dy } of g.got) if (!m.dead && !m.remove) { m.x = clamp(m.x + dx * k, 20, ROOM.w - 20); m.y = clamp(m.y + dy * k, ROOM.top, ROOM.bot); }
  if (g.t >= G.wind + G.time - 1e-9) q.grab = null;
}
/** 齐射: up to the one pointed at (down already: whoever is near), then the fists. */
function charge(q: Machine, chest: number, h: Hero, dt: number): void {
  const V = q.volley!, P = V.R.guard; if (h.dead) { q.volley = null; q.fist = null; return; }
  if (q.fist === null) {
    if (!q.target || !foe(q.target) || !W.ents.includes(q.target)) q.target = pick(q, V.R.sight * q.big);
    const tg = q.target; if (!tg) { q.volley = null; return; }
    if (Math.abs(tg.x - q.x) > 1) q.face = Math.sign(tg.x - q.x);
    const x = clamp(tg.x - q.face * (tg.w / 2 + chest), 20, ROOM.w - 20), d = gap(q, tg) <= chest && Math.abs(tg.y - q.y) <= THERE ? 0 : Math.hypot(x - q.x, tg.y - q.y), step = P.rush * dt;
    if (d > step) { q.x += ((x - q.x) / d) * step; q.y += ((tg.y - q.y) / d) * step; q.ran += step; return; }
    if (d) { q.x = x; q.y = tg.y; } q.fist = P.wind; return;
  }
  q.fist -= dt; if (q.fist > 1e-9) return;
  q.fist = null; q.volley = null; const at = { x: q.x + q.face * chest, y: q.y };
  shake(4); sfx('clamp'); dust(at.x, at.y, 10); W.parts.push({ t: 'ringfx', ...at, z: 0, r: 8, vr: (P.blast.r * q.big - 8) / 0.2, life: 0.2, max: 0.2, col: '#ffb347' });
  if (striking(() => blast(at, firstBlow(V, P.blast), { big: q.big, src: 'rally', cast: V.cast, own: false, ...(V.echo ? { by: (m, s, x) => volleyHit(V, m, s, x) } : {}) }))) V.heavy = false;
}

const inWay = (lo: number, hi: number, y: number, depth: number): Machine | undefined => machinesUp().find((o) => o.M.kind === 'guard' && Math.abs(o.y - y) < depth + o.M.deep && o.x + o.M.half >= lo && o.x - o.M.half <= hi);
/** Where on the strip `L` a shot from its `from` end would stop at a 铁卫 as it stands now, or null (the aim line: render/warnings.ts). */
export const guardLine = (L: { x0: number; x1: number; y: number; depth: number }, from: number): number | null => { const q = inWay(L.x0, L.x1, L.y, L.depth); return q ? Math.min(L.x1, Math.max(L.x0, q.x + Math.sign(from - q.x) * 10)) : null; };
/** A bullet or an orb went from `x0` to `x1` along row `y` (`depth` px either side of it, `r` px round, `z` up): a 铁卫 stood there, and it is gone. */
export function guardStops(x0: number, x1: number, y: number, depth: number, z: number, r = 0): boolean {
  const lo = Math.min(x0, x1) - r, hi = Math.max(x0, x1) + r;
  const q = inWay(lo, hi, y, depth); if (!q) return false;
  const x = q.x + Math.sign(x0 - q.x) * 10; q.rang = game.atime; sfx('ting'); burst(x, q.y, z, 6, '#ffd36b', 80, 0.22, 2);
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'spark', x, y: q.y, z, vx: Math.sign(x0 - q.x) * rnd(30, 90), vz: rnd(20, 90), life: 0.3, max: 0.3, size: 2, col: '#b08d57', g: 300 });
  return true;
}
