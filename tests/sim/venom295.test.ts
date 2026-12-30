// BACKLOG 295 (SPEC M10 总表, 五毒; Q222): both bots use the three of the second chapter; at Lv30 before a boss 引爆 kept for all five pays against 引爆 pressed as soon as it is ready; the story's bosses go on as ever.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo } from '../../src/logic/dojo';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press, type Action } from '../../src/logic/input';
import { STORY } from '../../src/logic/story';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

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
  it.each([['walk', false], ['walk', true], ['fast', false], ['fast', true]] as const)('%s, a boss: %s: each of the three; before a pack all five put on now and then', (style, boss) => {
    const l = [5, 6].map((q) => fight(style, boss, q, 40)), n = (k: string): number => l.reduce((a, r) => a + (r.casts[k] ?? 0), 0); console.log(`[295] ${style} ${boss ? '老霍克' : '骷髅兵'}: ${OWN.map((k) => `${k} ${n(k)}`).join(', ')}; 引爆 ${sum(l, (s) => s.branch.detonates)}, ${(sum(l, (s) => s.branch.kinds) / sum(l, (s) => s.branch.snapped)).toFixed(2)} sorts; all five ${sum(l, (s) => s.branch.fulls)}; 持续 + 引爆 ${(sum(l, (s) => s.branch.dotDmg + s.branch.settleDmg) / sum(l, (s) => s.dmgDealt)).toFixed(2)}; ${Math.round(sum(l, (s) => s.dmgDealt) / 80)} a second`);
    for (const k of OWN) expect(n(k), `${style} ${k}`).toBeGreaterThan(1); if (!boss) expect(sum(l, (s) => s.branch.fulls), style).toBeGreaterThan(0);
  });
  it('before a boss, 60 s, eight seeds: 引爆 kept for all five', () => {
    const l = [1, 5].map((kinds) => Array.from({ length: 8 }, (_, i) => fight('walk', true, 40 + i, 60, kinds))), dps = l.map((r) => sum(r, (s) => s.dmgDealt) / 480);
    l.forEach((r, i) => { const m: Record<string, number> = {}; for (const { s } of r) for (const [k, v] of Object.entries(s.moves)) m[k] = (m[k] ?? 0) + (v.dmg ?? 0); console.log(`[295] ${i ? 'five' : 'at once'}: ${dps[i].toFixed(1)}/s; 引爆 ${sum(r, (s) => s.branch.detonates)}, ${(sum(r, (s) => s.branch.kinds) / sum(r, (s) => s.branch.snapped)).toFixed(2)} sorts, fulls ${sum(r, (s) => s.branch.fulls)}; ${Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${(v / dps[i] / 4.8).toFixed(0)}%`).join(' ')}`); });
    expect(dps[1] / dps[0]).toBeGreaterThanOrEqual(1.15);
  });
});
describe('the bosses of the story go on as ever', () => {
  const who = (dungeon: number): Mon => {
    for (const k of OWN) W.D.skills[k].from = { start: true }; // (known already on a first clear)
    Object.assign(save, newSave('assassin'), { started: true, lv: 40, cleared: dungeon, branch: 'venom' }); save.flags.seen = Object.keys(STORY.lines); save.bar = [...OWN, ...Array(11).fill(null)] as typeof save.bar; fixSave(); fixSeed(295); resetRun(); game.dungeon = dungeon; game.god = true; game.freeSkills = true; skipToRoom(W.D.dungeons[dungeon].rooms.length - 1);
    const h = W.hero!; for (let i = 0; i < 600 && !(game.boss && game.boss.state !== 'spawn'); i++) tick(STEP); const b = game.boss!; Object.assign(b, { x: 460, y: 230, z: 0, cd: 9 }); if (b.state === 'spawn') go(b, 'idle'); Object.assign(h, { x: 400, y: 230, state: 'idle', move: null, face: 1 }); return b;
  };
  const cast = (k: string): void => { const h = W.hero!, c = h.cast; h.cds[k as 'decoy'] = 0; h.mp = h.maxMp; press(k as Action); for (let i = 0; i < 60 && h.cast === c; i++) { if (i % 10 === 9) press(k as Action); tick(STEP); } if (h.mkey !== k) throw new Error(`${k}: ${h.state} ${h.mkey} cast ${c} to ${h.cast}, dead ${h.dead}, hp ${h.hp}, bar ${save.bar.slice(0, 4)}, mp ${h.mp}, choice ${game.choice?.phase}`); };
  it.each([['reynard'], ['augustine']])('%s stopping to speak: each of the three meanwhile, he is done speaking in his time and fights on', (bid) => {
    const n = W.D.dungeons.findIndex((d) => d.boss === bid); for (const k of OWN) {
      const b = who(n); b.hp = b.maxHp * (W.D.bosses[bid].pauses![0].at - 0.01); go(b, 'idle'); for (let i = 0; i < 120 && b.state !== 'pause'; i++) tick(STEP); expect(b.state, k).toBe('pause'); Object.assign(W.hero!, { x: b.x - 60, y: b.y, face: 1, state: 'idle' }); for (let i = 0; i < 40; i++) tick(STEP);
      const hp = b.hp; cast(k); for (let i = 0; i < 60 * 8 && b.state === 'pause'; i++) tick(STEP); expect(b.state, k).not.toBe('pause'); expect(!!b.dead, k).toBe(false); expect(b.hp, k).toBeLessThan(hp); let moves = 0; for (let i = 0; i < 60 * 12 && !moves; i++) { tick(STEP); if (b.state === 'wind') moves++; } expect(moves, `${k}: fights on`).toBe(1);
    }
  });
  it('你的影子: each of the three in the fight, and the fight goes on', () => { const n = W.D.dungeons.findIndex((d) => d.boss === 'shadow'); for (const k of OWN) { const b = who(n), hp = b.hp; cast(k); for (let i = 0; i < 240; i++) tick(STEP); expect(!!b.dead, k).toBe(false); expect(b.hp, k).toBeLessThan(hp); } });
});
