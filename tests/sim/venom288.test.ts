// BACKLOG 288 (SPEC M10 9., 自动战斗): both bots put on what a 毒牙 has and settle it; the 修炼场 sequence, every skill of it with its row; all the 飞刀 thrown and then only round and round does not pay; fifty enemies full of poison within a step's time.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { barNow, tidyLayout } from '../../src/logic/skillbar';
import { endDojo, posts, setClass, setHeroLv } from '../../src/logic/dojo';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { afflict } from '../../src/logic/afflict';
import { inp, press } from '../../src/logic/input';
import { beltNow, stickIn } from '../../src/logic/knives';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { coat, layersOn } from '../../src/logic/venom';
import { isSkillKey, setBranch } from '../../src/logic/branch';
import { bot, setBot } from '../../src/logic/bot';

beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; });
afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** 40 s of a Lv20 毒牙 before a pack or 老霍克, nobody falling. */
function fight(style: 'walk' | 'fast', boss: boolean, seed: number): ReturnType<typeof runStats> {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, lv: 20, cleared: 5, branch: 'venom' }); save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'fang', 'sand', 'detonate', ...Array(7).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; game.god = true; W.ents = [];
  for (const x of boss ? [560] : [430, 470, 520]) { const m = boss ? makeMon('boss', x, 222, 'hawk') : makeMon('skeleton', x, 230); Object.assign(m, { inv: 0, hp: 2e6, maxHp: 2e6 }); go(m, 'idle'); W.ents.push(m); if (boss) game.boss = m; }
  setBot(true, style); for (let i = 0; i < 60 * 40; i++) tick(STEP); setBot(false); return runStats();
}
/** 60 s of `seq` at the 修炼场 before a boss-size post. */
function dojo(seq: string[], each?: () => void): ReturnType<typeof runStats> {
  Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('venom'); let done = false; fixSeed(1); startRun({ seq, seconds: 60, post: 'boss' }, () => { done = true; }); for (let i = 0; i < 36000 && !done; i++) { each?.(); tick(STEP); } return runStats();
}
describe('毒牙 played by the bots', () => {
  it.each(['walk', 'fast'] as const)('%s: sand and poison on, then the snap, with all he can put on in the first chapter', (style) => {
    const row: string[] = []; for (const boss of [false, true]) { const l = [5, 6].map((s) => fight(style, boss, s)), sum = (f: (s: (typeof l)[number]) => number): number => l.reduce((a, s) => a + f(s), 0), n = sum((s) => s.branch.detonates), mean = sum((s) => s.branch.kinds) / sum((s) => s.branch.snapped), dot = sum((s) => s.branch.dotDmg + s.branch.settleDmg) / sum((s) => s.dmgDealt);
      row.push(`${boss ? '老霍克' : '骷髅兵'}: 引爆 ${n}, ${mean.toFixed(2)} sorts, 持续 + 引爆 ${dot.toFixed(2)}`); expect(n, `${style} ${boss}`).toBeGreaterThanOrEqual(5); expect(mean, `${style} ${boss}`).toBeGreaterThan(boss ? 1.9 : 1.4); expect(dot).toBeGreaterThan(0.12); }
    console.log(`[288] ${style}: ${row.join('; ')}`);
  });
  it('his sequence: his skills on the bar by 整理, each step\'s row; thrown and then only round and round (`seqKite`): the first count of it', () => {
    const seq = DEFAULT_DATA.dojo.seq.venom.split(','), s = dojo(seq); expect(barNow()).toEqual(tidyLayout()); for (const k of ['sweep', 'smoke', 'knifeFan', 'jabs', 'fang', 'sand', 'detonate'] as const) expect(save.bar).toContain(k);
    for (const k of seq.filter((q) => isSkillKey(q))) expect(s.moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(s.moves.coat.dmg).toBeGreaterThan(0); expect(s.branch.detonates).toBeGreaterThan(3); endDojo();
    // round and round it, 150 px off: every 飞刀 as soon as it is back on the belt
    Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('venom'); fixSeed(1); startRun({ seq: ['wait:60'], seconds: 60, post: 'boss' }); const p = posts()[0]; let was = 0;
    for (let i = 0; i < 3600; i++) { const h = W.hero!; if (['idle', 'walk', 'run'].includes(h.state)) { h.x = p.x - 150; h.y = p.y; h.face = 1; if (beltNow()!.left && i - was > 6) { was = i; press('atk'); } } tick(STEP); }
    const kite = runStats(); expect(kite.branch.thrown).toBeGreaterThan(30); console.log(`[288] seq ${(s.dmgDealt / 60).toFixed(1)}/s, thrown and round and round ${(kite.dmgDealt / 60).toFixed(1)}/s = ${(kite.dmgDealt / s.dmgDealt).toFixed(2)}`); expect(kite.dmgDealt / s.dmgDealt).toBeLessThanOrEqual(0.5); // (the line, 0.45, is BACKLOG 293's: three of his skills are still to come)
  });
});
it('fifty enemies, fifty layers and six 飞刀 in each, all of them ticking: a step within 4 ms', () => {
  Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(30); setBranch('venom'); for (const e of posts()) e.remove = true; tick(STEP);
  for (let i = 0; i < 50; i++) { const m = makeMon('skeleton', 100 + (i % 25) * 34, 200 + (i % 5) * 12); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e8, maxHp: 1e8 }); W.ents.push(m); }
  const all = W.ents.filter((e) => e.kind === 'skeleton'); all.forEach((m, i) => { stickIn(m, 6); for (let k = 0; k < 50; k++) coat(m, 1, 'atk1'); m.coat!.t = (i % 30) / 60; for (const s of ['bleed', 'burn', 'blind', 'numb'] as const) afflict(m, s, 'fang', 30); });
  for (let i = 0; i < 60; i++) tick(STEP); expect(layersOn(all[0])).toBeGreaterThan(50); const took: number[] = []; for (let i = 0; i < 240; i++) { const t = performance.now(); tick(STEP); took.push(performance.now() - t); }
  took.sort((a, b) => a - b); console.log(`[288] fifty of them: a step ${took[120].toFixed(2)} ms, 95th ${took[228].toFixed(2)} ms`); expect(took[228]).toBeLessThanOrEqual(4);
});
