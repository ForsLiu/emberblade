// BACKLOG 213: what the first gate's playtests asked for: the third press kept for half a second after 连射 (Q198); a bullet meets
// the nearest first; a roll loads for more than standing there; a machine or a 手雷 set out on the walk; the 手雷 on one coming
// closer; 快枪 waiting for the 装弹 seen on its key; 枪手's seventh skill on the first page of touch keys; `still` counted.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, save, newSave, W } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, resetRun, startDojo, startWell, tick, update } from '../../src/logic/flow';
import { addPost, clearPosts, endDojo, setClass, setHeroSw } from '../../src/logic/dojo';
import { go, makeMon } from '../../src/logic/combat';
import { fillMag, keptForLoad, magNow, thirdKept } from '../../src/logic/gunner';
import { barPages, tidyLayout } from '../../src/logic/skillbar';
import { gunLure, gunPick, gunPoke, resetGunBot } from '../../src/logic/gunBot';
import { offerBoons, shards } from '../../src/logic/boons';
import { setBot } from '../../src/logic/bot';
import { setBranch } from '../../src/logic/branch';
import { heroAmmo, setAmmo } from '../../src/logic/ammo';
import { skillInfo } from '../../src/logic/skillInfo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const h = () => W.hero!, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let i = 0; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); };
const G = DEFAULT_DATA.moves.gunner;
/** Someone at `x` that neither acts nor falls. */
function foe(x: number, y = 222, kind: 'skeleton' | 'boss' = 'skeleton'): Mon {
  const m = kind === 'boss' ? makeMon('boss', x, y, 'hawk') : makeMon(kind, x, y); W.ents.push(m); Object.assign(m, { state: 'idle', inv: 0, hp: 1e9, maxHp: 1e9, cd: 1e9 }); go(m, 'idle'); m.cd = 1e9; m.st = 0; return m;
}
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, lv: 30, cleared: 5 }); Object.assign(game, { god: true, frozen: false });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); setBot(false); resetGunBot(); overrideRandom(() => 0.5); hooks.writeSave = () => {};
  startDojo('town', true); setClass('gunner'); setHeroSw({ infMp: true, learnAll: true }); clearPosts(); run(0.05); Object.assign(h(), { x: 300, y: 222, face: 1 });
});
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('Q198: two shots, then the 枪托 when it is wanted', () => {
  /** 点射 and 连射 to their ends, then `wait` s of nothing. */
  const two = (wait: number): void => { press('atk'); until(() => h().mkey === 'atk1'); run(0.1); press('atk'); until(() => h().mkey === 'atk2'); until(() => h().state === 'idle'); run(wait); };
  const next = (): string | null => { press('atk'); tick(STEP); return h().mkey; };
  it('the next press within half a second is the third: the 枪托 in the face, the 重弹 from afar; later the chain starts over', () => {
    const m = foe(330); two(0.3); expect(next()).toBe('atk3'); expect(h().move!.hits).toBeTruthy(); until(() => runStats().branch.butts === 1);
    m.x = 450; run(0.6); fillMag(); two(0.3); expect(next()).toBe('atk3'); expect(h().move!.shots).toBeTruthy();
    run(0.8); fillMag(); two(G.keep + 0.05); expect(next()).toBe('atk1');
  });
  it('it breaks a boss wound up only then: struck within 0.2 s of the press', () => {
    const b = foe(340, 222, 'boss'); two(0.2); go(b, 'wind'); b.mv = 'thrust'; b.brkCd = 0; press('atk'); run(0.2); expect(b.state).toBe('interrupted');
  });
  it('anything done in between ends it; the 剑士 has none of it', () => {
    two(0); expect(thirdKept(h())).toBe(true); press('kick'); until(() => h().mkey === 'kick'); until(() => h().state === 'idle'); expect(next()).toBe('atk1');
    setClass('swordsman'); run(0.5); two(0.1); expect(thirdKept(h())).toBe(false); expect(next()).toBe('atk1');
  });
});

describe('shots', () => {
  it('of two in its way a bullet strikes the nearer, whichever came into the room first', () => {
    const far = foe(326), near = foe(318); press('atk'); run(0.25); expect(near.hp).toBeLessThan(1e9); expect(far.hp).toBe(1e9);
    W.ents.length = 0; const n2 = foe(318), f2 = foe(326); run(0.3); press('atk'); run(0.25); expect(n2.hp).toBeLessThan(1e9); expect(f2.hp).toBe(1e9);
  });
  it('rolling to load deals a good tenth more than standing there to load', () => {
    const dealt = (roll: boolean): number => {
      startDojo('town', true); setClass('gunner'); clearPosts(); addPost({ size: 'boss' }); const p = W.ents.find((e) => e.kind === 'post')!, d0 = runStats().dmgDealt; inp.held.atk = true;
      for (let i = 0; i < 60 * 30; i++) { if (roll && magNow()!.left <= 0 && h().backCd <= 0 && h().state !== 'move') press('roll'); if (h().mkey !== 'roll') Object.assign(h(), { x: p.x - 120, y: p.y, face: 1 }); tick(STEP); }
      inp.held.atk = false; return runStats().dmgDealt - d0;
    };
    expect(dealt(true) / dealt(false)).toBeGreaterThan(1.1);
  });
  it('a 手雷 thrown at one coming closer catches it: near with down held, plain or far', () => {
    for (const [gap, y, x] of [[60, 1, 0], [110, 0, 0], [170, 0, 0], [220, 0, 1]] as const) {
      W.ents.length = 0; W.projs.length = 0; h().cds.grenade = 0; Object.assign(h(), { x: 300, y: 222, face: 1, state: 'idle', move: null }); const m = foe(300 + gap);
      inp.pad = x || y ? { x, y, run: false } : null; press('grenade');
      for (let i = 0; i < 70; i++) { if (i === 9) inp.pad = null; tick(STEP); } expect(m.hp, String(gap)).toBeLessThan(1e9);
    }
    expect(skillInfo('grenade')!.lines.map((l) => l.text)).toContain('按住前扔得远，按住下扔得近。');
  });
  it('a machine or a 手雷 leaves the hands while the hero walks on, facing the same way', () => {
    for (const k of ['windup', 'turret', 'grenade']) { Object.assign(h(), { x: 300, state: 'idle', move: null, face: 1 }); h().cds[k] = 0; press(k); tick(STEP); inp.pad = { x: -1, y: 0, run: false }; run(0.3); inp.pad = null; expect(h().x, k).toBeLessThan(290); expect(h().face, k).toBe(1); run(0.4); }
  });
  it('上踢 steps in, and stays with one already in its face', () => {
    press('kick'); run(0.3); expect(h().x).toBeGreaterThan(308); run(0.4); Object.assign(h(), { x: 300 }); foe(312); h().cds.kick = 0; press('kick'); run(0.3); expect(h().x).toBeLessThan(302);
  });
});

describe('the keys', () => {
  it('快枪 pressed with nothing in the 弹巢 is shown as kept until the 装弹 is over', () => {
    inp.held.atk = true; until(() => magNow()!.left === 0); inp.held.atk = false; inp.buf = null; until(() => h().mkey === 'reload'); expect(keptForLoad('fanfire')).toBe(false);
    press('fanfire'); run(0.1); expect(keptForLoad('fanfire')).toBe(true); expect(keptForLoad('kick')).toBe(false); until(() => h().mkey === 'fanfire'); expect(keptForLoad('fanfire')).toBe(false);
  });
  it('快枪 pressed empty, the 弹巢 then filled by a roll: the press goes stale, and 普攻 held shoots again', () => {
    inp.held.atk = true; until(() => magNow()!.left === 0); inp.held.atk = false; inp.buf = null; until(() => h().mkey === 'reload'); press('fanfire'); inp.bufT = game.atime - 1; Object.assign(h(), { state: 'idle', move: null, mkey: null }); fillMag();
    inp.held.atk = true; run(0.1); expect(h().mkey).toBe('atk1');
  });
  it('枪手\'s first seven skills share the first page of touch keys; the 剑士\'s pages stay as they were', () => {
    const page = (k: string): number => barPages().findIndex((p) => p.includes(tidyLayout().indexOf(k)));
    setHeroSw({ learnAll: false }); for (const [b, sig] of [['cannon', 'vent'], ['clock', 'rally'], ['pistol', 'ammo']] as const) { setBranch(b); expect(tidyLayout().filter((k) => !!k)).toHaveLength(7); expect(page(sig), b).toBe(0); }
    for (const P of [barPages(), W.D.skillbar.pages]) expect(P.flat().sort((a, b) => a - b)).toEqual([...Array(14).keys()]);
    setClass('swordsman'); expect(barPages()).toEqual([[0, 1, 2, 3, 4, 5, 12], [6, 7, 8, 9, 10, 11, 13]]);
  });
});

it('双枪客\'s bot goes to 黏胶弹 when hurt with several coming', () => {
  setBranch('pistol'); setAmmo('fire'); foe(360); foe(420, 210); run(4); h().hp = h().maxHp * 0.3; for (const k in W.D.skills) if (k !== 'ammo') h().cds[k] = 99; expect(gunPick(h())).toBe('ammo'); h().hp = h().maxHp * 0.3; expect(gunPick(h())).toBe('ammo'); press('ammo'); update(STEP); /* within one step, as the bot does */ expect(heroAmmo()).toBe('glue');
});

it('a 残光 is taken only from beside it, its card up: a shot from across the room flies past', () => {
  endDojo(); Object.assign(save, { cls: 'gunner', cleared: 5, finished: true, branch: 'pistol' }); startWell('rogue', 5); W.ents.length = 0; W.projs.length = 0;
  offerBoons(game.well!, (x, y) => Object.assign(makeMon('skeleton', x, y), { kind: 'prop', hp: 1 }) as Mon); const [e] = shards(), near = W.D.well.gear.boonNear; Object.assign(h(), { x: e.x - near - 60, y: e.y, face: 1, state: 'idle', move: null });
  for (let i = 0; i < 3; i++) { press('atk'); run(0.5); } expect(game.well!.boons).toEqual([]); expect(shards()).toHaveLength(3);
  W.ents = shards(); h().x = e.x - near + 6; fillMag(); press('atk'); run(0.4); expect(game.well!.boons).toEqual([e.prop!.who]);
});
it('the walking bot stands within reach of 大工头\'s 冲压 while 芬恩 or 莉拉 is bound, and only then', () => {
  endDojo(); Object.assign(save, { cls: 'gunner', cleared: 3, branch: null }); resetRun(); Object.assign(game, { dungeon: 3 }); enterRoom(W.D.dungeons[3].rooms.length - 1); const b = W.ents.find((e) => e.kind === 'boss') ?? foe(500, 222, 'boss'); b.bid = 'foreman';
  const bound = W.ents.filter((e) => e.prop?.kind === 'captive'); expect(bound).toHaveLength(2); const lure = gunLure(b)!; expect(lure).toBeLessThan(W.D.bosses.foreman.attacks.stamp.reach!); expect(gunPoke(h(), b, 1, () => {})).toBe(false);
  for (const c of bound) c.state = 'lit'; expect(gunLure(b)).toBeNull(); for (const c of bound) c.state = 'idle'; save.cls = 'swordsman'; expect(gunLure(b)).toBeNull();
});

it('stats().branch.still counts the seconds stood on one spot with an enemy up, of `fightT`', () => {
  const b = () => runStats().branch; run(0.5); const t0 = b().fightT; foe(420); run(1); expect(b().fightT - t0).toBeCloseTo(1, 1); expect(b().still).toBeGreaterThan(0.9); const s = b().still; inp.pad = { x: -1, y: 0, run: false }; run(0.5); inp.pad = null; expect(b().still - s).toBeLessThan(0.05);
});
