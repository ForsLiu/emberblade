// `npm run check`: the type check and the unit tests side by side (BACKLOG 187); fails when either does.
import { spawn } from 'node:child_process';

const run = (file, ...args) => new Promise((done) => { spawn(process.execPath, [file, ...args], { stdio: 'inherit' }).on('close', (code) => done(code ?? 1)); });
const codes = await Promise.all([run('node_modules/typescript/bin/tsc', '--noEmit'), run('node_modules/vitest/vitest.mjs', 'run', 'tests/unit/', ...process.argv.slice(2))]);
if (codes[0]) console.error('check: the type check failed (above)');
process.exit(codes.some(Boolean) ? 1 : 0);
