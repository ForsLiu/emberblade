// 剑圣 (BACKLOG 48, 92; SPEC M3.6 9.): 兵器精通 — the weapon in hand (巨剑 / 太刀 / 双刀 / 光剑, picked with 换剑, logic/swap.ts)
// changes the attack chain, and 太刀 makes a crit bleed; 连斩心得 — chaining different skills stacks extra skill damage.
// 拔刀术's cut is logic/draw.ts (any branch). All numbers come from data/branches.json; other branches get none of this.
import { resetThunderFlaw } from './thunderFlaw';
import { game, save, W } from './state';
import { resetDraw } from './draw'; import { resetHeld } from './held'; import { resetHoly } from './holy'; import { resetSins } from './sins'; import { resetShapes } from './shapes'; import { resetMaul } from './maul'; import { resetHaul } from './haul';
import { resetDrain } from './drain';
import { resetFrenzy } from './frenzy';
import { resetLink } from './bloodLink';
import { resetDrinker } from './drinker';
import { resetStar } from './bloodStar';
import { resetLord } from './commander';
import { resetField } from './swordField';
import { resetSetMoves } from './setMoves';
import { resetEpics } from './epics';
import { keptCrit, resetSaintGear } from './saintGear';
import { resetKnight } from './knight';
import { resetPossess } from './possess';
import { resetSwap } from './swap';
import { resetGuard } from './guard';
import { resetMachines } from './machines';
import { resetSpirits } from './spirits';
import { resetReact } from './reaction';
import { resetElementGear } from './elementGear';
import { resetSummonGear } from './summonGear';
import { resetChronoGear } from './chronoGear';
import { resetOrbs } from './orbs';
import { resetResonate } from './resonate';
import { resetBond } from './bond';
import { resetPast } from './past';
import { resetPortal } from './portal';
import { resetTurn } from './turnBack';
import { resetDrift } from './drift';
import { resetLedger } from './ledger';
import { resetStill } from './still';
import { resetStrike } from './element';
import { resetWeather } from './weather';
import { resetHeat } from './heat';
import { resetHold } from './gatling';
import { resetSuit } from './exosuit';
import { resetCannonGear } from './cannonGear';
import { resetPistolGear } from './pistolGear';
import { resetMuster } from './muster';
import { resetColossus } from './colossus';
import { resetChamber } from './chamber';
import { resetAmmo } from './ammo';
import { resetGunner } from './gunner';
import { resetCrystal } from './crystal';
import { resetBlink } from './mage';
import { knivesLeave } from './knives';
import { afflict } from './afflict';
import { branchData, isSkillKey, skillSpec, takesPassives } from './branch';
import { branchTally } from './stats';
import type { MoveSpec, WeaponId, WeaponSpec } from './data';
import type { Hero, Mon } from './types';

/** A move as the hero does it with a weapon: `walk` is how fast the hero may walk while it runs (双刀's attack chain). */
export type WeaponMove = MoveSpec & { walk?: number };

/** The weapon in hand; the chain stacks (`born`: the game time each was added, BACKLOG 81), the last skill and when the last skill was still running. */
const S = { weapon: 'great' as WeaponId, chain: 0, born: [] as number[], last: null as string | null, lastT: -Infinity, at: {} as Record<string, number>, flash: -1 };

const isSaint = () => save.branch === 'saint';
const core = () => (isSaint() ? branchData()?.core : undefined);
const CHAIN = ['atk1', 'atk2', 'atk3', 'dash'] as const;
type ChainKey = (typeof CHAIN)[number];

/** The weapon in hand (null for any other branch or before 转职). */
export const heroWeapon = (): WeaponId | null => (isSaint() ? S.weapon : null);
/** Weapon `id`'s data (the 剑圣 branch's, whoever holds it). */
export const weaponSpec = (id: WeaponId): WeaponSpec | undefined => W.D.branches.saint.core?.weapons?.[id];
/** The last skill cast (the bot's 连斩心得 rule; 轮斩's turns `wheel:兵器` count as 轮斩). */
export const lastSkill = (): string | null => S.last?.split(':')[0] ?? null;
/** 连斩心得 stacks now (0 for any other branch). */
export const chainStacks = (): number => (isSaint() ? S.chain : 0);
/** Until when (game time) a sheath flashes white-gold after the weapon changed (drawn in render/saint.ts). */
export const sheathFlash = (): boolean => game.atime < S.flash;

/** A new run (each dungeon starts with `core.start`, 巨剑), 一键复位 or a new branch: that weapon in hand, no stacks, the 换剑 panel shut. */
export function resetSaint(): void {
  Object.assign(S, { weapon: W.D.branches.saint.core?.start ?? 'great', chain: 0, born: [], last: null, lastT: -Infinity, at: {}, flash: -1 });
  // 拔刀术 (BACKLOG 87), 夺血 (BACKLOG 88), 暴走 (BACKLOG 90), 降灵 (BACKLOG 91), 换剑 (BACKLOG 92), 鲜血链接 reset at the same moments, whatever the branch
  resetDraw(); resetDrain(); resetFrenzy(); resetPossess(); resetSwap(); resetLink(); resetKnight(); resetGuard(); resetHeld(); resetHoly(); resetSins(); resetShapes(); resetMaul(); resetHaul(); resetStar(); resetLord(); resetField(); resetSetMoves(); resetEpics(); resetThunderFlaw(); resetDrinker(); resetSaintGear(); resetPistolGear(); resetAmmo(); resetGunner(); resetCrystal(); resetBlink(); knivesLeave(); resetMachines(); resetSpirits(); resetBond(); resetPast(); resetPortal(); resetTurn(); resetDrift(); resetLedger(); resetStill(); resetReact(); resetElementGear(); resetSummonGear(); resetChronoGear(); resetOrbs(); resetResonate(); resetStrike(); resetWeather(); resetHeat(); resetHold(); resetSuit(); resetCannonGear(); resetMuster(); resetColossus(); resetChamber(); // 饮血者's count (BACKLOG 135); 剑域 (BACKLOG 116); 统领降临 (BACKLOG 115); 血星 (BACKLOG 114); 鲜血链接 (BACKLOG 94), 亡骑召唤 (BACKLOG 95)
}
/** Puts weapon `id` in hand (换剑, logic/swap.ts): the sheaths flash. */
export function setWeapon(id: WeaponId): void { S.weapon = id; S.flash = game.atime + 0.25; }

/**
 * Move `key` as the hero does it with the weapon in hand (SPEC M3.6 9.): the weapon's own attack-chain move, or the base
 * one changed by `atk` (巨剑: × mult, longer reach, slower, more hit-stop, every hit heavy); 双刀 may walk while it swings.
 * The air slash and every skill stay as they are. `id`: with that weapon instead, whoever asks (the info of a choice, BACKLOG 235).
 */
export function weaponMove(key: string, d: MoveSpec, id?: WeaponId): WeaponMove {
  const w = id ? weaponSpec(id) : core()?.weapons?.[S.weapon]; if (!w || !(CHAIN as readonly string[]).includes(key)) return d;
  const own = w[key as ChainKey], a = w.atk;
  let m: WeaponMove = own ? { ...d, ...own } : d;
  if (!own && a) {
    const k = a.time;
    m = { ...m, dur: m.dur * k, cancel: m.cancel * k, lunge: m.lunge ? [m.lunge[0] * k, m.lunge[1] * k, m.lunge[2]] : undefined,
      hits: m.hits?.map((h) => ({ ...h, t: h.t * k, mult: (h.mult ?? 1) * a.mult, box: [h.box[0], h.box[1] * a.reach, h.box[2], h.box[3], h.box[4]] as typeof h.box,
        stop: (h.stop || HERO_STOP) + a.stop, heavy: a.heavy || h.heavy })) };
  }
  if (w.moveAtk) m = { ...m, walk: w.moveAtk * W.D.hero.walk };
  return m;
}
/** The hit-stop a hero hit gets when its data writes none (logic/combat.ts). */
export const HERO_STOP = 0.055;

/**
 * A crit from the hero (move `key`, hit `h`) on `t`: with a weapon that makes crits bleed (太刀), the target bleeds. A skill
 * with turns (轮斩, BACKLOG 96) goes by each turn's own weapon (the hit's `critStatus`), not the one in hand.
 */
export function weaponCrit(t: Mon, key: string, h?: { critStatus?: WeaponSpec['critStatus'] }): void {
  // 剑域's swords (BACKLOG 116) carry their own weapon's mark (or none), never the one in hand's
  // 白冠 3 件 (BACKLOG 137): 太刀 put away a moment ago still makes a crit bleed
  const own = skillSpec(key), st = h?.critStatus ?? (own?.turns || own?.awaken?.field ? undefined : core()?.weapons?.[S.weapon]?.critStatus ?? keptCrit(key));
  if (st && takesPassives(key) && !t.dead) afflict(t, st, key);
}

/** 连斩心得 has no cap (BACKLOG 81): each stack goes on its own `life` s after it was added. */
function expire(life: number): void {
  while (S.born.length && game.atime - S.born[0] >= life) S.born.shift();
  S.chain = S.born.length;
}

/** A skill `k` was cast (换剑: when a weapon is picked): 连斩心得 stacks (a different skill within `gap` s of the last). */
export function saintCast(_h: Hero, k: string): void {
  if (skillSpec(k)?.turns) return; // 轮斩 stacks per turn (saintTurn)
  stack(k, k);
}
/** 轮斩 (BACKLOG 96): its turn with weapon `w` began; each turn counts as a different skill (one cast, one stack per turn). */
export function saintTurn(k: string, w: WeaponId): void { S.flash = game.atime + 0.15; stack(k, `${k}:${w}`); } // the sheaths flash as each weapon comes out (docs/ART.md)
/** Skill `k` (counted as `as`) adds a stack when it differs from the last within `gap` s; its hits use the stacks from then on. */
function stack(k: string, as: string): void {
  const C = core(); if (!C?.chain || !isSkillKey(k) || !takesPassives(k)) return; // another branch's skill: no stack (SPEC M3.6 6.)
  expire(C.chain.life);
  if (as !== S.last && (S.last === null || game.atime - S.lastT <= C.chain.gap)) { S.born.push(game.atime); S.chain = S.born.length; }
  S.last = as; S.lastT = game.atime; S.at[k] = S.chain;
  branchTally.maxChain = Math.max(branchTally.maxChain, S.chain);
}

/** 连斩心得's "deal more" share on a hit from move `key`: skills only, by the stacks at that cast (the attack chain gets none). */
export function chainUp(key: string | null | undefined): number {
  const C = core()?.chain; if (!C || !key || !isSkillKey(key) || !takesPassives(key)) return 0;
  return C.step * (S.at[key] ?? 0);
}

/** Each step: the time held per weapon (stats), and 连斩心得 runs out `gap` s after the last skill ended; each stack also goes `life` s after it came. */
export function saintTick(h: Hero, dt: number): void {
  const C = core(); if (!C?.chain) return;
  branchTally.weapons[S.weapon] += dt;
  if (h.mkey && isSkillKey(h.mkey) && takesPassives(h.mkey) && h.state === 'move') S.lastT = game.atime;
  else if (S.chain && game.atime - S.lastT > C.chain.gap) { S.chain = 0; S.born = []; S.last = null; S.at = {}; }
  expire(C.chain.life);
}
