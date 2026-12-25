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
  /** `secs` seconds of frames, one in `every` of them slow (0: none); the steps gone down to. */
  const run = (r: Res, secs: number, every: number, dpr = 3, fighting = true): number[] => { const out: number[] = []; for (let t = 0, i = 0; t < secs; i++) { const dt = every && i % every === 0 ? SLOW : FAST; t += dt; if (resFrame(r, dt, fighting, dpr)) out.push(r.cap); } return out; };
  it('a step at a time, two seconds each, down to 1 and no further, when a quarter of the frames is slow', () => {
    expect(DEFAULT_DATA.view.res).toEqual({ steps: [3, 2, 1.5, 1], secs: 2, slow: 0.022, share: 0.25 });
    const r = newRes(); expect(run(r, 1.9, 1)).toEqual([]); expect(run(r, 0.2, 1)).toEqual([2]); expect(run(r, 1.7, 1)).toEqual([]); expect(run(r, 10, 1)).toEqual([1.5, 1]); expect(r.cap).toBe(1);
    expect(run(newRes(), 2.2, 4)).toEqual([2]);
  });
  it('not for one slow frame in five, not in a menu, and never up again', () => {
    expect(run(newRes(), 30, 5)).toEqual([]);
    const r = newRes(); expect(run(r, 30, 1, 3, false)).toEqual([]); expect(run(r, 1.5, 1)).toEqual([]); run(r, 0.1, 0, 3, false); expect(run(r, 1.5, 1)).toEqual([]); // a pause starts the two seconds over
    run(r, 0.6, 1); expect(r.cap).toBe(2); run(r, 0.1, 0, 3, false); expect(run(r, 60, 0)).toEqual([]); expect(r.cap).toBe(2);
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

it('the built page: at most 560 KB zipped (480 until BACKLOG 225, QUESTIONS Q199), nothing from another site, “正在点灯……” before the script runs', async () => {
  const out = await build({ logLevel: 'silent', build: { write: false } }) as { output: { fileName: string; type: string; code?: string; source?: string | Uint8Array }[] };
  const text = out.output.map((f) => [f.fileName, f.type === 'chunk' ? f.code! : typeof f.source === 'string' ? f.source : Buffer.from(f.source!).toString('latin1')] as const);
  const size = text.reduce((n, [, t]) => n + gzipSync(t).length, 0); expect(size).toBeGreaterThan(200_000); expect(size).toBeLessThanOrEqual(560 * 1024);
  const html = text.find(([n]) => n === 'index.html')![1];
  expect(html).toMatch(/<div id="loading"[^>]*>正在点灯……<\/div>/); expect(fs.readFileSync('docs/STORY.md', 'utf8').split('## M7 用的文案')[1]).toContain('正在点灯……');
  // an address in an SVG's xmlns or a library's comment is a name, not a request
  for (const [n, t] of text) { expect(t.match(/(?:src|href)=["']?https?:|url\(["']?https?:|(?:fetch|import|WebSocket|EventSource)\(["'`](?:https?|wss?):/g), n).toBeNull(); }
}, 30_000);
