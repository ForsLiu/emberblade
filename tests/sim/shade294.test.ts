// BACKLOG 294 (SPEC M10 总表, 自动战斗): both bots use the three of the second chapter, 影杀 mostly on backs; what fights the 影分身 draws off never leaves the room and comes back; the 修炼场 sequence with them.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo, setClass, setHeroLv } from '../../src/logic/dojo';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press, type Action } from '../../src/logic/input';
import { STORY } from '../../src/logic/story';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { killed } from '../../src/logic/decoy';
import { bot, setBot } from '../../src/logic/bot';
import type { Mon } from '../../src/logic/types';

const OWN = ['linkChain', 'decoy', 'shadowKill'] as const;
beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; });
afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** 40 s of a Lv30 影舞者 before a pack or a boss, nobody falling: casts of each, how many of 影杀's were on somebody's back. */
function fight(style: 'walk' | 'fast', boss: boolean, seed: number): { casts: Record<string, number>; backs: number; kills: number; dmg: number } {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, lv: 30, cleared: 8, branch: 'raven' }); save.bar = ['sweep', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint', ...OWN, ...Array(5).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; game.god = true; W.ents = [];
  for (const x of boss ? [560] : [430, 470, 520, 560]) { const m = boss ? makeMon('boss', x, 222, 'hawk') : makeMon('skeleton', x, 230); Object.assign(m, { inv: 0, hp: 2e6, maxHp: 2e6 }); go(m, 'idle'); W.ents.push(m); if (boss) game.boss = m; }
  setBot(true, style); const casts: Record<string, number> = {}; let last = -1, seen = killed(), backs = 0, kills = 0;
  for (let i = 0; i < 60 * 40; i++) { tick(STEP); const h = W.hero!; if (h.cast !== last && h.state === 'move') { last = h.cast; casts[h.mkey!] = (casts[h.mkey!] ?? 0) + 1; } if (killed() !== seen) { seen = killed(); kills++; if (seen?.on.some((q) => q.back)) backs++; } for (const m of W.ents) if (m.x < 0 || m.x > ROOM.w) throw new Error(`${m.kind} out of the room at ${m.x}`); }
  setBot(false); return { casts, backs, kills, dmg: runStats().dmgDealt };
}
describe('影舞者 with all his skills', () => {
  it.each(['walk', 'fast'] as const)('%s: uses each of the three, 影杀 on their backs', (style) => {
    for (const boss of [false, true]) { const l = [5, 6].map((s) => fight(style, boss, s)), n = (k: string): number => l.reduce((a, r) => a + (r.casts[k] ?? 0), 0); console.log(`[294] ${style} ${boss ? '老霍克' : '骷髅兵'}: ${OWN.map((k) => `${k} ${n(k)}`).join(', ')}; backs ${l.map((r) => `${r.backs}/${r.kills}`).join(' ')}; dmg ${l.map((r) => Math.round(r.dmg / 40)).join(' ')} a second`);
      if (!boss) for (const k of OWN) expect(n(k), `${style} ${k}`).toBeGreaterThan(1); else expect(n('shadowKill') + n('linkChain') + n('decoy'), style).toBeGreaterThan(1); expect(l.reduce((a, r) => a + r.backs, 0) / Math.max(1, l.reduce((a, r) => a + r.kills, 0)), style).toBeGreaterThanOrEqual(boss ? 0.5 : 0.7); } // (one struck meanwhile turns round before the fist has closed)
  });
  it('his sequence at 60 s: each of the three has its row; 影杀 lands from behind', () => {
    Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('raven'); let done = false; fixSeed(1); startRun({ seq: DEFAULT_DATA.dojo.seq.raven.split(','), seconds: 60, post: 'boss' }, () => { done = true; }); for (let i = 0; i < 36000 && !done; i++) tick(STEP);
    const s = runStats(); for (const k of OWN) if (k !== 'decoy') expect(s.moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(s.moves.decoy?.dmg ?? 0).toBeGreaterThan(0); console.log(`[294] seq: ${(s.dmgDealt / 60).toFixed(1)} a second; ${OWN.map((k) => `${k} ${((s.moves[k].dmg / s.dmgDealt) * 100).toFixed(1)}%`).join(', ')}; behind ${(s.branch.backHits / s.direct.hits).toFixed(2)}`);
  });
});

describe('the bosses of the story go on as ever', () => {
  const who = (dungeon: number): Mon => {
    for (const k of OWN) W.D.skills[k].from = { start: true }; // (known already on a first clear)
    Object.assign(save, newSave('assassin'), { started: true, lv: 40, cleared: dungeon, branch: 'raven' }); save.flags.seen = Object.keys(STORY.lines); save.bar = [...OWN, ...Array(11).fill(null)] as typeof save.bar; fixSave(); fixSeed(294); resetRun(); game.dungeon = dungeon; game.god = true; game.freeSkills = true; skipToRoom(W.D.dungeons[dungeon].rooms.length - 1);
    const h = W.hero!; for (let i = 0; i < 600 && !(game.boss && game.boss.state !== 'spawn'); i++) tick(STEP); const b = game.boss!; Object.assign(b, { x: 460, y: 230, z: 0, cd: 9 }); if (b.state === 'spawn') go(b, 'idle'); Object.assign(h, { x: 400, y: 230, state: 'idle', move: null, face: 1 }); return b;
  };
  const cast = (k: string): void => { const h = W.hero!, c = h.cast; h.cds[k as 'decoy'] = 0; h.mp = h.maxMp; press(k as Action); for (let i = 0; i < 60 && h.cast === c; i++) { if (i % 10 === 9) press(k as Action); tick(STEP); } if (h.mkey !== k) throw new Error(`${k}: ${h.state} ${h.mkey} cast ${c} to ${h.cast}, dead ${h.dead}, hp ${h.hp}, bar ${save.bar.slice(0, 4)}, mp ${h.mp}, choice ${game.choice?.phase}`); };
  it.each([['reynard'], ['augustine']])('%s stopping to speak: each of the three meanwhile, he is done speaking in his time and fights on', (bid) => {
    const n = W.D.dungeons.findIndex((d) => d.boss === bid); for (const k of OWN) {
      const b = who(n); b.hp = b.maxHp * (W.D.bosses[bid].pauses![0].at - 0.01); go(b, 'idle'); for (let i = 0; i < 120 && b.state !== 'pause'; i++) tick(STEP); expect(b.state, k).toBe('pause'); Object.assign(W.hero!, { x: b.x - 60, y: b.y, face: 1, state: 'idle' }); for (let i = 0; i < 40; i++) tick(STEP);
      const hp = b.hp; cast(k); for (let i = 0; i < 60 * 8 && b.state === 'pause'; i++) tick(STEP); expect(b.state, k).not.toBe('pause'); expect(!!b.dead, k).toBe(false); if (k !== 'decoy') expect(b.hp, k).toBeLessThan(hp); let moves = 0; for (let i = 0; i < 60 * 12 && !moves; i++) { tick(STEP); if (b.state === 'wind') moves++; } expect(moves, `${k}: fights on`).toBe(1);
    }
  });
  it('你的影子: each of the three in the fight; the last blow by 影杀, from close by alone, is 《斩影》', () => {
    const n = W.D.dungeons.findIndex((d) => d.boss === 'shadow'); for (const k of OWN) { const b = who(n), hp = b.hp; cast(k); for (let i = 0; i < 240; i++) tick(STEP); expect(!!b.dead, k).toBe(false); if (k !== 'decoy') expect(b.hp, k).toBeLessThan(hp); }
    for (const far of [false, true]) { const b = who(n), h = W.hero!; Object.assign(b, { x: 400, y: 222, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222 }); hitTarget(h, b, { mult: 1 }, h.x); for (let i = 0; i < 400 && game.choice?.phase !== 'lit'; i++) tick(STEP); for (let i = 0; i < 40; i++) tick(STEP); const r = game.choice!, f = r.e.face; expect(r.phase).toBe('lit');
      Object.assign(h, { x: 400 + f * (far ? -110 : 30) /* (behind it: ahead are its hand and the starlight) */, y: 222, z: 0, vx: 0, face: far ? f : -f, state: 'idle', move: null, mkey: null }); cast('shadowKill'); for (let i = 0; i < 60; i++) tick(STEP); expect(r.end, far ? 'from afar' : 'close by').toBe(far ? null : 'cut'); game.choice = null; }
  });
});
