// 剑圣 (BACKLOG 48, SPEC M3 7.): 兵器精通 — the sword in hand (大剑 / 弯刀 / 短剑) changes the attack chain and 弧光斩, and
// each 剑圣 skill draws its own sword; 连斩心得 — chaining different skills stacks extra skill damage. Plus 瞬刃's delayed
// cut on everyone the dash passed through. All numbers come from data/branches.json; other branches get none of this.
import { inert } from './consts';
import { game, save, W } from './state';
import { burst } from './fx';
import { hitTarget } from './combat';
import { spawnWaveP } from './projectiles';
import { branchData, branchSkill, isBranchKey, isSkillKey } from './branch';
import { branchTally } from './stats';
import type { Blade, BranchSkill, MoveSpec, WaveSpec } from './data';
import type { Hero } from './types';

/** A move with 弧光斩's waves swapped for a sword's (弯刀 two small ones, 短剑 one thrust). */
export type BladeMove = MoveSpec & { waves?: WaveSpec[] };

const STAR = '#fff6d8';
/** The sword in hand; the chain stacks (`born`: the game time each was added, BACKLOG 81), the last skill and when the last skill was still running; 瞬刃's start x. */
const S = { blade: '大剑' as Blade, chain: 0, born: [] as number[], last: null as string | null, lastT: -Infinity, at: {} as Record<string, number>, cutFrom: 0, flash: -1 };

const isSaint = () => save.branch === 'saint';
const core = () => (isSaint() ? branchData()?.core : undefined);

/** The sword in hand (大剑 for any other branch). */
export const heroBlade = (): Blade => (isSaint() ? S.blade : '大剑');
/** The last skill cast (the bot's 连斩心得 rule). */
export const lastSkill = (): string | null => S.last;
/** 连斩心得 stacks now (0 for any other branch). */
export const chainStacks = (): number => (isSaint() ? S.chain : 0);
/** Until when (game time) a sheath flashes white-gold after the sword changed (drawn in render/saint.ts). */
export const sheathFlash = (): boolean => game.atime < S.flash;

/** A new run (each dungeon starts with 大剑), 一键复位 or a new branch: 大剑 in hand, no stacks. */
export function resetSaint(): void { Object.assign(S, { blade: '大剑', chain: 0, born: [], last: null, lastT: -Infinity, at: {}, cutFrom: 0, flash: -1 }); }

/** Move `key` as the hero does it with the sword in hand: the attack chain and 弧光斩 take the sword's data. */
export function bladeMove(key: string, d: MoveSpec): BladeMove {
  const set = core()?.blades?.[S.blade]; if (!set) return d;
  if (key === 'F') return set.F ? { ...d, wave: undefined, waves: set.F.waves } : d;
  const o = key === 'atk1' || key === 'atk2' || key === 'atk3' || key === 'dash' ? set[key] : undefined;
  return o ? { ...d, ...o } : d;
}

/** 连斩心得 has no cap (BACKLOG 81): each stack goes on its own `life` s after it was added. */
function expire(life: number): void {
  while (S.born.length && game.atime - S.born[0] >= life) S.born.shift();
  S.chain = S.born.length;
}

/** A skill `k` was cast: 连斩心得 stacks (a different skill within `gap` s of the last), and a 剑圣 skill draws its sword. */
export function saintCast(h: Hero, k: string): void {
  const C = core(); if (!C?.chain || !isSkillKey(k)) return;
  expire(C.chain.life);
  if (k !== S.last && (S.last === null || game.atime - S.lastT <= C.chain.gap)) { S.born.push(game.atime); S.chain = S.born.length; }
  S.last = k; S.lastT = game.atime; S.at[k] = S.chain;
  branchTally.maxChain = Math.max(branchTally.maxChain, S.chain);
  const b = isBranchKey(k) ? branchSkill(k)?.blade : undefined;
  if (b && b !== S.blade) { S.blade = b; S.flash = game.atime + 0.25; branchTally.switches++; }
  if (k === 'Q') S.cutFrom = h.x;
}

/** 连斩心得's "deal more" share on a hit from move `key`: skills only, by the stacks at that cast (the attack chain gets none). */
export function chainUp(key: string | null | undefined): number {
  const C = core()?.chain; if (!C || !key || !isSkillKey(key)) return 0;
  return C.step * (S.at[key] ?? 0);
}

/** 瞬刃's cut: every enemy between where the dash started and where the hero is now, within `depth` of the row. */
function cutThrough(h: Hero, k: string, c: NonNullable<ReturnType<typeof branchSkill>>['cut'] & object): void {
  const lo = Math.min(S.cutFrom, h.x), hi = Math.max(S.cutFrom, h.x);
  for (const m of W.ents) {
    if (m.dead || inert(m.kind) || Math.abs(m.y - h.y) > c.depth || m.x + m.w / 2 < lo || m.x - m.w / 2 > hi) continue;
    // the white-gold gash opens across the enemy (docs/ART.md 瞬刃)
    W.parts.push({ t: 'gash', x: m.x, y: m.y, z: m.z + m.h * 0.55, face: h.face, life: 0.3, max: 0.3, col: STAR });
    burst(m.x, m.y, m.z + m.h * 0.55, 8, STAR, 110, 0.35, 2);
    hitTarget(h, m, c, S.cutFrom, k);
  }
}

/** Moments of a move already done, kept in `hitDone` next to the hit indexes (rune.ts uses -1 to -3). */
const CUT = -10, WAVE0 = -20;

/** Per step of a hero move `t` s in: a sword's 弧光斩 waves, 瞬刃's streak and cut. */
export function saintMove(h: Hero, t: number): void {
  const k = h.mkey; if (!isSaint() || !k || !h.move) return;
  const ws = (h.move as BladeMove).waves;
  if (ws) ws.forEach((w, i) => { if (!h.hitDone.has(WAVE0 - i) && t >= w.t) { h.hitDone.add(WAVE0 - i); spawnWaveP(h, w, S.blade === '短剑' ? 'thrust' : 'small'); } });
  if (!isBranchKey(k)) return;
  const c = (h.move as BranchSkill).cut; if (!c) return; // the move as cast: its cut's depth is at the skill range (BACKLOG 67)
  const L = h.move.lunge;
  // the hero is a thin white-gold line while the dash lasts
  if (L && t >= L[0] && t <= L[1] + 0.02) W.parts.push({ t: 'streak', x: S.cutFrom, y: h.y, z: h.z + 22, x1: h.x, life: 0.18, max: 0.18, col: STAR });
  if (!h.hitDone.has(CUT) && t >= c.t) { h.hitDone.add(CUT); cutThrough(h, k, c); }
}

/** Each step: the time held per sword (stats), and 连斩心得 runs out `gap` s after the last skill ended; each stack also goes `life` s after it came. */
export function saintTick(h: Hero, dt: number): void {
  const C = core(); if (!C?.chain) return;
  branchTally.blades[S.blade] += dt;
  if (h.mkey && isSkillKey(h.mkey) && h.state === 'move') S.lastT = game.atime;
  else if (S.chain && game.atime - S.lastT > C.chain.gap) { S.chain = 0; S.born = []; S.last = null; S.at = {}; }
  expire(C.chain.life);
}
