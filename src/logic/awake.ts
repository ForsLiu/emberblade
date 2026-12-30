// 觉醒 (BACKLOG 113, SPEC M4 10., docs/CLASS.md 职业结构·觉醒): the shared frame of the three 觉醒技 (血星, 统领降临, 剑域).
// Pressed outside its state, a 觉醒技 opens it: its own move (0.6 s, invincible all along: the skill's `inv`, which
// status.statusOf reads through the move), its cost and its cooldown from that moment. The state lasts the skill's
// `awaken.time` s, lengthened by 信仰 like every buff (faithTime); nothing inside it grows with 信仰. Pressed inside the
// state it is the 解放 (`unleash`: its own move and 霸体, no cost, no cooldown), once a state; pressed again after that it
// does nothing at all. The 解放 never ends the state early. BACKLOG 114–116 hang each branch's reactions and the 解放's
// effect on this; until then the state has no reactions and the 解放 is an empty move.
import { save, W } from './state';
import { faithTime } from './damage';
import { heroStats } from './heroStats';
import { skillIds, skillSpec } from './branch';
import { recordUse } from './stats';
import { dropSnap } from './nest';
import type { MoveSpec, SkillKey, SkillSpec } from './data';

/** The state on: which 觉醒技, seconds left, the 解放 used, and the branch's store (血星's blood, 剑域's swords; 114–116). */
export interface Awake { key: SkillKey; left: number; time: number; released: boolean; store: number }

/**
 * The run's numbers for stats().awake (SPEC M4 10.): opens, 解放, seconds in the state, reactions by skill; 血星's (BACKLOG
 * 114): 血光 that fell, the most blood the star held (as a share of max HP) and the rings of 血星坠.
 */
export interface AwakeStats { opens: number; releases: number; time: number; reacts: Record<string, number>; lights: number; starMax: number; rings: number;
  /** 统领降临 (BACKLOG 115): 魂爆 set off, 亡灵版本 he made, 全军冲锋 hits landed. */ bursts: number; echoes: number; riders: number;
  /** 剑域 (BACKLOG 116): flying swords sent (换剑 and 完美格挡 too), 万剑齐发's swords sent. */ swords: number; volley: number;
  /** 血星 (SPEC M5 1b): seconds of 血怒 inside its state (the balance run's 残血 share). */ starRageT: number }

const zero = (): AwakeStats => ({ opens: 0, releases: 0, time: 0, reacts: {}, lights: 0, starMax: 0, rings: 0, bursts: 0, echoes: 0, riders: 0, swords: 0, volley: 0, starRageT: 0 });
/** `unleash`: the last 解放 (its 觉醒技 and the hero's move number), so the 修炼场 can give its damage a row of its own (BACKLOG 121). */
const A: { cur: Awake | null; stats: AwakeStats; unleash: { k: SkillKey; cast: number } | null } = { cur: null, stats: zero(), unleash: null };

/** A new run (flow.resetRun): no state, the run's numbers from zero. */
export function resetAwake(): void { A.cur = null; A.stats = zero(); A.unleash = null; dropSnap(); }
/** The 修炼场's 一键复位: no state; the numbers stay (like its other stats). */
export function endAwake(): void { A.cur = null; dropSnap(); }

/** Skill `k` is a 觉醒技 (it has `awaken`). */
export const isAwake = (k: string): boolean => !!skillSpec(k)?.awaken;
/** This branch's 觉醒技 (the one whose school is the branch), or null. */
export const awakeKey = (b: string | null = save.branch): SkillKey | null => skillIds().find((k) => isAwake(k) && skillSpec(k)?.school === b) ?? null;

/** The state now, or null. */
export const awakeNow = (): Awake | null => A.cur;
/** The state of 觉醒技 `k` is on. */
export const awakeOn = (k: string): boolean => A.cur?.key === k;

/** How long a state of skill `s` lasts at 信仰 `fai` (docs/GROWTH.md: +0.1 % × 信仰, only the time). */
export const awakeTime = (s: SkillSpec, fai = heroStats().fai): number => faithTime(s.awaken?.time ?? 0, fai);

/** The 解放's move: its own duration and windows, nothing to cancel into before its end but where its data says so. */
export function unleashMove(s: SkillSpec): MoveSpec | null {
  const u = s.unleash; if (!u) return null;
  return { name: u.name, dur: u.dur, cancel: u.cancel ?? u.dur, armor: u.armor, inv: u.inv };
}

/**
 * trySkill on 觉醒技 `k` before its cooldown and cost: in the state not released yet, the 解放 (true, `start` runs the
 * move); in the state released, nothing (false, no note); outside it, null: the usual open path (cost, cooldown, move).
 */
export function awakePress(k: SkillKey, start: (m: MoveSpec) => void): boolean | null {
  const cur = A.cur; if (!cur || cur.key !== k) return null;
  if (cur.released) return false;
  const s = skillSpec(k), m = s && unleashMove(s); if (!m) return false;
  cur.released = true; A.stats.releases++; recordUse(`${k}.unleash`);
  start(m);
  const h = W.hero; A.unleash = h ? { k, cast: h.cast } : null;
  return true;
}

/**
 * The 修炼场 row for hero move `key` with move number `cast` (SPEC M4 验收“修炼场”: 解放单独一行, BACKLOG 121): the 解放's
 * hits (its move and what it sent out: 血浪, the charge, the volley) count as `觉醒技.unleash`; everything else as `key`.
 */
export const unleashRow = (key: string, cast: number | undefined): string => (A.unleash && key === A.unleash.k && cast === A.unleash.cast ? `${key}.unleash` : key);

/** The open move has started (trySkill paid for it): the state begins now, `awaken.time` × 信仰. */
export function awakeOpen(k: SkillKey): void {
  const s = skillSpec(k); if (!s?.awaken) return;
  const t = awakeTime(s);
  A.cur = { key: k, left: t, time: t, released: false, store: 0 };
  A.stats.opens++;
}

/** Each game step: the state runs out (a 解放 or not). */
export function awakeTick(dt: number): void {
  const c = A.cur; if (!c) return;
  c.left -= dt; A.stats.time += Math.min(dt, Math.max(0, c.left + dt));
  if (c.left <= 0) A.cur = null;
}

/** A skill reacted to the state (114–116 count it here: stats().awake.reacts). */
export function recordReact(k: string): void { A.stats.reacts[k] = (A.stats.reacts[k] ?? 0) + 1; }
/** The run's 觉醒 numbers to add to (血星's `lights`, `rings`, `starMax`: logic/bloodStar.ts). */
export const awakeTally = (): AwakeStats => A.stats;

/** Plain snapshot for window.__game.state().awake (SPEC M4 10.): `{ id, left, released, store }` or null. */
export const awakeInfo = () => (A.cur ? { id: A.cur.key, left: A.cur.left, released: A.cur.released, store: A.cur.store } : null);
/** For window.__game.stats().awake. */
export const awakeStats = (): AwakeStats => JSON.parse(JSON.stringify(A.stats)) as AwakeStats;
