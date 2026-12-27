// BACKLOG 253 (SPEC M9 自动战斗, 9.): both bots play the 召唤师: 精灵 by his side, the lines striking, some of it sweeping, 替身 used; nothing throws in a room change (258
// tunes the numbers).
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { startRun } from '../../src/logic/dojoRun';
import type { DojoStats } from '../../src/logic/dojoStats';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { spiritsOut } from '../../src/logic/spirits';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

const step = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, lv: 20, branch: 'summon', cleared: 5 }); save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 20 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); bot.guard = true; W.ents = []; }
const foes = (...xs: number[]): void => { for (const x of xs) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 2e5; go(m, 'idle'); W.ents.push(m); } };
afterEach(() => { setBot(false); endDojo(); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
const told = (what: string): void => { const s = runStats(), b = s.branch, d = (k: string): string => `${((s.moves[k]?.share ?? 0) * 100).toFixed(0)}%`; console.log(`[253] ${what}: 精灵 ${b.spirits.toFixed(1)}, 占 ${b.held.toFixed(2)}, 线 ${b.lineHits} (扫 ${b.sweepHits}), 替身 ${b.trades}, 共鸣 ${d('共鸣')}, 火蜥蜴 ${d('salamander')}, 冰狼 ${d('iceWolf')}, 替身 ${d('trade')}, 每秒 ${(s.dmgDealt / 60).toFixed(0)}, 打断 ${s.bossInterrupts}`); };

describe('the bots play the 召唤师', () => {
  it.each(['walk', 'fast'] as const)('%s: on a pack three 精灵 or more, the lines strike and sweep, 替身 goes through them', (style) => {
    run(4); foes(430, 470, 520, 560); setBot(true, style); step(60 * 60); told(`${style}, 4`); const b = runStats().branch;
    expect(b.spirits).toBeGreaterThan(2.5); expect(b.lineHits).toBeGreaterThan(100); expect(b.sweepHits).toBeGreaterThan(style === 'walk' ? b.lineHits * 0.2 : 0); /* the fast one stands close and hardly walks: a line sweeps only while he does */ expect(b.trades).toBeGreaterThan(4);
  });
  it('a boss alone; a new room, they are there too', () => {
    run(5); const e = makeMon('boss', 560, 222, 'hawk'); e.state = 'idle'; e.inv = 0; e.hp = e.maxHp = 2e6; e.lv = 1; W.ents.push(e); game.boss = e; setBot(true, 'walk'); step(60 * 60); told('老霍克'); const s = runStats();
    expect(s.branch.lineHits).toBeGreaterThan(40); expect(s.branch.trades).toBeGreaterThan(1); /* kept for a wind-up */ expect(s.bossInterrupts).toBeGreaterThan(0); const n = spiritsOut().length; enterRoom(1); expect(spiritsOut()).toHaveLength(n); step(120);
  });
  it('修炼场, 学会全部技能: after his sequence every skill in it was used and has a damage row, the line one of its own', () => {
    hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); fixSeed(100); startDojo('town', true); setClass('mage'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('summon'); setHeroSw({ noCd: false, infMp: true });
    expect(save.bar.filter(Boolean)).toEqual(['guard', 'gust', 'blink', 'starcall', 'ray', 'salamander', 'iceWolf', 'trade', 'thunderbird', 'stoneGolem', 'chord', 'resonate'] /* BACKLOG 260 */); const seq = DEFAULT_DATA.dojo.seq.summon.split(','); let out: DojoStats | null = null; startRun({ seq, seconds: 60, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < 60 * 360 && !out; i++) tick(STEP);
    for (const k of new Set(seq.filter((s) => s !== 'atk'))) { expect(runStats().moves[k]?.uses ?? 0, k).toBeGreaterThan(0); expect(out!.moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); } expect(out!.moves['共鸣']?.dmg ?? 0).toBeGreaterThan(0);
  });
});
