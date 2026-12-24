// Packs the built page (`npm run build` at the root first) into out/zhuixing-setup.exe, with the game's version number.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const { version } = JSON.parse(readFileSync(at('../package.json'), 'utf8'));
readFileSync(at('../dist/index.html')); // not built yet: stop here
const run = spawnSync(process.execPath, [at('node_modules/electron-builder/cli.js'), ...(process.argv.length > 2 ? process.argv.slice(2) : ['--win']), '--publish', 'never', `-c.extraMetadata.version=${version}`], { cwd: at('.'), stdio: 'inherit' });
process.exit(run.status ?? 1);
