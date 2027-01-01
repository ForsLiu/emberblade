// BACKLOG 333: both bots of a 龙骑士 who can ride, through 王道关 and 星塔; and whoever never gets off her: struck more, and down more often, than one who changes as he should. The rules: tests/unit/mount333.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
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
import { mounted } from '../../src/logic/mount';
import { bot, setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

const BAR = ['guard', 'bash', 'maul', 'swath', 'dragonBreath', 'dragonRush', 'shape'], SEEDS = [1, 2, 3, 4, 5, 6], mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
function begin(seed: number, lv = 29): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv, cleared: 7, branch: 'dragon' }); save.bar = [...BAR, ...Array(14 - BAR.length).fill(null)] as typeof save.bar; fixSave(); botWear(); fixSeed(seed); }
afterEach(() => { setBot(false); setBranch(null); fixSeed(null); game.god = false; game.dungeon = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 5], ['fast', 6]] as const)('%s: dungeon %i to its end, some of it on her back', (style, d) => {
  begin(333); resetRun(); game.dungeon = d; nextWave(); setBot(true, style); let up = 0; for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) { tick(STEP); if (mounted()) up++; }
  const r = runStats(), b = r.branch; expect(game.mode).toBe('result'); console.log(`[333] ${style}: mount ${(b.formT.mount / b.fightT).toFixed(2)} wings ${(b.formT.wing / b.fightT).toFixed(2)} drill ${(b.formT.drill / b.fightT).toFixed(2)} ward ${(b.formT.ward / b.fightT).toFixed(2)}, ${b.fightT.toFixed(0)} s`); expect(b.formT.mount / b.fightT).toBeGreaterThan(0.05); expect(up).toBeGreaterThan(60);
});

const FOES = ['pack', 'tower', 'buck', 'reynard', 'cyrus'] as const; type Foe = (typeof FOES)[number];
const MOBS: Partial<Record<Foe, readonly MonKind[]>> = { pack: ['skeleton', 'skeleton', 'skeleton'], tower: ['construct', 'echo', 'construct', 'echo'] };
/** `ride`: never off her: at them, 普攻 held, both 龙技 as they are ready. `falls`: how often a full bar of HP was gone in the minute. */
function fight(how: 'play' | 'ride', foe: Foe, seed: number): { dmg: number; falls: number } {
  begin(seed); game.dungeon = 6; resetRun(); bot.guard = true; game.god = true; Object.assign(W.hero!, { x: 400, y: 222, face: 1 }); 
  W.ents = (MOBS[foe]?.map((k, i) => [[90, 150, -140, -190][i], k] as const) ?? [[120, null] as const]).map(([d, k]) => { const m: Mon = k ? makeMon(k, 400 + d, 222) : makeMon('boss', 400 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); game.boss = MOBS[foe] ? null : W.ents[0];
  if (how === 'play') setBot(true, 'walk');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; h.hp = h.maxHp; if (how === 'play') { tick(STEP); continue; } if (!mounted()) setShape('mount');
    const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], dx = t.x - h.x, d = Math.sign(dx) || 1, off = Math.abs(dx), dy = t.y - h.y; inp.held.atk = off < 70 && Math.abs(dy) < 14;
    inp.pad = { x: off > 50 || h.face !== d ? d : 0, y: Math.abs(dy) > 6 ? Math.sign(dy) : 0, run: off > 120 }; if (i % 6 === 0 && Math.abs(dy) < 16 && off < 150) { if ((h.cds.dragonRush ?? 0) <= 0) press('dragonRush'); else if ((h.cds.dragonBreath ?? 0) <= 0) press('dragonBreath'); }
    tick(STEP); inp.pad = null;
  }
  setBot(false); inp.held.atk = false; const s = runStats(), falls = s.dmgTaken / W.hero!.maxHp; game.god = false; return { dmg: s.dmgDealt, falls };
}
it.each(FOES)('a minute on her back without a break (%s): more often down than one who changes', (foe) => {
  const p = SEEDS.map((q) => fight('play', foe, q)), r = SEEDS.map((q) => fight('ride', foe, q)), f = [mean(p.map((x) => x.falls)), mean(r.map((x) => x.falls))]; console.log(`[333] ${foe}: falls ${f[1].toFixed(2)} on her back, ${f[0].toFixed(2)} as he should; damage × ${(mean(r.map((x) => x.dmg)) / mean(p.map((x) => x.dmg))).toFixed(2)}`); expect(f[1]).toBeGreaterThan(f[0]);
});
