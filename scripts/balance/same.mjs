// `npm run balance:same` (BACKLOG 200): is the swordsman still the one of the saved tables? They
// were v1.0.0's until BACKLOG 232, whose changes (and 231's) the project's owner asked for. Plays `balance -- playthrough --branch all
// --seeds 1,2,3` and `balance -- dojo` again and compares the tables with tests/fixtures/base-swordsman/ line by line; a cell
// that was NaN then is not compared. Only the tables count: the playthrough's own checks are for seeds 1–20, and v1.0.0
// itself misses five of them on three seeds. `--save` writes the tables instead: only when a change to the swordsman was asked for, with a line in DECISIONS.md.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { firstDiffs, tables } from './sameRules.mjs';

const DIR = 'tests/fixtures/base-swordsman';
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
  console.log(diffs.length ? `${name}: ${diffs.length} lines differ from the saved tables` : `${name}: the same as the saved tables (${now.length} lines)`);
  for (const d of diffs.slice(0, 20)) console.log(`  line ${d.line}\n    saved   ${d.was ?? '(nothing)'}\n    now     ${d.now ?? '(nothing)'}`);
  return diffs.length > 0;
}))).some(Boolean);
process.exit(bad ? 1 : 0);
