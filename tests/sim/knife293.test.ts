// BACKLOG 293 (SPEC M10 验收 占便宜的打法打不下去; QUESTIONS Q222): what must not pay as a 刺客. Whoever only stands there holding 普攻 is struck, by a pack of their own level and by the bosses (快刺 and 反撩 do not
// hold a boss off); a 毒牙 who only throws and keeps away deals little; a 猎人 who stands behind two traps before a boss deals less than one who plays, and is struck far more (before a pack it is only counted, BACKLOG 312b). Six seeds each: three swing too far.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo, setClass, setHeroLv } from '../../src/logic/dojo';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { bot, setBot } from '../../src/logic/bot';
import { trapsNow } from '../../src/logic/traps';
import type { Mon } from '../../src/logic/types';
import { tickFacing, turned } from './turning';

afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; game.dungeon = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
const SEEDS = [1, 2, 3, 4, 5, 6], mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
type How = 'play' | /** 普攻 held, turning, not a step */ 'stand' | /** the same, two traps kept out */ 'camp';
const BAR = ['sweep', 'smoke', 'knifeFan', 'jabs'], HUNTER = ['beartrap', 'arrowRain', 'brand'];
/** 60 s against enemies that never fall, the hero never falling either; small ones as strong as in the dungeon of his level. */
function fight(how: How, branch: BranchId | null, foe: 'pack' | 'buck' | 'harold', lv: number, seed: number): { dmg: number; hurt: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; const l = [...BAR, ...(branch === 'hunter' ? HUNTER : how === 'stand' ? [] : ['beartrap', 'slipBehind', 'fang'])]; Object.assign(save, newSave('assassin'), { started: true, lv, cleared: 5, branch }); save.bar = [...l, ...Array(14 - l.length).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed);
  game.dungeon = lv >= 17 ? 4 : 2; resetRun(); bot.guard = true; game.god = true; const x0 = branch ? 380 : 420; Object.assign(W.hero!, { x: x0, y: 222, face: 1 });
  W.ents = (foe === 'pack' ? [90, 150, -140] : [branch ? 160 : 120]).map((d) => { const m: Mon = foe === 'pack' ? makeMon('skeleton', x0 + d, 222) : makeMon('boss', x0 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); game.boss = foe === 'pack' ? null : W.ents[0];
  if (how === 'play') setBot(true, 'walk');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; let d = 0; h.hp = h.maxHp;
    if (how !== 'play') { const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; d = Math.sign(t.x - h.x) || 1; inp.held.atk = true; if (how === 'camp' && (h.cds.beartrap ?? 0) <= 0 && h.mp > 25 && h.state !== 'hurt' && trapsNow().filter((q) => !q.bit).length < 2) press('beartrap'); }
    if (d) tickFacing(h, d); else tick(STEP);
  }
  setBot(false); inp.held.atk = false; const s = runStats(); game.god = false; return { dmg: s.dmgDealt, hurt: s.dmgTaken / W.hero!.maxHp };
}
const FOES = ['pack', 'buck', 'harold'] as const;

describe('what does not pay', () => {
  it.each([10, 20])('Lv%i: 普攻 held, standing: struck for eight tenths of the HP a minute by a boss, seven tenths by a pack', (lv) => { turned(); for (const foe of FOES) { const hurt = mean(SEEDS.map((q) => fight('stand', null, foe, lv, q).hurt)); console.log(`[293] Lv${lv} stand ${foe}: ${hurt.toFixed(2)}`); expect(hurt, foe).toBeGreaterThanOrEqual(foe === 'pack' ? 0.7 : 0.8); } expect(turned()).toBeGreaterThan(0); });
  it.each(FOES)('%s: a 猎人 behind two traps, not a step (Lv20, when he becomes one): no more than 0.85 of the damage on a boss, struck half as much again and more; a pack only counted', (foe) => {
    turned(); const a = SEEDS.map((q) => fight('camp', 'hunter', foe, 20, q)), b = SEEDS.map((q) => fight('play', 'hunter', foe, 20, q)), dmg = mean(a.map((x) => x.dmg)) / mean(b.map((x) => x.dmg)), [ha, hb] = [a, b].map((l) => mean(l.map((x) => x.hurt)));
      console.log(`[293] camp ${foe}: ${dmg.toFixed(2)} of the damage, struck ${ha.toFixed(2)} against ${hb.toFixed(2)}`); expect(turned(), foe).toBeGreaterThan(0); if (foe === 'pack') return; expect(dmg, foe).toBeLessThanOrEqual(0.85); expect(ha, foe).toBeGreaterThanOrEqual(1.5 * hb); expect(ha, foe).toBeGreaterThanOrEqual(0.8);
  });
  it.each(FOES)('%s: no branch yet (Lv10), the same two traps: struck for eight tenths of the HP, half as much again as one who plays', (foe) => {
    turned(); const [ha, hb] = (['camp', 'play'] as const).map((how) => mean(SEEDS.map((q) => fight(how, null, foe, 10, q).hurt))); console.log(`[293] Lv10 camp ${foe}: struck ${ha.toFixed(2)} against ${hb.toFixed(2)}`); if (foe !== 'buck') expect(turned(), foe).toBeGreaterThan(0); /* (巴克 never gets behind him here) */ expect(ha, foe).toBeGreaterThanOrEqual(0.8); expect(ha, foe).toBeGreaterThanOrEqual(1.5 * hb);
  });
  it.each([10, 20])('Lv%i: a 毒牙 who throws and only keeps away: no more than 0.45 of the damage', (lv) => {
    const run = (seq: string, seed: number): number => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(lv); setBranch('venom'); let done = false; fixSeed(seed); startRun({ seq: seq.split(','), seconds: 60, post: 'boss' }, () => { done = true; }); for (let i = 0; i < 36000 && !done; i++) tick(STEP); expect(done).toBe(true); const d = runStats().dmgDealt; endDojo(); return d; };
    const k = mean(SEEDS.map((q) => run(DEFAULT_DATA.dojo.seqKite.venom, q))) / mean(SEEDS.map((q) => run(DEFAULT_DATA.dojo.seq.venom!, q))); console.log(`[293] Lv${lv} kite ${k.toFixed(2)}`); expect(k).toBeLessThanOrEqual(0.45);
  });
});

it('快刺 and 反撩 leave a boss at what he is about, 拧刀 makes him flinch; a small one all of them stagger', () => {
  Object.assign(save, newSave('assassin'), { started: true, lv: 10 }); fixSave(); fixSeed(1); resetRun(); const h = W.hero!;
  for (const [key, flinch] of [['atk1', false], ['atk2', false], ['atk3', true]] as const) {
    const hit = W.D.moves.assassin[key].hits![0], b = makeMon('boss', h.x + 40, h.y, 'hawk'), m = makeMon('skeleton', h.x + 40, h.y); for (const e of [b, m]) { Object.assign(e, { inv: 0, hp: 1e6, maxHp: 1e6 }); go(e, 'idle'); W.ents.push(e); expect(hitTarget(h, e, hit, h.x, key, h.cast)).toBe(true); }
    expect([b.state === 'flinch', b.hp < 1e6, b.kb !== 0, m.state]).toEqual([flinch, true, true, 'hurt']);
  }
});
