// BACKLOG 258 (SPEC M9 12.): a 魔法师 is no turret. Whoever only stands there holding 普攻 is struck, and holds neither a boss nor a small
// enemy where it stands (playtests 247, 251: 老霍克 and one 骷髅兵 never began a move for 60 s); who goes through the blows is struck far less.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

afterEach(() => { setBot(false); fixSeed(null); inp.held.atk = false; inp.ax = 0; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
/** 60 s against `foes` that never fall, the hero never falling either: `turret` stands, turns and holds 普攻, else the walking bot plays. */
function fight(turret: boolean, seed: number, foes: () => Mon[], left = 1): { winds: number; hurt: number; grazes: number; interrupts: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true, lv: 10 }); fixSave(); fixSeed(seed); resetRun();
  Object.assign(W.hero!, { x: 420, y: 222, face: 1 }); W.ents = foes(); for (const e of W.ents) { e.inv = 0; e.maxHp = 5e6; e.hp = 5e6 * left; } game.boss = W.ents.find((e) => e.kind === 'boss') ?? null; game.god = true;
  let winds = 0; const was = new Map<Mon, string>(); if (!turret) setBot(true, 'walk');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; h.hp = h.maxHp;
    if (turret) { const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; inp.ax = Math.sign(t.x - h.x) === h.face ? 0 : Math.sign(t.x - h.x); inp.held.atk = true; }
    tick(STEP); for (const e of W.ents) { if (e.state === 'wind' && was.get(e) !== 'wind') winds++; was.set(e, e.state); }
  }
  const s = runStats(); game.god = false; return { winds, hurt: s.dmgTaken / W.hero!.maxHp, grazes: s.branch.grazes, interrupts: s.bossInterrupts };
}
const mob = (dx: number): Mon => { const m = makeMon('skeleton', 420 + dx, 222); go(m, 'idle'); return m; };
const boss = (bid: string): Mon => { const m = makeMon('boss', 540, 222, bid); m.state = 'idle'; return m; };
const SEEDS = [1, 2, 3], mean = (turret: boolean, foes: () => Mon[], left = 1) => { const r = SEEDS.map((s) => fight(turret, s, foes, left)), m = (f: (x: (typeof r)[0]) => number): number => r.reduce((n, x) => n + f(x), 0) / r.length; return { winds: m((x) => x.winds), hurt: m((x) => x.hurt), grazes: m((x) => x.grazes), interrupts: m((x) => x.interrupts) }; };

describe('普攻 held, standing (QUESTIONS Q214)', () => {
  const MANY: [string, () => Mon[]][] = [['three 骷髅兵', () => [mob(90), mob(150), mob(-140)]], ['巴克', () => [boss('buck')]], ['哈罗德', () => [boss('harold')]]];
  it.each(MANY)('%s: struck for eight tenths of the HP a minute, five times what the walking bot is', (_n, foes) => { const a = mean(true, foes), b = mean(false, foes); expect(a.hurt).toBeGreaterThanOrEqual(0.8); expect(a.hurt).toBeGreaterThanOrEqual(b.hurt * 5); });
  it('one 骷髅兵, 老霍克: they begin a move ten times a minute and more; 老霍克 with four tenths of his HP strikes home', () => {
    expect(mean(true, () => [mob(150)]).winds).toBeGreaterThanOrEqual(10); expect(mean(true, () => [boss('hawk')]).winds).toBeGreaterThanOrEqual(10); expect(mean(true, () => [boss('hawk')], 0.4).hurt).toBeGreaterThanOrEqual(0.2);
  });
});
