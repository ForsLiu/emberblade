// `npm run balance:same` (BACKLOG 200, 243, 278, 311): are the swordsman, the gunner, the mage and the assassin still the ones of the saved tables? The swordsman's
// were v1.0.0's until BACKLOG 232, whose changes (and 231's) the project's owner asked for; the gunner's are v1.1.0's, the mage's v1.2.0's, the assassin's v1.3.0's. Plays
// `balance -- playthrough --branch all --seeds 1,2,3` and `balance -- dojo` again for each and compares the tables with
// tests/fixtures/base-<class>/ line by line; a cell that was NaN then is not compared. Only the tables count: the playthrough's
// own checks are for seeds 1–20, and v1.0.0 itself misses five of them on three seeds. `--cls gunner` compares one class only.
// `--save` writes the tables instead: only when a change to that class was asked for, with a line in DECISIONS.md.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { firstDiffs, sameArgs, tables } from './sameRules.mjs';

// 修炼场's three files each on their own: together they print in whatever order they finish
const RUNS = { playthrough: ['playthrough', '--branch', 'all', '--seeds', '1,2,3'], dojo: ['dojo.sim'], dojoGear: ['dojoGear.sim'], dojoBoons: ['dojoBoons.sim'] };

const play = (args) => new Promise((done) => {
  let out = '';
  const p = spawn(process.execPath, ['scripts/balance/balance.mjs', ...args], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: undefined } });
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', () => done(out));
});

const { classes, save, wrong } = sameArgs(process.argv.slice(2));
if (wrong) { console.error(`balance:same: ${wrong}`); process.exit(2); }
let bad = false;
// one class after the other: each playthrough already takes every core
for (const cls of classes) {
  const dir = `tests/fixtures/base-${cls}`;
  if (save) fs.mkdirSync(dir, { recursive: true });
  const failed = await Promise.all(Object.entries(RUNS).map(async ([name, args]) => {
    const out = await play([...args, '--cls', cls]), now = tables(out), file = `${dir}/${name}.txt`, what = `${cls} ${name}`;
    if (!now.length) { console.error(`${what}: no tables came out\n${out.slice(-2000)}`); return true; }
    if (save) { fs.writeFileSync(file, `${now.join('\n')}\n`); console.log(`${file}: ${now.length} lines`); return false; }
    const diffs = firstDiffs(fs.readFileSync(file, 'utf8').trimEnd().split('\n'), now);
    console.log(diffs.length ? `${what}: ${diffs.length} lines differ from the saved tables` : `${what}: the same as the saved tables (${now.length} lines)`);
    for (const d of diffs.slice(0, 20)) console.log(`  line ${d.line}\n    saved   ${d.was ?? '(nothing)'}\n    now     ${d.now ?? '(nothing)'}`);
    return diffs.length > 0;
  }));
  bad ||= failed.some(Boolean);
}
process.exit(bad ? 1 : 0);
