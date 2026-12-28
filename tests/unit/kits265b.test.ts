// BACKLOG 265b: the 枪手's and the 魔法师's pictures in files of their own (scripts/build/kits.mjs, src/render/kits.ts).
import { afterEach, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { exportsOf, KITS, kitOf, slotCode } from '../../scripts/build/kits.mjs';

const all = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(path.join(dir, f.name)) : f.name.endsWith('.ts') ? [path.resolve(dir, f.name)] : []));

/** Names of a kit that a file uses while it loads (not inside a function, unless that one is called on the spot: `[1].map(() => …)`), and names it hands on. A function called by name while the file loads is not looked into. */
function tooSoon(name: string, code: string): string[] {
  const src = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true), mine = kitOf(name), names = new Set<string>(), bad: string[] = [];
  for (const s of src.statements) {
    if (!ts.isImportDeclaration(s) && !ts.isExportDeclaration(s)) continue;
    const from = s.moduleSpecifier as ts.StringLiteral | undefined; if (!from?.text.startsWith('.')) continue;
    const k = kitOf(path.resolve(path.dirname(name), `${from.text}.ts`)); if (!k || k === mine) continue;
    if (ts.isExportDeclaration(s)) { if (!s.isTypeOnly) bad.push(s.getText()); continue; }
    if (s.importClause?.isTypeOnly) continue;
    const b = s.importClause?.namedBindings; if (!b || !ts.isNamedImports(b)) { bad.push(s.getText()); continue; }
    for (const e of b.elements) if (!e.isTypeOnly) names.add(e.name.text);
  }
  const onTheSpot = (n: ts.Node): boolean => { let p = n.parent; while (ts.isParenthesizedExpression(p)) p = p.parent; return ts.isCallExpression(p); };
  const walk = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n) || (ts.isFunctionLike(n) && !onTheSpot(n))) return;
    if (ts.isIdentifier(n) && names.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) bad.push(n.text);
    ts.forEachChild(n, walk);
  };
  if (names.size) walk(src);
  return bad;
}

it('no file outside a kit uses its names while it loads: in the built page they are not there yet', () => {
  const at = path.resolve('src/render/x.ts');
  expect(tooSoon(at, "import { STAFF } from './staffCards'; const a = { b: STAFF.head };")).toEqual(['STAFF']);
  expect(tooSoon(at, "import { STAFF } from './staffCards'; const a = { b: () => STAFF.head }; function f() { return STAFF; }")).toEqual([]);
  expect(tooSoon(at, "import { STAFF } from './staffCards'; const a = [1].map(() => STAFF.head), b = (() => STAFF)();")).toEqual(['STAFF', 'STAFF']);
  for (const f of all('src')) expect(tooSoon(f, fs.readFileSync(f, 'utf8')), f).toEqual([]);
});

it('every file of a kit is there, in one kit only, and hands out only functions and constants', () => {
  const names = Object.values(KITS).flat(); expect(new Set(names).size).toBe(names.length);
  for (const n of names) { const f = path.resolve('src/render', `${n}.ts`); expect(Object.keys(exportsOf(fs.readFileSync(f, 'utf8'), f)).length, n).toBeGreaterThan(0); }
});

it('a stand-in: functions that do nothing, values not there, until filled', () => {
  const names = exportsOf('export const a = 1, b = [2]; export type T = string; export interface I { x: 1 } export function f(): number { return 3; } export const g = (): number => 4;');
  expect(names).toEqual({ a: false, b: false, f: true, g: true });
  const m = (0, eval)(`(() => { ${slotCode(names).replaceAll('export ', '')}; return { fill, now: () => [a, b, f(), g()] }; })()`) as { fill: (...v: unknown[]) => void; now: () => unknown[] };
  expect(m.now()).toEqual([undefined, undefined, undefined, undefined]);
  m.fill(1, [2], () => 3, () => 4); expect(m.now()).toEqual([1, [2], 3, 4]);
  expect(() => exportsOf('const a = 1; export { a };')).toThrow();
});

afterEach(() => { vi.useRealTimers(); vi.doUnmock('../../src/render/kitParts'); });
it('fetched again until each is in; what waits goes on then, once, and never before', async () => {
  vi.useFakeTimers(); vi.resetModules();
  let tries = 0; const flaky = vi.fn((_tries: number) => (++tries < 3 ? Promise.reject(new Error('no network')) : Promise.resolve())), fine = vi.fn(() => Promise.resolve());
  vi.doMock('../../src/render/kitParts', () => ({ default: [flaky, fine] }));
  const K = await import('../../src/render/kits'), f = vi.fn();
  expect(K.kitsIn()).toBe(false); K.whenKits(f); K.fetchKits();
  await vi.advanceTimersByTimeAsync(1000); expect(flaky).toHaveBeenCalledTimes(1); expect(f).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2000); expect(flaky).toHaveBeenCalledTimes(2); expect(K.kitsIn()).toBe(false);
  await vi.advanceTimersByTimeAsync(2000); expect(K.kitsIn()).toBe(true); expect(f).toHaveBeenCalledTimes(1); expect(fine).toHaveBeenCalledTimes(1);
  expect(flaky.mock.calls).toEqual([[0], [1], [2]]); // another address each time
  const g = vi.fn(); K.whenKits(g); expect(g).toHaveBeenCalledTimes(1);
});
