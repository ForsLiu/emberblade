// BACKLOG 188 (SPEC M7 验收·没走步不重画、自动降清晰度; 加载): how often a picture is needed, when the canvas gets coarser, and what
// the built page weighs and shows before its script runs.
import { packData } from '../../scripts/build/packData.mjs';
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { runFrame } from '../../src/logic/frame';
import { newRes, resFrame, type Res } from '../../src/logic/res';
import { game, W } from '../../src/logic/state';

beforeEach(() => { W.D = clone(DEFAULT_DATA); });

describe('a picture only after a step', () => {
  it('at 120 frames a second: as many frames with a step as steps, every other one', () => {
    game.mode = 'title'; runFrame(1); runFrame(0);
    let drawn = 0, steps = 0; for (let i = 0; i < 1200; i++) { const n = runFrame(STEP / 2 + 1e-9); steps += n; if (n > 0) drawn++; }
    expect(drawn).toBe(steps); expect(Math.abs(drawn - 600)).toBeLessThanOrEqual(1);
  });
  it('the loop draws on a step, or when the canvas was cleared', () => {
    expect(fs.readFileSync('src/main.ts', 'utf8')).toContain('if (n > 0 || drawn.stale || game.frozen) { drawn.stale = false; timed(render); }');
  });
});

describe('the canvas gets coarser', () => {
  const FAST = 1 / 60, SLOW = 1 / 30;
  /** `secs` seconds of frames as long as `lens` says for the step in use. */
  const steps = (r: Res, secs: number, lens: Record<number, number>): number[] => { const out: number[] = []; for (let t = 0; t < secs;) { const dt = lens[r.cap]; t += dt; if (resFrame(r, dt, true, 3)) out.push(r.cap); } return out; };
  /** `secs` seconds of frames, one in `every` of them slow (0: none); the steps gone down to. */
  const run = (r: Res, secs: number, every: number, dpr = 3, fighting = true): number[] => { const out: number[] = []; for (let t = 0, i = 0; t < secs; i++) { const dt = every && i % every === 0 ? SLOW : FAST; t += dt; if (resFrame(r, dt, fighting, dpr)) out.push(r.cap); } return out; };
  it('a step at a time, two seconds each, down to 1 and no further, when a quarter of the frames is slow', () => {
    expect(DEFAULT_DATA.view.res).toEqual({ steps: [3, 2, 1.5, 1], secs: 2, slow: 0.022, share: 0.25, gain: 0.9 });
    // a phone that is really slow: each step makes its frames shorter
    const r = newRes(), lens = { 3: 0.05, 2: 0.04, 1.5: 0.03, 1: 0.025 }; expect(steps(r, 1.9, lens)).toEqual([]); expect(steps(r, 0.2, lens)).toEqual([2]); expect(steps(r, 1.7, lens)).toEqual([]); expect(steps(r, 10, lens)).toEqual([1.5, 1]); expect(r.cap).toBe(1);
    expect(run(newRes(), 2.2, 4)).toEqual([2]);
  });
  it('not for one slow frame in five, not in a menu, and never up again', () => {
    expect(run(newRes(), 30, 5)).toEqual([]);
    const r = newRes(); expect(run(r, 30, 1, 3, false)).toEqual([]); expect(run(r, 1.5, 1)).toEqual([]); run(r, 0.1, 0, 3, false); expect(run(r, 1.5, 1)).toEqual([]); // a pause starts the two seconds over
    run(r, 0.6, 1); expect(r.cap).toBe(2); run(r, 0.1, 0, 3, false); expect(run(r, 60, 0)).toEqual([]); expect(r.cap).toBe(2);
  });
  it('30 frames a second whatever the step (a phone saving power, Q190, BACKLOG 227): down once, back, and never again', () => {
    const r = newRes(); expect(run(r, 2.1, 1)).toEqual([2]); expect(run(r, 1.7, 1)).toEqual([]); expect(run(r, 0.4, 1)).toEqual([3]); expect(run(r, 120, 1)).toEqual([]); run(r, 1, 0, 3, false); expect(run(r, 60, 1)).toEqual([]); expect(r.cap).toBe(3);
    // the second step is the one that does not help: only that one is taken back
    const q = newRes(); expect(steps(q, 20, { 3: 0.05, 2: 0.034, 1.5: 0.034, 1: 0.034 })).toEqual([2, 1.5, 2]); expect(q.cap).toBe(2);
    // few enough slow frames after the step: it helped, even if the average hardly moved
    const few = newRes(); expect(run(few, 2.2, 3)).toEqual([2]); expect(run(few, 20, 6)).toEqual([]); expect([few.cap, few.done]).toEqual([2, false]);
    // the slowest machines: 0.2 s a frame, then 0.11 s, and on down
    expect(steps(newRes(), 30, { 3: 0.2, 2: 0.11, 1.5: 0.08, 1: 0.06 })).toEqual([2, 1.5, 1]);
    // one hang of half a second while it is tried out: still a help
    const h = newRes(); expect(steps(h, 2.1, { 3: 1 / 30, 2: 0.025, 1.5: 0.016, 1: 0.016 })).toEqual([2]); resFrame(h, 0.5, true, 3); expect(steps(h, 6, { 3: 1 / 30, 2: 0.025, 1.5: 0.016, 1: 0.016 })).toEqual([1.5]);
    // a pause before it is known: still being tried out afterwards
    const p = newRes(); run(p, 2.1, 1); run(p, 1, 0, 3, false); expect(run(p, 1.9, 1)).toEqual([]); expect(run(p, 0.2, 1)).toEqual([3]);
  });
  it('one long hang is one slow frame', () => { const r = newRes(); run(r, 1.5, 0); expect(resFrame(r, 5, true, 3)).toBe(false); expect(run(r, 5, 0)).toEqual([]); });
  it('from what the screen has: 2 goes to 1.5; a screen of 1 has nothing to give', () => {
    expect(run(newRes(), 2.1, 1, 2)).toEqual([1.5]); expect(run(newRes(), 2.1, 1, 2.6)).toEqual([2]); expect(run(newRes(), 30, 1, 1)).toEqual([]);
  });
  it('steps out of order are told', () => { const d = clone(DEFAULT_DATA); d.view.res.steps = [2, 3]; expect(dataIssues(d).join()).toContain('从大到小'); });
});

it('data/*.json as the built page has it (scripts/build/packData.mjs, BACKLOG 223): the same, field for field', () => {
  for (const f of fs.readdirSync('data')) { const t = fs.readFileSync(`data/${f}`, 'utf8'); expect((0, eval)(`(${packData(f.replace('.json', ''), t)})`), f).toStrictEqual(JSON.parse(t)); }
  expect((0, eval)(packData('equipment', '[{"a":1,"b":0},{"a":null,"c":[1,{"d-e":"`${x}"}]},{"a":""}]'))).toStrictEqual([{ a: 1, b: 0 }, { a: null, c: [1, { 'd-e': '`${x}' }] }, { a: '' }]);
});

it('the built page: at most 789 KB zipped before the title is up, 941 KB with every class (QUESTIONS Q199, BACKLOG 265b, 278, 297, 311, 330, 340), nothing from another site, “正在点灯……” before the script runs', async () => {
  const out = await build({ logLevel: 'silent', build: { write: false } }) as { output: { fileName: string; type: string; code?: string; source?: string | Uint8Array; isEntry?: boolean; imports?: string[]; dynamicImports?: string[] }[] };
  const text = out.output.map((f) => [f.fileName, f.type === 'chunk' ? f.code! : typeof f.source === 'string' ? f.source : Buffer.from(f.source!).toString('latin1')] as const);
  const size = (keep: (name: string) => boolean): number => text.reduce((n, [f, t]) => n + (keep(f) ? gzipSync(t).length : 0), 0);
  const entry = out.output.find((f) => f.isEntry)!, later = entry.dynamicImports!;
  expect(later.map((f) => f.replace(/-.{8}\.js$/, '') /* (the hash may have a - in it) */).sort()).toEqual(['assets/kit_assassin' /* BACKLOG 282 */, 'assets/kit_gunner', 'assets/kit_knight' /* BACKLOG 317 */, 'assets/kit_late', 'assets/kit_mage']); expect(entry.imports).toEqual([]);
  const first = size((f) => !later.includes(f)); expect(first).toBeGreaterThan(200_000); expect(first).toBeLessThanOrEqual(789 * 1024);
  expect(size(() => true)).toBeLessThanOrEqual(941 * 1024);
  const html = text.find(([n]) => n === 'index.html')![1];
  expect(html).toMatch(/<div id="loading"[^>]*>正在点灯……<\/div>/); expect(fs.readFileSync('docs/STORY.md', 'utf8').split('## M7 用的文案')[1]).toContain('正在点灯……');
  // an address in an SVG's xmlns or a library's comment is a name, not a request
  for (const [n, t] of text) { expect(t.match(/(?:src|href)=["']?https?:|url\(["']?https?:|(?:fetch|import|WebSocket|EventSource)\(["'`](?:https?|wss?):/g), n).toBeNull(); }
}, 30_000);
