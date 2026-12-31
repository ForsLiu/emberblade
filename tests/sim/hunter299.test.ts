// BACKLOG 299: the 猎人's 觉醒 sequence in the 修炼场 (data/dojo.json `seqAwake`): every step deals damage, 终猎 has a row of its own and is worth pressing; both bots open the state and let the great arrow go, on a pack
// and against a boss; the bosses that stop to speak go on in their time.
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
import { chaseSpec, lastShot } from '../../src/logic/chase';
import type { Mon } from '../../src/logic/types';
import type { DojoStats } from '../../src/logic/dojoStats';
import { tickFacing, turned } from './turning';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

describe('围猎 in the 修炼场', () => {
  /** `spent`: the 解放 counts as used already (a press of it does nothing). */
  function play(seq: string[], secs: number, spent = false): DojoStats { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('assassin'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('hunter'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: secs, post: 'boss' }, (s) => { out = s; }); let L = lastShot(); for (let i = 0; i < secs * 600 && !out; i++) { tick(STEP); const a = awakeNow(); if (spent && a) a.released = true; const q = lastShot(); if (q && q !== L) { L = q; shots.push(q.n); } } const r = out!; endDojo(); return r; }
  /** How many traps 终猎 took along, each time. */ const shots: number[] = [];
  const sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0), seq = DEFAULT_DATA.dojo.seqAwake.hunter.split(',');
  it('seqAwake: every step deals damage; the state and the 解放 have a row each; worth its price', () => {
    const M = play(seq, 60).moves; for (const k of new Set(seq.filter((x) => !['atk', 'hunt'].includes(x)).map((x) => ({ shoot: 'atk1' })[x] ?? x.split(':')[0]))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(M['hunt.unleash'].dmg).toBeGreaterThan(0); expect(moveName('hunt.unleash')).toBe('终猎');
    const a = sum(M), b = sum(play(DEFAULT_DATA.dojo.seq.hunter.split(','), 60).moves); console.log(`[299] seqAwake ${Math.round(a / 60)} a second, seq ${Math.round(b / 60)}: × ${(a / b).toFixed(3)}; the arrow ${(100 * M['hunt.unleash'].dmg / a).toFixed(1)}%; traps ${shots}; ${JSON.stringify(Object.fromEntries(Object.entries(M).map(([k, q]) => [k, Math.round(q.dmg / 60)])))}`); expect(a).toBeGreaterThan(1.2 * b); expect(a).toBeLessThan(1.75 * b);
  });
  it('终猎 costs nothing to press: over a while after it, a sequence with it does no less than without', () => {
    const l = [...seq, ...seq.filter((k) => k !== 'hunt')], k = [20, 26, 32].map((n) => sum(play(l, n).moves) / sum(play(l, n, true).moves)); console.log(`[299] 终猎 pressed ÷ not: ${k.map((v) => v.toFixed(3)).join(' / ')}`); expect(k.reduce((x, y) => x + y) / 3).toBeGreaterThan(1);
  });
});

describe('the bots', () => {
  function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, finished: true, lv: 40, branch: 'hunter', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'assassin' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['brand', 'beartrap', 'arrowRain', 'blastTrap', 'campfire', 'fullDraw', 'hunt']) placeNew(k); bot.guard = true; W.ents = []; game.god = true; }
  for (const style of ['walk', 'fast'] as const) for (const who of ['pack', 'boss'] as const) it(`${style}, ${who}`, () => {
    run(3); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e7; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); for (let i = 0; i < 60 * 60; i++) tick(STEP); const a = awakeStats(), B = runStats().branch; expect(a.opens).toBeGreaterThan(0); expect(a.releases).toBeGreaterThan(0); expect(runStats().moves['hunt.unleash']?.uses ?? 0).toBeGreaterThan(0); expect(Object.keys(a.reacts).length).toBeGreaterThan(3); expect(a.reacts.arrows).toBeGreaterThan(0); console.log(`[299] ${style} ${who}: ${JSON.stringify(a.reacts)}, ${a.opens} opens, ${B.traps} traps gone off, ${Math.round(runStats().dmgDealt / 60)} a second`);
  });
});

describe('the bosses of the story go on as ever', () => {
  const who = (dungeon: number): Mon => {
    W.D.skills.hunt.from = { start: true }; // (known already on a first clear)
    Object.assign(save, newSave('assassin'), { started: true, lv: 40, cleared: dungeon, branch: 'hunter' }); save.flags.seen = Object.keys(STORY.lines); save.bar = ['hunt', ...Array(13).fill(null)] as typeof save.bar; fixSave(); fixSeed(299); resetRun(); game.dungeon = dungeon; game.god = true; game.freeSkills = true; skipToRoom(W.D.dungeons[dungeon].rooms.length - 1);
    const h = W.hero!; for (let i = 0; i < 600 && !(game.boss && game.boss.state !== 'spawn'); i++) tick(STEP); const b = game.boss!; Object.assign(b, { x: 460, y: 230, z: 0, cd: 9 }); if (b.state === 'spawn') go(b, 'idle'); Object.assign(h, { x: 400, y: 230, state: 'idle', move: null, face: 1 }); return b;
  };
  const cast = (): void => { const h = W.hero!, c = h.cast; h.cds.hunt = 0; h.mp = h.maxMp; press('hunt' as Action); for (let i = 0; i < 60 && h.cast === c; i++) { if (i % 10 === 9) press('hunt' as Action); tick(STEP); } if (h.mkey !== 'hunt') throw new Error(`${h.state} ${h.mkey}, dead ${h.dead}`); };
  it.each([['reynard'], ['augustine']])('%s stopping to speak: 终猎 meanwhile, he is done speaking in his time and fights on', (bid) => {
    const n = W.D.dungeons.findIndex((d) => d.boss === bid), b = who(n); cast(); for (let i = 0; i < 60; i++) tick(STEP); b.hp = b.maxHp * (W.D.bosses[bid].pauses![0].at - 0.01); go(b, 'idle'); for (let i = 0; i < 120 && b.state !== 'pause'; i++) tick(STEP); expect(b.state).toBe('pause');
    for (let i = 0; i < 40; i++) tick(STEP); const hp = b.hp; cast(); for (let i = 0; i < 60 * 8 && b.state === 'pause'; i++) tick(STEP); expect(b.state).not.toBe('pause'); expect(!!b.dead).toBe(false); expect(b.hp).toBeLessThan(hp); let winds = 0; for (let i = 0; i < 60 * 12 && !winds; i++) { tick(STEP); if (b.state === 'wind') winds++; } expect(winds).toBe(1);
  });
  it('你的影子: 围猎 and 终猎 in the fight; nobody falls out of the story', () => { const b = who(W.D.dungeons.findIndex((d) => d.boss === 'shadow')), hp = b.hp; cast(); for (let i = 0; i < 90; i++) tick(STEP); cast(); for (let i = 0; i < 300; i++) tick(STEP); expect(b.hp).toBeLessThan(hp); expect(!!b.dead).toBe(false); });
});

describe('nobody wins by standing still (playtest 299, SPEC M10 占便宜的打法)', () => {
  /** A Lv 40 in plain 高级 gear, mortal, cooldowns and mana as they are, in 奥古斯丁's own room till one of them falls: he never takes a step, turns to him, 普攻 held, each of `all` in its time. */
  function stand(seed: number, all: readonly string[]): { won: boolean; uses: Record<string, number> } {
    setBot(false); hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); W.D.skills.hunt.from = { start: true }; const n = W.D.dungeons.findIndex((d) => d.boss === 'augustine');
    Object.assign(save, newSave('assassin'), { started: true, lv: 40, cleared: n, branch: 'hunter' }); save.flags.seen = Object.keys(STORY.lines); save.bar = [...all, ...Array(14 - all.length).fill(null)] as typeof save.bar;
    const worn = save.worn as unknown as Record<string, number>, had = new Set<string>(); W.D.equipment.forEach((q, id) => { if (q.lv !== 40 || q.tier !== 1 || (q.cls && q.cls !== 'assassin') || q.branch || had.has(q.slot)) return; had.add(q.slot); save.bag.push({ ...save.bag[0], id }); worn[q.slot] = save.bag.length - 1; });
    fixSave(); fixSeed(seed); resetRun(); game.dungeon = n; game.god = false; game.freeSkills = false; skipToRoom(W.D.dungeons[n].rooms.length - 1); const h = W.hero!; h.hp = h.maxHp; h.mp = h.maxMp;
    let face = 1; for (let t = 0; t < 60 * 120 && !h.dead && !game.boss?.dead; t++) {
      if (game.boss) { const d = Math.sign(game.boss.x - h.x) || 1; inp.held.atk = true; face = d; if (['idle', 'walk'].includes(h.state) && h.face === d) { const k = all.find((q) => (h.cds[q] ?? 0) <= 0 && h.mp >= W.D.skills[q].mp && (q !== 'hunt' || !chaseSpec() || (!awakeNow()!.released && awakeNow()!.left < 5))); if (k) press(k as Action); } }
      tickFacing(h, face);
    }
    inp.held.atk = false; return { won: !!game.boss?.dead, uses: Object.fromEntries(Object.entries(runStats().moves).map(([k, q]) => [k, q.uses])) };
  }
  const TRAPS = ['hunt', 'brand', 'campfire', 'blastTrap', 'beartrap'];
  it.each([['his traps and a 营火: he falls far oftener than he wins', TRAPS, 2], ['… and 箭雨: only counted (BACKLOG 312b)', [...TRAPS, 'arrowRain'], null], ['… and 扫腿, 烟雾弹: only counted', [...TRAPS, 'arrowRain', 'sweep', 'smoke'], null]] as const)('奥古斯丁, rooted to the spot in 围猎, %s', (_, all, most) => { // (a state open, standing wins often: QUESTIONS Q225)
    turned(); const r = [1, 2, 3, 4, 5, 6].map((s) => stand(s, all)); for (const k of all.filter((q) => q !== 'smoke')) expect(r.reduce((a, q) => a + (q.uses[k] ?? 0), 0), k).toBeGreaterThanOrEqual(5); const won = r.filter((q) => q.won).length; console.log(`[299] standing still at 奥古斯丁, ${all.length} skills: ${won} of 6 won`); expect(turned()).toBeGreaterThan(0); if (most !== null) expect(won).toBeLessThanOrEqual(most);
  });
});
