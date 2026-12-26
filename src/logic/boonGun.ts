// 残光, the 枪手's own (BACKLOG 224, SPEC M8 残光（枪手）, docs/CLASS.md 残光): two for each branch.
// 重炮手: 余温 (where 排热冲击 went the floor burns on for `life` s; whoever stands in it has the burn put on again every `every` s) and
// 压膛 (the moment the heat locks, a blast round the hero). 发条师: 备件 (a machine that fell apart or went off leaves a cog; walked up to within
// `near` px in `life` s, every machine skill's cooldown is `time` s less) and 拧紧 (a machine wound by a 后跳 or 前滚翻 fires one round as in 齐射,
// × `mult`, no 重击). 双枪客: 满膛 (each of the `every` bullets after a 换弹 has a small one with it, a plain one) and 回马枪 (a 后跳 fires
// `n` ahead, of the kind loaded). Their hits are 跟出来的, counted under the boon (logic/boonHits.ts boonHit).
import { game, W, sfx } from './state';
import { ROOM } from './consts';
import { floorBurn } from './afflict';
import { boonOn, boonTally } from './boons';
import { boonFx, boonRing } from './boonHits';
import { branchData, skillSpec } from './branch';
import { burst } from './fx';
import { heroAmmo } from './ammo';
import { extraBig } from './extraHit';
import { foe } from './machines';
import { flash, MUZZLE } from './gunner';
import type { AmmoId } from './data';
import type { Hero, WaveProj } from './types';

const B = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
const FIRE = '#ff8a2a', STONE = '#8a8a9c';

/** 余温's floor: an ellipse `r` by `ry`, s left, s to the next time it burns those in it. */
export interface Embers { x: number; y: number; r: number; ry: number; left: number; next: number }
/** 备件's cog: s since it fell; it is down after a hop. */
export interface Cog { x: number; y: number; t: number; dir: number }
export const boonGn = { embers: [] as Embers[], cogs: [] as Cog[], /** 满膛: bullets left that have one with them, and which side the next goes */ pair: 0, side: 1, /** 备件: when one was last picked up, game time (the machine skills' keys flash) */ cut: -Infinity, /** 回马枪: the 后跳 under way, how many have gone */ cast: -1, shot: 0, /** where its muzzle was at each shot, game time (the picture's arc) */ arc: [] as { x: number; y: number; at: number }[] };
/** A new run; a new room (`keep`): 满膛's bullets come along, what is on the floor stays behind. */
export function resetBoonGun(keep = false): void { Object.assign(boonGn, { embers: [], cogs: [], cut: -Infinity, cast: -1, shot: 0, arc: [], ...(keep ? {} : { pair: 0, side: 1 }) }); }

/** 备件's two seconds just came off skill `k`: its key lights up, 1 to 0 (the picture; BACKLOG 227). */
export const cutFlash = (k: string): number => { const u = 1 - (game.atime - boonGn.cut) / 0.6; return u > 0 && u <= 1 && skillSpec(k)?.cat === 'machine' ? u : 0; };

/** 余温: 排热冲击 went off, as far as `r` by `ry` px (logic/heat.ts). */
export function boonEmbers(h: Hero, r: number, ry: number): void {
  if (!boonOn('embers')) return; const b = B('embers');
  boonGn.embers.push({ x: h.x, y: h.y, r, ry, left: b.life, next: b.every }); boonTally('embers');
}
/** 压膛: the heat has just locked the 重火器. */
export function boonBackfire(h: Hero): void {
  if (!boonOn('backfire')) return; const b = B('backfire');
  boonTally('backfire'); boonRing('backfire', h.x, h.y, { mult: b.mult, knock: b.knock, stun: b.stun }, b.r);
  for (const [w, col] of [[5, STONE], [2, FIRE]] as const) boonFx.rings.push({ x: h.x, y: h.y, r: b.r * extraBig(), t: 0, max: 0.35, w, col });
  burst(h.x, h.y, h.z + 24, 18, FIRE, 170, 0.4, 3); burst(h.x, h.y, h.z + 24, 10, STONE, 120, 0.5, 4); sfx('boom');
}
/** 备件: a machine fell apart, its spring out, or a 发条兵 went off, at `q` (logic/machines.ts, overload.ts). */
export function boonScrap(q: { x: number; y: number; face: number }): void { if (boonOn('spareParts')) boonGn.cogs.push({ x: Math.max(24, Math.min(ROOM.w - 24, q.x)), y: q.y, t: 0, dir: -q.face }); }
/** 拧紧: how hard the round is that a machine rolled past fires, and how often; null without the boon. */
export const tightNow = (): { mult: number; every: number } | null => (boonOn('tighten') ? (B('tighten') as { mult: number; every: number }) : null);

/** 满膛: 换弹 put a kind in (logic/swap.ts). */
export function boonLoad(): void { if (boonOn('topUp')) boonGn.pair = B('topUp').every; }
/** One bullet of the hero's own hand goes out (as 六响 counts them): 满膛's small one beside it. */
export function boonPair(h: Hero): void {
  if (boonGn.pair <= 0 || !boonOn('topUp')) return; const b = B('topUp'); boonGn.pair--; boonGn.side = -boonGn.side; boonTally('topUp');
  fire(h, 'topUp', b, boonGn.side * b.slant * b.speed, null, h.cast);
}
/** A bullet of boon `id` ahead; `ammo` its kind, null a plain one. */
function fire(h: Hero, id: string, b: Record<string, number>, vy: number, ammo: AmmoId | null, cast: number): void {
  const big = extraBig(), p: WaveProj = { isProj: true, k: 'wave', x: h.x + h.face * 16, y: h.y, z: h.z + MUZZLE.z, vx: h.face * b.speed, vy, face: h.face, life: (b.range * big) / b.speed, h: { mult: b.mult, knock: b.knock, stun: b.stun, stop: 0, depth: b.depth, top: b.top, pierce: ammo === 'pierce' }, hit: new Set(), t: 0, src: W.D.well.boons[id].name, cast, big, look: 'bullet', from: h.x, extra: true, ...(ammo ? { ammo: [ammo] } : { merge: id, boon: id }) };
  W.projs.push(p);
}

/** Each step. */
export function boonGunTick(dt: number): void {
  const h = W.hero;
  if (boonGn.embers.length) {
    const b = B('embers'), name = W.D.well.boons.embers.name;
    for (const q of boonGn.embers) {
      q.left -= dt; q.next -= dt; if (q.next > 1e-9) continue; q.next += b.every;
      for (const m of W.ents) if (foe(m) && m.z < b.top && ((m.x - q.x) / q.r) ** 2 + ((m.y - q.y) / q.ry) ** 2 <= 1) floorBurn(m, name);
    }
    boonGn.embers = boonGn.embers.filter((q) => q.left > 1e-9);
  }
  if (boonGn.cogs.length) {
    const b = B('spareParts');
    for (const c of boonGn.cogs) {
      c.t += dt; if (c.t < b.hop) { c.x += c.dir * b.out * dt; continue; }
      if (!h || h.dead || h.z > b.near || Math.hypot(c.x - h.x, c.y - h.y) > b.near) continue;
      c.t = Infinity; boonGn.cut = game.atime; boonTally('spareParts'); sfx('ratchet'); burst(h.x, h.y, h.z + 22, 8, '#b06e30', 80, 0.35, 2);
      for (const k in h.cds) if (skillSpec(k)?.cat === 'machine') h.cds[k] = Math.max(0, h.cds[k] - b.time);
    }
    boonGn.cogs = boonGn.cogs.filter((c) => c.t < b.life);
  }
  if (h && !h.dead && h.state === 'move' && h.mkey === 'back' && boonOn('partingShot') && branchData()?.core?.ammo) {
    const b = B('partingShot'); if (boonGn.cast !== h.cast) { boonGn.cast = h.cast; boonGn.shot = 0; boonGn.arc = []; }
    while (boonGn.shot < b.n && h.mt >= b.at + boonGn.shot * b.gap - 1e-9) {
      if (!boonGn.shot++) boonTally('partingShot'); // (getting out of the way is not striking: no move number, as 双弹舱's ring)
      fire(h, 'partingShot', b, 0, heroAmmo(), -1); boonGn.arc.push({ x: h.x + h.face * 24, y: h.y - h.z - 25, at: game.atime }); flash(h, 8, [22, 24 - boonGn.shot * 3]); sfx('gun');
    }
  }
}
