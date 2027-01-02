// BACKLOG 338: 圣骑士's own gear at work in the 修炼场, on the order of moves for it, before one of a boss's size and five small ones: what each did and how much more he does with it. (The numbers are weighed in BACKLOG 349.)
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type Slot } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, endDojo, setClass, setGear, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { setBranch } from '../../src/logic/branch';
import { isSkillKey } from '../../src/logic/branch';
import { placeNew } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';

const EQ = DEFAULT_DATA.equipment, of = (set: string): string[] => EQ.filter((q) => q.set === set).map((q) => q.name);
afterEach(() => { endDojo(); fixSeed(null); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });
const memo = new Map<string, { dps: number; gear: Record<string, { n: number; dmg: number }> }>();
/** `bare`: the 史诗 with a 稀有's grade and 词条: what it does alone. */
function run(names: string[], o: { crowd?: boolean; bare?: boolean } = {}): { dps: number; gear: Record<string, { n: number; dmg: number }> } {
  const id = JSON.stringify([names, o]), had = memo.get(id); if (had) return had; const rare = (slot: Slot): number => EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === 40 && (!q.cls || q.cls === 'knight'));
  hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); W.D.growth.grow.from = W.D.growth.maxLv + 1; Object.assign(save, newSave('knight'), { started: true }); fixSeed(1); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch('paladin'); const seq = DEFAULT_DATA.dojo.seq.paladin!.split(','); for (const k of seq.map((s) => s.split(':')[0])) if (isSkillKey(k)) placeNew(k);
  for (const s of SLOTS) setGear(s, rare(s)); for (const n of names) { const i = EQ.findIndex((q) => q.name === n); if (o.bare && EQ[i].slot === 'weapon') W.D.equipment[i] = { ...EQ[i], tier: 2, affix: EQ[rare('weapon')].affix }; setGear(EQ[i].slot, i); } setLv(8);
  let done = false; startRun({ seq, seconds: 60, post: o.crowd ? 'mob' : 'boss', posts: o.crowd ? 5 : 1 }, () => { done = true; }); const g0 = structuredClone(runStats().gear); for (let i = 0; i < 60 * 120 && !done; i++) tick(STEP); expect(done).toBe(true);
  const gear = Object.fromEntries(Object.entries(runStats().gear).map(([k, v]) => [k, { n: v.n - (g0[k]?.n ?? 0), dmg: v.dmg - (g0[k]?.dmg ?? 0) }])), out = { dps: dojoExport().dps, gear }; memo.set(id, out); return out;
}
it.each([['晨祷', of('matins'), '晨祷（5 件）'], ['烛台', of('candlestick'), null], ['曙光', ['曙光'], '曙光'], ['晨钟', ['晨钟'], '晨钟']] as [string, string[], string | null][])('%s goes off on the order of moves, and he does no less with it', (n, names, key) => {
  for (const crowd of [false, true]) { const a = run([], { crowd }), b = run(names, { crowd }), c = run(names, { crowd, bare: true }); console.log(`[338] ${n}${crowd ? '·五个小怪' : '·首领木桩'}：${a.dps.toFixed(0)} → ${b.dps.toFixed(0)}（×${(b.dps / a.dps).toFixed(3)}），只看效果 ×${(c.dps / a.dps).toFixed(3)}，${JSON.stringify(b.gear)}`); if (key) expect(b.gear[key]?.n ?? 0).toBeGreaterThan(0); expect(b.dps / a.dps).toBeGreaterThan(0.97); expect(b.dps / a.dps).toBeLessThan(1.8); }
});
