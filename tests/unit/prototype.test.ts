import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// BACKLOG 01: the game ships the prototype unchanged until BACKLOG 02 splits it into modules.
describe('project entry', () => {
  it('index.html is the prototype, unchanged', () => {
    const game = fs.readFileSync('index.html', 'utf8');
    const proto = fs.readFileSync('prototype/index.html', 'utf8');
    expect(game).toBe(proto);
  });

  it('exposes the debug hook the tests rely on', () => {
    const game = fs.readFileSync('index.html', 'utf8');
    expect(game).toContain('window.__ember=');
  });
});
