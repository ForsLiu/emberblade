// BACKLOG 289 (SPEC M10 9., 自动战斗): both bots mark somebody, lay traps and have them trodden on, most of what they deal goes into the 猎物; the 修炼场 sequence; standing behind two traps and only shooting does not pay (the first count of it: the line is BACKLOG 293's).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { barNow, tidyLayout } from '../../src/logic/skillbar';
import { endDojo, setClass, setHeroLv } from '../../src/logic/dojo';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { isSkillKey, setBranch } from '../../src/logic/branch';
import { bot, setBot } from '../../src/logic/bot';
import { trapsNow } from '../../src/logic/traps';
import { tickFacing, turned } from './turning';

beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; });
afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

let CAMP = false;
type How = 'walk' | 'fast' | /** two traps ahead, then only 普攻 from behind them, not a step */ 'camp';
/** So many s of a Lv20 猎人 before a pack or a boss, nobody falling, his HP full all the time. */
function fight(how: How, foe: 'pack' | 'hawk' | 'buck' | 'harold', seed: number, secs = 40): { s: ReturnType<typeof runStats>; hurt: number } {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, lv: 20, cleared: 5, branch: 'hunter' }); save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'beartrap', 'arrowRain', 'brand', ...Array(7).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; game.god = true; W.ents = [];
  for (const x of foe === 'pack' ? how === 'camp' || CAMP ? [470, 530, 240] : [560, 620, 680] : [540]) { const m = foe === 'pack' ? makeMon('skeleton', x, 226) : makeMon('boss', x, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); W.ents.push(m); if (foe !== 'pack') game.boss = m; } Object.assign(W.hero!, { x: 380, y: 224, face: 1 });
  if (how !== 'camp') setBot(true, how);
  for (let i = 0; i < 60 * secs; i++) {
    const h = W.hero!; let d = 0; h.hp = h.maxHp; if (how === 'camp') { const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; d = Math.sign(t.x - h.x) || 1; inp.held.atk = true; if ((h.cds.beartrap ?? 0) <= 0 && h.mp > 25 && h.state !== 'hurt' && trapsNow().filter((q) => !q.bit).length < 2) press('beartrap'); }
    if (d) tickFacing(h, d); else tick(STEP);
  }
  setBot(false); inp.held.atk = false; const s = runStats(); return { s, hurt: s.dmgTaken / W.hero!.maxHp };
}
describe('猎人 played by the bots', () => {
  it.each(['walk', 'fast'] as const)('%s: a 猎物 at once, traps trodden on, arrows driven in', (style) => {
    const row: string[] = []; for (const foe of ['pack', 'hawk'] as const) { const l = [5, 6].map((q) => fight(style, foe, q).s), sum = (f: (s: (typeof l)[number]) => number): number => l.reduce((a, s) => a + f(s), 0), all = sum((s) => s.dmgDealt), traps = sum((s) => s.branch.traps), prey = sum((s) => s.branch.preyDmg) / all;
      row.push(`${foe}: traps ${traps}, pinned ${sum((s) => s.branch.pinned)}, 陷阱 ${(sum((s) => s.branch.trapDmg + (s.moves.pin?.dmg ?? 0)) / all).toFixed(2)}, 猎物 ${prey.toFixed(2)}, ${(all / 80).toFixed(0)}/s`); expect(sum((s) => s.moves.brand?.dmg ?? 0), `${style} ${foe}`).toBeGreaterThan(0); expect(traps, `${style} ${foe}`).toBeGreaterThanOrEqual(foe === 'pack' ? 6 : 2); expect(prey, `${style} ${foe}`).toBeGreaterThan(foe === 'pack' ? 0.33 : 0.9); }
    console.log(`[289] ${style}: ${row.join('; ')}`);
  });
  it('his sequence: his skills on the bar by 整理, each step\'s row', () => {
    const seq = DEFAULT_DATA.dojo.seq.hunter.split(','); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('hunter'); let done = false; fixSeed(1); startRun({ seq, seconds: 60, post: 'boss' }, () => { done = true; }); for (let i = 0; i < 36000 && !done; i++) tick(STEP);
    const s = runStats(); expect(barNow()).toEqual(tidyLayout()); for (const k of ['sweep', 'knifeFan', 'jabs', 'beartrap', 'arrowRain', 'brand'] as const) expect(save.bar).toContain(k); for (const k of seq.filter((q) => isSkillKey(q))) expect(s.moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(s.moves.pin.dmg).toBeGreaterThan(0); expect(s.branch.traps).toBeGreaterThan(5); console.log(`[289] seq ${(s.dmgDealt / 60).toFixed(1)}/s, 陷阱 ${(s.branch.trapDmg / s.dmgDealt).toFixed(2)}, 扎深 ${(s.moves.pin.dmg / s.dmgDealt).toFixed(2)}`);
  });
  it('two traps ahead and only shooting, not a step: struck again and again, and it deals no more than playing does', () => {
    turned(); CAMP = true; for (const foe of ['pack', 'buck', 'harold'] as const) { const of = (how: How) => { const l = [1, 2, 3].map((q) => fight(how, foe, q)); return { dmg: l.reduce((a, x) => a + x.s.dmgDealt, 0) / l.length, hurt: l.reduce((a, x) => a + x.hurt, 0) / l.length, traps: l.reduce((a, x) => a + x.s.branch.traps, 0) / l.length }; }, a = of('camp'), b = of('walk'); expect(turned(), foe).toBeGreaterThan(0);
      console.log(`[289] camp ${foe}: ${(a.dmg / b.dmg).toFixed(2)} of the damage (traps ${a.traps.toFixed(1)} / ${b.traps.toFixed(1)}), struck ${a.hurt.toFixed(2)} against ${b.hurt.toFixed(2)}`); expect(a.dmg / b.dmg, foe).toBeLessThan(1.1); expect(a.hurt, foe).toBeGreaterThan(b.hurt); } CAMP = false;
  });
});
