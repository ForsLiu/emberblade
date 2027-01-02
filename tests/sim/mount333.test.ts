// BACKLOG 333: both bots of a 龙骑士 who can ride, through 王道关 and 星塔; and what it is worth never to get off her (QUESTIONS Q234). The rules: tests/sim/mount333rules.test.ts.
// (Run by itself: `npx vitest run tests/sim/mount333.test.ts --testTimeout=20000`, as check:sim does; the 审判庭地牢 pack plays five ways, some 10 s on a busy machine.)
import { afterEach, expect, it } from 'vitest';
import { inert, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { runStats } from '../../src/logic/stats';
import { heroShape, setShape } from '../../src/logic/shapes';
import { mounted } from '../../src/logic/mount';
import { bot, setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

const BAR = ['guard', 'bash', 'maul', 'swath', 'dragonBreath', 'dragonRush', 'dragonMight', 'shape'], SEEDS = [1, 2, 3, 4, 5, 6], mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
function begin(seed: number, lv = 30 /* (龙威 too, BACKLOG 334) */): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv, cleared: 8, branch: 'dragon' }); save.bar = [...BAR, ...Array(14 - BAR.length).fill(null)] as typeof save.bar; fixSave(); botWear(); fixSeed(seed); }
afterEach(() => { setBot(false); setBranch(null); fixSeed(null); game.god = false; game.dungeon = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 5], ['fast', 6]] as const)('%s: dungeon %i to its end, some of it on her back', (style, d) => {
  begin(333); resetRun(); game.dungeon = d; nextWave(); setBot(true, style); let up = 0; for (let i = 0; i < 60 * 1100 /* (only so that it ends: this seed takes 979 s in all with 赛勒斯 no longer held where he is, 893 before BACKLOG 339b) */ && game.mode === 'play'; i++) { tick(STEP); if (mounted()) up++; }
  const r = runStats(), b = r.branch; expect(game.mode).toBe('result'); console.log(`[333] ${style}: mount ${(b.formT.mount / b.fightT).toFixed(2)} wings ${(b.formT.wing / b.fightT).toFixed(2)} drill ${(b.formT.drill / b.fightT).toFixed(2)} ward ${(b.formT.ward / b.fightT).toFixed(2)}, ${b.fightT.toFixed(0)} s`); expect(b.formT.mount / b.fightT).toBeGreaterThan(0.05); expect(up).toBeGreaterThan(60);
});

/** `play`: the walking bot, which changes and guards as he should. The others are one pair of hands, quicker than a person's: `ride` never off her; `dip` up whenever one of the two 龙技 is ready, for the charge and the fire, a drill as both cool; `drill` a drill
 *  the whole time. QUESTIONS Q234: what each may be worth. */
type How = 'play' | 'ride' | 'dip' | 'arts' | 'drill';
type Foe = 'pack' | 'court' | 'tower' | 'buck' | 'reynard' | 'cyrus';
const MOBS: Partial<Record<Foe, readonly MonKind[]>> = { pack: ['skeleton', 'skeleton', 'skeleton'], tower: ['construct', 'echo', 'construct', 'echo'], court: ['inquisitor', 'guard', 'inquisitor', 'guard'] }, AT = [90, 150, -140, -190];
function hands(how: How, i: number): void {
  const h = W.hero!, cd = (k: string): number => (h.cds as Record<string, number>)[k] ?? 0, foes = W.ents.filter((e) => !e.dead && e.state !== 'spawn'); if (!foes.length) return;
  const t = foes.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], dx = t.x - h.x, d = Math.sign(dx) || 1, off = Math.abs(dx), dy = t.y - h.y, calm = ['idle', 'walk', 'run'].includes(h.state) || (h.state === 'move' && h.mt >= (h.move?.cancel ?? 0));
  if (how === 'ride') { if (!mounted()) setShape('mount'); }
  else if (calm && cd('shape') <= 0) { const want = how === 'drill' ? 'drill' : cd('dragonRush') <= 0 || cd('dragonBreath') <= 0 ? 'mount' : 'drill', K = W.D.skills.shape; if (heroShape() !== want && h.mp >= K.mp) { h.mp -= K.mp; h.cds.shape = K.cd; setShape(want); } }
  const up = mounted(); inp.held.atk = off < (up ? 70 : 60) && Math.abs(dy) < 14; inp.pad = { x: off > (up ? 50 : 42) || h.face !== d ? d : 0, y: Math.abs(dy) > 6 ? Math.sign(dy) : 0, run: off > 120 };
  if ((up || how === 'drill') && i % 6 === 0 && Math.abs(dy) < 16 && off < 150) { if (cd('dragonRush') <= 0) press('dragonRush'); else if (cd('dragonBreath') <= 0) press('dragonBreath'); else if (cd('dragonMight') <= 0 && off < (up ? 100 : 80)) press('dragonMight'); }
  if (how === 'arts' && !up && i % 6 === 3 && Math.abs(dy) < 16 && off < 46) for (const k of ['bash', 'maul', 'swath'] as const) if (cd(k) <= 0) { press(k); break; }
}
/** One step, his HP full again before it. */
function step(how: How, i: number): void { const h = W.hero!; h.hp = h.maxHp; if (how !== 'play') hands(how, i); tick(STEP); inp.pad = null; }
function done(): { dmg: number; falls: number } { setBot(false); inp.held.atk = false; const s = runStats(); game.god = false; return { dmg: s.dmgDealt, falls: s.dmgTaken / W.hero!.maxHp }; }
/** A minute against what cannot be felled. `falls`: how often a full bar of HP was gone in it. */
function minute(how: How, foe: Foe, seed: number): { dmg: number; falls: number } {
  begin(seed); game.dungeon = 6; resetRun(); bot.guard = true; game.god = true; Object.assign(W.hero!, { x: 400, y: 222, face: 1 }); const mob = MOBS[foe];
  W.ents = (mob?.map((k, i) => [AT[i], k] as const) ?? [[120, null] as const]).map(([d, k]) => { const m: Mon = k ? makeMon(k, 400 + d, 222) : makeMon('boss', 400 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); game.boss = mob ? null : W.ents[0];
  if (how === 'play') setBot(true, 'walk'); for (let i = 0; i < 60 * 60; i++) step(how, i); return done();
}
const all = (how: How, foe: Foe): { dmg: number; falls: number } => { const l = SEEDS.map((q) => minute(how, foe, q)); return { dmg: mean(l.map((x) => x.dmg)), falls: mean(l.map((x) => x.falls)) }; };

it.each(['buck', 'reynard', 'cyrus'] as const)('%s for a minute on her back without a break: down three times as often and more, and no harder than the same hands with a drill (QUESTIONS Q234)', (foe) => {
  const p = all('play', foe), r = all('ride', foe), q = all('drill', foe); console.log(`[333] ${foe}: falls ${r.falls.toFixed(2)} on her back, ${p.falls.toFixed(2)} as he should; damage × ${(r.dmg / p.dmg).toFixed(2)}, of a drill's ${(r.dmg / q.dmg).toFixed(2)}`);
  expect.soft(r.falls).toBeGreaterThanOrEqual(3 * p.falls); expect.soft(r.falls).toBeGreaterThanOrEqual(0.5); expect.soft(r.dmg).toBeLessThanOrEqual(q.dmg * (foe === 'buck' ? 1.1 : 1)); // (a drill no longer holds 巴克 where he is, BACKLOG 339b: what it does to him is less, what is done on her back the same)
});
it.each(['tower', 'pack'] as const)('a few small ones (%s): a charge and off again is worth more than staying up there, and much more than never getting on', (foe) => {
  const r = all('ride', foe), d = all('dip', foe), q = all('drill', foe); console.log(`[333] ${foe}: of dip's damage ride ${(r.dmg / d.dmg).toFixed(2)} drill ${(q.dmg / d.dmg).toFixed(2)}; falls ride ${r.falls.toFixed(2)} dip ${d.falls.toFixed(2)} drill ${q.falls.toFixed(2)}`);
  expect.soft(r.dmg / d.dmg).toBeLessThanOrEqual(0.97); expect.soft(d.dmg / q.dmg).toBeGreaterThanOrEqual(1.2); if (foe === 'tower') expect.soft(r.falls).toBeGreaterThanOrEqual(d.falls);
});
it('审判庭地牢\'s two 审判官 and two 晨曦卫兵: off her again and at them with all he has, he deals about as much as one who stays up there, and that one is not spared much (BACKLOG 334)', () => {
  const r = all('ride', 'court'), a = all('arts', 'court'), q = all('drill', 'court'), d = all('dip', 'court'), p = all('play', 'court'); console.log(`[334] court: of his damage ride ${(r.dmg / a.dmg).toFixed(2)} drill ${(q.dmg / a.dmg).toFixed(2)}; falls ride ${r.falls.toFixed(2)} arts ${a.falls.toFixed(2)} drill ${q.falls.toFixed(2)}; 普攻 alone when off her ${(r.dmg / d.dmg).toFixed(2)}, falls ${d.falls.toFixed(2)}; the walking bot ${(r.dmg / p.dmg).toFixed(2)}, falls ${p.falls.toFixed(2)}`);
  expect.soft(r.dmg / a.dmg).toBeLessThanOrEqual(1.05); expect.soft(r.falls).toBeGreaterThanOrEqual(0.7 * a.falls);
});
/** A dungeon as it is, to its boss's door, its small ones with a fifth of their HP (he wears little): s with somebody to fight. */
function rooms(how: How, d: number, lv: number, seed: number): { t: number; falls: number } {
  begin(seed, lv); for (const m of Object.values(W.D.monsters)) m.hp *= 0.2; resetRun(); game.dungeon = d; nextWave(); bot.guard = true; game.god = true; if (how === 'play') setBot(true, 'walk'); let f = 0, i = 0; const boss = (): boolean => W.ents.some((e) => e.kind === 'boss');
  for (; i < 60 * 400 && game.mode === 'play' && !boss(); i++) { const h = W.hero!, on = W.ents.some((e) => !e.dead && !inert(e.kind) && e.state !== 'spawn'); if (on) f++; if (on || how === 'play') { step(how, i); continue; } h.hp = h.maxHp; inp.held.atk = false; inp.pad = { x: 1, y: h.y > 226 ? -1 : h.y < 218 ? 1 : 0, run: true }; tick(STEP); inp.pad = null; }
  expect(boss(), `${how} ${seed}: at the boss's door`).toBe(true); return { t: f / 60, falls: done().falls };
}
it.each([[6, 27], [7, 31]] as const)('dungeon %i at Lv %i, never off her: struck more, and no sooner through', (d, lv) => {
  const p = SEEDS.map((q) => rooms('play', d, lv, q)), r = SEEDS.map((q) => rooms('ride', d, lv, q)), f = [p, r].map((l) => mean(l.map((x) => x.falls))), t = [p, r].map((l) => mean(l.map((x) => x.t))); console.log(`[333] dungeon ${d}: falls ${f[1].toFixed(2)} on her back, ${f[0].toFixed(2)} as he should; ${t[1].toFixed(0)} s, ${t[0].toFixed(0)} s`);
  expect.soft(f[1]).toBeGreaterThanOrEqual(1.4 * f[0]); expect.soft(t[1]).toBeGreaterThanOrEqual(0.9 * t[0]);
});
