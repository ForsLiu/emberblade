// BACKLOG 224: the build leaves out what of zod the game does not use and writes `Math.x` and the data shorter (vite.config.ts, scripts/build/). The same
// plugins over the data and its checks, run here: a method some check needs is not among what went, and wrong data is told in the same words.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, loadConfigFromFile, type PluginOption } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { mathModule, shortMath } from '../../scripts/build/mathNames.mjs';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';

type Built = { dataIssues: typeof dataIssues; DEFAULT_DATA: typeof DEFAULT_DATA };
let dir = '', B: Built;
beforeAll(async () => {
  const plugins = (await loadConfigFromFile({ command: 'build', mode: 'production' }))!.config.plugins as PluginOption[];
  const r = await build({ configFile: false, logLevel: 'silent', plugins, build: { write: false, minify: false, lib: { entry: 'src/logic/data.ts', formats: ['es'], fileName: 'x' } } }) as { output: { code: string }[] }[];
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'built224-')); const f = path.join(dir, 'x.mjs'); fs.writeFileSync(f, r[0].output[0].code); B = await import(/* @vite-ignore */ pathToFileURL(f).href) as Built;
}, 30_000);
afterAll(() => { if (dir) fs.unlinkSync(path.join(dir, 'x.mjs')); if (dir) fs.rmdirSync(dir); });

it('the built data is the data, and its checks find nothing wrong with it', () => { expect(B.DEFAULT_DATA).toStrictEqual(DEFAULT_DATA); expect(B.dataIssues(B.DEFAULT_DATA)).toEqual([]); });
it('wrong data is told in the same words', () => {
  const D = DEFAULT_DATA as unknown as Record<string, unknown>;
  for (const k of Object.keys(D)) for (const v of [k.length % 2 ? null : 'x']) { const d = { ...D, [k]: v }; expect(B.dataIssues(d), `${k}: ${JSON.stringify(v)}`).toEqual(dataIssues(d)); }
  for (const f of [(d: typeof DEFAULT_DATA) => { (d.pad as unknown as { zzz: number }).zzz = 1; }, (d: typeof DEFAULT_DATA) => { d.view.res.steps = [2, 3]; }, (d: typeof DEFAULT_DATA) => { d.equipment[3].tier = 9; }, (d: typeof DEFAULT_DATA) => { d.sets.frontier.mark = 'red'; }, (d: typeof DEFAULT_DATA) => { d.well.boons.riposte.need = 'nope'; }]) {
    const d = clone(DEFAULT_DATA); f(d); const want = dataIssues(d); expect(want.length).toBeGreaterThan(0); expect(B.dataIssues(d)).toEqual(want);
  }
});
it('`Math.x` by its short name, and only that', () => {
  expect(shortMath('const a = Math.round(b) + Math.random() + q.Math.max(1); const c = Math.PI;')).toBe("import { math_round, math_PI } from 'virtual:math';\nconst a = math_round(b) + Math.random() + q.Math.max(1); const c = math_PI;"); expect(shortMath('const x = 1;')).toBeNull();
});
it('the page\'s and the canvas\'s names by a constant, in a file that paints the colours used most too (BACKLOG 225); `?.` and an object\'s own keys as they are', () => {
  const draw = "g.globalAlpha = 0.5; g.save(); x.y.beginPath(); a?.stroke(); const c = '#fff6d8', d = '#123457', o = { stroke: 1 };", out = "g[at_globalAlpha] = 0.5; g.save(); x.y[at_beginPath](); a?.stroke(); const c = ";
  expect(shortMath(draw)).toBe(`import { at_globalAlpha, at_beginPath } from 'virtual:math';\n${out}'#fff6d8', d = '#123457', o = { stroke: 1 };`);
  expect(shortMath(draw, true)).toBe(`import { at_globalAlpha, at_beginPath, col_fff6d8 } from 'virtual:math';\n${out}col_fff6d8, d = '#123457', o = { stroke: 1 };`);
  const all = [...mathModule.matchAll(/export const (at|col)_(\w+) = '#?(\w+)';/g)]; expect(all.length).toBeGreaterThan(40); for (const [, , n, v] of all) expect(v).toBe(n);
});
