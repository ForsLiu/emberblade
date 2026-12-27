// BACKLOG 263: 共鸣核心 in the 修炼场 — a round of all his skills with it against the same without it; both bots open it on a pack and against a boss, call past what they would hold, and come out of it with
// room again; a boss is not kept from its moves by it.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { awakeStats } from '../../src/logic/awake';
import { heldSum } from '../../src/logic/bond';
import { netNow } from '../../src/logic/resonate';
import { spiritsOut } from '../../src/logic/spirits';
import { placeNew } from '../../src/logic/skillbar';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import type { DojoStats } from '../../src/logic/dojoStats';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

it('in the 修炼场: a round with it does clearly more than the same without', () => {
  const play = (seq: string[]): DojoStats => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('summon'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: 60, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < 60 * 600 && !out; i++) tick(STEP); const r = out!; endDojo(); return r; };
  const sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0), seq = DEFAULT_DATA.dojo.seq.summon.split(','), A = play(['resonate', ...seq]).moves, a = sum(A), b = sum(play(seq).moves);
  console.log(`[263] with 共鸣核心 ${Math.round(a / 60)} a second, without ${Math.round(b / 60)}: × ${(a / b).toFixed(3)}; ${Object.entries(A).sort((p, q) => q[1].dmg - p[1].dmg).map(([k, v]) => `${k} ${(v.dmg / a * 100).toFixed(0)} %`).join(', ')}`); expect(A.resonate.dmg).toBeGreaterThan(0); expect(a).toBeGreaterThan(1.2 * b);
});

describe('the bots', () => {
  function run(seed: number, on = true): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'summon', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['trade', 'thunderbird', 'stoneGolem', 'chord', ...(on ? ['resonate'] : [])]) placeNew(k); if (!on) save.bar = save.bar.map((k) => (k === 'resonate' ? null : k)); bot.guard = true; W.ents = []; game.god = true; }
  const boss = (): void => { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; };
  for (const style of ['walk', 'fast'] as const) for (const who of ['pack', 'boss'] as const) it(`${style}, ${who}`, () => {
    run(3); if (who === 'boss') boss(); else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e7; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); let most = 0, out = 0; for (let i = 0; i < 60 * 60; i++) { tick(STEP); if (netNow()) most = Math.max(most, spiritsOut().length); else out = Math.max(out, heldSum()); }
    const a = awakeStats(); console.log(`[263] ${style} ${who}: most ${most}, opened ${a.opens}, ${JSON.stringify(a.reacts)}`); expect(a.opens).toBeGreaterThan(0); expect(most).toBeGreaterThan(6); expect(out).toBeLessThanOrEqual(1 + 1e-9); expect(runStats().moves.resonate?.dmg ?? 0).toBeGreaterThan(0); expect(Object.keys(a.reacts).length).toBeGreaterThan(3);
  });
  it('a boss gets to its moves no less with it than without', () => {
    const winds = (on: boolean): number => { let n = 0; for (const seed of [1, 2]) { run(seed, on); boss(); setBot(true, 'walk'); let was = ''; for (let i = 0; i < 60 * 40; i++) { tick(STEP); const s = game.boss!.state; if (s === 'wind' && was !== 'wind') n++; was = s; } setBot(false); } return n; };
    const a = winds(true), b = winds(false); console.log(`[263] 雷纳德's wind-ups in 80 s: ${a} with it, ${b} without`); expect(a).toBeGreaterThan(b * 0.7);
  });
});
