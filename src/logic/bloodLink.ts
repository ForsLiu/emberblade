// 鲜血链接 (BACKLOG 94, SPEC M3.6 10.): a 血刃 skill (修炼场 only in M3.6). At `link.t` s it ties a blood line to the nearest
// enemy in front (bosses too) for `link.time` s; casting again ties a new one and starts the time over. While tied,
// `link.share` of the HP the hero loses — monster hits (combat.hitTarget), HP paid for skills and 暴走's drain (ways.payCost)
// — goes onto the tied enemy as 转嫁 (a fixed number: no defense, no crit, no "deal more"; counted under 鲜血链接) and the
// hero loses that much less. It snaps when the enemy falls or the time runs out. Every number comes from data/skills.json `link`.
// 狼牙 (BACKLOG 135, data/sets.json `wolfFang`): 2 件 sips from every tied enemy each second; 3 件 ties the nearest 3 at
// once, the share split between the lines still tied (only one tied: a bigger share, not added to 血星's).
import { fxRandom } from './rng';
import { inert } from './consts';
import { game, W, sfx } from './state';
import { skillSpec } from './branch';
import { rangeK } from './pace';
import { statusOf } from './status';
import { transfer } from './ways';
import { branchTally, recordGear, recordSetFx } from './stats';
import { starNow, starStore } from './bloodStar';
import { recordReact } from './awake';
import { setBonus } from './sets';
import { healHero } from './blood';
import { boonDebt } from './boonBranch';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

const BLOOD = '#b3202a';
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** The ties now: the enemies (one, or up to 狼牙 3 件's `links`), seconds left, the skill; `cast` the hero move whose link has gone off; `sip` s since 狼牙 2 件's last sip. */
const L = { es: [] as Mon[], left: 0, k: '' as SkillKey, cast: -1, sip: 0 };
/** A line that just snapped (render/blood.ts lets its two halves fall): where its ends were and when (game time). */
const snap = { at: -Infinity, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
/** Blood-red motes running along a line from the hero to the enemy (game time each one set off; `back`: 狼牙's sip, enemy to hero). */
const motes: { at: number; e: Mon; back: boolean }[] = [];
/** 血债 (BACKLOG 154): what each line has moved onto its enemy since it was tied. */
const debt = new Map<Mon, number>();

/** A new run, the 修炼场's 一键复位, a branch change: nothing tied. */
export function resetLink(): void { Object.assign(L, { es: [], left: 0, k: '', cast: -1, sip: 0 }); snap.at = -Infinity; motes.length = 0; debt.clear(); }

/** 狼牙's bonus now (BACKLOG 135): 2 件 `sip`, 3 件 `links` and `solo`. */
const fang = (): { sip?: { every: number; pct: number }; links?: number; solo?: number } => setBonus('wolfFang');
/**
 * The share of a loss the link moves now, all lines together: `link.share`, 血星's `linkShare` in its state (BACKLOG 114);
 * with 狼牙 3 件 and only `n` = 1 tied, its `solo` share — the bigger of it and 血星's, never the two added (BACKLOG 135).
 * The skill info reads it too.
 */
export function shareNow(p: { share: number }, n = 1): number {
  const base = starNow()?.linkShare ?? p.share, solo = fang().solo;
  return n === 1 && solo !== undefined ? Math.max(base, solo) : base;
}

/** How many one cast ties: 1, or 狼牙 3 件's `links` (the skill info's share reads it). */
export const linksOf = (): number => fang().links ?? 1;
/** Whether tied enemy `e` is still there: not fallen, not taken out of the room (the 修炼场's 全部清掉, a level change). */
const there = (e: Mon): boolean => !e.dead && e.hp > 0 && !e.remove && W.ents.includes(e);
/** The enemies tied now, oldest line first ([] when none). */
export const linkedAll = (): Mon[] => (L.left > 0 ? L.es.filter(there) : []);
/** The enemy tied now (the first line's; null when none). */
export const linked = (): Mon | null => linkedAll()[0] ?? null;
/** The tie for state() and the HUD: the (first) enemy, every one tied and seconds left. */
export const linkNow = (): { e: Mon; all: Mon[]; left: number } | null => { const all = linkedAll(); return all.length ? { e: all[0], all, left: L.left } : null; };
/** For render/blood.ts: the line that last snapped and the motes on the lines now (their age in s, the enemy's line, which way). */
export const linkSnap = (): typeof snap & { age: number } => ({ ...snap, age: game.atime - snap.at });
export const linkMotes = (): { age: number; e: Mon; back: boolean }[] => motes.map((m) => ({ age: game.atime - m.at, e: m.e, back: m.back }));
/** Seconds a mote takes from the hero's chest to the enemy's. */
export const MOTE_T = 0.35;

/** Cuts enemy `e`'s line (it fell, the time ran out, a new cast ties others): it breaks in the middle and falls. */
function breakOne(e: Mon, h: Hero | null = W.hero): void {
  if (!L.es.includes(e)) return;
  L.es = L.es.filter((x) => x !== e);
  const owed = debt.get(e) ?? 0; debt.delete(e);
  for (let i = motes.length - 1; i >= 0; i--) if (motes[i].e === e) motes.splice(i, 1);
  if (h) Object.assign(snap, { at: game.atime, x0: h.x, y0: h.y, z0: h.z + 24, x1: e.x, y1: e.y, z1: e.z + e.h * 0.55 });
  boonDebt(e, owed); // 血债 (BACKLOG 154): what this line moved, again on it and round it
}
/** Cuts every line. */
function breakAll(h: Hero | null = W.hero): void { for (const e of [...L.es]) breakOne(e, h); L.left = 0; L.sip = 0; }

/** Enemies the link can reach: from 0 to `range` px in front, `depth` px of the row (both × skill range); living, not a prop or an invincible one. */
function inReach(h: Hero, p: NonNullable<SkillSpec['link']>, big: number): Mon[] {
  return W.ents.filter((m) => !m.dead && !inert(m.kind) && m.state !== 'spawn' && statusOf(m) !== 'inv'
    && (m.x - h.x) * h.face >= 0 && (m.x - h.x) * h.face <= p.range * big && Math.abs(m.y - h.y) <= p.depth * big);
}

/**
 * Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `link.t` the nearest one in reach is tied — the nearest
 * `links` with 狼牙 3 件 (nobody in reach: nothing). Lines to enemies not tied again snap.
 */
export function linkMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, p = s?.link; if (!s || !p || !k || L.cast === h.cast || t < p.t) return;
  L.cast = h.cast;
  const near = inReach(h, p, rangeK(k)).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).slice(0, fang().links ?? 1); if (!near.length) return;
  for (const e of [...L.es]) if (!near.includes(e)) breakOne(e, h);
  if (!L.es.length) L.sip = 0;
  for (const m of near) if (!L.es.includes(m)) debt.set(m, 0); // a new line counts from 0; one tied again goes on
  L.es = near; L.left = p.time; L.k = k; motes.length = 0;
  sfx('hit');
  for (const m of near) tieFx(m);
  if (fang().links) recordSetFx('wolfFang', 3);
}
/** A few blood-red drops where a line ties on. */
function tieFx(near: Mon): void {
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'ember', x: near.x + rnd(-4, 4), y: near.y, z: near.z + near.h * 0.55 + rnd(-4, 4), vx: rnd(-10, 10), vz: rnd(10, 30), life: 0.35, max: 0.35, size: 2, col: BLOOD });
}

/**
 * Each frame: the time runs down; a line snaps when its enemy has fallen, all of them when the time is out. 狼牙 2 件: every
 * `sip.every` s, each tied enemy loses `sip.pct` of the hero's max HP (转嫁 under 狼牙, 跟出来的) and the hero gets as much
 * back (not a hit's heal: 饮血者 does not count it).
 */
export function linkTick(dt: number): void {
  while (motes.length && game.atime - motes[0].at > MOTE_T) motes.shift();
  if (!L.es.length) return;
  L.left -= dt;
  for (const e of [...L.es]) if (!there(e)) breakOne(e);
  if (L.left <= 0) { breakAll(); return; }
  if (!L.es.length) return;
  const sp = fang().sip, h = W.hero; if (!sp || !h || h.dead) return;
  L.sip += dt;
  while (L.sip >= sp.every - 1e-9 && L.es.length) {
    L.sip -= sp.every;
    for (const e of [...L.es]) {
      if (statusOf(e) === 'inv') continue;
      const name = W.D.sets.wolfFang?.name ?? 'wolfFang', got = transfer(e, h.maxHp * sp.pct, name);
      if (got > 0) { recordGear(name, got); healHero(h, got, false); motes.push({ at: game.atime, e, back: true }); }
      if (e.dead || e.hp <= 0) breakOne(e);
    }
  }
}


/**
 * The hero is about to lose `v` HP (a hit, a cost, 暴走's drain): while tied, `share` of it (rounded; under 1 none) goes
 * onto the enemy as 转嫁 under 鲜血链接. Returns the HP moved; the caller takes only the rest off the hero. Nothing while
 * the enemy is invincible.
 */
export function linkShare(v: number): number {
  const all = linkedAll(), p = skillSpec(L.k)?.link; if (!all.length || !p || v <= 0) return 0;
  // 狼牙 3 件 (BACKLOG 135): the share is split evenly between the lines tied now
  const each = shareNow(p, all.length) / all.length; let moved = 0;
  for (const e of all) {
    if (statusOf(e) === 'inv') continue;
    const part = Math.round(v * each); if (part < 1) continue;
    transfer(e, part, L.k); branchTally.linked += part; moved += part; debt.set(e, (debt.get(e) ?? 0) + part);
    if (starNow()) { starStore(part); recordReact(L.k); } // 血星 (BACKLOG 114): what was moved goes into the star
    motes.push({ at: game.atime, e, back: false });
    if (e.dead || e.hp <= 0) breakOne(e);
  }
  return moved;
}
