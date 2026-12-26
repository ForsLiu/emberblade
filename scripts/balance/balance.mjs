// `npm run balance -- playthrough [--cls swordsman] [--branch blood|rune|saint|all] [--seeds 1,2,3] [--rogue]` (BACKLOG 53, 157)
// vitest refuses unknown options, so `--name value` pairs become environment variables (BRANCH, SEEDS, …) and the rest
// (the file filter: playthrough, bosses) goes to vitest.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2), env = { ...process.env }, rest = [];
for (let i = 0; i < args.length; i++) {
  const m = /^--(\w+)(?:=(.*))?$/.exec(args[i]);
  // a flag with no value (`--rogue`, BACKLOG 157) is '1'; it never takes the next flag as its value
  if (m) env[m[1].toUpperCase()] = m[2] ?? (args[i + 1] === undefined || args[i + 1].startsWith('--') ? '1' : args[++i]);
  else rest.push(args[i]);
}
const VITEST = ['vitest', 'run', '--config', 'scripts/balance/vitest.config.ts', '--disableConsoleIntercept'], shell = process.platform === 'win32';
// BACKLOG 228: a playthrough of many seeds (or 你的影子's nine trios) is played in parts side by side (each seed and branch has its own fixed seeds: how it is
// split changes nothing); the last run reads them (PARTS) and prints the tables and checks. `--cls gunner --branch all` plays the 剑士's
// three branches too, to compare with (`--alone`: not those).
const { BRANCH, SEEDS, CLS } = env;
const only = rest.length === 1 ? rest[0].replace(/\.sim$/, '') : '', classes = JSON.parse(fs.readFileSync('data/classes.json', 'utf8'));
const mine = classes.find((c) => c.id === (CLS ?? 'swordsman'))?.branches ?? [], branches = BRANCH && BRANCH !== 'all' ? [BRANCH] : mine, todo = [];
if (only === 'playthrough' && BRANCH) {
  const jobs = branches.map((b) => ({ CLS: CLS ?? '', BRANCH: b }));
  if (BRANCH === 'all' && CLS && CLS !== 'swordsman' && !env.ALONE) for (const b of classes.find((c) => c.id === 'swordsman').branches) jobs.push({ CLS: 'swordsman', BRANCH: b });
  for (const s of (SEEDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',')) for (const j of jobs) todo.push({ name: `${j.BRANCH}-${s}`, env: { ...j, SEEDS: s } });
}
if (only === 'shadow') for (const b of branches) for (const k of ['usual', 'far', 'near']) todo.push({ name: `${b}-${k}`, env: {} });
if (todo.length > 1) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'play-')); let failed = false;
  await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism()) }, async () => {
    for (let p = todo.shift(); p && !failed; p = todo.shift()) await new Promise((done) => {
      let said = ''; const c = spawn('npx', [...VITEST, `${only}.sim`], { stdio: ['ignore', 'pipe', 'pipe'], shell, env: { ...env, ...p.env, PART: path.join(dir, p.name) } });
      c.stdout.on('data', (d) => { said += d; }); c.stderr.on('data', (d) => { said += d; });
      c.on('close', (code) => { if (code) { failed = true; console.error(`${p.name}:\n${said.slice(-3000)}`); } done(); });
    });
  }));
  if (failed) { fs.rmSync(dir, { recursive: true }); process.exit(1); }
  env.PARTS = dir;
}
const r = spawnSync('npx', [...VITEST, ...rest], { stdio: 'inherit', env, shell });
if (env.PARTS) fs.rmSync(env.PARTS, { recursive: true });
process.exit(r.status ?? 1);
