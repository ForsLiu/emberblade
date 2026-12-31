// BACKLOG 296 (SPEC M10 自动战斗, 验收): both bots play the 猎人's three of the second chapter; the bosses that stop to speak go on as ever; whoever only sits by his fire behind his traps deals less than one who plays;
// 王道关, 星塔 and 审判庭地牢 as a 刺客 of each branch first clears them (and the dungeons round them), by the walking bot: the core taken in is that branch's skill, and what only a 刺客 is told by the six bosses is said on the way.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo } from '../../src/logic/dojo';
import { nextWave, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { markCleared } from '../../src/logic/rooms';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press, type Action } from '../../src/logic/input';
import { STORY } from '../../src/logic/story';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { learned } from '../../src/logic/absorb';
import { bot, setBot } from '../../src/logic/bot';
import { firesNow } from '../../src/logic/hunterArts';
import { trapsNow } from '../../src/logic/traps';
import type { Mon } from '../../src/logic/types';
import { tickFacing, turned } from './turning';

const OWN = ['blastTrap', 'campfire', 'fullDraw'] as const, sum = (l: number[]): number => l.reduce((a, b) => a + b, 0);
afterEach(() => { setBot(false); endDojo(); game.god = false; game.freeSkills = false; game.dungeon = 0; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k as 'atk'] = false; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

type How = 'walk' | 'fast' | /** 普攻 held, turning, not a step; traps and the fire kept up; the same without the fire */ 'camp' | 'cold';
/** So many s of a Lv30 猎人 before a pack or a boss, nobody falling; `low`: he has little left now and then. */
function fight(how: How, foe: 'pack' | 'hawk' | 'harold', seed: number, secs: number, low = false): { s: ReturnType<typeof runStats>; hurt: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('assassin'), { started: true, lv: 30, cleared: 8, branch: 'hunter' }); save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'beartrap', 'arrowRain', 'brand', ...OWN, ...Array(4).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed);
  game.dungeon = 6; resetRun(); bot.guard = !low; game.god = !low; Object.assign(W.hero!, { x: 380, y: 222, face: 1 });
  W.ents = (foe === 'pack' ? [90, 150, -140] : [160]).map((d) => { const m: Mon = foe === 'pack' ? makeMon('skeleton', 380 + d, 222) : makeMon('boss', 380 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); game.boss = foe === 'pack' ? null : W.ents[0]; if (how === 'walk' || how === 'fast') setBot(true, how);
  for (let i = 0; i < 60 * secs; i++) {
    const h = W.hero!; let d = 0; if (low) h.hp = i % 1200 === 600 ? h.maxHp * 0.35 : Math.max(h.hp, h.maxHp * 0.3); else h.hp = h.maxHp;
    if (how === 'camp' || how === 'cold') { const t = [...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; d = Math.sign(t.x - h.x) || 1; inp.held.atk = true; const up = (k: 'beartrap' | 'blastTrap' | 'campfire'): boolean => (h.cds[k] ?? 0) <= 0 && h.mp > 50 && h.state !== 'hurt'; if (how === 'camp' && up('campfire') && !firesNow().length) press('campfire'); else for (const k of ['beartrap', 'blastTrap'] as const) if (up(k) && !trapsNow().some((q) => !q.bit && q.src === k)) press(k); }
    if (d) tickFacing(h, d); else tick(STEP);
  }
  setBot(false); inp.held.atk = false; const s = runStats(); return { s, hurt: s.dmgTaken / W.hero!.maxHp };
}
describe('the bots and the three', () => {
  it.each([['walk', 'pack'], ['walk', 'hawk'], ['fast', 'pack'], ['fast', 'hawk']] as const)('%s, %s: each of the three, traps trodden on, the arrow drawn full', (how, foe) => {
    const l = [5, 6].map((q) => fight(how, foe, q, 60, true).s), n = (k: string): number => sum(l.map((s) => s.moves[k]?.uses ?? 0)); console.log(`[296] ${how} ${foe}: ${OWN.map((k) => `${k} ${n(k)}`).join(', ')}; traps ${sum(l.map((s) => s.branch.traps))}; 陷阱 + 扎深 ${(sum(l.map((s) => s.branch.trapDmg + (s.moves.pin?.dmg ?? 0))) / sum(l.map((s) => s.dmgDealt))).toFixed(2)}; ${Math.round(sum(l.map((s) => s.dmgDealt)) / 120)} a second; ${Object.entries(l[0].moves).sort((a, b) => (b[1].dmg ?? 0) - (a[1].dmg ?? 0)).slice(0, 8).map(([k, v]) => `${k} ${((v.share ?? 0) * 100).toFixed(0)}%`).join(' ')}`);
    for (const k of OWN) expect(n(k), `${how} ${foe} ${k}`).toBeGreaterThan(1); expect(sum(l.map((s) => s.moves.fullDraw?.dmg ?? 0))).toBeGreaterThan(0);
  });
  it.each(['pack', 'hawk', 'harold'] as const)('%s: sitting by the fire behind both traps, not a step (Lv30; the lines at Lv20: knife293.test.ts), deals no more than one who plays and is struck far more than it mends; the fire adds no more than a fifth to it', (foe) => {
    turned(); const Q = [1, 2, 3, 4, 5, 6], [a, c, b] = (['camp', 'cold', 'walk'] as const).map((how) => Q.map((q) => fight(how, foe, q, 60))), all = (l: typeof a): number => sum(l.map((x) => x.s.dmgDealt)), [ha, hb] = [a, b].map((l) => sum(l.map((x) => x.hurt)) / 6), mended = (DEFAULT_DATA.skills.campfire.fire!.heal * 60 * 8) / 18;
    console.log(`[296] by the fire, ${foe}: ${(all(a) / all(b)).toFixed(2)} of the damage (no fire ${(all(c) / all(b)).toFixed(2)}), struck ${ha.toFixed(2)} against ${hb.toFixed(2)}, mended at the most ${mended.toFixed(2)}`);
    expect(all(a) / all(b), foe).toBeLessThanOrEqual(foe === 'pack' ? 1 : 0.85); if (foe !== 'hawk') expect(turned(), foe).toBeGreaterThan(0); /* (老霍克 never gets behind him here) */ expect(all(a) / all(c), foe).toBeLessThanOrEqual(1.2); expect(ha, foe).toBeGreaterThanOrEqual(1.5 * hb); expect(ha - mended, foe).toBeGreaterThan(hb);
  });
});

describe('the bosses of the story go on as ever', () => {
  const who = (dungeon: number): Mon => {
    for (const k of OWN) W.D.skills[k].from = { start: true }; // (known already on a first clear)
    hooks.writeSave = () => {}; Object.assign(save, newSave('assassin'), { started: true, lv: 40, cleared: dungeon, branch: 'hunter' }); save.flags.seen = Object.keys(STORY.lines); save.bar = [...OWN, ...Array(11).fill(null)] as typeof save.bar; fixSave(); fixSeed(296); resetRun(); game.dungeon = dungeon; game.god = true; game.freeSkills = true; skipToRoom(W.D.dungeons[dungeon].rooms.length - 1);
    const h = W.hero!; for (let i = 0; i < 600 && !(game.boss && game.boss.state !== 'spawn'); i++) tick(STEP); const b = game.boss!; Object.assign(b, { x: 460, y: 230, z: 0, cd: 9 }); if (b.state === 'spawn') go(b, 'idle'); Object.assign(h, { x: 380, y: 230, state: 'idle', move: null, face: 1 }); return b;
  };
  const cast = (k: string): void => { const h = W.hero!, c = h.cast; h.mp = h.maxMp; if (k === 'fullDraw') inp.held.fullDraw = true; for (let i = 0; i < 200 && h.cast === c; i++) { if (i % 10 === 0 && h.state !== 'charge') press(k as Action); if (i === 100) inp.held.fullDraw = false; tick(STEP); } expect(h.mkey, k).toBe(k); };
  it.each([['reynard'], ['augustine']])('%s stopping to speak: each of the three meanwhile, he is done speaking in his time and fights on', (bid) => {
    const n = W.D.dungeons.findIndex((d) => d.boss === bid); for (const k of OWN) {
      const b = who(n); b.hp = b.maxHp * (W.D.bosses[bid].pauses![0].at - 0.01); go(b, 'idle'); for (let i = 0; i < 120 && b.state !== 'pause'; i++) tick(STEP); expect(b.state, k).toBe('pause'); Object.assign(W.hero!, { x: b.x - 60, y: b.y, face: 1, state: 'idle' }); cast(k);
      for (let i = 0; i < 60 * 8 && b.state === 'pause'; i++) tick(STEP); expect(b.state, k).not.toBe('pause'); expect(!!b.dead, k).toBe(false); let winds = 0; for (let i = 0; i < 60 * 12 && !winds; i++) { tick(STEP); if (b.state === 'wind') winds++; } expect(winds, `${k}: fights on`).toBe(1);
    }
  });
  it('你的影子: each of the three in the fight, and the fight goes on', () => { const n = W.D.dungeons.findIndex((d) => d.boss === 'shadow'); for (const k of OWN) { const b = who(n); cast(k); for (let i = 0; i < 240; i++) tick(STEP); expect(!!b.dead, k).toBe(false); } });
});

/** What a 刺客 of each branch is told in which dungeon, first clears (docs/STORY.md 首领对刺客的专属台词). */
const ALL: Partial<Record<number, string[]>> = { 4: ['d5.knife', 'd5.knifeReply'], 5: ['d6.knife'], 7: ['d8.knife', 'd8.knifeReply'], 9: ['d10.knife'] };
const TOLD: Record<string, Partial<Record<number, string[]>>> = { raven: { 6: ['d7.raven', 'd7.ravenReply'] }, venom: { 6: ['d7.venom', 'd7.venomReply'] }, hunter: { 8: ['d9.hunter', 'd9.hunterReply'] } };
for (const [b, ks] of [['raven', ['linkChain', 'decoy', 'shadowKill']], ['venom', ['acid', 'numbDart', 'rend']], ['hunter', OWN]] as const) describe(`${b}: 黄铜大厅, the three of chapter two and the two after it`, () => {
  it.each([4, 5, 6, 7, 8, 9])('dungeon %i', { timeout: 60_000 }, (d) => {
    // still with the first 匕首: a sixth of everybody's HP (how long it takes is npm run balance's to say)
    W.D = clone(DEFAULT_DATA); for (const m of [...Object.values(W.D.monsters), ...Object.values(W.D.bosses)]) m.hp /= 6; hooks.writeSave = () => {}; Object.assign(save, newSave('assassin'), { started: true, finished: true, branch: b, cleared: d, lv: Math.min(40, 21 + (d - 4) * 5) }); if (d > 7) { save.flags.awakened = true; save.flags.rescued.mag = true; } fixSave();
    const i = d - 5, k = ks[i]; if (k) expect(learned(k), k).toBe(false); fixSeed(296 + d); Object.assign(game, { dojo: null, train: null }); resetRun(); game.dungeon = d; game.god = true; nextWave(); setBot(true, 'walk');
    const done = (): boolean => (d === 9 ? !!game.boss?.dead : game.mode !== 'play'); let t = 0; for (; t < 900 && !done(); t += STEP) tick(STEP); expect(done(), DEFAULT_DATA.dungeons[d].name).toBe(true); if (d < 9) expect(game.mode).toBe('result');
    markCleared(); expect(save.cleared).toBe(d + 1); if (k) expect(learned(k), k).toBe(true); for (const l of [...(ALL[d] ?? []), ...(TOLD[b][d] ?? [])]) expect(save.flags.seen, l).toContain(l);
    const others = Object.entries(TOLD).filter(([o]) => o !== b).flatMap(([, m]) => Object.values(m).flat()); for (const l of others) expect(save.flags.seen).not.toContain(l);
  });
});
