// 迫击炮 (BACKLOG 214, SPEC M8 枪手技能总表, docs/CLASS.md 重炮手): one press, five shells: up out of the picture, down one after the
// other in a row round the nearest enemy some way in front (nobody there: a set distance ahead). Where each comes down is settled
// as it is fired and shown on the floor. Numbers: the skill's `barrage`.
import { W, sfx } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dust, shake } from './fx';
import { blast } from './blast';
import { bigOf } from './pace';
import { heatFire } from './heat';
import { mouthAt } from './exosuit';
import { fireFx } from './machines';
import type { BarrageSpec, MoveSpec } from './data';
import type { Hero, Mon, MortarProj } from './types';

/** The mouth of the tube, planted on the floor: px in front of the hero, up. */
export const TUBE = { x: 20, z: 24 };
/** Whom it comes down on: the nearest `near` to `far` px in front, on any row; nobody there, the nearest closer than that. */
export function mortarAim(h: Hero, B: BarrageSpec): Mon | null {
  const d = (m: Mon): number => (m.x - h.x) * h.face;
  const all = W.ents.filter((m) => !m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && d(m) >= 0 && d(m) <= B.far).sort((a, b) => d(a) - d(b) || Math.abs(a.y - h.y) - Math.abs(b.y - h.y));
  return all.find((m) => d(m) >= B.near) ?? all[0] ?? null;
}
/** Each step of a move with a `barrage`: at `t` the shells are on their way. */
export function barrageMove(e: Hero, d: MoveSpec, t: number): void {
  const B = d.barrage; if (!B || t < B.t || e.hitDone.has(-1)) return;
  e.hitDone.add(-1);
  const to = mortarAim(e, B), cx = to ? to.x : e.x + e.face * B.plain, cy = to ? to.y : e.y, big = bigOf(e);
  B.at.forEach((dx, i) => W.projs.push({ isProj: true, k: 'mortar', x: clamp(cx + e.face * dx, 12, ROOM.w - 12), y: clamp(cy, ROOM.top, ROOM.bot), x0: e.x + e.face * mouthAt(TUBE).x, y0: e.y, face: e.face, i, t: 0, T: B.land - B.t + i * B.every, B, cast: e.cast, src: e.mkey ?? 'other', big }));
  const at = mouthAt(TUBE), x = e.x + e.face * at.x;
  W.parts.push({ t: 'muzzle', x, y: e.y, z: e.z + at.z, face: e.face, vx: 0, vz: 0, life: 0.05, max: 0.05, size: 12, col: '#ff8a2a' });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'smoke', x: x + rnd(-4, 4), y: e.y, z: e.z + at.z + rnd(0, 6), vx: rnd(-12, 12), vz: rnd(16, 46), life: 0.5, max: 0.5, size: rnd(3, 6), col: '#5a5a68' });
  burst(x, e.y, e.z + at.z, 8, '#ffb347', 120, 0.18, 2); dust(x, e.y, 8); shake(4); sfx('cannon'); heatFire(e, e.mkey);
}
/** The last bomb of 地毯轰炸: starlight in the middle of the fire, a second ring after the first. */
function bigFx(x: number, y: number, r: number): void {
  burst(x, y, 16, 16, '#fff6d8', 190, 0.32, 3); dust(x, y, 10);
  W.parts.push({ t: 'ringfx', x, y, z: 0, r: r * 0.3, vr: (r * 0.7) / 0.3, life: 0.3, max: 0.3, col: '#fff6d8' });
}
/** One step of a shell (logic/projectiles.ts updateProjs, which has already added to `t`): down, it goes off. */
export function updateMortar(p: MortarProj): void {
  const m = p.at; if (m && !m.dead && !m.remove) { p.x = m.x; p.y = m.y; } // the shoulder gun's (BACKLOG 218) goes after its target
  if (p.t < p.T || p.dead) return; p.dead = true;
  shake(p.drop === 'big' ? 9 : m ? 2 : 3); sfx('boom'); fireFx(p.x, p.y, p.B.r * p.big); if (p.drop === 'big') bigFx(p.x, p.y, p.B.r * p.big);
  blast(p, p.B, { big: p.big, src: p.src, cast: p.cast, ...(m ? { on: m, from: p.x0, knock: p.B.knock } : {}) });
}
