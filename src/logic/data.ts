// Game data: every number the editor ("修改数据") and the tuning panel can change.
import { MON, type MonKind } from './consts';

/** Attack box: [near edge in front, far edge in front, depth, bottom height, top height]. */
export type Box = [number, number, number, number, number];
export interface HitSpec { mult?: number; knock?: number; lift?: number; stun?: number; stop?: number; shake?: number }
export interface MeleeHit extends HitSpec { t: number; box: Box }
export interface MultiSpec extends HitSpec { from: number; to: number; every: number; box: Box }
export interface WaveSpec extends HitSpec { t: number; speed: number; range: number }
export interface SlamSpec { mult: number; range: number; depth: number; lift: number; wave?: { mult: number; speed: number; range: number } }
/** A move or skill. Times are in seconds from the start of the move. */
export interface MoveSpec {
  name: string; dur: number; cancel: number;
  /** [start, end, speed] of the forward lunge. */
  lunge?: [number, number, number];
  hits?: MeleeHit[];
  /** [start, end] of invincibility. */
  inv?: [number, number];
  hop?: number; armor?: boolean; move?: number;
  multi?: MultiSpec; wave?: WaveSpec; slam?: SlamSpec;
}
export interface SkillSpec extends MoveSpec { mp: number; cd: number }
export interface HeroData { name: string; hp: number; mp: number; atk: number; mpRegen: number; walk: number; depthWalk: number; run: number; jump: number; crit: number; critDmg: number }
export interface MonsterData { name: string; hp: number; atk: number; speed: number; gold: [number, number]; bars?: number; stagger?: number }
export interface Equip { name: string; tier: number; atk: number }
export interface EnhanceData { cost: number; bonus: number; rates: number[]; dropFrom: number; max: number }
export type MoveKey = 'atk1' | 'atk2' | 'atk3' | 'dash' | 'air' | 'back';
export type SkillKey = 'A' | 'S' | 'D' | 'F';
export interface GameData {
  hero: HeroData;
  moves: Record<MoveKey, MoveSpec>;
  skills: Record<SkillKey, SkillSpec>;
  monsters: Record<MonKind, MonsterData>;
  /** Each wave is a list of [monster kind, count]. */
  waves: [string, number][][];
  drops: { hpPotion: number; mpPotion: number; equip: number };
  equipment: Equip[];
  enhance: EnhanceData;
}

export const DEFAULT_DATA: GameData = {
  hero: { name: '烬刃剑士', hp: 1500, mp: 420, atk: 60, mpRegen: 9, walk: 92, depthWalk: 60, run: 172, jump: 330, crit: 0.12, critDmg: 1.6 },
  moves: {
    atk1: { name: '横斩', dur: 0.34, cancel: 0.17, lunge: [0.02, 0.12, 70], hits: [{ t: 0.09, box: [0, 44, 15, 0, 42], mult: 1.0, knock: 45, stun: 0.32 }] },
    atk2: { name: '回斩', dur: 0.36, cancel: 0.19, lunge: [0.02, 0.12, 70], hits: [{ t: 0.1, box: [0, 46, 15, 0, 42], mult: 1.1, knock: 50, stun: 0.34 }] },
    atk3: { name: '重劈', dur: 0.56, cancel: 0.38, lunge: [0.04, 0.16, 110], hits: [{ t: 0.2, box: [0, 54, 17, 0, 46], mult: 1.9, knock: 170, stun: 0.5, shake: 3, stop: 0.09 }] },
    dash: { name: '冲刺斩', dur: 0.46, cancel: 0.3, lunge: [0, 0.22, 250], hits: [{ t: 0.08, box: [0, 40, 15, 0, 40], mult: 1.4, knock: 120, stun: 0.45 }, { t: 0.17, box: [0, 42, 15, 0, 40], mult: 0.8, knock: 90, stun: 0.4 }] },
    air: { name: '空中斩', dur: 0.4, cancel: 0.4, hits: [{ t: 0.08, box: [-4, 40, 16, -30, 40], mult: 1.3, knock: 60, lift: 130, stun: 0.4 }] },
    back: { name: '后跳', dur: 0.32, cancel: 0.3, lunge: [0, 0.26, -230], inv: [0, 0.24], hop: 150 },
  },
  skills: {
    A: { name: '上挑', mp: 20, cd: 3, dur: 0.48, cancel: 0.3, lunge: [0, 0.1, 60], hits: [{ t: 0.1, box: [0, 48, 17, 0, 48], mult: 2.2, knock: 30, lift: 320, stun: 0.6, stop: 0.07 }] },
    S: { name: '裂地斩', mp: 60, cd: 9, dur: 0.86, cancel: 0.74, armor: true, hop: 300, lunge: [0, 0.45, 90], slam: { mult: 3.6, range: 72, depth: 30, lift: 240, wave: { mult: 1.4, speed: 240, range: 170 } } },
    D: { name: '旋风斩', mp: 55, cd: 7, dur: 1.3, cancel: 1.2, armor: true, move: 60, multi: { from: 0.08, to: 1.2, every: 0.11, box: [-34, 38, 18, 0, 44], mult: 0.75, knock: 25, lift: 70, stun: 0.35 } },
    F: { name: '剑气', mp: 40, cd: 5, dur: 0.42, cancel: 0.28, wave: { t: 0.12, mult: 2.6, speed: 300, range: 320, knock: 90, stun: 0.5 } },
  },
  monsters: {
    slime: { name: '腐泥史莱姆', hp: 340, atk: 42, speed: 48, gold: [6, 14] },
    skeleton: { name: '骨刃兵', hp: 600, atk: 78, speed: 42, gold: [10, 20] },
    imp: { name: '火药小鬼', hp: 300, atk: 95, speed: 62, gold: [10, 22] },
    boss: { name: '铁颚看守', hp: 6000, atk: 130, speed: 36, bars: 5, stagger: 1400, gold: [180, 240] },
  },
  waves: [[['slime', 3], ['skeleton', 1]], [['skeleton', 2], ['imp', 2], ['slime', 1]], [['boss', 1], ['slime', 2]]],
  drops: { hpPotion: 0.15, mpPotion: 0.15, equip: 0.06 },
  equipment: [{ name: '锈铁大剑', tier: 0, atk: 0.05 }, { name: '冷钢重刃', tier: 1, atk: 0.12 }, { name: '幽光裂空剑', tier: 2, atk: 0.22 }, { name: '烬火·断罪', tier: 3, atk: 0.35 }],
  enhance: { cost: 150, bonus: 0.07, rates: [1, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.25, 0.2], dropFrom: 5, max: 12 },
};

export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));

/** Deep-merges plain object `o` into `b` (in place); arrays and other values replace. */
export function merge(b: unknown, o: unknown): unknown {
  if (o === undefined) return b;
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
  const t = (!b || typeof b !== 'object' || Array.isArray(b) ? {} : b) as Record<string, unknown>;
  const src = o as Record<string, unknown>;
  for (const k in src) t[k] = merge(t[k], src[k]);
  return t;
}

/** Returns a Chinese error message for unusable data, or '' when the data is fine. `d` is arbitrary parsed JSON. */
export function checkData(d: any): string {
  const num = (v: unknown) => typeof v === 'number' && isFinite(v);
  if (!d.hero || !num(d.hero.hp) || !num(d.hero.atk) || !num(d.hero.mp)) return 'hero 里缺少 hp、mp 或 atk';
  for (const k of ['atk1', 'atk2', 'atk3', 'dash', 'air', 'back']) if (!d.moves || !d.moves[k] || !num(d.moves[k].dur)) return 'moves.' + k + ' 缺少 dur';
  for (const k of ['A', 'S', 'D', 'F']) if (!d.skills || !d.skills[k] || !num(d.skills[k].dur) || !num(d.skills[k].mp) || !num(d.skills[k].cd)) return 'skills.' + k + ' 缺少 dur、mp 或 cd';
  for (const k of ['slime', 'skeleton', 'imp', 'boss']) if (!d.monsters || !d.monsters[k] || !num(d.monsters[k].hp) || !num(d.monsters[k].atk)) return 'monsters.' + k + ' 缺少 hp 或 atk';
  if (!Array.isArray(d.waves) || !d.waves.length) return 'waves 至少要有一波';
  for (const w of d.waves) {
    if (!Array.isArray(w)) return 'waves 的每一波要写成 [["怪物",数量], ...]';
    for (const s of w) if (!Array.isArray(s) || !MON[s[0] as MonKind] || !num(s[1])) return '波次里有认不出的怪物：' + JSON.stringify(s);
  }
  if (!Array.isArray(d.equipment) || !d.equipment.length) return 'equipment 至少要有一件';
  if (!d.enhance || !Array.isArray(d.enhance.rates) || !d.enhance.rates.length) return 'enhance.rates 不能为空';
  return '';
}
