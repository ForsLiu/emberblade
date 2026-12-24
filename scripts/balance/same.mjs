// `npm run balance:same` (BACKLOG 200): is the swordsman still the one of v1.0.0? Plays `balance -- playthrough --branch all
// --seeds 1,2,3` and `balance -- dojo` again and compares the tables with tests/fixtures/base-v1.0.0/ line by line; a cell
// that was NaN then is not compared. Only the tables count: the playthrough's own checks are for seeds 1–20, and v1.0.0
// itself misses five of them on three seeds. `--save` writes the tables instead: only ever from a checkout of the tag.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { firstDiffs, tables } from './sameRules.mjs';

const DIR = 'tests/fixtures/base-v1.0.0';
// 修炼场's three files each on their own: together they print in whatever order they finish
const RUNS = { playthrough: ['playthrough', '--branch', 'all', '--seeds', '1,2,3'], dojo: ['dojo.sim'], dojoGear: ['dojoGear.sim'], dojoBoons: ['dojoBoons.sim'] };

const play = (args) => new Promise((done) => {
  let out = '';
  const p = spawn(process.execPath, ['scripts/balance/balance.mjs', ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: undefined } });
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', () => done(out));
});

const save = process.argv.includes('--save');
if (save) fs.mkdirSync(DIR, { recursive: true });
const bad = (await Promise.all(Object.entries(RUNS).map(async ([name, args]) => {
  const out = await play(args), now = tables(out), file = `${DIR}/${name}.txt`;
  if (!now.length) { console.error(`${name}: no tables came out\n${out.slice(-2000)}`); return true; }
  if (save) { fs.writeFileSync(file, `${now.join('\n')}\n`); console.log(`${file}: ${now.length} lines`); return false; }
  const diffs = firstDiffs(fs.readFileSync(file, 'utf8').trimEnd().split('\n'), now);
  console.log(diffs.length ? `${name}: ${diffs.length} lines differ from v1.0.0` : `${name}: the same as v1.0.0 (${now.length} lines)`);
  for (const d of diffs.slice(0, 20)) console.log(`  line ${d.line}\n    v1.0.0  ${d.was ?? '(nothing)'}\n    now     ${d.now ?? '(nothing)'}`);
  return diffs.length > 0;
}))).some(Boolean);
process.exit(bad ? 1 : 0);
