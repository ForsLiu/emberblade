// BACKLOG 332: both bots of a 龙骑士 who has her wings too, through 王道关 (the fast one) and 灰烬林; and whoever stays up in the air for as long as he can: a poor way to fight. The rules: tests/sim/wing332rules.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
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
import { setShape } from '../../src/logic/shapes';
import { aloft } from '../../src/logic/wings';
import { bot, setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

const BAR = ['guard', 'bash', 'maul', 'swath', 'dragonBreath', 'dragonRush', 'shape'], SEEDS = [1, 2, 3, 4, 5, 6], mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
function begin(seed: number, lv = 24): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv, cleared: 7, branch: 'dragon' }); save.bar = [...BAR, ...Array(14 - BAR.length).fill(null)] as typeof save.bar; fixSave(); botWear(); fixSeed(seed); }
afterEach(() => { setBot(false); setBranch(null); fixSeed(null); game.god = false; game.dungeon = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 5], ['fast', 5]] as const)('%s: dungeon %i to its end, his wings some of it, off the floor and back', (style, d) => {
  begin(332); resetRun(); game.dungeon = d; nextWave(); setBot(true, style); let up = 0, high = 0; for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) { tick(STEP); if (aloft(W.hero!)) { up++; high = Math.max(high, W.hero!.z); } }
  const r = runStats(), b = r.branch; expect(game.mode).toBe('result'); console.log(`[332] ${style}: wings ${(b.formT.wing / b.fightT).toFixed(2)} drill ${(b.formT.drill / b.fightT).toFixed(2)} ward ${(b.formT.ward / b.fightT).toFixed(2)}, ${b.fightT.toFixed(0)} s`); expect(b.formT.wing / b.fightT).toBeGreaterThan(0.05); expect(up).toBeGreaterThan(60); expect(high).toBeLessThan(120);
});

const FOES = ['pack', 'buck', 'reynard'] as const; type Foe = (typeof FOES)[number];
/** `sky`: up again the moment he may, a cut whenever somebody is in reach, one more jump on the way down, the shield held up there, 空中冲刺 and 俯冲 as they are ready. */
type How = 'play' | 'sky' | /** … and 俯冲 as soon as it is ready, however near they are */ 'greedy';
function fight(how: How, foe: Foe, seed: number): { dmg: number; hurt: number; air: number; still: number } {
  begin(seed); game.dungeon = 5; resetRun(); bot.guard = true; game.god = true; Object.assign(W.hero!, { x: 400, y: 222, face: 1 }); let air = 0, hang = 0, was = 0;
  W.ents = (foe === 'pack' ? [90, 150, -140] : [120]).map((d) => { const m: Mon = foe === 'pack' ? makeMon('skeleton', 400 + d, 222) : makeMon('boss', 400 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); game.boss = foe === 'pack' ? null : W.ents[0];
  if (how === 'play') setBot(true, 'walk'); else setShape('wing');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; h.hp = h.maxHp; if (h.z > 0) air++; if (h.z > 0 && Math.abs(h.z - was) < 0.01) hang++; was = h.z; if (how === 'play') { tick(STEP); continue; }
    const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], dx = t.x - h.x, d = Math.sign(dx) || 1, off = Math.abs(dx), dy = t.y - h.y, q = aloft(h); inp.held.atk = false; inp.held.guard = h.state === 'guard' && h.z > 0;
    inp.pad = { x: off > 44 || (h.face !== d && h.state !== 'guard') ? d : 0, y: Math.abs(dy) > 8 ? Math.sign(dy) : 0, run: off > 120 };
    if (!q) { if (off < 90 && ['idle', 'walk', 'run'].includes(h.state)) press('jump'); }
    else if ((h.cds.dragonRush ?? 0) <= 0 && q.cuts >= 3) press('dragonRush');
    else if (off < 62 && q.cuts < 3 && h.face === d && h.vz < 120) { if (i % 3 === 0) press('atk'); }
    else if (h.vz < 0 && !q.again) press('jump');
    else if (h.vz < 0 && h.z < 30 && (h.cds.dragonBreath ?? 0) <= 0 && (off > 70 || how === 'greedy')) press('dragonBreath');
    else if (h.vz < -40 && (h.cds.guard ?? 0) <= 0 && q.up === 0) { press('guard'); inp.held.guard = true; }
    tick(STEP); inp.pad = null;
  }
  setBot(false); inp.held.atk = false; inp.held.guard = false; const s = runStats(); game.god = false; return { dmg: s.dmgDealt, hurt: s.dmgTaken / W.hero!.maxHp, air: air / 3600, still: hang / 3600 };
}
const over = (how: How, foe: Foe): ReturnType<typeof fight> => { const l = SEEDS.map((q) => fight(how, foe, q)), m = (k: 'dmg' | 'hurt' | 'air' | 'still'): number => mean(l.map((x) => x[k])); return { dmg: m('dmg'), hurt: m('hurt'), air: m('air'), still: m('still') }; };
it.each(FOES)('up in the air for a minute (%s): eight tenths of the damage at the most, by a boss half as much again struck, by small ones no less for the same damage done, held still up there half of it at the most (QUESTIONS Q233)', (foe) => {
  const p = over('play', foe); for (const how of ['sky', 'greedy'] as const) { const r = over(how, foe); console.log(`[332] ${how} ${foe}: ${(r.dmg / p.dmg).toFixed(2)} of the damage, off the floor ${r.air.toFixed(2)}, held still up there ${r.still.toFixed(2)}, struck ${r.hurt.toFixed(2)} (plays: ${p.hurt.toFixed(2)})`);
    expect(r.air, 'he does stay up').toBeGreaterThan(0.6); expect.soft(r.dmg / p.dmg, how).toBeLessThanOrEqual(0.8); if (foe === 'pack') expect.soft(r.hurt / p.hurt / (r.dmg / p.dmg), `${how}: for the same damage done`).toBeGreaterThanOrEqual(1); else expect.soft(r.hurt / p.hurt, how).toBeGreaterThanOrEqual(1.5); expect.soft(r.still, how).toBeLessThanOrEqual(0.5); }
});
