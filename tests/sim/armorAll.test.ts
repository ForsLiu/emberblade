// BACKLOG 100 (SPEC M3.6 验收 “霸体和无敌一致”): every skill writes `armor` and `inv`; for every skill that starts a move, a
// plain monster hit at a frame inside each of its 霸体 / 无敌 windows and at one outside them gives what statusOf says
// (霸体: it lands but the move goes on; 无敌: it misses, no HP lost; neither: the hero staggers), and statusOf says what
// the data says (拔刀术 counted from the release, 夺血 from the press once it has caught someone). Then all of it again at
// +50 % attack and cast speed (as M3.5 did for 旋刃 and 裂骨斩, tests/sim/pace.test.ts).
import { wardNow } from '../../src/logic/aegis';
import { setBox } from '../../src/logic/sins';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { inSpan, moveSpan, statusOf, type Status } from '../../src/logic/status';
import { chargeNow } from '../../src/logic/draw';
import { heroSpeeds, realTime } from '../../src/logic/pace';
import type { Stats } from '../../src/logic/heroStats';
import type { Mon } from '../../src/logic/types';

const SKILLS = (Object.keys(DEFAULT_DATA.skills) as SkillKey[]).filter((k) => !DEFAULT_DATA.skills[k].teaches); // (翼形 is no move of its own: it is had through 换形, BACKLOG 332)
/** The lingering invincibility a window leaves (logic/hero.ts sets 0.03 s each step) and a margin past it, in move time. */
const PAST = 0.1;

function fresh(branch: BranchId | null, attrs: Partial<Stats>): void {
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands (dodging is not a status: dodge.test.ts)
  Object.assign(save, newSave(), { started: true, cleared: 5, lv: 30 });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(100); startDojo('town', true); setBranch(branch);
  for (const e of W.ents) e.remove = true; // no posts in the way
  W.ents = [];
  setHeroLv(DEFAULT_DATA.dojo.seqLv); setHeroSw({ noCd: true, infMp: true }); setAttrs(attrs);
  const h = W.hero!; h.x = 300; h.y = 222; h.face = 1; h.inv = 0;
}
beforeEach(() => overrideRandom(() => 0.5)); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const schoolOf = (k: SkillKey): BranchId | null => { const s = skillSpec(k)!.school; return s === 'common' || (s === 'dragon' && k !== 'shape' && k !== 'dragonMight' /* 守护: nobody else's (334) */ && k !== 'oneBody' /* 337 */) /* 龙息, 龙突 as anybody does them; as 火花 is: tests/sim/dragon324rules.test.ts (BACKLOG 324) */ ? null : s; };
function foe(x: number): Mon { const m = makeMon('slime', x, hero().y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; m.pdef = m.mdef = 0; W.ents.push(m); return m; }

/** A skill's 霸体 and 无敌 windows in move time: 拔刀术's from its release, 夺血's invincibility from the press (it holds someone). */
function windows(k: SkillKey): { armor: [number, number] | null; inv: [number, number] | null } {
  const s = skillSpec(k)!;
  if (s.release) return { armor: moveSpan(s.release.armor, s.dur), inv: moveSpan(s.release.inv, s.dur) };
  if (s.grab) return { armor: moveSpan(s.armor, s.dur), inv: [s.grab.inv[0], s.grab.inv[1]] };
  return { armor: moveSpan(s.armor, s.dur), inv: moveSpan(s.inv, s.dur) };
}
/** What the data says statusOf gives `t` s into skill `k`'s move. */
function want(k: SkillKey, t: number): Status {
  const w = windows(k);
  return inSpan(w.inv, t) ? 'inv' : inSpan(w.armor, t) ? 'armor' : null;
}

/**
 * Sets skill `k` up from a standing start in its own branch (降灵 with an 冰魂阵 down first; 齐射 and 超载 with a 炮台; 夺血 with a slime in its grip;
 * 拔刀术 tapped, so it lets go at once) and plays until `t` s into its move (or until it is over, `t` = Infinity).
 */
function castTo(k: SkillKey, t: number, attrs: Partial<Stats>): void {
  fresh(schoolOf(k), attrs); if (['gunner', 'mage', 'assassin', 'knight'].includes(skillSpec(k)!.cls!)) { setClass(skillSpec(k)!.cls!); if (schoolOf(k)) setBranch(schoolOf(k)); } // BACKLOG 202, 207
  const h = hero();
  if (k === 'possess') { press('iceCircle'); for (let i = 0; i < 60; i++) tick(STEP); expect(h.mkey).toBeNull(); }
  if (k === 'rally' || k === 'overload') { press('turret'); for (let i = 0; i < 60; i++) tick(STEP); expect(h.mkey).toBeNull(); } // 齐射 (BACKLOG 208) and 超载 (BACKLOG 215) need a machine out
  if (k === 'trade' || k === 'chord') { press('salamander'); for (let i = 0; i < 60; i++) tick(STEP); expect(h.mkey).toBeNull(); } // 替身 (BACKLOG 253) and 共鸣爆发 (260) need a 精灵 out
  if (k === 'avatar') setBox(1e9); // 化身 (BACKLOG 323) needs its box full
  if (k === 'drain' || k === 'bloodLink' || k === 'frenzy') foe(h.x + 20);
  h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.inv = 0;
  if (k === 'shape') inp.pad = { x: -1, y: 0, run: false }; // 换形 (BACKLOG 324) with a way held: no panel
  press(k); tick(STEP);
  for (let i = 0; i < 5 && h.mkey !== k; i++) tick(STEP); // 拔刀术 charges first (a tap: let go at once)
  inp.pad = null; expect(h.mkey, `${k} started`).toBe(k);
  expect(chargeNow()).toBeNull();
  if (t === Infinity) { for (let i = 0; i < 600 && (h.mkey === k || h.state !== 'idle' || h.z > 0); i++) tick(STEP); expect(h.state).toBe('idle'); return; }
  for (let i = 0; i < 600 && h.mkey === k && h.mt < t; i++) tick(STEP);
  expect(h.mkey, `${k} still going at ${t.toFixed(3)} s`).toBe(k);
}

/** A plain monster hit now: what statusOf said just before, and what happened. */
function struck(): { st: Status; landed: boolean; lost: boolean; staggered: boolean } {
  const h = hero(), st = statusOf(h), hp = h.hp, k = h.mkey;
  const landed = hitTarget({ team: 1, atk: 10, lv: 1 }, h, { mult: 1, knock: 60, stun: 0.3 }, h.x - 10);
  return { st, landed, lost: h.hp < hp, staggered: h.state !== 'move' || h.mkey !== k };
}
/** The outcome statusOf promises: 霸体 lands without a stagger, 无敌 misses, nothing staggers. */
const promised = (st: Status) => ({ st, landed: st !== 'inv', lost: st !== 'inv', staggered: st === null });

/** The frames to look at: the middle of each window, and one past them all (after the move when 霸体 covers all of it). */
function samples(k: SkillKey): { t: number; inside: boolean }[] {
  const s = skillSpec(k)!, w = windows(k), out: { t: number; inside: boolean }[] = [];
  for (const win of [w.armor, w.inv]) if (win) out.push({ t: (win[0] + Math.min(win[1], s.dur)) / 2, inside: true });
  const end = Math.max(w.armor?.[1] ?? 0, w.inv?.[1] ?? 0) + PAST;
  out.push({ t: end < s.dur - 2 * STEP ? (w.armor || w.inv ? end : s.dur / 2) : Infinity, inside: false });
  return out;
}

/** Skills that start a move (换剑 only opens its panel: no move, nothing to time; 格挡 is held, tests/sim/guard.test.ts). */
const MOVES = SKILLS.filter((k) => DEFAULT_DATA.skills[k].dur > 0);
const WINDOWED = MOVES.filter((k) => { const w = windows(k); return !!(w.armor || w.inv); });

describe('every skill writes 霸体 and 无敌 (SPEC M3.6 验收)', () => {
  it('all 26 of the 剑士\'s, and the 枪手\'s 25, have `armor` and `inv`; the ones with a window are the ones looked at below', () => {
    expect(SKILLS.filter((k) => !['gunner', 'mage', 'assassin', 'knight'].includes(DEFAULT_DATA.skills[k].cls!))).toHaveLength(26); expect(SKILLS.filter((k) => DEFAULT_DATA.skills[k].cls === 'assassin')).toEqual(['sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint', 'linkChain', 'decoy', 'shadowKill', 'twinShade', 'detonate', 'acid', 'numbDart', 'rend', 'nest', 'brand', 'fang', 'beartrap', 'sand', 'arrowRain', 'blastTrap', 'campfire', 'fullDraw', 'hunt']); /* BACKLOG 282, 284, 285, 287 (影印's jump: tests/unit/raven287.test.ts) */ expect(SKILLS.filter((k) => DEFAULT_DATA.skills[k].cls === 'mage')).toEqual(['gust', 'blink', 'starcall', 'ray', 'gravity', 'slit', 'fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'cycle', 'salamander', 'iceWolf', 'trade', 'thunderbird', 'stoneGolem', 'chord', 'resonate', 'halt', 'portal', 'turnBack', 'drift', 'corridor']); // the 魔法师's, BACKLOG 247 on
    expect(SKILLS.filter((k) => DEFAULT_DATA.skills[k].cls === 'gunner')).toEqual(['kick', 'scatter', 'grenade', 'fanfire', 'spinKick', 'hover', 'bigShot', 'windup', 'flamer', 'turret', 'vent', 'rally', 'ammo', 'gatling', 'mortar', 'starCannon', 'bees', 'ironGuard', 'overload', 'gunDance', 'twinRun', 'deadeye', 'exosuit', 'muster', 'twinChamber']); // BACKLOG 217; BACKLOG 214, 215; BACKLOG 207, 208, 209; BACKLOG 202, 204, 205; // BACKLOG 112: 格挡; BACKLOG 113: the three 觉醒技 (their 解放's windows: tests/sim/awakerules.test.ts)
    for (const k of SKILLS) { const s = DEFAULT_DATA.skills[k]; expect(s.armor, k).toBeDefined(); expect(s.inv, k).toBeDefined(); }
    expect(MOVES).toEqual(SKILLS.filter((k) => k !== 'swap' && k !== 'ammo' && k !== 'guard')); // 换弹 only opens its panel, as 换剑 (BACKLOG 209); 格挡 is held, not a move: its window is in guard.test.ts
    // the skills with a window, each looked at inside and outside it
    expect([...WINDOWED].sort()).toEqual(['altar' /* BACKLOG 335 */, 'avatar' /* BACKLOG 323 */, 'bigShot', 'blink', 'bloodRush', 'bloodStar', 'burnSin' /* 331 */, 'chains', 'chord', 'cleave', 'commander', 'corridor', 'cycle', 'deathKnight', 'dragonRush', 'drain', 'draw', 'exosuit', 'fanfire', 'fireRain', 'flamer', 'frenzy', 'gatling', 'guillotine', 'gunDance', 'hookChain', 'hover', 'hunt', 'ironGuard', 'jabs', 'knifeFan', 'lightRush', 'linkChain', 'maul', 'meteor', 'muster', 'nest', 'oneBody' /* 337 */, 'overload', 'ray', 'rend', 'requiem', 'resonate', 'rift', 'sanctum', 'sentence' /* 336 */, 'shadowKill', 'slipBehind', 'spin', 'starCannon', 'stoneGolem', 'swath', 'swordField', 'trade', 'turnBack', 'twinChamber', 'twinShade', 'vent', 'verdict', 'wheel']);
  });
});

for (const [label, attrs] of [['at base speed', {}], ['at +50 % attack and cast speed', { aspd: 0.5, cspd: 0.5 }]] as const) {
  describe(`a plain hit inside and outside each window gives what statusOf says, ${label}`, () => {
    for (const k of MOVES) it(`${k}`, () => {
      let inside = 0, outside = 0;
      for (const { t, inside: inWin } of samples(k)) {
        castTo(k, t, attrs);
        const at = t === Infinity ? 'after the move' : `${hero().mt.toFixed(3)} s in`;
        const ward = wardNow()?.v ?? 0, r = struck(), took = ward - (wardNow()?.v ?? 0);
        // statusOf says what the data says, and the hit does what statusOf says
        expect(r.st, `${k} ${at}: statusOf`).toBe(t === Infinity ? null : want(k, hero().mt));
        if (k === 'aegis') { expect(took, `${k} ${at}: 圣光护盾 takes it in his place (BACKLOG 330), he is staggered all the same`).toBeGreaterThan(0); expect(r).toEqual({ ...promised(r.st), lost: false }); }
        else expect(r, `${k} ${at}`).toEqual(promised(r.st));
        if (inWin) { expect(r.st, `${k} ${at}: inside a window`).not.toBeNull(); inside++; } else { expect(r.st, `${k} ${at}: outside`).toBeNull(); outside++; }
      }
      expect(outside).toBe(1);
      expect(inside > 0).toBe(WINDOWED.includes(k));
    });
  });
}

describe('+50 %: a 霸体 window ends when the skill info says, in real seconds (the same clock as the move)', () => {
  /** The skills whose 霸体 is a [start, end] window (a whole-move one ends with the move). */
  const BRACKETED = WINDOWED.filter((k) => Array.isArray(DEFAULT_DATA.skills[k].armor));
  it('statusOf follows the data frame by frame, and 霸体 lasts realTime(end) real seconds', () => {
    expect([...BRACKETED].sort()).toEqual(['bigShot', 'bloodRush', 'burnSin' /* 331 */, 'chains', 'chord', 'cleave', 'dragonRush', 'fireRain', 'guillotine', 'hookChain', 'knifeFan', 'lightRush', 'linkChain', 'overload', 'requiem', 'rift', 'sanctum', 'shadowKill', 'verdict', 'wheel']);
    for (const attrs of [{}, { aspd: 0.5, cspd: 0.5 }]) for (const k of BRACKETED) {
      castTo(k, 0, attrs); const h = hero(), d = h.move!, sp = heroSpeeds(k);
      let t = STEP, last = 0;
      for (let i = 0; i < 600 && h.mkey === k; i++) {
        const st = statusOf(h); expect(st, `${k} at ${h.mt.toFixed(3)}`).toBe(want(k, h.mt));
        if (st === 'armor') last = t;
        tick(STEP); t += STEP;
      }
      const end = realTime(k, d, (skillSpec(k)!.armor as [number, number])[1], sp);
      expect(Math.abs(last - end), `${k} ${JSON.stringify(attrs)}: 霸体 ends at ${last.toFixed(3)} s, the info says ${end.toFixed(3)} s`).toBeLessThanOrEqual(STEP * 1.5);
    }
  });
});
