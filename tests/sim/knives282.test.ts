// BACKLOG 282 (SPEC M10 5., 自动战斗): both bots throw, go in and draw them out; the walking one rolls through a boss's blows to his back. The rest: tests/sim/knives282rules.test.ts.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { addPost, endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

const step = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; });
afterEach(() => { setBot(false); endDojo(); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
/** A run of a Lv20 刺客 with a 匕首 (none in the data until BACKLOG 283), its first room emptied. */
function fresh(seed: number): void {
  W.D = clone(DEFAULT_DATA); W.D.equipment.push({ name: 'x', slot: 'weapon', cls: 'assassin', lv: 20, tier: 2, desc: '' } as (typeof W.D.equipment)[number]);
  Object.assign(save, newSave('swordsman'), { cls: 'assassin', started: true, lv: 20 }); save.bag[0].id = W.D.equipment.length - 1; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; W.ents = [];
}
describe('the bots', () => {
  it.each(['walk', 'fast'] as const)('%s: a pack, from afar and from near, the 飞刀 thrown and drawn out again', (style) => {
    fresh(4); for (const x of [430, 470, 700]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 2e5; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); let last = 0; for (let i = 0; i < 60 * 40; i++) { if (i - last > 240) { last = i; for (const e of W.ents) e.x = Math.min(1000, W.hero!.x + 150); } /* it is never far from anybody for long */ step(1); }
    const s = runStats(), uses = (k: string): number => s.moves[k]?.uses ?? 0; for (const k of ['atk1', 'atk2', 'atk3', 'sweep']) expect(uses(k), k).toBeGreaterThan(0);
    expect(s.branch.thrown).toBeGreaterThanOrEqual(10); /* (it rolls through their blows now: BACKLOG 293) */ expect(s.branch.pulled).toBeGreaterThan(5); expect(s.moves.pull.dmg).toBeGreaterThan(0); expect(s.dmgDealt).toBeGreaterThan(1000);
  });
  it('walking, before a boss: thrown from afar, rolled through his blows, struck from behind, broken off by a heavy one', () => {
    let stared = 0, thrown = 0, pulled = 0, broke = 0, back = 0, hits = 0;
    for (const seed of [5, 6, 7]) {
      fresh(seed); save.bar = ['sweep', 'smoke', ...Array(12).fill(null)] as typeof save.bar; /* without 影步 (BACKLOG 284), which takes him in before there is a blow to roll through */ const e = makeMon('boss', 560, 222, 'hawk'); Object.assign(e, { state: 'idle', inv: 0, hp: 2e6, maxHp: 2e6, lv: 1 }); W.ents.push(e); game.boss = e; setBot(true, 'walk'); let hp = e.hp;
      for (let i = 0; i < 60 * 60; i++) { step(1); if (e.hp < hp) { hits++; if ((W.hero!.x - e.x) * e.face < 0) back++; hp = e.hp; } }
      const s = runStats(); stared += s.branch.stared; thrown += s.branch.thrown; pulled += s.branch.pulled; broke += s.bossInterrupts;
    }
    console.log(`[282] 老霍克 3 × 60 s: thrown ${thrown}, pulled ${pulled}, stared ${stared}, interrupts ${broke}, from behind ${back} / ${hits}`);
    expect(thrown).toBeGreaterThan(15); expect(pulled).toBeGreaterThan(10); // (the 匕首 stagger a boss again and again, so it seldom has to back off: BACKLOG 293)
    expect(stared).toBeGreaterThan(5); expect(broke).toBeGreaterThan(0); expect(back).toBeGreaterThan(5);
  });
  it('the sequence bot of the 修炼场 gets through 普攻, 突袭, 坠刺 and the two skills, each with its row', () => {
    Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(20); setAttrs({ patk: 300 }); for (const e of posts()) e.remove = true; step(1); addPost({ size: 'mob', hp: null }); fixSeed(9);
    startRun({ seq: ['atk', 'atk', 'atk', 'sweep', 'dash', 'air', 'smoke', 'back'], seconds: 20 }); step(60 * 22);
    for (const k of ['atk1', 'atk3', 'sweep', 'dash', 'air', 'smoke', 'back']) { const m = runStats().moves[k]; expect(m?.uses ?? 0, k).toBeGreaterThan(1); if (k !== 'back') expect(m.dmg, k).toBeGreaterThan(0); }
  });
  /** The skills of BACKLOG 284 learned and on the bar. */
  const learned = (): void => { save.cleared = 5; save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'fang', 'beartrap', 'sand', 'arrowRain', ...Array(4).fill(null)] as typeof save.bar; };
  const NEW = ['knifeFan', 'jabs', 'slipBehind', 'hookChain', 'fang', 'beartrap', 'sand', 'arrowRain' /* BACKLOG 285 */];
  it.each(['walk', 'fast'] as const)('%s: before a pack and before a boss it uses all eight it learns (BACKLOG 284, 285)', (style) => {
    const uses: Record<string, number> = {}; let broke = 0;
    for (const boss of [false, true]) {
      fresh(6); learned(); for (const x of boss ? [560] : [430, 470, 700]) { const m = boss ? makeMon('boss', x, 222, 'hawk') : makeMon('skeleton', x, 230); Object.assign(m, { inv: 0, hp: 2e6, maxHp: 2e6 }); go(m, 'idle'); W.ents.push(m); if (boss) game.boss = m; }
      setBot(true, style); let last = 0; for (let i = 0; i < 60 * 40; i++) { if (!boss && i - last > 240) { last = i; for (const e of W.ents) e.x = Math.min(960, W.hero!.x + 150); } step(1); }
      const s = runStats(); for (const k of NEW) uses[k] = (uses[k] ?? 0) + (s.moves[k]?.uses ?? 0); broke += s.bossInterrupts;
    }
    console.log(`[285] ${style}:`, uses, `interrupts ${broke}`); for (const k of NEW) expect(uses[k], k).toBeGreaterThan(1);
  });
  it('the sequence bot too, each with its row (BACKLOG 284)', () => {
    Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(20); setHeroSw({ learnAll: true }); setAttrs({ patk: 300 }); for (const e of posts()) e.remove = true; step(1); addPost({ size: 'mob', hp: null }); fixSeed(9);
    startRun({ seq: ['atk', ...NEW], seconds: 40 }); step(60 * 42); for (const k of NEW) { const m = runStats().moves[k]; expect(m?.uses ?? 0, k).toBeGreaterThan(1); if (k !== 'arrowRain') expect(m.dmg, k).toBeGreaterThan(0); } // (箭雨 comes down 40 px off and farther: this bot stands closer)
  });
});
