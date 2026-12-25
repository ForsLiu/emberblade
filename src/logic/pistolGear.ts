// 双枪客's own gear (BACKLOG 223, SPEC M8 枪手的套装和史诗, docs/CLASS.md 双枪客 专属装备):
// - 荒野: 2 件 换弹 has no cooldown (logic/sets.ts skillCd); 3 件 a 换弹 fires one bullet of the new kind at the nearest enemy, its effect a size
//   bigger, `volley.every` s apart at the soonest; 5 件 the panel opens in the middle of 枪舞, and each kind put in there turns him `spin.more` s longer, once a kind.
// - 赌徒: 2 件 the first shot out of an 弹巢 filled up is a sure crit; 3 件 致命一枪 aimed full fells somebody: ready again.
// - 六响: every `n`th bullet of his own hand is a big one, through everybody and out of the picture. One out of the 弹巢 is the big one; a blow of
//   a skill that is many bullets at once, a ball of 散弹 or 致命一枪 keeps its own, the big one goes along.
// - 回头客: a bullet that flew (no blow with a box) turns round where it ended and flies back to his hand, × `mult`, each on the way once more. It
//   burns, glues and pierces as it did; it goes off and hops no more, and never turns again.
// 荒野's bullet, the sixth and the one coming back are 跟出来的伤害 of one kind of bullet, counted under the set's or the gun's name (logic/ammo.ts
// strikeWith); what they do sets off none of this again. Numbers: data/sets.json, data/epics.json.
import { game, W, sfx } from './state';
import { ROOM, VW } from './consts';
import { clamp } from './util';
import { dust, shake } from './fx';
import { epicName, setBonus } from './sets';
import { recordSetFx } from './stats';
import { extraBig } from './extraHit';
import { ammoCol, heroAmmo } from './ammo';
import { foe } from './machines';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { sinceSwap, swapOpen } from './swap';
import { BARREL, MUZZLE } from './gunner';
import { AMMO, type AmmoId, type ComeBack, type SixShot, type WaveSpec } from './data';
import type { Hero, Mon, WaveProj } from './types';

interface Wild { volley?: { every: number; reach: number; mult: number; speed: number; depth: number; top: number; knock: number; stun: number }; spin?: { more: number; bot: { gap: number } } }
const wild = (): Wild => setBonus('frontier'), luck = (): { ace?: true; encore?: true } => setBonus('gambler');
const six = (): SixShot | null => (epicName('sixShot') ? (W.D.epics.sixShot as SixShot) : null);
const home = (): ComeBack | null => (epicName('comeBack') ? (W.D.epics.comeBack as ComeBack) : null);

/** `ace`: the 弹巢 was filled and nothing fired out of it since; `at`: 荒野's last bullet; `n`: bullets since the last sixth; `full`: the last 致命一枪 aimed full; `dance`, `kinds`: a 枪舞 and what was put in during it. */
const S = { ace: false, at: -Infinity, n: 0, full: -1, dance: -1, kinds: new Set<AmmoId>() };
export function resetPistolGear(): void { Object.assign(S, { ace: false, at: -Infinity, n: 0, full: -1, dance: -1, kinds: new Set() }); }

/** The 弹巢 is full (logic/gunner.ts, any way it was filled). */
export function loadAce(): void { S.ace = true; }
/** 赌徒 2 件: the next shot out of the 弹巢 is the star-gold one (the HUD). */
export const aceIn = (): boolean => S.ace && !!luck().ace;
/** A shot leaves the 弹巢: true if it is that one. */
export function aceOut(): boolean { const on = aceIn(); S.ace = false; if (on) recordSetFx('gambler', 2); return on; }

/** 致命一枪 number `cast` was aimed full. */
export function aimedFull(cast: number): void { S.full = cast; }
/** A hit of move `key`, number `cast`, felled `m` (logic/combat.ts): 赌徒 3 件. */
export function encore(m: Mon, key: string, cast: number | undefined): void {
  const h = W.hero; if (key !== 'deadeye' || cast !== S.full || !h || h.dead || !luck().encore) return;
  h.cds.deadeye = 0; recordSetFx('gambler', 3); sfx('ting');
  W.parts.push({ t: 'chip', x: m.x + h.face * 22, y: m.y + 1, z: m.z + m.h + 6, face: h.face, size: 6, vx: h.face * 45, vz: 190, g: 420, life: 1, max: 1, col: '#c8455a' });
}

/** 换弹 put `id` in (logic/swap.ts). */
export function wildSwap(h: Hero, id: AmmoId): void { wildShot(h, id); spinOn(h, id); }
function wildShot(h: Hero, id: AmmoId): void {
  const V = wild().volley; if (!V || game.atime - S.at < V.every - 1e-9) return;
  const far = (m: Mon): number => Math.hypot(m.x - h.x, m.y - h.y), m = W.ents.filter((e) => foe(e) && far(e) - e.w / 2 <= V.reach * extraBig()).sort((a, b) => far(a) - far(b))[0]; if (!m) return;
  S.at = game.atime; const d = far(m), ux = d > 1 ? (m.x - h.x) / d : h.face, uy = d > 1 ? (m.y - h.y) / d : 0, face = ux < 0 ? -1 : 1, col = ammoCol(id)!;
  Object.assign(fire(h, { t: 0, speed: V.speed, range: V.reach * extraBig() + 20, depth: V.depth, top: V.top, mult: V.mult, knock: V.knock, stun: V.stun, stop: 0, pierce: id === 'pierce' }, W.D.sets.frontier.name, 'snipe', id, ux, uy), { full: true, cast: -1 }); // (putting a kind in is not striking: a boss that stops to talk does not mind)
  W.parts.push({ t: 'muzzle', x: h.x + face * BARREL.level[0], y: h.y, z: h.z + BARREL.level[1], face, vx: 0, vz: 0, life: 0.08, max: 0.08, size: 13, col }); sfx('gunHeavy');
}
/** A bullet of kind `id` off along (`ux`, `uy`), counted as `name`'s. */
function fire(h: Hero, s: WaveSpec, name: string, look: 'snipe' | 'six', id: AmmoId, ux: number, uy = 0): WaveProj {
  const p: WaveProj = { isProj: true, k: 'wave', x: h.x + ux * 14, y: h.y, z: (look === 'six' ? Math.min(h.z, 12) : h.z) + MUZZLE.z /* off 滞空射击 too the big one goes at those on the floor */, vx: ux * s.speed, vy: uy * s.speed, face: ux < 0 ? -1 : 1, life: s.range / s.speed, h: s, hit: new Set(), t: 0, src: name, cast: h.cast, big: extraBig(), look, from: h.x, extra: true, ammo: [id] };
  W.projs.push(p); return p;
}

/** 荒野 5 件: he is in the middle of a 枪舞 the panel may open in. */
export const danceSwaps = (h: Hero): boolean => h.state === 'move' && h.mkey === 'gunDance' && !!h.move?.multi && !h.hitDone.has(0) && !!wild().spin;
function spinOn(h: Hero, id: AmmoId): void {
  if (!danceSwaps(h)) return; if (S.dance !== h.cast) { S.dance = h.cast; S.kinds = new Set(); }
  if (S.kinds.has(id)) return; S.kinds.add(id); const d = h.move!, more = wild().spin!.more;
  h.move = { ...d, dur: d.dur + more, cancel: d.cancel + more, multi: { ...d.multi!, to: d.multi!.to + more }, hits: d.hits!.map((q) => ({ ...q, t: q.t + more })) }; recordSetFx('frontier', 5);
}
/** The bots: the kind to put in next in this 枪舞, one he has not had in it; null: none now. */
export function dancePick(h: Hero): AmmoId | null {
  if (!danceSwaps(h) || (h.cds.ammo ?? 0) > 0 || !knows('ammo') || !inBar('ammo') || swapOpen() || sinceSwap() < wild().spin!.bot.gap) return null;
  const had = S.dance === h.cast ? S.kinds : null, i = AMMO.indexOf(heroAmmo()!); return AMMO.map((_, j) => AMMO[(i + 1 + j) % AMMO.length]).find((a) => a !== heroAmmo() && !had?.has(a)) ?? null;
}

/** How many bullets until the big one, it too (the gun's drum); its `n` right after one. */
export const sixthIn = (): number => { const X = six(); return X ? X.n - S.n : W.D.epics.sixShot.n as number; };
/** One more bullet of the hero's own hand: true, it is the sixth. */
export function sixthNow(): boolean { const X = six(); if (!X || ++S.n < X.n) return false; S.n = 0; return true; }
/** The big one: `k` the bullet's own factor (the first after a 换弹), `crit` a sure one (赌徒's). */
export function sixthOut(h: Hero, k = 1, crit = false): void {
  const X = six(), id = heroAmmo(); if (!X || !id) return;
  const edge = h.face > 0 ? game.camX + VW - h.x : h.x - game.camX;
  fire(h, { t: 0, speed: X.speed, range: Math.max(0, edge) + 24, depth: X.depth, top: X.top, mult: X.mult * k, knock: X.knock, stun: X.stun, stop: 0, pierce: true, ...(crit ? { crit: true as const } : {}) }, epicName('sixShot')!, 'six', id, h.face);
  W.parts.push({ t: 'muzzle', x: h.x + h.face * BARREL.level[0], y: h.y, z: h.z + BARREL.level[1], face: h.face, vx: 0, vz: 0, life: 0.09, max: 0.09, size: 17, col: '#ffd36b' }); dust(h.x, h.y, 4); shake(2); sfx('gunHeavy');
}

/** Bullet `p` has come to its end, in `on` or in the air (logic/projectiles.ts): with 回头客 it turns there, and whoever it stopped in takes it first. */
export function turnHome(p: WaveProj, on?: Mon): void {
  const C = home(); if (!C || p.extra || p.back || !p.ammo || (p.look !== 'bullet' && p.look !== 'slug' && p.look !== 'snipe')) return;
  W.projs.push({ isProj: true, k: 'wave', x: clamp(on ? on.x : p.x, 4, ROOM.w - 4), y: p.y, z: p.z, vx: 0, vy: 0, face: -p.face, life: C.life, h: { mult: (p.h.mult ?? 1) * C.mult, knock: C.knock, stun: C.stun, stop: 0, depth: p.h.depth, top: p.h.top, pierce: true }, hit: new Set(), t: 0, src: epicName('comeBack')!, cast: p.cast, big: p.big, look: 'home', extra: true, ammo: p.ammo.slice(0, 1).filter((a) => a !== 'burst' && a !== 'bounce') });
}
/** One step of a bullet on its way back, before it flies: it turns on the spot, then makes for his hand wherever he is by now. False: it strikes nobody this step. */
export function homeStep(p: WaveProj): boolean {
  const C = home(), h = W.hero; if (!C || !h || h.dead) { p.dead = true; return false; }
  if (p.t < C.turn) return false; const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy); if (d <= 14) { p.vx = 0; p.vy = 0; p.dead = true; return true; } /* in his hand: whoever is right there still takes it */
  p.vx = (dx / d) * C.speed; p.vy = (dy / d) * C.speed; if (Math.abs(dx) > 2) p.face = Math.sign(dx); return true;
}
