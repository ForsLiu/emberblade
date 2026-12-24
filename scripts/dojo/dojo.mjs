// `npm run dojo -- --branch none --seq "atk,atk,atk,rise,arc,meteor,spin" --seconds 60 --post boss [--seed 1] [--lv 0] [--level 1] [--cls swordsman]`
// (--lv: the weapon's enhance level; --level: the hero's level, BACKLOG 72)
// BACKLOG 42: runs the 修炼场 sequence bot headless (scripts/dojo/dojo.sim.ts, the real game loop, fixed seed) and prints
// a Markdown table. Arguments go to the simulation as DOJO_* environment variables.
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2), env = { ...process.env };
for (let i = 0; i < args.length; i++) {
  const m = /^--(\w+)(?:=(.*))?$/.exec(args[i]);
  if (!m) { console.error('unknown argument: ' + args[i]); process.exit(2); }
  env['DOJO_' + m[1].toUpperCase()] = m[2] ?? args[++i] ?? '';
}
const r = spawnSync('npx', ['vitest', 'run', '--config', 'scripts/dojo/vitest.config.ts', '--disableConsoleIntercept', '--reporter=dot'], { stdio: 'inherit', env, shell: process.platform === 'win32' });
process.exit(r.status ?? 1);
