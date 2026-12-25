// 超载 (BACKLOG 215, SPEC M8 枪手技能总表, docs/CLASS.md 发条师): every machine out goes off where it is, each a 重击 of its own; `back` s
// later they are whole again on the same spot, their springs as they were (they do not run down meanwhile, and nothing of
// theirs works or counts; in 总动员 almost at once, BACKLOG 219). A 发条兵 does not come back. Numbers: data/skills.json `overload`.
import { W, sfx } from './state';
import { rnd } from './util';
import { shake } from './fx';
import { blast } from './blast';
import { drop, fireFx, machinesUp, striking } from './machines';
import { musterNow } from './muster';
import type { MoveSpec } from './data';
import type { Hero } from './types';

const BRASS = '#b08d57', IRON = '#565668';
/** Each step of a move with `overload`: at `t`, all of them at once. */
export function overloadMove(h: Hero, d: MoveSpec, t: number): void {
  const O = d.overload; if (!O || t < O.t || h.hitDone.has(-1)) return;
  h.hitDone.add(-1); const all = machinesUp(); if (!all.length) return;
  shake(6); sfx('boom');
  for (const q of all) { // (none is taken off before the last has struck: they all count among the 发条军团)
    fireFx(q.x, q.y, O.blast.r * q.big);
    for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x: q.x, y: q.y, z: q.z + rnd(4, 20), vx: rnd(-70, 70), vz: rnd(60, 170), life: 0.6, max: 0.6, size: rnd(2, 4), col: i % 2 ? BRASS : IRON, g: 420 });
    striking(() => blast(q, O.blast, { big: q.big, src: h.mkey ?? 'overload', cast: h.cast, own: false }));
  }
  for (const q of all) if (q.M.kind === 'windup') drop(q); else Object.assign(q, { off: musterNow()?.back ?? O.back, target: null, volley: null, burst: null, dive: null, grab: null, fist: null, shot: null });
}
