// BACKLOG 335: the 圣骑士's 觉醒 sequence in the 修炼场 (data/dojo.json `seqAwake`): every step deals damage, 黎明降临 has a row of its own and is worth pressing; both bots open the state and bring the light down, on a pack
// and against a boss; the bosses that stop to speak go on in their time; nobody gets through a boss in it behind his shield or only praying. The rules: tests/sim/altar335rules.test.ts.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { altarSpec, dawned } from '../../src/logic/altar';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { placeNew, tidyLayout } from '../../src/logic/skillbar';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press, type Action } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { moveName, runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { STORY } from '../../src/logic/story';
import type { Mon } from '../../src/logic/types';
import type { DojoStats } from '../../src/logic/dojoStats';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const ARTS = ['lightHammer', 'revive', 'pray', 'aegis', 'sanctum', 'lightRush', 'altar'];

describe('行走圣坛 in the 修炼场', () => {
  const beats: number[] = [];
  /** `spent`: the 解放 counts as used already (a press of it does nothing). */
  function play(seq: string[], secs: number, spent = false): DojoStats { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('paladin'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: secs, post: 'boss' }, (s) => { out = s; }); let L = dawned(); for (let i = 0; i < secs * 600 && !out; i++) { tick(STEP); const a = awakeNow(); if (spent && a) a.released = true; const q = dawned(); if (q && q !== L) { L = q; beats.push(q.n); } } const r = out!; endDojo(); return r; }
  const sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0), seq = DEFAULT_DATA.dojo.seqAwake.paladin.split(',');
  it('seqAwake: every step that strikes deals damage; the 解放 has a row; worth its price', () => {
    const M = play(seq, 60).moves; for (const k of new Set(seq.filter((x) => !['atk', 'altar', 'pray', 'revive:1.2'].includes(x)))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(M['altar.unleash'].dmg).toBeGreaterThan(0); expect(moveName('altar.unleash')).toBe('黎明降临');
    const a = sum(M), b = sum(play(DEFAULT_DATA.dojo.seq.paladin.split(','), 60).moves); console.log(`[335] seqAwake ${Math.round(a / 60)} a second, seq ${Math.round(b / 60)}: × ${(a / b).toFixed(3)}; the light ${(100 * M['altar.unleash'].dmg / a).toFixed(1)}%; beats ${beats}; ${JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, q]) => [k, Math.round(q.dmg / 60)])))}`); expect(a).toBeGreaterThan(1.2 * b); expect(a).toBeLessThan(1.75 * b);
  });
  it('黎明降临 costs nothing to press: over a while after it, a sequence with it does no less than without', () => {
    const l = [...seq, ...seq.filter((k) => k !== 'altar')], k = [22, 28, 34].map((n) => sum(play(l, n).moves) / sum(play(l, n, true).moves)); console.log(`[335] pressed ÷ not: ${k.map((v) => v.toFixed(3)).join(' / ')}`); expect(k.reduce((x, y) => x + y) / 3).toBeGreaterThan(1);
  });
});

/** A Lv 40 圣骑士 in the run, dressed plainly. */
function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('knight'), { started: true, finished: true, lv: 40, branch: 'paladin', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'knight' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); save.bar = tidyLayout(); for (const k of ARTS) if (!save.bar.includes(k as never)) placeNew(k); bot.guard = true; W.ents = []; }
function stand(who: 'pack' | 'boss'): void { if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e7; go(m, 'idle'); W.ents.push(m); } }

describe('the bots', () => {
  for (const style of ['walk', 'fast'] as const) for (const who of ['pack', 'boss'] as const) it(`${style}, ${who}`, () => {
    run(3); game.god = true; stand(who); setBot(true, style); for (let i = 0; i < 60 * 60; i++) tick(STEP); const a = awakeStats(), s = runStats(), B = s.branch; console.log(`[335] ${style} ${who}: ${JSON.stringify(a.reacts)}, ${a.opens} opens, dawn of ${dawned()?.n}, ${B.beats} beats, ${Math.round(s.dmgDealt / 60)} a second`);
    expect(a.opens).toBeGreaterThan(0); expect(a.releases).toBeGreaterThan(0); expect(s.moves['altar.unleash']?.uses ?? 0).toBeGreaterThan(0); expect(Object.keys(a.reacts).length).toBeGreaterThan(4); expect(a.reacts.blows).toBeGreaterThan(0); expect(dawned()!.n).toBeGreaterThanOrEqual(10);
  });
});

describe('the bosses of the story go on as ever', () => {
  const who = (dungeon: number): Mon => {
    W.D.skills.altar.from = { start: true }; // (known already on a first clear)
    Object.assign(save, newSave('knight'), { started: true, lv: 40, cleared: dungeon, branch: 'paladin' }); save.flags.seen = Object.keys(STORY.lines); save.bar = ['altar', ...Array(13).fill(null)] as typeof save.bar; fixSave(); fixSeed(335); resetRun(); game.dungeon = dungeon; game.god = true; game.freeSkills = true; skipToRoom(W.D.dungeons[dungeon].rooms.length - 1);
    const h = W.hero!; for (let i = 0; i < 600 && !(game.boss && game.boss.state !== 'spawn'); i++) tick(STEP); const b = game.boss!; Object.assign(b, { x: 460, y: 230, z: 0, cd: 9 }); if (b.state === 'spawn') go(b, 'idle'); Object.assign(h, { x: 400, y: 230, state: 'idle', move: null, face: 1 }); return b;
  };
  const cast = (): void => { const h = W.hero!, c = h.cast; h.cds.altar = 0; h.mp = h.maxMp; press('altar' as Action); for (let i = 0; i < 60 && h.cast === c; i++) { if (i % 10 === 9) press('altar' as Action); tick(STEP); } if (h.mkey !== 'altar') throw new Error(`${h.state} ${h.mkey}, dead ${h.dead}`); };
  it.each([['reynard'], ['augustine']])('%s stopping to speak: 黎明降临 meanwhile, he is done speaking in his time and fights on', (bid) => {
    const n = W.D.dungeons.findIndex((d) => d.boss === bid), b = who(n); cast(); for (let i = 0; i < 60; i++) tick(STEP); b.hp = b.maxHp * (W.D.bosses[bid].pauses![0].at - 0.01); go(b, 'idle'); for (let i = 0; i < 120 && b.state !== 'pause'; i++) tick(STEP); expect(b.state).toBe('pause');
    for (let i = 0; i < 40; i++) tick(STEP); const hp = b.hp; cast(); for (let i = 0; i < 60 * 8 && b.state === 'pause'; i++) tick(STEP); expect(b.state).not.toBe('pause'); expect(!!b.dead).toBe(false); expect(b.hp).toBeLessThan(hp); let winds = 0; for (let i = 0; i < 60 * 12 && !winds; i++) { tick(STEP); if (b.state === 'wind') winds++; } expect(winds).toBe(1);
  });
});

describe('占便宜的打法 in the state (SPEC M11; the whole of it again in 347, 350)', () => {
  /** 60 s, the state always on: `how` he goes about it; what he deals, and what he is dealt, in lives. */
  function minute(seed: number, who: 'pack' | 'boss', how: 'bot' | 'turtle' | 'pray'): { dmg: number; hurt: number; healed: number } {
    run(seed); game.god = true; stand(who); const h = W.hero!; for (const m of W.ents) m.foe = undefined; setBot(how === 'bot', 'walk'); let hurt = 0, t = 0;
    for (let i = 0; i < 60 * 60; i++) {
      if (how !== 'bot') { const near = W.ents.filter((m) => !m.dead).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], d = Math.sign(near.x - h.x) || 1; inp.pad = { x: h.face !== d && ['idle', 'walk', 'guard'].includes(h.state) ? d : 0, y: 0, run: h.state === 'guard' }; t++; if (!altarSpec()) { h.cds.altar = 0; h.mp = h.maxMp; if (t % 8 === 0) press('altar'); } else if (how === 'turtle') { if (!inp.held.guard) { inp.held.guard = true; press('guard'); } } else for (const k of ['sanctum', 'pray', 'revive'] as const) { (inp.held as Record<string, boolean>)[k] = k === 'revive'; if ((h.cds[k] ?? 0) <= 0 && ['idle', 'walk'].includes(h.state)) { press(k); break; } } if (!altarSpec()) inp.held.guard = false; }
      const was = h.hp; tick(STEP); if (h.hp < was) hurt += was - h.hp; h.hp = h.maxHp;
    }
    const r = { dmg: runStats().dmgDealt, hurt: game.stats.dmgTaken / h.maxHp, healed: runStats().branch.healed / h.maxHp }; setBot(false); Object.assign(inp, { pad: null, held: {} }); return r;
  }
  it.each(['pack', 'boss'] as const)('%s: behind the shield, or only praying, in the state: far less than fighting', (who) => {
    const mean = (how: 'bot' | 'turtle' | 'pray'): { dmg: number; hurt: number } => { const l = [1, 2, 3].map((s) => minute(s, who, how)); return { dmg: l.reduce((a, q) => a + q.dmg, 0) / 3, hurt: l.reduce((a, q) => a + q.hurt, 0) / 3 }; }, b = mean('bot'), t = mean('turtle'), p = mean('pray');
    console.log(`[335] ${who}: fighting ${Math.round(b.dmg / 60)} (${b.hurt.toFixed(2)} lives), shield ${(t.dmg / b.dmg).toFixed(2)} (${t.hurt.toFixed(2)}), praying ${(p.dmg / b.dmg).toFixed(2)} (${p.hurt.toFixed(2)})`); expect(t.dmg / b.dmg).toBeLessThanOrEqual(0.5); expect(p.dmg / b.dmg).toBeLessThanOrEqual(0.3);
  });
});
