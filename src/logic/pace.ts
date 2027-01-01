// Three speeds, skill range and cooldown cuts (BACKLOG 67, SPEC M3.5 5., docs/GROWTH.md 三速、技能范围和冷却): the one
// place they turn into a move clock, a bigger box and a shorter cooldown. The hero's moves (logic/hero.ts), the circles
// and swords (rune.ts, saint.ts), the projectiles and the skill info all read these functions, so what is drawn, what
// hits and what the info says agree. No caps; hit-stop and the monsters' clocks never change.
import { W } from './state';
import { nestWide } from './nest'; import { nightWide } from './night';
import { heroStats } from './heroStats';
import { isSkillKey, takesPassives } from './branch';
import { rageSpd } from './blood';
import { frenzySpd } from './frenzy';
import { possessAspd } from './possess';
import { firstSpd } from './saintGear';
import { suitMs } from './exosuit';
import { crystalCast } from './crystal';
import { driftOn } from './drift';
import type { Box, MoveSpec, WaveSpec } from './data';

/** The attack chain (剑圣's swords swap the data, not the key): attack speed runs the whole move. */
const ATTACKS = new Set(['atk1', 'atk2', 'atk3', 'dash', 'air']);
export const isAttack = (k: string | null | undefined): boolean => !!k && ATTACKS.has(k);
/** What attack speed runs the whole of: the attack chain, and the 枪手's 装弹 between two of them (BACKLOG 202). */
const onAspd = (k: string | null | undefined): boolean => isAttack(k) || k === 'reload';

/**
 * The hero's speeds now for move `key`: gear and the 修炼场's changes (heroStats) plus 血怒 (attack and cast speed), which
 * another branch's skills do not take (SPEC M3.6 6.; no key: walking, the HUD). Never below 0.
 */
export interface Speeds { aspd: number; cspd: number; ms: number }
export function heroSpeeds(key?: string | null): Speeds {
  const s = heroStats(), r = takesPassives(key) ? rageSpd() : 0, f = frenzySpd(); // 暴走 (BACKLOG 90): a buff, every move takes it
  // 降灵's 炎 (BACKLOG 91): attack speed, a buff too; 白冠 2 件 (BACKLOG 137): the next move after 换剑, both speeds
  // 水晶 full (BACKLOG 247): what comes before the blow in half the time, on top of the speed
  const q = firstSpd(), k = crystalCast(key), cspd = Math.max(0, s.cspd + r + f.cspd + q + (driftOn()?.cast ?? 0)); // 时差 (BACKLOG 261)
  return { aspd: Math.max(0, s.aspd + r + f.aspd + possessAspd() + q), cspd: k === 1 ? cspd : (1 + cspd) / k - 1, ms: Math.max(0, s.ms + f.ms + suitMs()) };
}

/** A move as the clock reads it: maybe a branch skill's circle, cut, detonation or a sword's waves. */
type Timed = MoveSpec & { circle?: { t: number }; cut?: { t: number }; detonate?: { t: number }; lob?: { t: number }; ring?: { t: number }; rally?: { t: number }; machine?: { t: number }; hold?: { from: number }; barrage?: { t: number }; overload?: { t: number }; blink?: { t: number }; smoke?: { t: number }; trap?: { t: number }; rainOf?: { t: number }; slip?: { t: number }; decoy?: { t: number }; kill?: { t: number }; acid?: { t: number }; rend?: { from: number }; fire?: { t: number }; hook?: { t: number }; star?: { t: number }; pit?: { t: number }; slit?: { t: number }; ball?: { t: number }; darts?: { t: number }; strike?: { t: number }; trade?: { t: number }; chord?: { t: number }; halt?: { t: number }; wall?: { t: number }; cloud?: { t: number }; rain?: { t: number }; portal?: { t: number }; turn?: { t: number }; drift?: { t: number }; spirit?: { t: number }; burst?: { t: number }; pet?: { t: number }; sinFire?: { t: number }; waves?: { t: number }[]; turns?: { t?: number; from?: number }[] };

/**
 * 出手: the first moment a skill strikes or takes effect (the earliest of hits, multi-hit start, wave, circle, cut,
 * detonation); 0 for a skill that jumps first (坠星斩 leaves the ground at once) or has none of these.
 */
export function castAt(d: Timed): number {
  if (d.hop) return 0;
  const ts = [...(d.hits ?? []).map((h) => h.t), d.multi?.from, d.wave?.t, d.circle?.t, d.cut?.t, d.detonate?.t, d.lob?.t, d.ring?.t, d.rally?.t, d.machine?.t, d.hold?.from, d.barrage?.t, d.overload?.t, d.blink?.t, d.smoke?.t, d.trap?.t, d.rainOf?.t, d.slip?.t, d.decoy?.t, d.kill?.t, d.acid?.t, d.rend?.from, d.fire?.t, d.hook?.t, d.star?.t, d.pit?.t, d.slit?.t, d.ball?.t, d.darts?.t, d.strike?.t, d.trade?.t, d.chord?.t, d.halt?.t, d.wall?.t, d.cloud?.t, d.rain?.t, d.portal?.t, d.turn?.t, d.drift?.t, d.spirit?.t, d.burst?.t, d.pet?.t, d.sinFire?.t, d.burrow?.up, d.swoop?.from, d.aspd ? undefined : d.shots?.[0].t, ...(d.waves ?? []).map((w) => w.t), ...(d.turns ?? []).map((u) => u.t ?? u.from)]; // 轮斩's turns (BACKLOG 96)
  const ok = ts.filter((t): t is number => t !== undefined);
  return ok.length ? Math.min(...ok) : 0;
}

/**
 * How fast move `key` (data `d`) runs `t` s into it: the attack chain at 1 + attack speed the whole way; a skill at
 * 1 + cast speed before 出手, then 1 + attack speed if it is marked `aspd`, 1 + cast speed still if `cspd` (扫光), else 1; 后跳, 前滚翻: 1.
 */
export function clockRate(key: string | null | undefined, d: Timed, t: number, sp: Speeds): number {
  if (onAspd(key)) return 1 + sp.aspd;
  if (!key || !isSkillKey(key)) return 1;
  if (t < castAt(d)) return 1 + sp.cspd;
  return d.aspd ? 1 + sp.aspd : d.cspd ? (1 + sp.cspd) * crystalCast(key) : 1; // (a full 水晶 hurries only what comes before)
}
/** The fastest the clock of `key` (data `d`) gets: how many steps logic/hero.ts splits a frame into, so no moment is skipped. */
export function topRate(key: string | null | undefined, d: Timed, sp: Speeds): number {
  if (onAspd(key)) return 1 + sp.aspd;
  if (!key || !isSkillKey(key)) return 1;
  return Math.max(castAt(d) > 0 ? 1 + sp.cspd : 1, d.aspd ? 1 + sp.aspd : d.cspd ? 1 + sp.cspd : 1);
}

/** Real seconds from the start of move `key` until `t` s of its own clock (the skill info's 霸体 and 无敌 seconds). */
export function realTime(key: string, d: Timed, t: number, sp: Speeds): number {
  if (!isSkillKey(key)) return t / clockRate(key, d, 0, sp);
  const c = Math.min(t, castAt(d)), pre = 1 + sp.cspd, post = clockRate(key, d, Math.max(t, castAt(d)), sp);
  return pre === post ? t / pre : c / pre + Math.max(0, t - c) / post;
}

/** Skill range: 1 + range for any skill; the attack chain, 后跳 and 前滚翻 stay 1. */
export const rangeK = (key: string | null | undefined): number => (key && isSkillKey(key) ? (1 + Math.max(0, heroStats().range)) * nestWide(key) /* 毒巢 (BACKLOG 298) */ * nightWide(key) /* 夜罚者 (BACKLOG 323) */ : 1);

/** A box `k` times as big: both front edges, the depth and the top (the bottom stays on the ground). */
export const bigBox = (b: Box, k: number): Box => (k === 1 ? b : [b[0] > 0 ? b[0] : b[0] * k /* where it begins in front of him stays (甩刀, BACKLOG 284) */, b[1] * k, b[2] * k, b[3], b[4] * k]);

/** A hero move with its range: `big` is the factor every effect of the move draws and hits with. */
export type BigMove = MoveSpec & { big?: number; cut?: { depth: number } };
/**
 * Move `d` at range factor `k`: its hit boxes, multi-hit box, the slam's ground range, depth and shock-wave reach, the
 * cut's depth; waves and circles read `big` when they are made. Moves, jumps and speeds stay as they are.
 */
export function bigMove<T extends BigMove>(d: T, k: number): T {
  if (k === 1) return d;
  const o: T = { ...d, big: k };
  if (d.hits) o.hits = d.hits.map((h) => ({ ...h, box: bigBox(h.box, k), ...(h.close ? { close: { ...h.close, within: h.close.within * k } } : {}) }));
  if (d.multi) o.multi = { ...d.multi, box: bigBox(d.multi.box, k) };
  if (d.slam) o.slam = { ...d.slam, range: d.slam.range * k, depth: d.slam.depth * k, ...(d.slam.wave ? { wave: { ...d.slam.wave, range: d.slam.wave.range * k } } : {}) };
  if (d.cut) o.cut = { ...d.cut, depth: d.cut.depth * k };
  return o;
}
/** The range factor of the hero's move now (1 for anyone else or no move). */
export const bigOf = (e: object): number => (e === W.hero ? (W.hero.move as BigMove | null)?.big ?? 1 : 1);
/** A wave's reach at factor `k`: its range (the depth and height follow `big` on the projectile, logic/projectiles.ts). */
export const bigWave = (w: WaveSpec, k: number): WaveSpec => (k === 1 ? w : { ...w, range: w.range * k });

/** Cooldown cut: `cd` × (1 − cooldown cut), the cut already multiplied over its sources in heroStats(). */
export const cdOf = (cd: number): number => cd * (1 - heroStats().cdr);
