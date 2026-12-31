// `npm run e2e:shard -- 1` runs one of the nine groups of e2e files in tests/e2e/shards.json (BACKLOG 161, 243, 311; CI runs the nine
// side by side). Anything after the number goes on to Playwright (`-- 1 --list`). `npm run e2e` still runs them all.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const shards = JSON.parse(fs.readFileSync('tests/e2e/shards.json', 'utf8')), [n, ...rest] = process.argv.slice(2);
if (!shards[n]?.length) { console.error(`e2e:shard: one of ${Object.keys(shards).join(', ')}`); process.exit(2); }
// Playwright takes file filters as regular expressions: the whole name, so fullrun does not bring anything else along
const files = shards[n].map((f) => `/${f.replaceAll('.', '\\.')}$`);
const r = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...files, ...rest], { stdio: 'inherit' });
process.exit(r.status ?? 1);
