// Guards the project rules from CLAUDE.md: logic never touches the browser, and code files stay small.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const files = (dir: string): string[] => (fs.readdirSync(dir, { recursive: true }) as string[])
  .filter((f) => f.endsWith('.ts')).map((f) => path.join(dir, f));

describe('code structure', () => {
  it('logic modules do not use the DOM, browser globals or browser-side modules', () => {
    const banned = /\b(document|window|localStorage|navigator|requestAnimationFrame|matchMedia|performance|HTMLElement)\b|from '\.\.\/(render|ui|audio)/;
    const code = (f: string) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const bad = files('src/logic').filter((f) => banned.test(code(f)));
    expect(bad).toEqual([]);
  });

  it('random numbers only come from src/logic/rng.ts', () => {
    const bad = files('src').filter((f) => !f.endsWith(path.join('logic', 'rng.ts')) && /Math\.random/.test(fs.readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });

  it('no source file is over 400 lines', () => {
    const long = files('src').map((f) => [f, fs.readFileSync(f, 'utf8').split('\n').length] as const).filter(([, n]) => n > 400);
    expect(long).toEqual([]);
  });

  it('index.html loads the module entry and keeps the debug hook', () => {
    expect(fs.readFileSync('index.html', 'utf8')).toContain('<script type="module" src="./src/main.ts"></script>');
    expect(fs.readFileSync('src/main.ts', 'utf8')).toContain('installDebugApi(win)');
  });

  it('every browser test is in exactly one of the five shards CI runs', () => {
    const shards = JSON.parse(fs.readFileSync('tests/e2e/shards.json', 'utf8')) as Record<string, string[]>;
    expect(Object.values(shards).flat().sort()).toEqual(fs.readdirSync('tests/e2e').filter((f) => f.endsWith('.spec.ts')).sort());
    expect(fs.readFileSync('.github/workflows/ci.yml', 'utf8')).toContain(`shard: [${Object.keys(shards).join(', ')}]`);
  });
});
