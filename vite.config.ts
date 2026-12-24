import { defineConfig } from 'vitest/config';
import { execSync } from 'node:child_process';
import pkg from './package.json' with { type: 'json' };

/** The commit being built ('dev' outside a git checkout). */
function commit(): string {
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'dev'; }
}

export default defineConfig({
  // Relative asset paths so the build also works under a GitHub Pages sub-path
  base: './',
  // Written next to every error kept in the browser (src/ui/errors.ts)
  define: { __VERSION__: JSON.stringify(`${pkg.version}+${commit()}`) },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/draw/**/*.test.ts', 'tests/sim/**/*.test.ts'],
    // Threads kept from file to file (BACKLOG 187); tests/setup.ts gives each file its own copy of the game
    pool: 'threads',
    isolate: false,
    setupFiles: ['tests/setup.ts'],
  },
});
