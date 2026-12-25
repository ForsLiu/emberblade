// 加特林 (BACKLOG 214, SPEC M8 枪手技能总表, docs/CLASS.md 重炮手): the first skill that goes on for as long as its key is held.
// The barrels spin up, then a shot every few hundredths of a second; the hero walks slowly on and does not turn, armoured until
// the key is let go. It ends when that happens, when the mana is gone or when 过热 locks it. Numbers: the skill's `hold`; its
// `dur` is the shortest it goes. The bots do not hold a key: they say for how long (`aimHold`).
import { game, W } from './state';
import { inp } from './input';
import { mpCost } from './blood';
import { skillCd } from './sets';
import { heatFire, heatLocks } from './heat';
import { spinShot } from './gunner';
import { emberShot, turnSparks } from './cannonGear';
import type { MoveSpec, SkillKey } from './data';
import type { Hero } from './types';

/** The one under way: its cast, shots gone, how long a bot wants it (null: a player's, while the key is down). */
const S = { cast: -1, n: 0, goal: null as number | null, face: 1 };
let wish: { secs: number; at: number } | null = null;
export function resetHold(): void { Object.assign(S, { cast: -1, n: 0, goal: null }); wish = null; }

/** A bot (or the 修炼场 sequence) is about to press it and will hold it `secs` s. */
export function aimHold(secs: number): void { wish = { secs, at: game.atime }; }
/** Skill `k` is held down to go on. */
export const isHold = (k: string): boolean => !!(Object.hasOwn(W.D.skills, k) && W.D.skills[k].hold);
/** One is going on that a bot means to go on with: it presses nothing else meanwhile. */
export const botHolds = (h: Hero): boolean => h.state === 'move' && !!h.move?.hold && S.cast === h.cast && S.goal !== null && goesOn(h, h.move);

/** Each step `mdt` s of such a move: the cooldown is kept full, the mana runs out second by second, the shots whose time has come go. */
export function holdStep(e: Hero, d: MoveSpec, t: number, mdt: number): void {
  const H = d.hold, k = e.mkey as SkillKey | null; if (!H || !k) return;
  if (S.cast !== e.cast) { Object.assign(S, { cast: e.cast, n: 0, face: e.face, goal: wish && game.atime - wish.at < 0.5 ? wish.secs : null }); wish = null; }
  if (S.face !== e.face) { S.face = e.face; turnSparks(e); }
  e.cds[k] = skillCd(k, W.D.skills[k].cd);
  if (t > 1) e.mp = Math.max(0, e.mp - mpCost(k) * mdt); // the first second was paid as it began
  while (t >= H.from + S.n * H.every - 1e-9 && !heatLocks(k)) { S.n++; spinShot(e, emberShot(e, k, H.shot), S.n); heatFire(e, k, H.every); }
}
/** Past its shortest, it still goes on: the key is down (a bot: its time is not over), there is mana, the 重火器 are not locked. */
export function goesOn(e: Hero, d: MoveSpec): boolean {
  const k = e.mkey; if (!d.hold || !k || S.cast !== e.cast) return false;
  return (S.goal === null ? !!inp.held[k] : e.mt < S.goal) && (e.mt <= 1 || e.mp > 0) && !heatLocks(k);
}
