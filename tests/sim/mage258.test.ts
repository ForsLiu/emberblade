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
import { tickFacing, turned } from './turning';

afterEach(() => { setBot(false); fixSeed(null); inp.held.atk = false; inp.pad = null; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
/** 60 s against `foes` that never fall, the hero never falling either: `turret` stands, turns and holds 普攻, else the walking bot plays. */
function fight(turret: boolean, seed: number, foes: () => Mon[], left = 1): { winds: number; hurt: number; grazes: number; interrupts: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true, lv: 10 }); fixSave(); fixSeed(seed); resetRun();
  Object.assign(W.hero!, { x: 420, y: 222, face: 1 }); W.ents = foes(); for (const e of W.ents) { e.inv = 0; e.maxHp = 5e6; e.hp = 5e6 * left; } game.boss = W.ents.find((e) => e.kind === 'boss') ?? null; game.god = true;
  let winds = 0; const was = new Map<Mon, string>(); if (!turret) setBot(true, 'walk');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; let d = 0; h.hp = h.maxHp;
    if (turret) { const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; d = Math.sign(t.x - h.x) || 1; inp.held.atk = true; }
    if (d) tickFacing(h, d); else tick(STEP); for (const e of W.ents) { if (e.state === 'wind' && was.get(e) !== 'wind') winds++; was.set(e, e.state); }
  }
  const s = runStats(); game.god = false; return { winds, hurt: s.dmgTaken / W.hero!.maxHp, grazes: s.branch.grazes, interrupts: s.bossInterrupts };
}
const mob = (dx: number): Mon => { const m = makeMon('skeleton', 420 + dx, 222); go(m, 'idle'); return m; };
const boss = (bid: string): Mon => { const m = makeMon('boss', 540, 222, bid); m.state = 'idle'; return m; };
const SEEDS = [1, 2, 3], mean = (turret: boolean, foes: () => Mon[], left = 1) => { const r = SEEDS.map((s) => fight(turret, s, foes, left)), m = (f: (x: (typeof r)[0]) => number): number => r.reduce((n, x) => n + f(x), 0) / r.length; return { winds: m((x) => x.winds), hurt: m((x) => x.hurt), grazes: m((x) => x.grazes), interrupts: m((x) => x.interrupts) }; };

describe('普攻 held, standing (QUESTIONS Q214)', () => {
  const MANY: [string, () => Mon[]][] = [['three 骷髅兵', () => [mob(90), mob(150), mob(-140)]], ['巴克', () => [boss('buck')]], ['哈罗德', () => [boss('harold')]]];
  it.each(MANY)('%s: struck for eight tenths of the HP a minute, five times what the walking bot is', (_n, foes) => { turned(); const a = mean(true, foes), b = mean(false, foes); expect(turned()).toBeGreaterThan(0); expect(a.hurt).toBeGreaterThanOrEqual(0.8); expect(a.hurt).toBeGreaterThanOrEqual(b.hurt * 5); });
  it('one 骷髅兵, 老霍克: they begin a move ten times a minute and more; 老霍克 strikes home, whole or with four tenths of his HP', () => {
    expect(mean(true, () => [mob(150)]).winds).toBeGreaterThanOrEqual(10); expect(mean(true, () => [boss('hawk')]).winds).toBeGreaterThanOrEqual(10); expect(mean(true, () => [boss('hawk')], 0.4).hurt).toBeGreaterThanOrEqual(0.2); expect(mean(true, () => [boss('hawk')]).hurt).toBeGreaterThanOrEqual(0.2); // and with all of them (BACKLOG 275)
  });
});

it('the walking bot with somebody bound by 大工头 stays in reach of 冲压, which lets them go; nobody bound, it shoots from where it is', () => {
  const near = (bound: boolean): number => {
    W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true, lv: 16 }); fixSave(); fixSeed(3); resetRun(); game.god = true;
    const b = boss('foreman'); b.foe = { act: false } as Mon['foe']; Object.assign(b, { x: 620, y: 222, inv: 0, hp: 5e6, maxHp: 5e6, cd: 99 }); Object.assign(W.hero!, { x: 440, y: 222, face: 1 }); W.ents = [b]; game.boss = b;
    if (bound) { const c = makeMon('prop', 900, 200); c.prop = { kind: 'captive', who: 'finn', flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 }; c.state = 'idle'; W.ents.push(c); }
    setBot(true, 'walk'); let n = 0; for (let i = 0; i < 60 * 12; i++) { b.state = 'idle'; b.x = 620; tick(STEP); if (i > 120 && Math.abs(b.x - W.hero!.x) <= 100) n++; } game.god = false; setBot(false); return n / 600;
  };
  expect(near(true)).toBeGreaterThan(0.8); expect(near(false)).toBeLessThan(0.5);
});
