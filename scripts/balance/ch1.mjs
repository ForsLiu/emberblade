// `npm run balance:ch1 [-- --seeds 1,2,3] [--cls gunner|mage] [--alone]` (BACKLOG 213, 258, SPEC M8, M9 验收 平衡 · 第一章): the class's chapter 1
// (default: 枪手) next to the 剑士's (`--alone`: not him), seeds 1–20, in parts side by side; then 巡井 right after 拜师, 20 runs a branch (`--no-well` leaves it out). The tables and
// checks are ch1Report.mjs. Every part plays with its own fixed seeds, so how it is split changes nothing.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { report } from './ch1Report.mjs';

const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? null : args[i + 1]; };
const seeds = (opt('seeds') ?? Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const who = opt('cls') ?? 'gunner', classes = [...new Set([...(args.includes('--alone') ? [] : ['swordsman']), who])], n = Math.max(1, os.availableParallelism()), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ch1-'));
const D = JSON.parse(fs.readFileSync('data/classes.json', 'utf8'));
const jobs = [];
const split = (xs, k) => Array.from({ length: k }, (_, i) => xs.filter((_, j) => j % k === i)).filter((x) => x.length);
if (!args.includes('--no-well') && who !== 'swordsman') for (const b of D.find((c) => c.id === who).branches) for (const part of split(Array.from({ length: 20 }, (_, i) => i + 1), 2)) jobs.push({ cls: who, well: b, seeds: part });
for (const cls of classes) for (const part of split(seeds, Math.min(seeds.length, n * 2))) jobs.push({ cls, seeds: part });

const run = (j, i) => new Promise((done, fail) => {
  const out = path.join(dir, `${i}.json`); let said = '';
  const p = spawn('npx', ['vitest', 'run', '--config', 'scripts/balance/vitest.config.ts', 'ch1.sim'], { env: { ...process.env, CLS: j.cls, SEEDS: j.seeds.join(','), OUT: out, ...(j.well ? { WELL: j.well } : {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => { said += d; }); p.stderr.on('data', (d) => { said += d; });
  p.on('close', () => { if (!fs.existsSync(out)) fail(new Error(said.slice(-3000))); else done({ ...j, got: JSON.parse(fs.readFileSync(out, 'utf8')) }); });
});
const results = []; let next = 0;
await Promise.all(Array.from({ length: n }, async () => { while (next < jobs.length) { const i = next++; results[i] = await run(jobs[i], i); } }));
fs.rmSync(dir, { recursive: true });
const of = (cls) => results.filter((r) => r.cls === cls && !r.well).flatMap((r) => r.got).sort((a, b) => a.seed - b.seed);
const wells = {}; for (const r of results) if (r.well) (wells[r.well] ??= []).push(...r.got);
const bad = report({ sword: of('swordsman'), cls: who, runs: who === 'swordsman' ? [] : of(who), wells });
if (bad.length) { console.log('\n没过：\n' + bad.join('\n')); process.exit(1); }
console.log('\n全部通过');
