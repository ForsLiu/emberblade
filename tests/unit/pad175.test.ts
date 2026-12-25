// BACKLOG 175 (SPEC M6 15., 验收·手柄): the gamepad as pure steps — the 14 slots, moves held, the walk, the 换剑 panel, the
// focus on a menu, the names written, and what data/pad.json may say.
import { beforeEach, describe, expect, it } from 'vitest';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { inp, readAxes, releaseAll, tap } from '../../src/logic/input';
import { dirOf, faceAction, nav, navRest, navStep, padFight, REST, touched, type PadNow } from '../../src/logic/pad';
import { device, fillWords, padSlot, slotSaid, slotWord } from '../../src/logic/padKeys';
import { nextBox } from '../../src/logic/padNav';
import { emptyBar, keyLabel } from '../../src/logic/skillbar';
import { closeSwap, openSwap, pointed, pickKey, swapOpen } from '../../src/logic/swap';
import { heroWeapon, weaponSpec } from '../../src/logic/saint';
import { startGate } from '../../src/logic/flow';
import { TXT } from '../../src/logic/text';

const at = (down: number[] = [], x = 0, y = 0): PadNow => ({ x, y, down: Array.from({ length: 16 }, (_, i) => down.includes(i)) });
let was: PadNow = REST, ms = 0;
const frame = (now: PadNow, play = true): void => { ms += 16; padFight(was, now, play, ms); was = now; readAxes(); };
const X = 2, A = 0, B = 1, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, UP = 12, LEFT = 14, RIGHT = 15;

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { lv: 50, branch: 'saint', cleared: 11, finished: true }); game.mode = 'play'; device.last = 'key';
  frame(REST); releaseAll(); inp.buf = null; tap.last = { dir: 0, t: -1e9 }; closeSwap(); nav.dir = null;
});

describe('fight', () => {
  it('RB, RT, LB, LT with X, Y, B, A press the 14 slots; alone the four are the fixed moves', () => {
    const ids = Object.keys(W.D.skills).slice(0, 14); save.bar = [...ids];
    let i = 0;
    for (const hold of [RB, RT, LB, LT]) for (const face of [X, Y, B, A]) {
      frame(at([hold])); inp.buf = null; frame(at([hold, face]));
      if (i < 14) { expect([inp.buf, inp.held[ids[i]]]).toEqual([ids[i], true]); frame(at([hold])); expect(inp.held[ids[i]]).toBe(false); } else expect(inp.buf).toBeNull();
      i++; frame(REST);
    }
    for (const [b, a] of [[X, 'atk'], [A, 'jump'], [B, 'roll'], [Y, 'back']] as const) { frame(at([b])); expect([inp.buf, inp.held[a]]).toEqual([a, true]); frame(REST); expect(inp.held[a]).toBe(false); }
    save.bar = emptyBar(); expect(faceAction(at([RB]), X)).toBeNull();
  });
  it('a skill stays held when RB is let go first, and is let go when a panel comes up', () => {
    save.bar = ['guard', ...Array(13).fill(null)];
    frame(at([RB])); frame(at([RB, X])); frame(at([X])); expect([inp.held.guard, !!inp.held.atk]).toEqual([true, false]); frame(REST); expect(inp.held.guard).toBe(false);
    frame(at([RB, X])); frame(at([RB, X]), false); expect([inp.held.guard, inp.pad]).toEqual([false, null]);
    inp.buf = null; frame(at([RB, X])); expect(inp.buf).toBeNull(); // still down from before the panel: not a new press
  });
  it('the stick walks past its dead zone and runs at the end; never faster than the keys', () => {
    frame(at([], 0.2, 0)); expect([inp.ax, inp.run]).toEqual([0, false]);
    frame(at([], 0.5, 0)); expect([inp.ax, inp.run]).toEqual([0.5, false]);
    frame(at([], -1, 0)); expect([inp.ax, inp.run]).toEqual([-1, true]);
    frame(at([], 0, 1)); expect([inp.ay, inp.run]).toEqual([1, false]);
    frame(at([], 1, 1)); expect(Math.hypot(inp.ax, inp.ay)).toBeCloseTo(1); expect(inp.run).toBe(true);
    frame(REST); expect([inp.ax, inp.ay, inp.run]).toEqual([0, 0, false]);
    expect([touched(at([], 0.1, 0.1)), touched(at([], 0.3, 0)), touched(at([A]))]).toEqual([false, true, true]);
  });
  it('the cross walks; tapped twice it runs until let go', () => {
    frame(at([RIGHT])); expect([inp.ax, inp.run]).toEqual([1, false]); frame(REST); frame(at([RIGHT])); expect([inp.ax, inp.run]).toEqual([1, true]);
    frame(REST); expect(tap.runDir).toBe(0); frame(at([LEFT, UP])); expect([inp.ax, inp.ay, inp.run]).toEqual([-1, -1, false]);
  });
  it('the cross let go of while a panel is up does not leave the hero running', () => {
    frame(at([RIGHT])); frame(REST); frame(at([RIGHT])); expect(inp.run).toBe(true);
    frame(at([RIGHT]), false); frame(REST, false); for (let i = 0; i < 60; i++) frame(REST); frame(at([RIGHT])); expect([inp.ax, inp.run]).toEqual([1, false]);
  });
  it('the 换剑 panel: a direction newly pushed points, back in the middle picks (BACKLOG 235), and does not walk the hero until let go', () => {
    save.branch = 'saint'; startGate(); const h = W.hero!; game.mode = 'play'; device.last = 'pad';
    const dir = (id: string) => weaponSpec(id as 'great')!;
    const other = (['great', 'tachi', 'dual', 'light'] as const).find((w) => w !== heroWeapon() && ['left', 'right'].includes(dir(w).dir))!, s = dir(other).dir === 'left' ? -1 : 1;
    frame(at([], -s, 0)); openSwap(h); expect(swapOpen()).toBe(true); frame(at([], -s, 0)); expect(swapOpen()).toBe(true); // held since before it opened
    const was = heroWeapon(); frame(at([], s, 0)); expect([swapOpen(), pointed(), heroWeapon(), inp.ax]).toEqual([true, other, was, 0]); frame(at([], s, 0)); expect(inp.ax).toBe(0);
    frame(REST); expect([swapOpen(), heroWeapon()]).toEqual([false, other]); frame(at([], s, 0)); expect(inp.ax).toBe(s);
    expect((['great', 'tachi', 'dual', 'light'] as const).map(pickKey).sort()).toEqual(['←', '↑', '→', '↓'].sort());
  });
});

describe('menus', () => {
  it('a held direction moves at once, again after `first`, then every `next`', () => {
    const M = W.D.pad.menu, p = at([], 0, 0.8); let n = 0;
    expect(navStep(p, 0.01)).toBe('down'); for (let t = 0; t < M.first - 0.02; t += 0.01) if (navStep(p, 0.01)) n++; expect(n).toBe(0);
    for (let t = 0; t < 0.03 + M.next * 3; t += 0.01) if (navStep(p, 0.01)) n++; expect(n).toBe(4);
    navRest(p); expect(navStep(p, M.first / 2)).toBeNull(); expect(navStep(p, M.first / 2 + 0.01)).toBe('down'); // held since before the menu
    expect(navStep(REST, 0.01)).toBeNull(); expect(dirOf(at([UP], 1, 0))).toBe('up'); expect(dirOf(at([], 0.4, 0))).toBeNull();
  });
  it('the focus goes to the nearest box that way, the same row first', () => {
    const b = (x: number, y: number, w = 40, h = 20) => ({ x, y, w, h }), l = [b(0, 0), b(50, 0), b(100, 0), b(0, 30), b(60, 30, 200)];
    expect([nextBox(l[0], l, 'right'), nextBox(l[1], l, 'right'), nextBox(l[2], l, 'left'), nextBox(l[0], l, 'down'), nextBox(l[2], l, 'down'), nextBox(l[3], l, 'up')]).toEqual([1, 2, 1, 3, 4, 0]);
    expect([nextBox(l[4], [b(0, 60)], 'left'), nextBox(l[4], [b(0, 60)], 'left', true), nextBox(b(0, 0, 40), [b(10, 30, 40)], 'right', true)]).toEqual([-1, 0, -1]); // the row only; columns; not one that overlaps
    expect([nextBox(l[0], l, 'left'), nextBox(l[0], l, 'up'), nextBox(l[4], l, 'down')]).toEqual([-1, -1, -1]);
  });
});

describe('words and data', () => {
  it('names follow what was used last', () => {
    save.bar = ['rise', ...Array(13).fill(null)];
    expect([slotWord(0), slotWord(12), keyLabel('rise')]).toEqual(['A', 'Ctrl', 'A']);
    device.last = 'pad';
    expect(Array.from({ length: 14 }, (_, i) => slotWord(i))).toEqual(['RB+X', 'RB+Y', 'RB+B', 'RB+A', 'RT+X', 'RT+Y', 'RT+B', 'RT+A', 'LB+X', 'LB+Y', 'LB+B', 'LB+A', 'LT+X', 'LT+Y']);
    expect([keyLabel('rise'), slotSaid(12), padSlot(14)]).toEqual(['RB + X', 'LT + X', null]);
    expect(fillWords(TXT.pad.hud)).toBe('左摇杆移动 · 推到底奔跑 · X 攻击 · A 跳 · B 前滚翻 · Y 后跳 · 视图键 技能 · 菜单键 暂停');
    expect(fillWords(TXT.tip.flurryWalk)).toBe('能用左摇杆往前后走。'); expect(fillWords(TXT.skillsPanel.moves[1].desc)).toBe('空中再按 X 是空中斩。');
  });
  it('a layout with one button for two things, or a slot no button reaches, is turned down', () => {
    const bad = (f: (p: typeof DEFAULT_DATA.pad) => void): string => { const d = clone(DEFAULT_DATA); f(d.pad); return dataIssues(d).join(); };
    expect(bad(() => {})).toBe('');
    expect(bad((p) => { p.buttons.jump = 2; })).toContain('同一个键'); expect(bad((p) => { p.groups[0].hold = 9; })).toContain('按住的键');
    expect(bad((p) => { p.groups[3].slots = [12]; })).toContain('0 到 13'); expect(bad((p) => { p.menu.no = 0; })).toContain('同一个键'); expect(bad((p) => { p.run = 0.1; })).toContain('dead');
  });
});
