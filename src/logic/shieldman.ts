// The 骑士's own moves (BACKLOG 315, SPEC M11 5., docs/CLASS.md 骑士): 普攻's third is the shield's face; 冲锋 pushes whoever small is before the shield along, into a wall they
// are hurt once more; 坠盾 comes straight down (data `plunge`, logic/mage.ts); what strikes him from in front takes a little less. The state machine is logic/hero.ts, which
// asks here; numbers are `moves.knight`. Any other class: nothing. (logic/knight.ts is 灵阵师's rider.)
import { drillFx } from './petFx';
import { game, save, sfx, W } from './state';
import { DOOR_STOP, ROOM, ROOM_EDGE } from './consts';
import { burst, dust } from './fx';
import { go, hitTarget, meleeHits } from './combat';
import { roomX } from './physics';
import { strikable } from './props';
import { fixed } from './monsters';
import { has } from './afflict'; import { verdictFx } from './sinArts';
import { turnTo } from './face';
import { isElite, statusOf } from './status';
import { branchTally } from './stats';
import { wallStop } from './shieldYard';
import { kegBlows, kegDue, kegMove, kegNow, kegThrows, wallOnce } from './shieldSets';
import { heroMoves } from './heroClass';
import { boonMv } from './boonMoves';
import { startMove } from './hero';
import { judgeFx } from './haul'; import { mounted, mountFx } from './mount'; import { mightBlow } from './might'; import { nightOn } from './night';
import type { GameData, MeleeHit, MoveSpec } from './data';
import type { Hero, Mon } from './types';

const STAR = '#fff6d8', STONE = '#8d8796', STONE_LT = '#c4bfca';

/** The 骑士's moves; null for any other class. */
export const shieldman = (): GameData['moves']['knight'] | null => (save.cls === 'knight' ? W.D.moves.knight : null);

/** What a blow from `srcX` is multiplied by: from in front the shield on his arm takes some of it. A blow the raised shield holds off goes by that one's own number. */
export const frontK = (h: Hero, srcX: number): number => { const K = nightOn() || mounted() ? null /* no shield on his arm (BACKLOG 323; on her back, 333) */ : shieldman(); return K && (srcX - h.x) * h.face >= 0 ? K.front : 1; };

/** 冲锋 under way: whose cast, where he was a step ago, whom the shield has pushed, and what has stopped him. */
const S = { h: null as Hero | null, cast: -1, x: 0, on: new Set<Mon>(), stop: null as 'foe' | 'wall' | null, /** steps heard */ boots: 0 };
const mine = (e: Hero): boolean => S.h === e && S.cast === e.cast;
/** He has run up against something: no farther, to the end of the move. */
export const ramStays = (e: Hero): boolean => !!e.move?.ram && mine(e) && !!S.stop;
/** Who is on the shield now (the drawing, the tests). */
export const ramNow = (): { on: number; stop: 'foe' | 'wall' | null } | null => (S.h && S.h.state === 'move' && S.h.move?.ram && mine(S.h) ? { on: [...S.on].filter((m) => !m.dead).length, stop: S.stop } : null);

/** What no shield moves: a boss, a 修炼场 post that is not to be moved, whoever is tied to the floor. */
const stands = (m: Mon): boolean => (m.kind !== 'post' && fixed(m)) || m.km === 0 || has(m, 'bind');
/** He cannot get on the way he faces: the end of the room, or its shut door. */
const atWall = (e: Hero): boolean => (e.face > 0 ? e.x >= ROOM.w - ROOM_EDGE - 1e-6 || (!game.doorOpen && e.x >= DOOR_STOP - 1e-6) : e.x <= ROOM_EDGE + 1e-6);

/**
 * From where he was to where he is, each step of a move with `ram` and once more after he has moved (logic/flow.ts): whoever the shield has met on the way goes before it, an
 * elite half as fast and he with it; one that stands stops him, and so does the wall behind whoever he pushes. The blow comes there and then.
 */
export function ramStep(e: Hero): void {
  const d = e.move, R = d?.ram, lu = d?.lunge; if (!d || !R || !lu || e.state !== 'move') return;
  if (!mine(e)) Object.assign(S, { h: e, cast: e.cast, x: e.x, on: new Set<Mon>(), stop: null, boots: 0 });
  if (kegDue(e, false)) { firstKeg(e); return; } // 黄铜 5 件 (BACKLOG 327)
  if (kegThrows(e, S.on, !!S.stop)) { S.stop ??= 'foe'; e.vx = 0; } /* his heels dug in: he does not slide on after them */ if (S.stop || e.mt > lu[1] || (e.x - S.x) * e.face < 0) { S.x = e.x; return; }
  const f = e.face, x0 = S.x, rank = (m: Mon): number => { let i = 0; for (const q of S.on) { if (q === m) return i; if (!isElite(q)) i++; } return i; }, off = (m: Mon): number => R.at + m.w / 2 + (isElite(m) || stands(m) ? 0 : Math.min(rank(m), R.gap[1]) * R.gap[0]), ahead = (m: Mon): number => (m.x - x0) * f;
  const met = W.ents.filter((m) => !m.dead && !m.remove && m.kind !== 'prop' && m.state !== 'spawn' && strikable(m) && statusOf(m) !== 'inv' && Math.abs(m.y - e.y) <= R.deep && m.z < R.top && (S.on.has(m) || ahead(m) >= 0));
  let go1 = (e.x - x0) * f; const meets = (m: Mon): boolean => ahead(m) - off(m) < go1;
  for (const m of met) if (stands(m) && meets(m)) { go1 = Math.max(0, ahead(m) - off(m)); S.stop = 'foe'; }
  for (const m of S.on) if (!met.includes(m)) S.on.delete(m); // (gone off the shield: the wall is none of theirs)
  const soft = met.filter((m) => !stands(m)), all = go1; for (const m of soft) { const free = Math.max(0, ahead(m) - off(m)); if (isElite(m) && free < all) go1 = Math.min(go1, free + (all - free) * R.elite); } // (several of them: no slower than one)
  const pushed = soft.filter((m) => meets(m) || S.on.has(m)); let wall = false;
  for (const m of pushed) if (meets(m)) { const want = x0 + f * (go1 + off(m)), x = wallStop(m, roomX(want)); if (Math.abs(x - want) > 1e-6) { wall = true; go1 = Math.max(0, (x - x0) * f - off(m)); } }
  e.x = x0 + f * go1;
  for (const m of pushed) {
    S.on.add(m); if (meets(m)) m.x = wallStop(m, roomX(e.x + f * off(m))); if (isElite(m) || statusOf(m) === 'armor') continue;
    if (m.state !== 'air' && m.state !== 'down') { if (m.state !== 'hurt') go(m, 'hurt'); m.stun = Math.max(m.stun, R.hold); m.vx = 0; m.vy = 0; turnTo(m, -f, 'hit'); }
  }
  if (wall || (S.on.size && !S.stop && atWall(e))) S.stop = 'wall';
  S.x = e.x; if (kegDue(e, S.on.size > 0 || S.stop === 'foe')) { firstKeg(e); return; }
  if (S.stop) { e.vx = 0; if (kegNow(e) === null) blow(e, d); else if (S.stop === 'wall' && wallOnce()) ramWall(e); }
}
/** The first of 黄铜 5 件's kegs goes off in place of the blow; the others: kegStarts. */
function firstKeg(e: Hero): void { startMove(e, { ...kegMove(e, 0), keg: (e.move?.hits?.[0].mult ?? 1) / (heroMoves().dash.hits?.[0].mult ?? 1) } as MoveSpec, 'dash', true); }
/** A 冲锋 with a keg has just set out (logic/hero.ts startMove): it goes off. */
export function kegStarts(e: Hero): void { const i = kegNow(e); if (i === null) return; if (boonMv.chainCast === e.cast - 1) boonMv.chainCast = e.cast; /* 连冲's trail goes on */ kegBlows(e, i, (e.move as { keg?: number }).keg ?? 1); }
/** 冲锋's blow, before its time where he was stopped: on all before the shield; into the wall, once more on each he pushed. */
function blow(e: Hero, d: MoveSpec): void { const H = d.hits?.[0]; if (!H || e.hitDone.has(0)) return; e.hitDone.add(0); shieldFx(e, e.mkey, H); meleeHits(e, H, false); ramWall(e); }
/** … the wall's part of it. */
function ramWall(e: Hero): void {
  const R = e.move?.ram; if (!R || S.stop !== 'wall') return; let n = 0;
  for (const m of S.on) if (!m.remove && (m.dead || hitTarget(e, m, R.wall, e.x, e.mkey ?? 'other', e.cast))) { n++; /* (one the blow has killed is thrown into it all the same) */ for (let i = 0; i < 5; i++) W.parts.push({ t: 'spark', x: m.x + e.face * (m.w / 2 + 6), y: m.y, z: m.h * (0.5 + 0.2 * i), vx: -e.face * (50 + 35 * i), vz: 70 + 25 * i, life: 0.55, max: 0.55, size: 4 - (i % 2), col: i % 3 ? STONE : STONE_LT, g: 500 }); }
  if (n) { branchTally.walls++; sfx('ramWall'); }
}

/** What his own blow with a box looks and sounds like as it lands; 直劈 and 反削 have the light of their blade (render/swordTrail.ts). */
export function shieldFx(e: Hero, key: string | null, h: MeleeHit): void {
  const x = e.x + e.face * 24; if (mightBlow(e, h.box[1]) || mountFx(e, key, h)) return; if (nightOn() && key?.startsWith('atk')) { const last = key === 'atk3'; sfx(last ? 'slam' : 'heavy'); dust(e.x + e.face * (last ? 60 : 40), e.y, last ? 10 : 3); return; } // (the blade's light is its swing's)
  if (e.move?.one && key?.startsWith('atk')) { drillFx(e, h); if (h.heavy) sfx('rushEnd'); else sfx('drill', { step: (key === 'atk2' ? 5 : 0) + (e.move.hits ?? []).findIndex((q) => q.t === h.t) }); return; } // (BACKLOG 325)
  if (key === 'atk1' || key === 'atk2') sfx('hew', { step: key === 'atk1' ? 0 : 1 });
  else if (key === 'atk3') { for (let i = 0; i < 9; i++) { const q = (i - 4) / 4; W.parts.push({ t: 'spark', x: x + e.face * (6 - 8 * q * q), y: e.y, z: e.z + 23 + q * 13, vx: e.face * (150 - 90 * q * q), vz: q * 60, life: 0.16, max: 0.16, size: 4 - Math.round(Math.abs(q) * 2), col: STAR, g: 0 }); } /* a flat white puff, broken as it meets */ dust(e.x - e.face * 8, e.y, 4); sfx('shieldBlow'); }
  else if (key === 'bash') { for (let i = 0; i < 9; i++) W.parts.push({ t: 'spark', x: x + e.face * (4 - i * 0.6), y: e.y, z: e.z + 8 + i * 5, vx: e.face * 20, vz: 120 + i * 14, life: 0.12 + i * 0.012, max: 0.24, size: i > 5 ? 3 : 2, col: STAR, g: 0 }); dust(x, e.y, 5); sfx('bashUp'); } // the rim's short light, upward
  else if (key === 'swath') { const n = e.move?.hits?.findIndex((q) => q.t === h.t) ?? 0; for (let i = -2; i <= 2; i++) dust(e.x + i * (14 + 4 * n), e.y + 2, 1); sfx('swath', { step: n }); } // (its light: render/held.ts)
  else if (key === 'dragonRush' && e.move?.ram) { burst(x, e.y, 22, 10, STAR, 140, 0.2, 2); burst(x, e.y, 24, 14, '#ff8a2a', 150, 0.35, 3); dust(x, e.y, 7); sfx('shieldBlow'); sfx('breath'); } // 龙盾击 (BACKLOG 324)
  else if (key === 'sunder' || key === 'chains' || key === 'dragonRush') judgeFx(e, key); // BACKLOG 319
  else if (key === 'verdict') verdictFx(e); // 331
  else if (key === 'dash') { burst(x, e.y, 22, 8, STAR, 130, 0.2, 2); dust(x, e.y, 6); sfx('shieldBlow'); }
}
/** 冲锋's boots, each step of it: dust before the shield and under his feet. */
export function ramFx(e: Hero, t: number): void {
  const lu = e.move?.lunge; if (!e.move?.ram || !lu || t > lu[1] || !mine(e) || S.stop || t < S.boots * 0.07) return; const n = S.boots++;
  dust(e.x + e.face * 22, e.y, 2); dust(e.x - e.face * 6, e.y - 2, 3); dust(e.x - e.face * 14, e.y + 3, 2); sfx('boots', { step: n });
}
