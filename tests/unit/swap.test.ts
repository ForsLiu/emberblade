// BACKLOG 92 (SPEC M3.6 9.): 换剑 — the four-way panel slows game time to 0.25 and holds the hero; W A S D or the arrows
// (ui/controls.ts asks weaponAt) or a tap picks a weapon with a 1 s cooldown; pressing 换剑 again, 1.2 s of real time or
// the weapon in hand shuts it with no cooldown; a pick is a 连斩心得 stack; the bot's rule; the 修炼场 step `swap:tachi`.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { updateHero } from '../../src/logic/hero';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { chainStacks, heroWeapon, setWeapon } from '../../src/logic/saint';
import { pickWeapon, swapOpen, weaponAt } from '../../src/logic/swap';
import { branchPick } from '../../src/logic/branchBot';
import { barNow, tidyBar } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import { parseStep } from '../../src/logic/dojoRun';
import { TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'saint' | 'blood' | null = 'saint'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  fixSeed(92); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222; tidyBar();
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const SW = () => W.D.skills.swap;
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; W.ents.push(m); return m;
}
/** Presses 换剑 from a standing start and plays one step: the panel opens. */
function open(): void { const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; press('swap'); tick(STEP); }

describe('换剑', () => {
  it('拜凯瑟琳 teaches it; after the 整理 it sits on the bar', () => {
    expect(W.D.branches.saint.sig).toBe('swap');
    expect(SW().from).toEqual({ master: 'katherine' });
    expect(barNow()).toContain('swap');
    expect(W.D.skills.rift.from).toEqual({ core: 'reynard' }); expect(W.D.skills.rift.lv).toBe(20);
  });

  it('the panel slows game time to 0.25 and holds the hero still; real time shuts it after 1.2 s, no cooldown', () => {
    open(); expect(swapOpen()).toBe(true);
    const h = hero(), x0 = h.x, t0 = game.atime;
    keys.ArrowRight = true; for (let i = 0; i < 60; i++) tick(STEP); keys.ArrowRight = false; // 1 s of real time
    expect(game.atime - t0).toBeCloseTo(0.25, 6); expect(h.x).toBe(x0); expect(swapOpen()).toBe(true);
    for (let i = 0; i < 13; i++) tick(STEP);
    expect(swapOpen()).toBe(false); expect(h.cds.swap ?? 0).toBe(0); expect(heroWeapon()).toBe('great');
    const t1 = game.atime; tick(STEP); expect(game.atime - t1).toBeCloseTo(STEP, 9); // back to full speed
  });

  it('W A S D and the arrow keys each pick their weapon with a 1 s cooldown; a pick is a 连斩心得 stack', () => {
    const want = { KeyW: 'great', KeyA: 'tachi', KeyS: 'dual', KeyD: 'light', ArrowUp: 'great', ArrowLeft: 'tachi', ArrowDown: 'dual', ArrowRight: 'light' } as const;
    for (const [code, id] of Object.entries(want)) expect(weaponAt(code), code).toBe(id);
    expect(weaponAt('KeyQ')).toBeNull();
    open(); expect(pickWeapon(weaponAt('KeyA')!)).toBe(true);
    expect(heroWeapon()).toBe('tachi'); expect(swapOpen()).toBe(false); expect(hero().cds.swap).toBeCloseTo(1, 9);
    expect(chainStacks()).toBe(1); expect(runStats().branch.swaps).toBe(1);
    tick(STEP); open(); expect(swapOpen()).toBe(false); // cooling down: no panel
    for (let i = 0; i < 60; i++) tick(STEP);
    open(); pickWeapon(weaponAt('ArrowDown')!); expect(heroWeapon()).toBe('dual');
    expect(runStats().branch.swaps).toBe(2); expect(runStats().moves.swap.uses).toBe(2);
  });

  it('picking the weapon in hand, or pressing 换剑 again, shuts the panel: no change, no cooldown, no stack', () => {
    open(); expect(pickWeapon('great')).toBe(false); expect(swapOpen()).toBe(false);
    expect(hero().cds.swap ?? 0).toBe(0); expect(chainStacks()).toBe(0);
    open(); expect(swapOpen()).toBe(true); press('swap'); tick(STEP);
    expect(swapOpen()).toBe(false); expect(hero().cds.swap ?? 0).toBe(0); expect(heroWeapon()).toBe('great');
  });

  it('while it is open other presses do nothing; hit, the panel shuts', () => {
    open(); press('atk'); tick(STEP); expect(hero().move).toBeNull(); expect(swapOpen()).toBe(true);
    press('rise'); tick(STEP); expect(hero().move).toBeNull();
    hero().state = 'hurt'; hero().stun = 0.3; tick(STEP); expect(swapOpen()).toBe(false);
  });

  it('it opens from a move cancel window too', () => {
    const h = hero(); h.state = 'idle'; h.move = null; press('atk'); tick(STEP);
    const cancel = h.move!.cancel; expect(h.mkey).toBe('atk1');
    while (h.mt < cancel) tick(STEP);
    press('swap'); tick(STEP); expect(swapOpen()).toBe(true); expect(h.move).toBeNull();
  });

  it('a new run starts with 巨剑 and the panel shut', () => {
    open(); pickWeapon('light'); expect(heroWeapon()).toBe('light');
    resetRun(); expect(heroWeapon()).toBe('great'); expect(swapOpen()).toBe(false);
  });

  it('a bot pick not taken goes stale: a later 换剑 by hand opens the panel', () => {
    mon('slime', 160); hero().face = 1; for (const k of ['rise', 'meteor', 'spin', 'arc', 'draw', 'slash', 'cleave', 'drain', 'iceCircle', 'fireCircle']) hero().cds[k] = 99;
    expect(branchPick(hero())).toBe('swap'); tick(STEP); // nothing pressed
    open(); expect(swapOpen()).toBe(true); expect(heroWeapon()).toBe('great');
  });

  it('another branch has no 换剑 panel', () => {
    fresh('blood'); W.D.skills.swap.from = { level: 1 }; tidyBar(); open(); expect(swapOpen()).toBe(false); expect(heroWeapon()).toBeNull();
  });

  it('skill info: no type, the two lines of docs/STORY.md M3.6', () => {
    const info = skillInfo('swap')!, txt = info.lines.map((l) => l.text);
    expect(txt[0]).toBe('剑圣 · 其他');
    expect(txt).toContain(TXT.tip.swapSlow); expect(txt).toContain(TXT.tip.swapChain);
    expect(TXT.tip.swapSlow).toBe('面板开着时，时间变慢。'); expect(TXT.tip.swapChain).toBe('换剑也算一次不同的技能。');
  });
});

describe('the bot and the 修炼场 sequence', () => {
  /** The bot presses within the same step the hero acts in (flow.update: botStep, then updateHero). */
  const botOpen = (): void => { const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; press('swap'); updateHero(h, STEP); };
  const pick = (): string | null => { const h = hero(); h.face = 1; for (const k of ['rise', 'meteor', 'spin', 'arc', 'draw', 'slash', 'cleave', 'drain', 'iceCircle', 'fireCircle']) h.cds[k] = 99; return branchPick(h); };
  it('太刀 close by; 光剑 at a target past 120 px; 双刀 with 3 in front; 巨剑 when a boss winds up close; at most every 4 s', () => {
    const m = mon('slime', 160);
    expect(pick()).toBe('swap'); botOpen(); expect(heroWeapon()).toBe('tachi'); // the bot's pick is taken as the panel opens
    hero().cds.swap = 0; expect(pick()).toBeNull(); // 4 s not yet
    for (let i = 0; i < 60 * 4 * 1.05; i++) { hero().state = 'idle'; tick(STEP); }
    m.x = 100 + 200; hero().x = 100; hero().cds.swap = 0; expect(pick()).toBe('swap'); botOpen(); expect(heroWeapon()).toBe('light');
    for (let i = 0; i < 60 * 4 * 1.05; i++) { hero().state = 'idle'; tick(STEP); }
    setWeapon('great'); hero().x = 100; hero().cds.swap = 0; m.x = 160; mon('slime', 170); mon('slime', 180); expect(pick()).toBe('swap'); botOpen(); expect(heroWeapon()).toBe('dual');
    for (const e of W.ents) e.dead = true;
    for (let i = 0; i < 60 * 4 * 1.05; i++) { hero().state = 'idle'; tick(STEP); }
    const boss = makeMon('boss', 170, 222, 'hawk'); boss.inv = 0; go(boss, 'wind'); boss.cd = 99; W.ents.push(boss);
    hero().x = 100; hero().cds.swap = 0; expect(pick()).toBe('swap'); botOpen(); expect(heroWeapon()).toBe('great');
  });

  it('the sequence takes `swap:tachi`, not an unknown weapon', () => {
    expect(parseStep('swap:tachi')).toBe('swap:tachi');
    expect(() => parseStep('swap:sword')).toThrow();
  });
});
