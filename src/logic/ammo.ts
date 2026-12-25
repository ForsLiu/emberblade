// 双枪客's 五种子弹 (BACKLOG 209, SPEC M8 8. and 三派的核心数, docs/CLASS.md 双枪客): the kind loaded, and what a bullet of it does to
// whom it strikes. Every 枪术 that takes his passives fires it, as a flying bullet (logic/projectiles.ts) or as a blow with a
// box (`gun`, logic/combat.ts meleeHits): both ask here, a "volley" being one bullet or one blow of the box. 换弹's panel is
// logic/swap.ts. Numbers: data/branches.json `pistol.core`. Any other branch: none of it, ordinary bullets.
import { game, W, sfx } from './state';
import { fxRandom } from './rng';
import { inert } from './consts';
import { strikable } from './props';
import { afflict, delFx, has, hotBurn, slowLayers, tierOf } from './afflict';
import { blast } from './blast';
import { hitTarget } from './combat';
import { bigOf } from './pace';
import { branchData, skillSpec, takesPassives } from './branch';
import { branchTally } from './stats';
import { statusOf } from './status';
import { chamberNow, chamberSwap } from './chamber';
import { isExtra } from './sets';
import { extraHit } from './extraHit';
import { boonByName } from './boons';
import { boonHit } from './boonHits';
import { AMMO, type AmmoCore, type AmmoId, type HitSpec, type TwinCore } from './data';
import type { Actor, Mon, WaveProj } from './types';

/** `now`: the kind loaded; `prev`: the one before it (null: none yet); `first`: the first bullet since 换弹 is still in; `out`: a bullet's own blow is being dealt (双枪's "near" bonus asks). */
const S = { now: 'fire' as AmmoId, prev: null as AmmoId | null, first: false, out: false };
/** When each enemy last took a 黏胶弹's layer and a 穿甲弹's share (game time). */
let glued = new WeakMap<Actor, number>(), pierced = new WeakMap<Actor, number>();
/** Those that cannot be held fast, slowed as far as it goes (双弹舱's burning glue, BACKLOG 220). */
let topped = new WeakSet<Actor>();

const core = (): AmmoCore | undefined => branchData()?.core?.ammo;
export const twinCore = (): TwinCore | undefined => branchData()?.core?.twin;
/** Kind `id`'s data, whoever holds it. */
export const ammoSpec = (id: AmmoId): AmmoCore[AmmoId] | undefined => W.D.branches.pistol.core?.ammo?.[id];
/** The kind loaded; null for any other branch. */
export const heroAmmo = (): AmmoId | null => (core() ? S.now : null);
/**
 * The kinds a bullet is now, the one loaded first: that one; in 双弹舱 (BACKLOG 220) the one before it too (nothing changed yet: the next on the panel). None for
 * any other branch.
 */
export function kindsNow(): readonly AmmoId[] {
  const a = heroAmmo(); if (!a) return []; if (!chamberNow()) return [a];
  return [a, S.prev && S.prev !== a ? S.prev : AMMO[(AMMO.indexOf(a) + 1) % AMMO.length]];
}
/** Its colour, for the fire and the flight of a bullet of kind `a`; null: a plain one's. */
export const ammoCol = (a: AmmoId | null | undefined): string | null => (a ? ammoSpec(a)?.col ?? null : null);

/** A new run, 一键复位, another branch: 燃烧弹 again. */
export function resetAmmo(): void { Object.assign(S, { now: W.D.branches.pistol.core?.ammo?.start ?? 'fire', prev: null, first: false, out: false }); glued = new WeakMap(); pierced = new WeakMap(); topped = new WeakSet(); }
/** Kind `id` goes in; the first bullet of it strikes harder (logic/swap.ts, the 弹巢 filled by logic/gunner.ts). */
export function loadAmmo(id: AmmoId): void { S.prev = S.now; S.now = id; chamberSwap(); S.first = true; branchTally.ammoSwaps++; }
/** Sets the kind and nothing else (the tests, the debug interface). */
export function setAmmo(id: AmmoId): void { S.now = id; }
/** Each step: how long each kind was in. */
export function ammoTick(dt: number): void { const a = heroAmmo(); if (a) branchTally.ammoT[a] += dt; }

/** What move `key` fires now: the kinds and the first one's factor, which is used up; null: a plain bullet. */
export function takeRound(key: string | null | undefined): { ammo: readonly AmmoId[]; k: number } | null {
  if (!heroAmmo() || !takesPassives(key)) return null;
  const k = S.first ? skillSpec('ammo')?.panel?.first ?? 1 : 1; S.first = false; return { ammo: kindsNow(), k };
}
/** A box blow `h` of move `key` that is bullets: every `gun` one but the 枪托. */
export const isShot = (h: { gun?: true }, key: string | null | undefined): boolean => !!h.gun && key !== 'atk3';

/** 双枪's "deal more" on `t`: only for a bullet, only near. */
export function nearUp(t: Mon | null): number { const C = twinCore(); return t && S.out && C && isNear(t, C.near) ? C.up : 0; }
const isNear = (t: Mon, px: number): boolean => { const h = W.hero; return !!h && Math.abs(t.x - h.x) - t.w / 2 <= px; };
/** What the hero took off `t`, any way: the part from close by is counted (stats().branch.nearDmg). */
export function noteNear(t: Actor, hp: number): void { const C = twinCore(); if (C && t.kind !== 'hero' && isNear(t as Mon, C.near)) branchTally.nearDmg += hp; }

/** One bullet's blow on `t` with spec `h`, as the kinds `l` strike, all of them at once (none: a plain one): 燃烧弹 burns, 穿甲弹 takes its share, 黏胶弹 adds a layer. `full`: 致命一枪 aimed full (BACKLOG 216), each a size bigger. */
export function strikeWith(l: readonly AmmoId[], t: Mon, h: HitSpec, srcX: number, src: string | undefined, cast: number | undefined, full = false): boolean {
  const C = core(), hero = W.hero!, fire = l.includes('fire'), hit = (s: HitSpec): boolean => (src && isExtra(src) ? followHit(t, s, srcX, src, cast) : hitTarget(hero, t, s, srcX, src, cast)); if (!l.length || !C) return hit(h); // (跟出来的: 双枪客's own gear, BACKLOG 223)
  const pct = l.includes('pierce') && (full || game.atime - (pierced.get(t) ?? -Infinity) >= C.pierce.every - 1e-6);
  const got = dealt(() => hit({ ...h, ...(fire ? { status: 'burn' as const } : {}), ...(pct ? { pct: full ? C.pierce.aim.pct : C.pierce.pct } : {}) }));
  if (!got) return false;
  if (pct) pierced.set(t, game.atime);
  if (fire && full) hotBurn(t, C.fire.aim.tick);
  if (l.includes('glue')) (full ? glueFast : glue)(t, src ?? hero.mkey ?? 'other', C.glue);
  return true;
}
/** A 跟出来的 bullet's blow: a set's, a 史诗's, or a 残光's (回马枪, BACKLOG 224). */
function followHit(t: Mon, s: HitSpec, srcX: number, src: string, cast?: number): boolean { const id = boonByName(src); return id ? boonHit(id, t, s, srcX, cast) : extraHit(t, s, srcX, src, cast); }
function dealt(f: () => boolean): boolean { const was = S.out; S.out = true; try { return f(); } finally { S.out = was; } }
/** One more layer of slow, `every` s apart at the soonest; the last one holds it fast and clears them. One that cannot be held (a boss, an elite in its 霸体, anyone in the air) stays slowed: its oldest layer makes room. Held, it takes no more until it is loose. */
function glue(t: Mon, src: string, G: AmmoCore['glue']): void {
  if (t.dead || has(t, 'bind') || game.atime - (glued.get(t) ?? -Infinity) < G.every - 1e-6) return;
  glued.set(t, game.atime);
  if (slowLayers(t) + 1 >= G.full) {
    if (afflict(t, 'bind', src)) { delete t.fx!.slow; pool(t); return; }
    t.fx!.slow!.layers!.sort((x, y) => x - y).shift(); topped.add(t);
  }
  afflict(t, 'slow', src);
}

/** 致命一枪 aimed full: held at once; one that cannot be is as slow as it gets. */
function glueFast(t: Mon, src: string, G: AmmoCore['glue']): void {
  if (t.dead || has(t, 'bind')) return; glued.set(t, game.atime);
  if (afflict(t, 'bind', src)) { delete t.fx!.slow; pool(t); return; }
  if (t.fx?.slow) delete t.fx.slow; // every layer a new one
  while (slowLayers(t) + 1 < G.full && afflict(t, 'slow', src)) { /* a layer more */ } topped.add(t);
}
/** The glue has all of `t` it can have: held fast, or slowed as far as it goes. */
export const stuck = (t: Mon): boolean => has(t, 'bind') || (topped.has(t) && noHold(t) && slowLayers(t) + 1 >= (core()?.glue.full ?? Infinity));
/** It cannot be held fast as it is now (logic/afflict.ts): a boss, one in the air, an elite in its 霸体. One that came down since is glued as any other. */
const noHold = (t: Mon): boolean => tierOf(t) === 'boss' || t.z > 0 || t.state === 'air' || (tierOf(t) === 'elite' && statusOf(t) === 'armor');
/** All the glue off `t`: burnt up (logic/chamber.ts). */
export function unglue(t: Mon): void { delFx(t, 'slow'); delFx(t, 'bind'); topped.delete(t); }

/** After the volley: `struck` are the enemies it landed on. Round the nearest of them a 爆裂弹 goes off, on the others there; a 跳弹 goes on from it to one it has not struck. `mult`: the bullet's own; `full`: 致命一枪 aimed full, a wide blast, a 跳弹 on from one to the next, a sure crit each. Of two kinds (双弹舱, BACKLOG 220), whomever the one brings in takes the other too: a ring all on fire, a blast at every hop. */
export function volleyOver(l: readonly AmmoId[], struck: Mon[], mult: number, src: string, cast: number, full = false): void {
  const C = core(), h = W.hero; if (!C || !h || !struck.length) return;
  const m = struck.reduce((p, q) => (Math.abs(q.x - h.x) < Math.abs(p.x - h.x) ? q : p));
  const rest = l.filter((a) => a !== 'burst' && a !== 'bounce'), pop = (at: Mon): void => { dealt(() => blast({ x: at.x, y: at.y }, full ? { ...C.burst.blast, ...C.burst.aim } : C.burst.blast, { big: bigOf(h), src, cast, skip: at, own: false, ...(rest.length || isExtra(src) ? { by: (t, s, x) => strikeWith(rest, t, s, x, src, cast, full) } : {}) })); popFx(at, full ? C.burst.aim.r : 0); };
  if (l.includes('burst')) pop(m);
  if (l.includes('bounce')) {
    const B = C.bounce, hit = new Set(struck); let from = m;
    for (let i = 0; i < (full ? B.aim.n : 1); i++) {
      const d = (e: Mon): number => Math.hypot(e.x - from.x, e.y - from.y), at = from;
      const to = W.ents.filter((e) => e !== at && !hit.has(e) && !e.dead && !e.remove && e.state !== 'spawn' && !inert(e.kind) && strikable(e) && statusOf(e) !== 'inv' && d(e) <= B.reach).sort((p, q) => d(p) - d(q))[0];
      if (!to) return;
      hit.add(to); dealt(() => strikeWith(rest, to, { mult: mult * B.mult, knock: B.knock, stun: B.stun, stop: 0, ...(full && !isExtra(src) ? { crit: true as const } : {}) }, at.x, src, cast, full)); hopFx(at, to); if (l.includes('burst')) pop(to); from = to;
    }
  }
}

/**
 * 穿甲弹 and 跳弹 in one (BACKLOG 220): through the whole row it flies, then back: at the end of its flight bullet `p`, if it struck anyone, turns round, each
 * takes it once more at the 跳弹's share. Once. True: it did.
 */
export function turnBack(p: WaveProj): boolean {
  const C = core(); if (!C || p.back || !p.hit.size || !comesBack(p.ammo)) return false;
  Object.assign(p, { back: true, vx: -p.vx, face: -p.face, life: p.t * 2, h: { ...p.h, mult: (p.h.mult ?? 1) * C.bounce.mult, stop: 0 }, ...(p.vy ? { vy: -p.vy } : {}) }); p.hit = new Set(); sfx('ting'); return true;
}
export const comesBack = (l: readonly AmmoId[] | undefined): boolean => !!l && l.includes('pierce') && l.includes('bounce');

/** Only looks are random here. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
const mid = (e: Mon): number => e.z + e.h * 0.55;
/** 爆裂弹: a ball of scarf red some 30 px across, bits flying out. */
function popFx(m: Mon, wide = 0): void {
  const col = ammoSpec('burst')!.col, z = mid(m); sfx('pop');
  if (wide) { // 致命一枪 aimed full (BACKLOG 216): a ring out over the floor to where it reaches, fire up all round
    W.parts.push({ t: 'ringfx', x: m.x, y: m.y, z: 0, r: 12, vr: (wide - 12) / 0.2, life: 0.2, max: 0.2, col });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; W.parts.push({ t: 'spark', x: m.x + Math.cos(a) * 10, y: m.y + Math.sin(a) * 5, z: 6, vx: Math.cos(a) * wide * 4, vy: Math.sin(a) * wide * 2, vz: rnd(20, 90), life: 0.24, max: 0.24, size: i % 3 ? 3 : 5, col: i % 2 ? col : '#ffb347' }); }
    sfx('boom');
  }
  W.parts.push({ t: 'ringfx', x: m.x, y: m.y, z, r: 5, vr: 80, life: 0.14, max: 0.14, col });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; W.parts.push({ t: 'spark', x: m.x + Math.cos(a) * 5, y: m.y, z: z + Math.sin(a) * 5, vx: Math.cos(a) * 130, vz: Math.sin(a) * 130, life: 0.16, max: 0.16, size: i % 2 ? 2 : 4, col: i % 3 ? col : '#ffb347' }); }
}
/** 跳弹: a thin brass line from the one struck to the next, a spark at the corner. */
function hopFx(m: Mon, to: Mon): void {
  const col = ammoSpec('bounce')!.col, z0 = mid(m), z1 = mid(to), n = Math.max(3, Math.round(Math.hypot(to.x - m.x, to.y - m.y) / 5)); sfx('ting');
  for (let i = 0; i <= n; i++) { const u = i / n; W.parts.push({ t: 'spark', x: m.x + (to.x - m.x) * u, y: m.y + (to.y - m.y) * u, z: z0 + (z1 - z0) * u, vx: 0, vz: 0, life: 0.07 + 0.09 * u, max: 0.16, size: i % 3 ? 1 : 2, col, g: 0 }); }
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'spark', x: m.x, y: m.y, z: z0, vx: rnd(-90, 90), vz: rnd(20, 110), life: 0.2, max: 0.2, size: 2, col: '#fff6d8', g: 300 });
}
/** Held fast: the glue spreads at its feet, threads pulled up from it. */
function pool(m: Mon): void {
  const col = ammoSpec('glue')!.col; W.parts.push({ t: 'ringfx', x: m.x, y: m.y, z: 0, r: 4, vr: 60, life: 0.3, max: 0.3, col });
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'spark', x: m.x + rnd(-m.w / 2, m.w / 2), y: m.y, z: rnd(0, 4), vx: 0, vz: rnd(30, 90), life: 0.35, max: 0.35, size: 2, col, g: 200 });
}
/** 换弹: the old shells drop out in their own colour, a ring of the new one closes round the guns. */
export function swapFx(from: AmmoId): void {
  const h = W.hero; if (!h) return; const old = ammoCol(from)!, col = ammoCol(S.now)!;
  for (let i = 0; i < 10; i++) W.parts.push({ t: 'shell', face: h.face, x: h.x + (i % 2 ? 14 : -10) * h.face + rnd(-3, 3), y: h.y, z: h.z + 22, vx: rnd(-50, 50), vz: rnd(10, 70), life: 0.75, max: 0.75, size: 4, col: old, g: 420 });
  W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: h.z + 22, r: 22, vr: -90, life: 0.2, max: 0.2, col });
}
/** The name of the kind loaded (the HUD), of both in 双弹舱; empty for any other branch. */
export const ammoName = (): string => kindsNow().map((a) => ammoSpec(a)?.name ?? '').join('+');
