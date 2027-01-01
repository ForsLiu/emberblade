// BACKLOG 170 (SPEC M6 11.): one trip to 天洞's boss room for `npm run balance -- shadow`: the save of someone who has just
// cleared 观星台 (tests/fixtures/ch3start.json: Lv41, the Lv40 rares worn) as branch `b`, their three most used skills set to
// `skills` and `lamps` people lit, the walking bot with a person's reactions (`bot.react`) and 格挡 (`dojo.json` farm.guard),
// the HP guard off. A fall means 再来 (all lamps back), at most MAX_TRIES times.
import { STEP } from '../../src/logic/consts';
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { ENDINGS } from '../../src/logic/endings';
import { W, save, game } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { dress } from './outfit';
import { CLS } from '../cls';
import { runStats, type RunStats } from '../../src/logic/stats';

export const HOLE = DEFAULT_DATA.dungeons.findIndex((d) => d.boss === 'shadow');
export type SetKind = 'usual' | 'far' | 'near';
export const SET_NAME: Record<SetKind, string> = { usual: '默认', far: '远程和落点', near: '贴身' };
/** Per branch: its own usual three (`copyDefault`), three from afar or on the floor, three up close; together every one the shadow can do of that class. */
export const SETS: Record<BranchId, Record<SetKind, string[]>> = {
  blood: { usual: ['cleave', 'drain', 'rise'], far: ['meteor', 'guillotine', 'bloodRush'], near: ['cleave', 'spin', 'frenzy'] },
  rune: { usual: ['iceCircle', 'fireCircle', 'requiem'], far: ['plagueCircle', 'deathKnight', 'arc'], near: ['cleave', 'spin', 'rise'] },
  saint: { usual: ['draw', 'slash', 'flurry'], far: ['rift', 'slash', 'arc'], near: ['flurry', 'wheel', 'spin'] },
// the 枪手's 18 (BACKLOG 225)
  cannon: { usual: ['bigShot', 'flamer', 'kick'], far: ['gatling', 'mortar', 'starCannon'], near: ['vent', 'scatter', 'flamer'] },
  clock: { usual: ['windup', 'turret', 'kick'], far: ['overload', 'grenade', 'fanfire'], near: ['scatter', 'kick', 'windup'] },
  pistol: { usual: ['spinKick', 'hover', 'scatter'], far: ['twinRun', 'deadeye', 'fanfire'], near: ['gunDance', 'spinKick', 'kick'] },
  // the 魔法师's 16 (BACKLOG 270)
  element: { usual: ['fireball', 'icicle', 'gust'], far: ['strike', 'iceWall', 'stormCloud'], near: ['gust', 'fireRain', 'ray'] },
  summon: { usual: ['salamander', 'iceWolf', 'gust'], far: ['thunderbird', 'stoneGolem', 'iceWolf'], near: ['chord', 'gust', 'stoneGolem'] },
  chrono: { usual: ['gravity', 'slit', 'starcall'], far: ['ray', 'starcall', 'slit'], near: ['gravity', 'gust', 'ray'] },
  // the 刺客's 17 (BACKLOG 304)
  raven: { usual: ['slipBehind', 'hookChain', 'sweep'], far: ['shadowKill', 'hookChain', 'knifeFan'], near: ['linkChain', 'jabs', 'slipBehind'] },
  venom: { usual: ['fang', 'sand', 'knifeFan'], far: ['acid', 'numbDart', 'fang'], near: ['rend', 'sand', 'jabs'] },
  hunter: { usual: ['beartrap', 'arrowRain', 'sweep'], far: ['brand', 'fullDraw', 'arrowRain'], near: ['blastTrap', 'beartrap', 'jabs'] },
  // the 骑士's: BACKLOG 342
  paladin: { usual: [], far: [], near: [] },
  judge: { usual: [], far: [], near: [] },
  dragon: { usual: [], far: [], near: [] },
};
/** Its HP times this. The 枪手 never stops shooting and beats it in a third of the 剑士's time: its lamps and moves are measured in a fight as long as his (BACKLOG 228), and in the 魔法师's (270); `--hp 1` for the real one. */
export const HP = Number(process.env.HP || (CLS === 'swordsman' ? 1 : 2.8));
/** `b`'s own: a 奇术师 takes 50 s for the real one where the other two take 30, and 2.8 times that would be a fight half as long again as the 剑士's (BACKLOG 270). */
export const hpOf = (b: BranchId): number => (process.env.HP ? HP : OWN[b] ?? HP);
/** The 刺客's (BACKLOG 304, 307): the real one takes a 影舞者 33 s, a 毒牙 26, a 猎人 44 (42, 20 and 51 before they were tuned, with 1.5, 3.4 and 1.4): a fight as long as it was. */
const OWN: Partial<Record<BranchId, number>> = { chrono: 1.7, raven: 1.9, venom: 2.6, hunter: 1.6 };
const MAX_TRIES = 8, MAX_TICKS = 60 * 600;

export interface ShadowTrip { won: boolean; falls: number; stuck: number; time: number; clear: number; hurt: number; tides: number; broke: number; tideHits: number; lamps: number; breaks: number; moves: RunStats['shadow'] }

/** The save for one cell; the caller plays trips on it (nothing a boss-room trip changes matters to the next but EXP and loot, so it is made anew each trip). */
function setUp(b: BranchId, skills: string[], lamps: number): void {
  dress(b, 'rare', 'ch3start');
  save.uses = Object.fromEntries(skills.map((k, i) => [k, 100 - i]));
  save.flags.rescued = Object.fromEntries(ENDINGS.lamps.slice(0, lamps).map((w) => [w, true]));
}
export function shadowTrip(b: BranchId, skills: string[], lamps: number, seed: number, react = true, hp = hpOf(b)): ShadowTrip {
  setUp(b, skills, lamps);
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false; bot.react = react; bot.ending = 'cut';
  const out: ShadowTrip = { won: false, falls: 0, stuck: 0, time: 0, clear: NaN, hurt: 0, tides: 0, broke: 0, tideHits: 0, lamps: 0, breaks: 0, moves: {} };
  for (let n = 1; n <= MAX_TRIES && !out.won; n++) {
    fixSeed(seed * 1000 + n); resetRun(); game.dungeon = HOLE; W.D.bosses.shadow.hp = DEFAULT_DATA.bosses.shadow.hp * hp; skipToRoom(W.D.dungeons[HOLE].rooms.length - 1); setBot(true, 'walk');
    let i = 0; for (; i < MAX_TICKS && game.mode === 'play' && !game.choice; i++) tick(STEP); // (the ending itself is not the fight)
    const s = runStats(), fell = !!W.hero!.dead; setBot(false, 'fast');
    out.time += i * STEP; out.hurt += s.dmgTaken / W.hero!.maxHp; out.breaks += s.bossInterrupts;
    for (const [k, m] of Object.entries(s.shadow)) { const o = (out.moves[k] ??= { starts: 0, hits: 0, echoHits: 0, broke: 0 }); o.starts += m.starts; o.hits += m.hits; o.echoHits += m.echoHits; o.broke += m.broke; out.lamps += m.lamps?.length ?? 0; }
    if (game.choice) { out.won = true; out.clear = i * STEP; } else if (fell) out.falls++; else { out.stuck++; break; }
  }
  const T = out.moves.tide; if (T) Object.assign(out, { tides: T.starts, broke: T.broke, tideHits: T.hits });
  bot.guard = true; bot.react = false; bot.ending = null; fixSeed(null); setBranch(null);
  return out;
}
