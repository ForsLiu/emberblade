// BACKLOG 101 (SPEC M4 1.): 换剑 pressed during a move's recovery waits in the input buffer; a select key (W A S D, the
// arrows) pressed after it is kept as the pick, not pressed as a skill, and the panel takes it as it opens. With no 换剑
// waiting the select keys are skill keys as before.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type WeaponId } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { heroWeapon, setWeapon } from '../../src/logic/saint';
import { selectKey, swapOpen, weaponAt } from '../../src/logic/swap';
import { dropSkill, keyAction, tidyBar } from '../../src/logic/skillbar';
import { isSkillKey } from '../../src/logic/branch';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: 'saint', cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  fixSeed(101); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222; tidyBar();
  if (!save.bar![7]) dropSkill('draw', save.bar!.indexOf('draw'), 7); // W on 拔刀术, as in reports/M3.6-剑士新设计.md
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
/** Skills the select keys sit on (W A S D on the bar): none of them may be cast. */
const SELECT = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const skillUses = (): number => SELECT.reduce((n, c) => { const a = keyAction(c); return n + (a && isSkillKey(a) ? runStats().moves[a]?.uses ?? 0 : 0); }, 0);
/** X X X: plays until the third swing (atk3) is in its recovery, `early` s of move time before its cancel window opens. */
function chainToAtk3(early: number): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null;
  const ready = (): boolean => h.mkey === 'atk3' && h.mt >= h.move!.cancel - early;
  for (let i = 0; i < 200 && !ready(); i++) { if (h.mkey !== 'atk3') press('atk'); tick(STEP); }
  expect(h.mkey).toBe('atk3'); expect(h.mt).toBeLessThan(h.move!.cancel); expect(h.mt).toBeGreaterThan(h.move!.hits![0].t);
}

describe('换剑 and the input buffer', () => {
  it('the select keys sit on skills: without the fix they would cast them', () => {
    for (const c of SELECT) { const a = keyAction(c); expect(a && isSkillKey(a), c).toBe(true); }
  });

  for (const delay of [0, 0.1, 0.2, 0.3]) {
    it(`换剑 in 重劈's recovery, a select key ${delay} s later: the chosen weapon, no skill cast`, () => {
      for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']) {
        fresh(); const want = weaponAt(code)! as WeaponId;
        setWeapon(want === 'tachi' ? 'great' : 'tachi'); // a different one in hand, so the pick is a change
        chainToAtk3(0.15); const before = skillUses();
        press('swap'); // in the browser: the key the 换剑 slot is on
        for (let t = 0; t < delay - 1e-9; t += STEP) tick(STEP);
        if (!selectKey(code)) { const a = keyAction(code); if (a) press(a); } // ui/controls.ts: a key not taken is pressed as usual
        for (let i = 0; i < 90; i++) tick(STEP);
        expect(heroWeapon(), `${code} +${delay}`).toBe(want);
        expect(swapOpen()).toBe(false); expect(runStats().branch.swaps).toBe(1);
        expect(skillUses(), `${code} +${delay}`).toBe(before);
      }
    });
  }

  it('no 换剑 in the buffer: A presses the skill on the A slot', () => {
    const a = keyAction('KeyA')!; expect(isSkillKey(a)).toBe(true);
    hero().state = 'idle'; expect(selectKey('KeyA')).toBe(false);
    press(a); tick(STEP); expect(hero().mkey ?? hero().state).not.toBe('idle'); expect(runStats().moves[a]?.uses ?? 0).toBe(1);
  });

  it('a kept pick goes with its 换剑: turned down on cooldown, the next 换剑 opens the panel with nothing picked', () => {
    hero().cds.swap = 5; chainToAtk3(0.15); press('swap'); expect(selectKey('KeyA')).toBe(true);
    for (let i = 0; i < 60; i++) tick(STEP);
    expect(swapOpen()).toBe(false); expect(heroWeapon()).toBe('great');
    hero().cds.swap = 0; hero().state = 'idle'; hero().move = null; hero().mkey = null;
    press('swap'); tick(STEP); expect(swapOpen()).toBe(true); expect(heroWeapon()).toBe('great');
  });

  it('standing still: 换剑 then a select key works as before (the panel is open, the key picks)', () => {
    hero().state = 'idle'; press('swap'); tick(STEP); expect(swapOpen()).toBe(true);
    expect(selectKey('KeyS')).toBe(true); expect(heroWeapon()).toBe('dual'); expect(swapOpen()).toBe(false);
  });
});
