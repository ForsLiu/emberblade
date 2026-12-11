// `npm run balance -- playthrough [--branch blood|rune|saint|all] [--seeds 1,2,3]` (BACKLOG 53)
// vitest refuses unknown options, so `--name value` pairs become environment variables (BRANCH, SEEDS, …) and the rest
// (the file filter: playthrough, bosses) goes to vitest.
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2), env = { ...process.env }, rest = [];
for (let i = 0; i < args.length; i++) {
  const m = /^--(\w+)(?:=(.*))?$/.exec(args[i]);
  if (m) env[m[1].toUpperCase()] = m[2] ?? args[++i] ?? '';
  else rest.push(args[i]);
}
const r = spawnSync('npx', ['vitest', 'run', '--config', 'scripts/balance/vitest.config.ts', '--disableConsoleIntercept', ...rest], { stdio: 'inherit', env, shell: process.platform === 'win32' });
process.exit(r.status ?? 1);
