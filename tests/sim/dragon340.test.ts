// BACKLOG 340: 龙骑士's own gear at work in the 修炼场, on the order of moves for it, before one of a boss's size and five small ones: what each did and how much more he does with it; and both bots through a dungeon in all of it. (The numbers
// are weighed in BACKLOG 349.)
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

const EQ = DEFAULT_DATA.equipment, of = (set: string): string[] => EQ.filter((q) => q.set === set).map((q) => q.name);
afterEach(() => { setBot(false); endDojo(); game.god = false; game.diff = 'normal'; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });
type Out = { dps: number; gear: Record<string, { n: number; dmg: number }> };
const memo = new Map<string, Out>();
/** `bare`: the 史诗 with a 稀有's grade and 词条: what it does alone. */
function run(names: string[], o: { crowd?: boolean; bare?: boolean } = {}): Out {
  const id = JSON.stringify([names, o]), had = memo.get(id); if (had) return had; const rare = (slot: Slot): number => EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === 40 && (!q.cls || q.cls === 'knight'));
  hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); W.D.growth.grow.from = W.D.growth.maxLv + 1; Object.assign(save, newSave('knight'), { started: true }); fixSeed(1); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch('dragon'); const seq = DEFAULT_DATA.dojo.seq.dragon!.split(','); for (const k of seq.map((s) => s.split(':')[0])) if (isSkillKey(k)) placeNew(k);
  for (const s of SLOTS) setGear(s, rare(s)); for (const n of names) { const i = EQ.findIndex((q) => q.name === n); if (o.bare && EQ[i].slot === 'weapon') W.D.equipment[i] = { ...EQ[i], tier: 2, affix: EQ[rare('weapon')].affix }; setGear(EQ[i].slot, i); } setLv(8);
  let done = false; startRun({ seq, seconds: 60, post: o.crowd ? 'mob' : 'boss', posts: o.crowd ? 5 : 1 }, () => { done = true; }); const g0 = structuredClone(runStats().gear); for (let i = 0; i < 60 * 120 && !done; i++) tick(STEP); expect(done).toBe(true);
  const gear = Object.fromEntries(Object.entries(runStats().gear).map(([k, v]) => [k, { n: v.n - (g0[k]?.n ?? 0), dmg: v.dmg - (g0[k]?.dmg ?? 0) }])), out = { dps: dojoExport().dps, gear }; memo.set(id, out); return out;
}
it.each([['红鳞', of('redScales'), null], ['缰绳', of('reins'), '缰绳（3 件）'], ['龙牙', ['龙牙'], '龙牙'], ['火种', ['火种'], '火种']] as [string, string[], string | null][])('%s goes off on the order of moves, and he does no less with it', (n, names, key) => {
  for (const crowd of [false, true]) { const a = run([], { crowd }), b = run(names, { crowd }), c = run(names, { crowd, bare: true }); console.log(`[340] ${n}${crowd ? '·五个小怪' : '·首领木桩'}：${a.dps.toFixed(0)} → ${b.dps.toFixed(0)}（×${(b.dps / a.dps).toFixed(3)}），只看效果 ×${(c.dps / a.dps).toFixed(3)}，${JSON.stringify(b.gear)}`); if (key) expect(b.gear[key]?.n ?? 0).toBeGreaterThan(0); expect(b.dps / a.dps).toBeGreaterThan(key === '缰绳（3 件）' ? 0.94 /* (for going about, and the order of moves changes her five times a minute) */ : 0.97); expect(b.dps / a.dps).toBeLessThan(1.8); }
});
/** Bot `style` through the 星塔 on 王者 at Lv 40, `names` on. */
it.each(['walk', 'fast'] as const)('the %s bot through a dungeon in all of it: each goes off, to the end of it without a stop', (style) => {
  for (const arm of ['龙牙', '火种']) {
    W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 40, cleared: 9, branch: 'dragon' }); fixSave(); botWear(); for (const n of [...of('redScales'), ...of('reins'), arm]) { const id = EQ.findIndex((q) => q.name === n); save.bag.push({ id, lv: 8, fails: 0, new: false, lock: false }); save.worn[EQ[id].slot] = save.bag.length - 1; }
    save.bar = tidyLayout(); fixSeed(340); resetRun(); game.dungeon = 6; game.diff = 'king'; game.god = true; nextWave(); setBot(true, style); let n = 0; for (; n < 60 * 900 && game.mode === 'play'; n++) tick(STEP); const g = runStats().gear; console.log(`[340] ${style} 全套 + ${arm}：${(n / 60).toFixed(0)} 秒，${JSON.stringify(g)}`); expect(game.mode).not.toBe('play'); for (const k of [arm, '缰绳（3 件）', ...(style === 'walk' ? ['红鳞（5 件）'] : []) /* (the fast one hardly ever has his shield up in time) */]) expect(g[k]?.n ?? 0, k).toBeGreaterThan(0);
  }
}, 120_000);
