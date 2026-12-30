// BACKLOG 295 (SPEC M10 总表, 五毒; Q222): both bots use the three of the second chapter; at Lv30 before a boss 引爆 kept for all five pays against 引爆 pressed as soon as it is ready; the story's bosses go on as ever.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo } from '../../src/logic/dojo';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

const OWN = ['acid', 'numbDart', 'rend'] as const;
beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; });
afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** So many s of a Lv30 毒牙 before a pack or 老霍克, nobody falling; `kinds`: how many 异常 he waits for. */
function fight(style: 'walk' | 'fast', boss: boolean, seed: number, secs: number, kinds?: number): { casts: Record<string, number>; s: ReturnType<typeof runStats> } {
  W.D = clone(DEFAULT_DATA); if (kinds) Object.assign(W.D.branches.venom.bot!.venom!, { kinds, brk: kinds === 1 ? 1 : 6, late: -1 });
  Object.assign(save, newSave('assassin'), { started: true, lv: 30, cleared: 8, branch: 'venom' }); save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'fang', 'sand', 'detonate', ...OWN, ...Array(4).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; game.god = true; W.ents = [];
  for (const x of boss ? [560] : [430, 470, 520, 560]) { const m = boss ? makeMon('boss', x, 222, 'hawk') : makeMon('skeleton', x, 230); Object.assign(m, { inv: 0, hp: 4e6, maxHp: 4e6 }); go(m, 'idle'); W.ents.push(m); if (boss) game.boss = m; }
  setBot(true, style); const casts: Record<string, number> = {}; let last = -1; for (let i = 0; i < 60 * secs; i++) { tick(STEP); const h = W.hero!; if (h.cast !== last && h.state === 'move') { last = h.cast; casts[h.mkey!] = (casts[h.mkey!] ?? 0) + 1; } } setBot(false); return { casts, s: runStats() };
}
const sum = (l: { s: ReturnType<typeof runStats> }[], f: (s: ReturnType<typeof runStats>) => number): number => l.reduce((a, r) => a + f(r.s), 0);
describe('毒牙 with all his skills', () => {
  it.each([['walk', false], ['walk', true], ['fast', false], ['fast', true]] as const)('%s, a boss: %s: each of the three, all five put on now and then', (style, boss) => {
    const l = [5, 6].map((q) => fight(style, boss, q, 40)), n = (k: string): number => l.reduce((a, r) => a + (r.casts[k] ?? 0), 0); console.log(`[295] ${style} ${boss ? '老霍克' : '骷髅兵'}: ${OWN.map((k) => `${k} ${n(k)}`).join(', ')}; 引爆 ${sum(l, (s) => s.branch.detonates)}, ${(sum(l, (s) => s.branch.kinds) / sum(l, (s) => s.branch.snapped)).toFixed(2)} sorts; all five ${sum(l, (s) => s.branch.fulls)}; 持续 + 引爆 ${(sum(l, (s) => s.branch.dotDmg + s.branch.settleDmg) / sum(l, (s) => s.dmgDealt)).toFixed(2)}; ${Math.round(sum(l, (s) => s.dmgDealt) / 80)} a second`);
    for (const k of OWN) expect(n(k), `${style} ${k}`).toBeGreaterThan(1);
  });
  it('before a boss, 60 s, eight seeds: 引爆 kept for all five', () => {
    const l = [1, 5].map((kinds) => Array.from({ length: 8 }, (_, i) => fight('walk', true, 40 + i, 60, kinds))), dps = l.map((r) => sum(r, (s) => s.dmgDealt) / 480);
    l.forEach((r, i) => { const m: Record<string, number> = {}; for (const { s } of r) for (const [k, v] of Object.entries(s.moves)) m[k] = (m[k] ?? 0) + (v.dmg ?? 0); console.log(`[295] ${i ? 'five' : 'at once'}: ${dps[i].toFixed(1)}/s; 引爆 ${sum(r, (s) => s.branch.detonates)}, ${(sum(r, (s) => s.branch.kinds) / sum(r, (s) => s.branch.snapped)).toFixed(2)} sorts, fulls ${sum(r, (s) => s.branch.fulls)}; ${Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${(v / dps[i] / 4.8).toFixed(0)}%`).join(' ')}`); });
    expect(dps[1] / dps[0]).toBeGreaterThanOrEqual(1.15);
  });
});
