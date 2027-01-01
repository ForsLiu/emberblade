// BACKLOG 329 (SPEC M11 验收 占便宜的打法打不下去): what must not pay as a 骑士. Whoever only stands there holding 普攻, or stands behind his shield and strikes only to give back what is on it; a 圣骑士 who kneels where he is
// and does nothing but 祈祷 and 复苏; a 龙骑士 who keeps away and only sends his dragon. Against enemies that never fall, 60 s, six seeds each; whoever stands turns to whom he fights (tests/sim/turning.ts).
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo } from '../../src/logic/dojo';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { giftNow } from '../../src/logic/gift';
import { holyNow } from '../../src/logic/holy';
import { aimHeld, dropHeld, heldNow } from '../../src/logic/held';
import type { Mon } from '../../src/logic/types';
import { tickFacing, turned } from './turning';

afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; game.dungeon = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
const SEEDS = [1, 2, 3, 4, 5, 6], mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
type How = 'play' | /** 普攻 held, turning, not a step */ 'stand' | /** 举盾 held, let go only for a 盾击 or a 盾砸 with something on the shield */ 'turtle' | /** 祈祷 and 复苏 */ 'pray' | /** away from them, 龙息 and 龙突 alone */ 'leash';
const FOES = ['pack', 'buck', 'harold'] as const; /** Lv30, chapter two (BACKLOG 330) */ const LATE = ['pack', 'reynard', 'victor'] as const; type Foe = (typeof FOES)[number] | (typeof LATE)[number];
const BAR = ['bash', 'maul', 'swath', 'guard'], OWN: Partial<Record<BranchId, string[]>> = { paladin: ['lightHammer', 'revive', 'pray'], judge: ['sunder', 'chains', 'avatar'], dragon: ['dragonBreath', 'dragonRush', 'shape'] };
interface Got { dmg: number; hurt: number; healed: number; gifts: number }
function fight(how: How, branch: BranchId | null, foe: Foe, lv: number, seed: number): Got {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; const l = [...BAR, ...(branch ? OWN[branch]! : ['lightHammer', 'sunder', 'dragonBreath']), ...(lv >= 30 && branch === 'paladin' ? ['aegis', 'sanctum', 'lightRush'] : [])]; Object.assign(save, newSave('knight'), { started: true, lv, cleared: lv >= 30 ? 8 : 5, branch }); save.bar = [...l, ...Array(14 - l.length).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed);
  game.dungeon = lv >= 30 ? 7 : lv >= 17 ? 4 : 2; resetRun(); bot.guard = true; game.god = true; const x0 = 400; Object.assign(W.hero!, { x: x0, y: 222, face: 1 });
  W.ents = (foe === 'pack' ? [90, 150, -140] : [120]).map((d) => { const m: Mon = foe === 'pack' ? makeMon('skeleton', x0 + d, 222) : makeMon('boss', x0 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); game.boss = foe === 'pack' ? null : W.ents[0];
  if (how === 'play') setBot(true, 'walk');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; h.hp = how === 'pray' ? h.maxHp / 2 : h.maxHp; if (how === 'play') { tick(STEP); continue; }
    const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0], d = Math.sign(t.x - h.x) || 1, near = Math.abs(t.x - h.x) < 72; inp.held.atk = how === 'stand'; inp.held.guard = false;
    if (how === 'turtle') { const g = giftNow()!.v > 0 && near; if (!g) inp.held.guard = true; else if ((h.cds.bash ?? 0) <= 0) { if (h.state !== 'move') press('bash'); } else if (h.state === 'guard') inp.held.guard = true; if (!g && h.state !== 'guard' && (h.cds.guard ?? 0) <= 0) press('guard'); }
    if (how === 'pray') { const q = holyNow()!; if (lv >= 30 && !heldNow() && (h.cds.sanctum ?? 0) <= 0 && ['idle', 'walk'].includes(h.state)) press('sanctum'); else if (heldNow()?.k === 'pray' && q.n >= q.max && (h.cds.revive ?? 0) <= 0) dropHeld(); else if (!heldNow() && h.state !== 'hurt') { const k = q.n >= q.max && (h.cds.revive ?? 0) <= 0 ? 'revive' : 'pray'; aimHeld(Infinity); press(k); } }
    if (how === 'leash') { // as far off as the room lets him, past them when his back is to the wall
      for (const k of ['dragonBreath', 'dragonRush'] as const) if ((h.cds[k] ?? 0) <= 0) press(k);
      const off = Math.abs(t.x - h.x), way = h.x < 90 ? 1 : h.x > 870 ? -1 : -d; inp.pad = off < 150 ? { x: way, y: 0, run: true } : h.face !== d ? { x: d, y: 0, run: false } : null; tick(STEP); inp.pad = null; continue; }
    tickFacing(h, d);
  }
  setBot(false); inp.held.atk = false; inp.held.guard = false; const s = runStats(); game.god = false; return { dmg: s.dmgDealt, hurt: s.dmgTaken / W.hero!.maxHp, healed: s.branch.healed / W.hero!.maxHp, gifts: s.branch.gifts };
}
const known = new Map<string, Got>();
const over = (how: How, branch: BranchId | null, foe: Foe, lv: number): Got => { const id = [how, branch, foe, lv].join(), had = known.get(id); if (had) return had; const l = SEEDS.map((q) => fight(how, branch, foe, lv, q)), r = { dmg: mean(l.map((x) => x.dmg)), hurt: mean(l.map((x) => x.hurt)), healed: mean(l.map((x) => x.healed)), gifts: mean(l.map((x) => x.gifts)) }; known.set(id, r); return r; };
const KINDS: [number, BranchId | null][] = [[10, null], [20, 'paladin'], [20, 'judge'], [20, 'dragon']];

describe('what does not pay', () => {
  it.each(KINDS)('Lv%i %s: 普攻 held, standing: struck for eight tenths of his HP a minute by a boss, seven by a pack', (lv, b) => { turned(); for (const foe of FOES) { const r = over('stand', b, foe, lv); console.log(`[329] stand Lv${lv} ${b} ${foe}: ${r.hurt.toFixed(2)}`); expect.soft(r.hurt, foe).toBeGreaterThanOrEqual(foe === 'pack' ? 0.7 : 0.8); if (foe === 'pack') expect.soft(r.hurt, 'twice what one who plays is').toBeGreaterThanOrEqual(2 * over('play', b, foe, lv).hurt); } /* (a pack: as BACKLOG 312b has it for the 刺客, and QUESTIONS Q232) */ expect(turned()).toBeGreaterThan(0); });
  it.each(KINDS)('Lv%i %s: behind his shield, out only to give back what is on it: half the damage at the most, a boss still has six tenths of his HP', (lv, b) => {
    for (const foe of FOES) { const r = over('turtle', b, foe, lv), p = over('play', b, foe, lv); console.log(`[329] turtle Lv${lv} ${b} ${foe}: ${(r.dmg / p.dmg).toFixed(2)} of the damage, struck ${r.hurt.toFixed(2)} (plays: ${p.hurt.toFixed(2)}), gives ${r.gifts.toFixed(1)}`); if (foe !== 'buck') expect(r.gifts, foe).toBeGreaterThan(1); expect.soft(r.dmg / p.dmg, foe).toBeLessThanOrEqual(0.5); if (foe !== 'pack') expect.soft(r.hurt, foe).toBeGreaterThanOrEqual(0.6); }
  });
  it.each(FOES)('a 圣骑士 on his knees (%s): gets no more back than he loses, three tenths of the damage at the most', (foe) => { const r = over('pray', 'paladin', foe, 20), p = over('play', 'paladin', foe, 20); console.log(`[329] pray ${foe}: ${(r.dmg / p.dmg).toFixed(2)}, struck ${r.hurt.toFixed(2)}, healed ${r.healed.toFixed(2)}`); expect.soft(r.healed).toBeLessThanOrEqual(r.hurt); expect.soft(r.dmg / p.dmg).toBeLessThanOrEqual(0.3); });
  it.each(LATE)('… in a 圣域 of his, Lv30 (%s): the same (BACKLOG 330)', (foe) => { const r = over('pray', 'paladin', foe, 30), p = over('play', 'paladin', foe, 30); console.log(`[330] pray in a 圣域 ${foe}: ${(r.dmg / p.dmg).toFixed(2)}, struck ${r.hurt.toFixed(2)}, healed ${r.healed.toFixed(2)}`); expect(r.dmg).toBeGreaterThan(0); expect.soft(r.healed).toBeLessThanOrEqual(r.hurt); expect.soft(r.dmg / p.dmg).toBeLessThanOrEqual(0.3); });
  it.each(FOES)('a 龙骑士 who keeps away and only sends her (%s): half the damage at the most', (foe) => { const r = over('leash', 'dragon', foe, 20), p = over('play', 'dragon', foe, 20); console.log(`[329] leash ${foe}: ${(r.dmg / p.dmg).toFixed(2)}, struck ${r.hurt.toFixed(2)}`); expect(r.dmg).toBeGreaterThan(0); expect.soft(r.dmg / p.dmg).toBeLessThanOrEqual(0.5); });
});
