// BACKLOG 302: 猎人's own gear at work: as many traps as he can lay in one 围猎 with 捕兽夹 back sooner, and the 终猎 with all of them, has five digits at most; on the bot, on a pack and against a boss, what each of
// the pieces did and how much more he does with it. (The numbers are weighed in BACKLOG 309.)
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { placeNew } from '../../src/logic/skillbar';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press, type Action } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { endDojo } from '../../src/logic/dojo';
import { mark } from '../../src/logic/hunt';
import { awakeNow } from '../../src/logic/awake';
import { lastShot } from '../../src/logic/chase';
import type { Mon } from '../../src/logic/types';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const of = (set: string): string[] => DEFAULT_DATA.equipment.filter((q) => q.set === set).map((q) => q.name), WOODS = of('greyWoods'), BAIT = of('bait');
const wear = (names: string[], plus: number): void => { for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: W.D.equipment[id].slot === 'weapon' ? plus : 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } };
function run(seed: number, names: string[], lv: number, plus = 0): void {
  hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, finished: true, lv, branch: 'hunter', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'assassin' && q.lv === 40 && q.tier === 2); wear(names, plus); fixSave(); fixSeed(seed); resetRun();
  for (const k of ['brand', 'beartrap', 'arrowRain', 'blastTrap', 'campfire', 'fullDraw', 'hunt']) placeNew(k); bot.guard = true; W.ents = []; game.god = true;
}

/** The hardest 终猎 at Lv50, +12: from the state's first moment nothing but traps, 前滚翻 between them, a 营火 by them; let go in its last second at the 猎物, who treads on none (held up in the air till then). */
function biggest(names: string[], seed: number, crowd = 0): { traps: number; big: number } {
  run(seed, names, 50, 12); const m = makeMon('boss', 660, 230, 'reynard'), h = W.hero!; go(m, 'idle'); Object.assign(m, { inv: 0, hp: 1e9, maxHp: 1e9, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); game.boss = m; Object.assign(h, { x: 400, y: 230, face: 1 }); mark(m); const rest = Array.from({ length: crowd }, (_, i) => { const e = makeMon('skeleton', 620 + (i % 6) * 14, 215 + Math.floor(i / 6) * 14); go(e, 'idle'); Object.assign(e, { inv: 0, hp: 1e9, maxHp: 1e9, km: 0, lm: 0, foe: { act: false } }); W.ents.push(e); return { e, x: e.x, y: e.y }; }); let big = 0, opened = false, left = Infinity, asked = Infinity;
  for (const k of ['beartrap', 'blastTrap'] as const) { h.mp = h.maxMp; press(k); for (let i = 0; i < 40; i++) { m.z = 90; m.vz = 0; tick(STEP); } } // (one of each just before)
  for (let i = 0; i < 60 * 40 && !lastShot(); i++) {
    h.mp = h.maxMp; Object.assign(m, { x: 660, y: 230, z: 90, vz: 0 }); /* (out of the traps' way till an 箭雨 is called, a moment before the end) */ for (const q of rest) Object.assign(q.e, left < 2.4 ? { x: q.x, y: q.y, z: 0 } : { x: q.x, y: q.y, z: 90, vz: 0 }); left = awakeNow()?.left ?? Infinity; h.x = Math.max(120, Math.min(480, h.x));
    if (['idle', 'walk', 'run'].includes(h.state) || (h.state === 'move' && h.mt >= h.move!.cancel)) { const k = !opened ? 'hunt' : crowd && left < 2.4 && left > 2 && (h.cds.arrowRain ?? 0) <= 0 ? 'arrowRain' : left < (crowd ? 0.75 : 1.6) ? 'hunt' : (h.cds.beartrap ?? 0) <= 0 ? 'beartrap' : (h.cds.blastTrap ?? 0) <= 0 ? 'blastTrap' : h.backCd <= 0 ? 'roll' : null; if (k === 'hunt') { if (opened) asked = left; opened = true; } if (k) press(k as Action); }
    if (h.state === 'move' && h.mkey === 'hunt' && h.mt > 1.17) Object.assign(m, { z: 0 }); tick(STEP);
  }
  for (let i = 0; i < 30; i++) { for (const q of W.nums) big = Math.max(big, Number(q.v) || 0); tick(STEP); } expect(asked).toBeLessThan(3); return { traps: lastShot()!.n, big };
}
/** 稀有 that shorten cooldowns (review 302); and the hardest found: two of each set, all else 暴击伤害. */
const QUICK = ['阶晶钢战靴', '阶晶钢护手', '星核钢戒指'], HARD = ['袖里刀', '星核钢胸甲', WOODS[1], WOODS[2], '星核钢战靴', '星核钢护手', BAIT[0], BAIT[1], '星核钢戒指'];
it.each([['both sets', [...WOODS, ...BAIT, '追星'], 0], ['3 + 2 and 稀有', [...WOODS.slice(0, 3), ...BAIT.slice(0, 2), ...QUICK, '罗网'], 0], ['2 + 2, 袖里刀', HARD, 0], ['2 + 2, 袖里刀, an 箭雨 on eighteen the moment before', HARD, 18]] as [string, string[], number][])('%s: 终猎 with every trap he can lay: a number of five digits', (n, names, crowd) => {
  const l = [1, 2, 3].map((s) => biggest(names, s, crowd)); console.log(`[302] 终猎 ${n}: ${l.map((q) => `${q.big} (${q.traps})`).join(', ')}`); for (const q of l) { expect(q.traps).toBeGreaterThan(50); expect(q.traps, 'digits.test.ts reckons with 82').toBeLessThanOrEqual(80); expect(q.big).toBeGreaterThan(25000); expect(q.big).toBeLessThan(95000); }
});

interface Out { dps: number; gear: Record<string, number>; traps: number }
function fight(names: string[], who: 'pack' | 'boss', seconds = 30, style: 'fast' | 'walk' = 'fast'): Out {
  let total = 0, traps = 0; const gear: Record<string, number> = {}, seeds = [1, 2];
  for (const seed of seeds) {
    run(seed, names, 40); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 3e6; go(m, 'idle'); W.ents.push(m); }
    save.bar = save.bar.map((k) => (k === 'hunt' ? null : k)); setBot(true, style); for (let i = 0; i < seconds * 60; i++) { tick(STEP); if (who === 'pack') for (const m of W.ents as Mon[]) if (!m.dead) m.hp = m.maxHp; }
    const R = runStats(); total += Object.values(R.moves).reduce((a, q) => a + q.dmg, 0); traps += R.branch.traps; for (const [n, q] of Object.entries(R.gear)) gear[n] = (gear[n] ?? 0) + q.n; setBot(false);
  }
  return { dps: total / seconds / seeds.length, gear, traps: traps / seeds.length };
}
it.each(['pack', 'boss'] as const)('%s: what each of them does', (who) => {
  const l: [string, string[]][] = [['none', []], ['灰林 3', WOODS.slice(0, 3)], ['灰林', WOODS], ['诱饵', BAIT], ['追星', ['追星']], ['罗网', ['罗网']], ['all 追星', [...WOODS, ...BAIT, '追星']], ['all 罗网', [...WOODS, ...BAIT, '罗网']]];
  const r = Object.fromEntries(l.map(([n, g]) => [n, fight(g, who)])); for (const [n, o] of Object.entries(r)) console.log(`[302] ${who} ${n}: ${Math.round(o.dps)} a second (× ${(o.dps / r.none.dps).toFixed(2)}), ${o.traps} traps, ${JSON.stringify(o.gear)}`);
  if (who === 'pack') expect(r['灰林'].gear['灰林猎人']).toBeGreaterThan(3); expect(r['all 追星'].gear['灰林猎人']).toBeGreaterThan(3); /* (灰林 alone against a boss: the fast bot never uses 箭雨 on one alone) */ expect(r['追星'].gear['追星']).toBeGreaterThan(1); expect(r['罗网'].gear['罗网']).toBeGreaterThan(3); for (const [n, o] of Object.entries(r)) if (n !== 'none') expect(o.dps, n).toBeGreaterThan(r.none.dps);
});
it('the walking bot, 诱饵: it rolls over its own traps and sends them on, and strikes no less for it', () => {
  const r = (['pack', 'boss'] as const).map((who) => ({ who, two: fight(BAIT.slice(0, 2), who, 40, 'walk'), three: fight(BAIT, who, 40, 'walk') })); for (const { who, two, three } of r) console.log(`[302] walk ${who}: 诱饵 2 ${Math.round(two.dps)}, ${two.traps} traps; 诱饵 3 ${Math.round(three.dps)}, ${three.traps} traps, ${JSON.stringify(three.gear)}`);
  expect(r.reduce((n, q) => n + (q.three.gear['诱饵（3 件）'] ?? 0), 0)).toBeGreaterThan(3); for (const { two, three } of r) expect(three.dps).toBeGreaterThan(two.dps * 0.85);
});
