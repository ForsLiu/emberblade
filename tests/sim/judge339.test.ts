// BACKLOG 339: 惩戒骑士's own gear at work in the 修炼场, on the order of moves for it, before one of a boss's size and five small ones: what each did and how much more he does with it; and 空匣子 through a dungeon, by both bots: how
// much of the fight he is the 夜罚者. (The numbers are weighed in BACKLOG 349.) With NIGHT=1 more seeds and dungeons.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type Slot } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, endDojo, setClass, setGear, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { isSkillKey, setBranch } from '../../src/logic/branch';
import { placeNew, tidyLayout } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { setBot } from '../../src/logic/bot';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.NIGHT, EQ = DEFAULT_DATA.equipment, of = (set: string): string[] => EQ.filter((q) => q.set === set).map((q) => q.name);
afterEach(() => { setBot(false); endDojo(); game.god = false; game.diff = 'normal'; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });
type Out = { dps: number; night: number; gear: Record<string, { n: number; dmg: number }> };
const memo = new Map<string, Out>();
/** `bare`: the 史诗 with a 稀有's grade and 词条: what it does alone. */
function run(names: string[], o: { crowd?: boolean; bare?: boolean } = {}): Out {
  const id = JSON.stringify([names, o]), had = memo.get(id); if (had) return had; const rare = (slot: Slot): number => EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === 40 && (!q.cls || q.cls === 'knight'));
  hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); W.D.growth.grow.from = W.D.growth.maxLv + 1; Object.assign(save, newSave('knight'), { started: true }); fixSeed(1); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch('judge'); const seq = DEFAULT_DATA.dojo.seq.judge!.split(','); for (const k of seq.map((s) => s.split(':')[0])) if (isSkillKey(k)) placeNew(k);
  for (const s of SLOTS) setGear(s, rare(s)); for (const n of names) { const i = EQ.findIndex((q) => q.name === n); if (o.bare && EQ[i].slot === 'weapon') W.D.equipment[i] = { ...EQ[i], tier: 2, affix: EQ[rare('weapon')].affix }; setGear(EQ[i].slot, i); } setLv(8);
  let done = false; startRun({ seq, seconds: 60, post: o.crowd ? 'mob' : 'boss', posts: o.crowd ? 5 : 1 }, () => { done = true; }); const g0 = structuredClone(runStats().gear), n0 = runStats().branch.nightT; for (let i = 0; i < 60 * 120 && !done; i++) tick(STEP); expect(done).toBe(true);
  const gear = Object.fromEntries(Object.entries(runStats().gear).map(([k, v]) => [k, { n: v.n - (g0[k]?.n ?? 0), dmg: v.dmg - (g0[k]?.dmg ?? 0) }])), out = { dps: dojoExport().dps, night: (runStats().branch.nightT - n0) / 60, gear }; memo.set(id, out); return out;
}
it.each([['铁律', of('ironLaw'), null], ['判词', of('waxSeal'), '判词'], ['判罪', ['判罪'], '判罪'], ['空匣子', ['空匣子'], '空匣子']] as [string, string[], string | null][])('%s goes off on the order of moves, and he does no less with it', (n, names, key) => {
  for (const crowd of [false, true]) { const a = run([], { crowd }), b = run(names, { crowd }), c = run(names, { crowd, bare: true }); console.log(`[339] ${n}${crowd ? '·五个小怪' : '·首领木桩'}：${a.dps.toFixed(0)} → ${b.dps.toFixed(0)}（×${(b.dps / a.dps).toFixed(3)}），只看效果 ×${(c.dps / a.dps).toFixed(3)}，变身 ${a.night.toFixed(2)} → ${b.night.toFixed(2)}，${JSON.stringify(b.gear)}`); if (key && key !== '空匣子' /* (he hardly changes back in a fight that never stops: seen in the dungeon, below) */) expect(b.gear[key]?.n ?? 0).toBeGreaterThan(0); expect(b.dps / a.dps).toBeGreaterThan(0.97); expect(b.dps / a.dps).toBeLessThan(1.8); expect(b.night).toBeLessThan(a.night + 0.1); /* (he is hardly ever himself here as it is: the three fifths are for a real fight) */ }
});

/** Both bots through dungeon `d` on 王者 at Lv 40, `names` in hand. */
function dungeon(style: 'walk' | 'fast', d: number, seed: number, names: string[]): { nights: number; share: number; t: number; bursts: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 40, cleared: 9, branch: 'judge' }); fixSave(); botWear(); for (const n of names) { const id = EQ.findIndex((q) => q.name === n); save.bag.push({ id, lv: 8, fails: 0, new: false, lock: false }); save.worn[EQ[id].slot] = save.bag.length - 1; }
  save.bar = tidyLayout(); if (!save.bar.includes('avatar')) save.bar[save.bar.indexOf(null)] = 'avatar'; fixSeed(seed); resetRun(); game.dungeon = d; game.diff = 'king'; game.god = true; /* (the gear's own grade; he who has 判罪 in hand is there to compare with: BACKLOG 347; and he lives to the end of it: how long he is changed is asked, not whether he wins) */ nextWave(); setBot(true, style); for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP); const b = runStats().branch; return { nights: b.nights, share: b.nightT / b.fightT, t: b.fightT, bursts: runStats().gear['空匣子']?.n ?? 0 };
}
it('空匣子, 铁律 and 判词 with it: he changes again and again, and is himself at least two fifths of the fight', () => {
  const all = [...of('ironLaw'), ...of('waxSeal'), '空匣子'];
  for (const style of ['walk', 'fast'] as const) for (const names of [['判罪'], ['空匣子'], all]) { const l = (env ? [5, 6, 7] : [7]).flatMap((d) => (env ? [1, 2, 3] : [339]).map((s) => dungeon(style, d, s, names))), m = (f: keyof (typeof l)[0]): number => l.reduce((a, r) => a + r[f], 0) / l.length; console.log(`[339] ${style} ${names.length > 1 ? '全套 + 空匣子' : names[0]}：化身 ${m('nights').toFixed(1)} 次，占 ${m('share').toFixed(2)}，战斗 ${m('t').toFixed(0)} 秒，炸到 ${m('bursts').toFixed(1)} 个`); if (names[0] !== '判罪') { expect(m('share')).toBeLessThanOrEqual(0.6); expect(m('nights')).toBeGreaterThan(0); expect(m('bursts')).toBeGreaterThan(0); } }
}, 300_000);
