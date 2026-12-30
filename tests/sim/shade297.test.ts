// BACKLOG 297: the 影舞者's 觉醒 sequence in the 修炼场 (data/dojo.json `seqAwake`): every step deals damage, 影葬 has a row of its own and is worth pressing; both bots open the state,
// change places in it and let 影葬 loose, on a pack and against a boss.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { placeNew } from '../../src/logic/skillbar';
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
import { twinNow } from '../../src/logic/twinShade';
import type { Mon } from '../../src/logic/types';
import type { DojoStats } from '../../src/logic/dojoStats';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

describe('影缚 in the 修炼场', () => {
  /** `spent`: 影葬 counts as used already (a press of it does nothing). */
  function play(seq: string[], secs: number, spent = false): DojoStats { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('assassin'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('raven'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: secs, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < secs * 600 && !out; i++) { tick(STEP); const a = awakeNow(); if (spent && a) a.released = true; } const r = out!; endDojo(); return r; }
  const sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0), seq = DEFAULT_DATA.dojo.seqAwake.raven.split(',');
  it('seqAwake: every step deals damage; the state and the 解放 have a row each; worth its price', () => {
    const M = play(seq, 60).moves; for (const k of new Set(seq.filter((x) => x !== 'atk'))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(M['twinShade.unleash'].dmg).toBeGreaterThan(0); expect(moveName('twinShade.unleash')).toBe('影葬');
    const a = sum(M), b = sum(play(DEFAULT_DATA.dojo.seq.raven.split(','), 60).moves); console.log(`[297] seqAwake ${Math.round(a / 60)} a second, seq ${Math.round(b / 60)}: × ${(a / b).toFixed(3)}`); expect(a).toBeGreaterThan(1.2 * b);
  });
  it('影葬 costs nothing to press: over a while after it, a sequence with it does no less than without', () => {
    const l = ['twinShade', ...seq.slice(1, -1), 'twinShade', ...seq.slice(1, -1)], k = [20, 26, 32].map((n) => sum(play(l, n).moves) / sum(play(l, n, true).moves)); console.log(`[297] 影葬 pressed ÷ not: ${k.map((v) => v.toFixed(3)).join(' / ')}`); expect(k.reduce((x, y) => x + y) / 3).toBeGreaterThan(1);
  });
});

describe('the bots', () => {
  function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, finished: true, lv: 40, branch: 'raven', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'assassin' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['slipBehind', 'imprint', 'linkChain', 'decoy', 'shadowKill', 'twinShade']) placeNew(k); bot.guard = true; W.ents = []; game.god = true; }
  for (const style of ['walk', 'fast'] as const) for (const who of ['pack', 'boss'] as const) it(`${style}, ${who}`, () => {
    run(3); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e7; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); for (let i = 0; i < 60 * 60; i++) tick(STEP); const a = awakeStats(); expect(a.opens).toBeGreaterThan(0); expect(a.releases).toBeGreaterThan(0); expect(runStats().moves.twinShade?.dmg ?? 0).toBeGreaterThan(0); expect(runStats().moves['twinShade.unleash']?.uses ?? 0).toBeGreaterThan(0); expect(Object.keys(a.reacts).length).toBeGreaterThan(3); console.log(`[297] ${style} ${who}: ${JSON.stringify(a.reacts)}, ${a.opens} opens, ${Math.round(runStats().dmgDealt / 60)} a second`);
  });
});

describe('the bosses of the story go on as ever', () => {
  const who = (dungeon: number): Mon => {
    for (const k of ['twinShade']) W.D.skills[k].from = { start: true }; // (known already on a first clear)
    Object.assign(save, newSave('assassin'), { started: true, lv: 40, cleared: dungeon, branch: 'raven' }); save.flags.seen = Object.keys(STORY.lines); save.bar = ['twinShade', ...Array(13).fill(null)] as typeof save.bar; fixSave(); fixSeed(297); resetRun(); game.dungeon = dungeon; game.god = true; game.freeSkills = true; skipToRoom(W.D.dungeons[dungeon].rooms.length - 1);
    const h = W.hero!; for (let i = 0; i < 600 && !(game.boss && game.boss.state !== 'spawn'); i++) tick(STEP); const b = game.boss!; Object.assign(b, { x: 460, y: 230, z: 0, cd: 9 }); if (b.state === 'spawn') go(b, 'idle'); Object.assign(h, { x: 400, y: 230, state: 'idle', move: null, face: 1 }); return b;
  };
  const cast = (k: string): void => { const h = W.hero!, c = h.cast; h.cds[k as 'decoy'] = 0; h.mp = h.maxMp; press(k as Action); for (let i = 0; i < 60 && h.cast === c; i++) { if (i % 10 === 9) press(k as Action); tick(STEP); } if (h.mkey !== k) throw new Error(`${k}: ${h.state} ${h.mkey} cast ${c} to ${h.cast}, dead ${h.dead}, hp ${h.hp}, bar ${save.bar.slice(0, 4)}, mp ${h.mp}, choice ${game.choice?.phase}`); };
  it.each([['reynard'], ['augustine']])('%s stopping to speak: 影葬 meanwhile, he is done speaking in his time and fights on', (bid) => {
    const n = W.D.dungeons.findIndex((d) => d.boss === bid), b = who(n); cast('twinShade'); for (let i = 0; i < 60; i++) tick(STEP); b.hp = b.maxHp * (W.D.bosses[bid].pauses![0].at - 0.01); go(b, 'idle'); for (let i = 0; i < 120 && b.state !== 'pause'; i++) tick(STEP); expect(b.state).toBe('pause'); awakeNow()!.store = 60;
    for (let i = 0; i < 40; i++) tick(STEP); const hp = b.hp; cast('twinShade'); for (let i = 0; i < 60 * 8 && b.state === 'pause'; i++) tick(STEP); expect(b.state).not.toBe('pause'); expect(!!b.dead).toBe(false); expect(b.hp).toBeLessThan(hp); let moves = 0; for (let i = 0; i < 60 * 12 && !moves; i++) { tick(STEP); if (b.state === 'wind') moves++; } expect(moves).toBe(1);
  });
  it('你的影子: 影缚 and 影葬 in the fight, his shadow at its other side; nobody falls out of the story', () => {
    const b = who(W.D.dungeons.findIndex((d) => d.boss === 'shadow')), hp = b.hp; cast('twinShade'); for (let i = 0; i < 90; i++) tick(STEP); expect(twinNow()?.foe).toBe(b); cast('twinShade'); for (let i = 0; i < 300; i++) tick(STEP); expect(b.hp).toBeLessThan(hp); expect(!!b.dead).toBe(false);
  });
});
