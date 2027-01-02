// BACKLOG 281 (SPEC M10 4.): an enemy's `face` is set through turnTo, whom it is after comes from aimOf (logic/face.ts). Read off the source: a file that is not on
// the list below and sets a `face` itself fails.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { aimOf, turnTo } from '../../src/logic/face';
import { makeHero, makeMon } from '../../src/logic/combat';
import { W } from '../../src/logic/state';

const DIR = 'src/logic/';
const code = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const SETS = /\.face\s*[-+*]?=(?!=)|Object\.assign\([^{;]*\{[^};]*(?<!\.)\bface\s*[:,}]/;
const own = (s: string): string[] => s.trim().split(/\s+/);
/** Files that set a `face` of their own, all of them no enemy in a fight (SPEC M10 4.). */
const FREE = [
  ...own('bees machines clockGear ironGuard knight commander colossus gatling spirits boonMage runeEpics pistolGear'), // what the hero calls or builds
  ...own('hero mage bond turnBack bot choice draw held guard guardBot stag shade decoy twinShade burrow'), // the hero himself (burrow: 钻地, BACKLOG 325; shade: 影步, BACKLOG 284), his 影分身 (BACKLOG 294) and the shadow of 影缚 (297)
  ...own('flow dojoFoes'), // as something is made
  ...own('bossEnd bossPause staff absorb gate gunYard wandYard knifeYard shieldYard lake learn train props shadeKid abyss boons'), // scenes, things, people who fight no more
];
/** In the files of enemies, line for line: the only ones. */
const LINES: Record<string, RegExp[]> = {
  face: [/^export function turnTo\(/],
  boss: [/^case 'seated':/], // 鲍尔 at his table
  dojo: [/^Object\.assign\(e, \{ x: P\.hx/, /^Object\.assign\(h, \{ x: START_X/], // 一键复位
  seat: [/^Object\.assign\(e, \{ x: p\.x \+ W\.D\.props\.host/], // 鲍尔 sat down
  back: [/^if \(inp\.ax\) \{ if \(inp\.ax === began\.ax\) owed = .* h\.face = Math\.sign\(m\.x - h\.x\);$/, /^export function facePast\(h: Hero\)/], // he himself, turned to whom he has gone past (BACKLOG 282, 287)
  pet: [/^export function petBack\(/, /^P\.face = l\.x >= /, /^const k = 1 - Math\.exp\(.*P\.face = at \|\| f \?/], // 火花, whom nobody strikes (BACKLOG 324)
  mount: [/^Object\.assign\(S, \{ x: h\.x, y: h\.y, face: h\.face \}\);/], // which way he looked when last on her: for the drawing (BACKLOG 333)
  dragonGear: [/^h\.face = D\.ram \? f : -f; halt\(h\);/, /^if \(T\.home && !T\.home\.done && /], // he himself: 龙突 back the way he went, and facing them again at the end of it (BACKLOG 340)
  might: [/^if \(again\) inp\.buf = null; const f = h\.face; startMove\(/], // he himself: the shield shoved the way it stood (BACKLOG 334)
  shapes: [/^startMove\(h, K, 'shape', true\); h\.face = f;$/], // he himself: 换形 does not turn him
  knives: [/^if \(u >= 1\) \{ if \(Math\.abs\(m\.x - e\.x\) > 1\) e\.face = /], // he himself, down from 坠刺
  knifeSets: [/^e\.vx = 0; e\.vy = 0; e\.x = Math\.min\(roomX\(O\.x0 .*e\.face = Math\.sign\(O\.x - e\.x\);$/], // he himself, going round somebody (BACKLOG 291)
  ammo: [/^Object\.assign\(p, \{ back: true/], // a bullet on its way back
};
/** Where the files of enemies may ask for the hero himself: whom a blow lands on, is there one at all, what he himself does. How each such line begins; any other must ask aimOf. */
const HERO: Record<string, string[]> = {
  monsters: ['const hero = W.hero;'], bandits: ['const h = W.hero!, half'], beetle: [], clockGolem: [], mobs4: ['const h = W.hero!, tip'],
  mobs5: ['const h = W.hero, x0', 'const h = W.hero, L'], mobs6: ['const h = W.hero, L'], mobs7: ['const { end, lane } = leapPath(e, A), h = W.hero!;'], walk: [],
  boss: ['if (boxHit(e, A.box!, W.hero!))', 'const h = W.hero!, box', 'const h = W.hero!; e.vx = 0;', 'const w = windOf(e, A), h = W.hero, drag'],
  victor: ['const t = bound()?.x ?? (W.hero ? aimOf(e).x', 'const h = W.hero, s = e.safe'], pluck: ['export const draggable', 'const d = A.drag!, h = W.hero!;'], marks: ['const h = W.hero;'],
  projectiles: ['const srcKey', 'const castOf', 'const his = e === W.hero', 'if (e === W.hero) strikeSpots', 'const hero = W.hero, L', 'const hero = W.hero, box', 'const hero = W.hero, z = blastZone', 'const hero = W.hero, A = p.A;',
    'const hit = (): boolean => hitTarget(W.hero!', 'const hp0 = m.hp, hit', "if (got && gun && p.src === 'atk3') boonHeavy(W.hero!"],
  dojo: ['const y = W.hero?.y', 'const h = W.hero; if (!game.dojo ||', 'const P = e.post!', 'const run = game.dojo, h = W.hero;'],
};
const asks = (name: string, text: string): string[] => code(text).split('\n').map((l) => l.trim()).filter((l) => l.includes('W.hero') && !HERO[name].some((b) => l.startsWith(b)));
const strays = (name: string, text: string): string[] =>
  FREE.includes(name) ? [] : code(text).split('\n').map((l) => l.trim()).filter((l) => SETS.test(l) && !LINES[name]?.some((r) => r.test(l)));
const read = (n: string): string => fs.readFileSync(`${DIR}${n}.ts`, 'utf8');
const all = fs.readdirSync(DIR).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));

describe('turnTo and aimOf (BACKLOG 281)', () => {
  it('no enemy\'s `face` is set but through turnTo', () => {
    expect(all.length).toBeGreaterThan(100); expect(all.flatMap((n) => strays(n, read(n)).map((l) => `${n}: ${l}`))).toEqual([]);
  });
  it('one written back is found; every name and line on the list is still needed', () => {
    const t = read('mobs4'), was = "turnTo(e, dx >= 0 ? 1 : -1, 'look');"; expect(t).toContain(was);
    expect(strays('mobs4', t.replace(was, 'e.face = dx >= 0 ? 1 : -1;'))).toEqual(['e.face = dx >= 0 ? 1 : -1;']);
    expect(FREE.filter((n) => !SETS.test(code(read(n))))).toEqual([]);
    for (const [n, l] of Object.entries(LINES)) for (const r of l) expect(code(read(n)).split('\n').some((s) => r.test(s.trim()) && SETS.test(s)), `${n} ${r}`).toBe(true);
  });
  it('an enemy asks aimOf where to go, not the hero', () => {
    for (const n of Object.keys(HERO)) { expect(asks(n, read(n)), n).toEqual([]); for (const b of HERO[n]) expect(code(read(n)).split('\n').some((l) => l.trim().startsWith(b)), `${n}: ${b}`).toBe(true); }
    let n = 0; // every aimOf there is, put back one at a time, is found
    for (const f of Object.keys(HERO)) { const l = code(read(f)).split('\n'); l.forEach((q, i) => { if (!q.includes('aimOf(e)')) return; n++; expect(asks(f, l.map((o, j) => (j === i ? q.replaceAll('aimOf(e)', 'W.hero!') : o)).join('\n')), q).toHaveLength(1); }); }
    expect(n).toBeGreaterThan(20);
  });
  it('all three kinds just turn; the one it is after is the hero', () => {
    const h = (W.hero = makeHero()), m = makeMon('slime', 300, 222);
    for (const why of ['look', 'move', 'hit'] as const) for (const d of [1, -1]) { turnTo(m, d, why); expect(m.face).toBe(d); }
    expect(aimOf(m)).toBe(h);
  });
});
