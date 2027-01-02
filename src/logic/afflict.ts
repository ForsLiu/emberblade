// Ailments (BACKLOG 45, SPEC M3 4., data/status.json): slow, freeze, bind, bleed, burn, poison, break on monsters.
// They change how a monster's own clock runs and how much the hero's hits deal; they never touch statusOf (no outline).
import { driftClock } from './drift';
import { save, W } from './state';
import { heroStats } from './heroStats'; import { emberK } from './judgeGear'; import { fireK } from './dragonGear';
import { isElite, statusOf } from './status';
import { faithPower, faithTime, fixedDmg, heroDot } from './damage';
import { fixedHit } from './ways';
import { starStore } from './bloodStar';
import { burst } from './fx';
import { branchTally, recordGear } from './stats';
import { boonByName, boonDmg } from './boons';
import { isExtra } from './sets';
import { reactCore } from './reaction';
import { coatTick, count, fiveDot } from './venom'; import { boonSorts } from './boonKnife';
import { branchData } from './branch';
import { numbTick } from './venomArts';
import type { Ailment } from './data';
import type { Mon } from './types';

/**
 * One ailment on a monster: lasts `time` s, `age` s so far, `n` damage ticks dealt; `src` the hero move key (stats);
 * `per` the damage of one tick, worked out as it went on and fixed after (BACKLOG 68; 0 for the ones that deal none).
 * 信仰 (BACKLOG 69, SPEC M3.5 6.): every ailment lasts longer (before the elite and boss multipliers) and slow, poison and
 * break hit harder; both are fixed as it goes on.
 */
export interface FxEntry {
  time: number; age: number; n: number; src: string; per: number; /** 信仰's strength factor as it went on (slow, poison's "deal more", break's defense cut; BACKLOG 69) */ pow: number;
  /** Slow only (BACKLOG 86): the age at which each layer drops, oldest first; the entry's `time` is the last of them. */
  layers?: number[];
  /** 感电 (BACKLOG 252): when it last took its share, game time; 麻痹 (295): when it last twitched. */ last?: number; /** what `time` was as it went on, once 撕裂 has made it longer (BACKLOG 295) */ first?: number;
  /** 致命一枪's 燃烧弹 aimed full (BACKLOG 216): each tick × `k` up to that age, whatever puts it on again meanwhile. */ hot?: { k: number; to: number };
  /** By another that had it (毒巢, BACKLOG 298): never handed on again. */ handed?: boolean;
}
export type FxTable = Partial<Record<Ailment, FxEntry>>;

export const AILMENTS: Ailment[] = ['slow', 'freeze', 'bind', 'bleed', 'burn', 'poison', 'break', 'shock', 'blind', 'numb', 'feeble', 'fear'];
const DOTS = ['bleed', 'burn', 'poison'] as const;
export type DotKind = (typeof DOTS)[number];
const EPS = 1e-6;

/** Which column of the table a monster takes (a 修炼场 post by its size). */
export function tierOf(e: Mon): 'mob' | 'elite' | 'boss' {
  if (e.kind === 'boss') return 'boss';
  if (e.kind === 'post') return e.post!.size;
  return isElite(e) ? 'elite' : 'mob';
}
const tierMult = (e: Mon, k: Ailment): number => { const t = tierOf(e), c = W.D.status[k] as { elite?: number; boss?: number }; return t === 'mob' ? 1 : (t === 'elite' ? c.elite : c.boss) ?? 1; };

/**
 * Puts ailment `k` on `e`, cast by hero move `src`; `secs` overrides the data time (slow: one layer's `life`). The same
 * ailment again only starts over; damage over time keeps its tick count and lasts `time` from now, and slow adds a layer
 * (BACKLOG 86, addLayer). Freeze, bind and fear do nothing on a
 * boss, or on an elite while it is armored: those with a `count` are written down all the same (BACKLOG 322). Returns whether it took.
 */
export function afflict(e: Mon, k: Ailment, src: string, secs?: number): boolean {
  if (e.dead || e.kind === 'dummy' || e.kind === 'prop') return false;
  const c = W.D.status[k], m = tierMult(e, k), fai = heroStats().fai;
  let time = faithTime(secs ?? ('life' in c ? c.life : c.time), fai);
  if (k === 'slow') return m > 0 && addLayer(e, time, src, faithPower(fai));
  if (k === 'freeze' || k === 'bind' || k === 'fear') {
    if (k !== 'freeze' && branchData()?.core?.sins) (e.noted ??= {})[k] = { age: 0, time: faithTime(W.D.status[k].count, fai) }; // 惩戒骑士 (BACKLOG 329): held or not it is written down as long: knocked up out of the chain, he still has it against him
    if (m <= 0 || (tierOf(e) === 'elite' && statusOf(e) === 'armor')) { if (k !== 'freeze') (e.noted ??= {})[k] = { age: 0, time: faithTime(W.D.status[k].count, fai) }; return false; }
    time *= m;
  }
  if (k === 'blind' && tierOf(e) === 'elite') time *= m; // 致盲 (BACKLOG 285): a boss has it as long as anybody, `boss` is how long it does not turn (logic/back.ts blinded)
  const dot = isDot(k);
  // damage over time (BACKLOG 68, SPEC M3.5 4.): the elite and boss multiplier on its time; each tick is fixed now
  if (dot) time *= m;
  // damage over time put on again (a circle every tick, BACKLOG 86) runs on from where it is, so its ticks keep coming
  const old = dot || k === 'numb' /* (its twitches come in their own time, BACKLOG 295) */ ? e.fx?.[k] : undefined;
  if (old) { Object.assign(old, { time: old.age + time, src, per: dot ? tickDmg(e, k as DotKind, src) : 0, pow: faithPower(fai), handed: false }); return true; }
  const n0 = count(e); (e.fx ??= {})[k] = { time, age: 0, n: 0, src, per: dot ? tickDmg(e, k, src) : 0, pow: faithPower(fai), ...(k === 'shock' && e.fx?.shock ? { last: e.fx.shock.last } : {}) };
  if (k === 'bind' && (e.z > 0 || e.state === 'air')) delete e.fx.bind;
  if (k === 'freeze') branchTally.freezes++; else if (k === 'break') branchTally.breaks++; // BACKLOG 91
  boonSorts(e, n0, count(e)); return !!e.fx[k]; // 脏招 (BACKLOG 303)
}

/** Those of `sorts` on `e` last their full time from now again (撕裂, BACKLOG 295): the time alone, what each tick deals stays as it was fixed. */
export function refill(e: Mon, sorts: readonly Ailment[]): void {
  for (const k of sorts) { const f = e.fx?.[k], c = W.D.status[k]; if (!f || !('time' in c)) continue; f.first ??= f.time; f.time = Math.max(f.time, f.age + faithTime(c.time, heroStats().fai) * (isDot(k) || (k === 'blind' && tierOf(e) === 'elite') ? tierMult(e, k) : 1)); }
}

/**
 * One more slow layer on `e` lasting `time` s (BACKLOG 86, SPEC M3.6 4.): each layer drops on its own; at `freezeAt`
 * layers they all clear and the monster freezes (afflict 'freeze': a boss never, an armored elite not, an elite shorter).
 */
function addLayer(e: Mon, time: number, src: string, pow: number): boolean {
  const S = W.D.status.slow, fx = (e.fx ??= {}), f = fx.slow;
  const layers = f ? f.layers!.map((a) => a - f.age) : [];
  layers.push(time);
  if (layers.length >= S.freezeAt && tierMult(e, 'freeze') <= 0 && reactCore()) layers.shift(); // 元素师 (BACKLOG 252): on whoever never freezes 冰's mark stays
  if (layers.length >= S.freezeAt) { delete fx.slow; afflict(e, 'freeze', src); return true; }
  fx.slow = { time: Math.max(...layers), age: 0, n: 0, src, per: 0, pow, layers };
  return true;
}
/** Fire on the floor of `src` (焚城, 余温) under `e` (BACKLOG 229): not burning, or by its own burn, it is set on fire; on fire from anything else, it takes one tick of this one as well, which leaves that burn and 破甲's count alone. */
export function floorBurn(e: Mon, src: string): void {
  const b = e.fx?.burn; if (!b || b.src === src) { afflict(e, 'burn', src); return; }
  const id = boonByName(src), got = fixedHit(e, fived(e, tickDmg(e, 'burn', src), src), 'dot', src, 'burn'); if (id) boonDmg(id, got); else recordGear(src, got);
}
/** The burn on `e` now ticks × `k` for the time it has left. */
export function hotBurn(e: Mon, k: number): void { const f = e.fx?.burn; if (f) f.hot = { k, to: f.time }; }
/** … for all of it (焚罪, BACKLOG 331: the more there is against him the fiercer); a number fixed as every other. */
export function stoke(e: Mon, k: number, src: string): void { const f = e.fx?.burn; if (f?.src === src && k !== 1) f.per = fixedDmg(f.per * k); }
/** What the burn on `e` would still deal, dealt at once, and it is off (元素反应, BACKLOG 252). Its ticks count toward 破甲 as ever. */
export function settleBurn(e: Mon): void {
  const f = e.fx?.burn; if (!f) return; const n = Math.max(0, Math.floor((f.time + EPS) / W.D.status.burn.tick) - f.n); delete e.fx!.burn; if (!n || e.dead) return;
  fixedHit(e, f.per * n, 'dot', f.src, 'burn'); if (e.dead) return;
  e.burns = (e.burns ?? 0) + n; if (e.burns >= W.D.status.burn.breakAt) { e.burns -= W.D.status.burn.breakAt; if (afflict(e, 'break', f.src)) burst(e.x, e.y, e.z + e.h * 0.6, 14, '#b08d57', 110, 0.7, 3); }
}
/** A tick of `v` with 五毒 on it as it is now (BACKLOG 288). */
const fived = (e: Mon, v: number, src: string): number => { const k = fiveDot(e, src); return k === 1 ? v : fixedDmg(v * k); };
/** How many slow layers `e` has (0 when not slowed). */
export const slowLayers = (e: Mon): number => e.fx?.slow?.layers?.length ?? 0;

/** Takes ailment `k` off `e` (双弹舱's glue burnt up, BACKLOG 220). */
export function delFx(e: Mon, k: Ailment): void { if (e.fx) delete e.fx[k]; }
export const has = (e: Mon, k: Ailment): boolean => !!e.fx?.[k];
/** Freeze or bind: the monster does not walk or act and its clock stops. 恐惧 (BACKLOG 331) as long as it has nothing in hand: what it is at it finishes, and then it stands. */
export const held = (e: Mon): boolean => has(e, 'freeze') || has(e, 'bind') || (has(e, 'fear') && CALM.has(e.state));
const CALM = new Set(['idle', 'walk']);
/** What `e` strikes with now: 虚弱 (BACKLOG 322) takes its share off. What it lets fly keeps what it was let fly with. */
export const atkOf = (e: Mon): number => { const c = W.D.status.feeble; return has(e, 'feeble') ? e.atk * (tierOf(e) === 'boss' ? c.boss : c.atk) : e.atk; };

/** How fast a monster's own clock runs (its AI, attack timers and walking): 0 held, below 1 slowed. Slow only makes wind-ups longer. */
export function clockK(e: Mon): number {
  if (held(e)) return 0; const k = driftClock(e); // 时差 (BACKLOG 261)
  const S = W.D.status.slow, f = e.fx?.slow;
  return f ? k * Math.max(S.minClock, 1 - S.amt * slowLayers(e) * f.pow * tierMult(e, 'slow')) : k;
}

/** States where a monster is reacting to hits (or spawning, dying) rather than acting: its clock runs at full speed there. */
const REACT = new Set(['spawn', 'hurt', 'air', 'down', 'getup', 'interrupted', 'dead', 'fallen', 'flinch']);
export const reacting = (e: Mon): boolean => REACT.has(e.state);
/** The time scale for a monster's AI step. */
export const aiK = (e: Mon): number => (reacting(e) ? 1 : clockK(e));
/** The scale for its movement along the floor: a bound monster is not knocked back sideways either. */
export const moveK = (e: Mon): number => (has(e, 'bind') ? 0 : aiK(e));

/** Extra share of the hero's damage `e` takes (poison). */
export function vulnOf(e: Mon): number {
  const p = e.fx?.poison;
  return p ? (W.D.status.poison.vuln ?? 0) * p.pow : 0;
}
/**
 * What is left of `e`'s defenses (BACKLOG 86, SPEC M3.6 数据改动 status.json): break takes `def` off (×(1 − def), 信仰
 * makes it more, never below 0); 1 when not broken. damage.ts multiplies the target's defense by it.
 */
export function defLeft(e: { fx?: FxTable }): number {
  const b = e.fx?.break;
  return b ? Math.max(0, 1 - W.D.status.break.def * b.pow) : 1;
}

/** A launch frees a bound monster early. */
export function onLaunch(e: Mon): void { if (e.fx?.bind) delete e.fx.bind; }

export const isDot = (k: Ailment): k is DotKind => (DOTS as readonly string[]).includes(k);
/**
 * One tick of `k` from hero move `src` on `e` (null: no target, the skill info), as the hero is now (the one damage
 * module, BACKLOG 68): poison already on `e` counts as "deal more" (damage over time ignores defense, so break does not count).
 */
export const tickDmg = (e: Mon | null, k: DotKind, src: string | null): number => heroDot(e, W.D.status[k].mult * (k === 'burn' && !isExtra(src) ? emberK() : 1) /* 判词 2 件 (BACKLOG 339) */ * (k === 'burn' ? fireK(src) : 1) /* 红鳞 3 件 (BACKLOG 340) */, src);
/** How many ticks `k` gets on a plain monster with the hero as they are now (the skill info). */
export const tickCount = (k: DotKind, secs?: number): number => { const c = W.D.status[k]; return Math.floor((faithTime(secs ?? c.time, heroStats().fai) + EPS) / c.tick); };

/** One step of `e`'s ailments (real time, not its slowed clock): damage ticks, then the ones run out drop. */
export function tickAilments(e: Mon, dt: number): void {
  coatTick(e, dt); // 淬毒 (BACKLOG 288)
  if (e.noted) for (const k of ['bind', 'fear'] as const) { const q = e.noted[k]; if (q && (q.age += dt) >= q.time - EPS) delete e.noted[k]; }
  if (!e.fx) return;
  for (const k of AILMENTS) {
    const f = e.fx[k]; if (!f) continue;
    f.age += dt;
    if (f.layers) { const left = f.layers.filter((a) => a > f.age + EPS); if (left.length < f.layers.length) f.layers = left; if (!left.length) { delete e.fx[k]; continue; } }
    if (isDot(k)) {
      const tick = W.D.status[k as DotKind].tick, due = Math.min(Math.floor((f.age + EPS) / tick), Math.floor((f.time + EPS) / tick));
      while (f.n < due && !e.dead) { f.n++; dotHit(e, k as DotKind, f); }
    }
    if (k === 'numb') numbTick(e, f); // 麻痹 (BACKLOG 295)
    if (e.dead) { e.fx = {}; return; }
    if (f.age >= f.time - EPS) delete e.fx[k];
  }
}

/**
 * A damage-over-time tick: no hit-stop, stagger or combo; a small number in the ailment's colour; counted under its move;
 * it can kill. Every burn tick counts on the monster (BACKLOG 86): the `breakAt`-th puts on break and the count starts over.
 */
function dotHit(e: Mon, k: DotKind, f: FxEntry): void {
  const got = fixedHit(e, fived(e, f.hot && f.age <= f.hot.to + EPS ? f.per * f.hot.k : f.per, f.src), 'dot', f.src, k); if (save.branch === 'venom') branchTally.dotDmg += got;
  if (isExtra(f.src)) { const id = boonByName(f.src); if (id) boonDmg(id, got); else recordGear(f.src, got); } // 焚城 (BACKLOG 221): the burn is the gun's; 余温 (224): the 残光's
  if (k === 'bleed') starStore(got); // 血星 (BACKLOG 114): what the hero's bleeds take goes into the star
  if (k !== 'burn' || e.dead) return;
  e.burns = (e.burns ?? 0) + 1;
  if (e.burns < W.D.status.burn.breakAt) return;
  e.burns = 0;
  if (afflict(e, 'break', f.src)) burst(e.x, e.y, e.z + e.h * 0.6, 14, '#b08d57', 110, 0.7, 3); // dark-gold shards (docs/ART.md 炎魂阵的破甲)
}

/** Remaining seconds per ailment (state().monsters[].fx). */
export function fxLeft(e: Mon): Partial<Record<Ailment, number>> {
  const o: Partial<Record<Ailment, number>> = {};
  for (const k of AILMENTS) { const f = e.fx?.[k]; if (f) o[k] = +Math.max(0, f.time - f.age).toFixed(2); }
  return o;
}
