// BACKLOG 186 (SPEC M7 验收·出错): a frame that throws does not stop the game — the next one runs, the error goes on to the
// console, sixty in a row bring the panel; the last ten errors are kept; the words of the panel are the ones in docs/STORY.md.
import fs from 'node:fs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { addError, ERRORS_KEPT, FRAMES_MAX, guardFrame, readErrors, type ErrorEntry } from '../../src/logic/errorLog';
import * as flow from '../../src/logic/flow';
import { runFrame } from '../../src/logic/frame';
import { TXT } from '../../src/logic/text';

const ok = () => guardFrame(() => 1, () => {}, () => {});
const entry = (msg: string, stack = 'at x') => ({ at: '2026-12-23T00:00:00.000Z', ver: '0.0.0+abc', scene: 'play', dungeon: 1, room: 2, msg, stack });
beforeEach(ok);

describe('guardFrame', () => {
  it('cleans the canvas, passes the error on, and the next frame runs', () => {
    const clean = vi.fn(), stop = vi.fn(), next = vi.fn(() => 1);
    expect(() => guardFrame(() => { throw new Error('once'); }, clean, stop)).toThrow('once');
    guardFrame(next, clean, stop);
    expect([clean.mock.calls.length, stop.mock.calls.length, next.mock.calls.length]).toEqual([1, 0, 1]);
  });
  it('gives up at the 60th in a row, once; one good frame starts the count again', () => {
    const stop = vi.fn(), bad = () => { try { guardFrame(() => { throw new Error('x'); }, () => {}, stop); } catch { /* passed on */ } };
    expect(FRAMES_MAX).toBe(60);
    for (let i = 0; i < 59; i++) bad();
    ok();
    for (let i = 0; i < 59; i++) bad();
    expect(stop).not.toHaveBeenCalled();
    bad(); bad();
    expect(stop).toHaveBeenCalledTimes(1);
  });
  it('a frame without a fixed step (a 120 Hz screen) does not end the row', () => {
    const stop = vi.fn();
    for (let i = 0; i < 60; i++) { try { guardFrame(() => { throw new Error('x'); }, () => {}, stop); } catch { /* passed on */ } guardFrame(() => 0, () => {}, stop); }
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('runFrame', () => {
  afterEach(() => vi.restoreAllMocks());
  it('a step that throws is not run again: the backlog does not pile up behind it', () => {
    runFrame(1); runFrame(0);
    const tick = vi.spyOn(flow, 'tick').mockImplementation(() => { throw new Error('step'); });
    expect(() => runFrame(STEP * 1.01)).toThrow('step');
    tick.mockImplementation(() => {});
    expect(runFrame(0)).toBe(0);
    expect(runFrame(STEP)).toBe(1);
  });
});

describe('the errors kept', () => {
  it('the last ten, the same one in a row counted up in one entry', () => {
    let l: ErrorEntry[] = [];
    for (let i = 0; i < 12; i++) l = addError(l, entry(`e${i}`));
    for (let i = 0; i < 60; i++) l = addError(l, entry('again'));
    expect(ERRORS_KEPT).toBe(10);
    expect(l.map((e) => `${e.msg} ${e.n}`)).toEqual([...[3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => `e${i} 1`), 'again 60']);
    expect(addError(l, entry('again', 'at y')).at(-1)).toMatchObject({ stack: 'at y', n: 1 });
  });
  it('a long stack is cut; what is stored comes back, anything else is dropped', () => {
    const l = addError([], entry('m'.repeat(9999), 's'.repeat(99999)));
    expect(JSON.stringify(l).length).toBeLessThan(4000);
    expect(readErrors(JSON.parse(JSON.stringify(l)))).toEqual(l);
    for (const v of [null, 'x', 7, {}, [null, 3, { msg: 1 }]]) expect(readErrors(v)).toEqual([]);
  });
});

it('the words of the panel are written in “M7 用的文案”', () => {
  const M7 = fs.readFileSync('docs/STORY.md', 'utf8').split('## M7 用的文案')[1].split('\n## ')[0];
  for (const w of Object.values(TXT.crash)) expect(M7).toContain(w);
});
