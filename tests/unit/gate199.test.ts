// BACKLOG 199 (SPEC M7 验收“不拖慢 PR”): the version put on Releases, and the merge step of ci.yml, which nobody here may change.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { expect, it } from 'vitest';

const read = (f: string): string => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

it('the version is 1.0.0 or later, the same in the lock file: Releases keeps a copy under v{version}', () => {
  const v = JSON.parse(read('package.json')).version as string, lock = JSON.parse(read('package-lock.json'));
  expect(v).toMatch(/^[1-9]\d*\.\d+\.\d+$/); expect([lock.version, lock.packages[''].version]).toEqual([v, v]);
});
it('automerge in ci.yml is letter for letter what it was at the end of M6', () => {
  const ci = read('.github/workflows/ci.yml'), at = ci.indexOf('\n  automerge:\n') + 1; expect(at).toBeGreaterThan(0);
  expect(createHash('sha256').update(ci.slice(at)).digest('hex')).toBe('b5e50cfdae8483db9971e9c3749689b02f7972b68545f7b4a65c972e68230f92');
});
