// BACKLOG 338 (SPEC M11 验收 占便宜的打法打不下去): a 圣骑士 on his knees in all of his own gear at Lv40, nothing but 圣域, 祈祷 and 复苏. What the gear DOES must not pay him for it: against enemies that never fall he gets
// no more back than he loses and deals less than half of what one who fights does (three tenths is the line in plain pieces at Lv20 and Lv30, knight329.test.ts; the rest is weighed in BACKLOG 349); a hard boss in earnest still fells him.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { holyNow } from '../../src/logic/holy';
import { aimHeld, dropHeld, heldNow } from '../../src/logic/held';
import { tickFacing } from './turning';
import { STORY } from '../../src/logic/story';
import type { Hero } from '../../src/logic/types';

afterEach(() => { setBot(false); fixSeed(null); game.god = false; game.dungeon = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
const EQ = DEFAULT_DATA.equipment, SEEDS = [1, 2, 3, 4, 5, 6];
type Foe = 'pack' | 'reynard' | 'victor';
/** Lv40 and +8; `fx`: the 剑盾, with both sets. */
function dress(fx: string, seed: number): void {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 40, cleared: 9, branch: 'paladin' }); save.bag = []; for (const s of SLOTS) { const own = EQ.findIndex((q) => q.slot === s && q.branch === 'paladin' && (!q.fx || q.fx === fx)), id = own >= 0 ? own : EQ.findIndex((q) => q.slot === s && q.tier === 2 && q.lv === 40 && (!q.cls || q.cls === 'knight')); save.bag.push({ id, lv: s === 'weapon' ? 8 : 0, fails: 0, new: false, lock: false }); save.worn[s] = save.bag.length - 1; }
  const l = ['bash', 'maul', 'swath', 'guard', 'lightHammer', 'revive', 'pray', 'aegis', 'sanctum', 'lightRush']; save.bar = [...l, ...Array(14 - l.length).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed);
}
/** What he does on his knees: 圣光护盾 (`ward`), 圣域, 复苏 with all three on and under `low` of his life, else 祈祷. */
function kneel(h: Hero, ward: boolean, low: number): void {
  const q = holyNow()!, free = ['idle', 'walk'].includes(h.state), mend = q.n >= q.max && (h.cds.revive ?? 0) <= 0 && h.hp <= h.maxHp * low;
  if (ward && !heldNow() && free && (h.cds.aegis ?? 0) <= 0) press('aegis'); else if (!heldNow() && free && (h.cds.sanctum ?? 0) <= 0) press('sanctum'); else if (heldNow()?.k === 'pray' && mend) dropHeld(); else if (!heldNow() && h.state !== 'hurt') { aimHeld(Infinity); press(mend ? 'revive' : 'pray'); }
}
function fight(kneels: boolean, fx: string, foe: Foe, seed: number): { dmg: number; hurt: number; healed: number } {
  dress(fx, seed); game.dungeon = 7; resetRun(); bot.guard = true; game.god = true; Object.assign(W.hero!, { x: 400, y: 222, face: 1 });
  W.ents = (foe === 'pack' ? [90, 150, -140] : [120]).map((d) => { const m = foe === 'pack' ? makeMon('skeleton', 400 + d, 222) : makeMon('boss', 400 + d, 222, foe); Object.assign(m, { inv: 0, hp: 5e7, maxHp: 5e7 }); go(m, 'idle'); return m; }); game.boss = foe === 'pack' ? null : W.ents[0]; setBot(!kneels, 'walk');
  for (let i = 0; i < 60 * 60; i++) {
    const h = W.hero!; if (!kneels) { h.hp = h.maxHp; tick(STEP); continue; } h.hp = h.maxHp / 2; const d = Math.sign([...W.ents].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0].x - h.x) || 1;
    kneel(h, false, 1);
    tickFacing(h, d);
  }
  const s = runStats(), m = W.hero!.maxHp; return { dmg: s.dmgDealt, hurt: s.dmgTaken / m, healed: s.branch.healed / m };
}
/** A real boss at the end of its dungeon, nobody held up: nothing but what he can do where he stands. He falls it, or falls, or a minute and a half is over. */
function stands(fx: string, boss: string, diff: typeof game.diff, seed: number): boolean {
  dress(fx, seed); const n = W.D.dungeons.findIndex((d) => d.boss === boss); save.flags.seen = Object.keys(STORY.lines); resetRun(); game.dungeon = n; game.diff = diff; game.god = false; skipToRoom(W.D.dungeons[n].rooms.length - 1); const h = W.hero!; h.hp = h.maxHp;
  for (let i = 0; i < 60 * 100 && !h.dead; i++) { const b = game.boss; if (b?.dead) return true; if (b && b.state !== 'spawn') kneel(h, true, 0.7); tickFacing(h, b ? Math.sign(b.x - h.x) || 1 : 1); } return false;
}
describe.each(['daybreak', 'matinBell'])('in all his own, %s', (fx) => {
  it.each(['pack', 'reynard', 'victor'] as const)('on his knees (%s): half the damage at the most, no more back than he loses', (foe) => {
    const sum = (kneels: boolean): number[] => SEEDS.map((s) => fight(kneels, fx, foe, s)).reduce((a, r) => [a[0] + r.dmg, a[1] + r.hurt, a[2] + r.healed], [0, 0, 0]).map((v) => v / SEEDS.length), on = sum(true), p = sum(false);
    console.log(`[338] kneels ${fx} ${foe}: ${(on[0] / p[0]).toFixed(2)} of the damage, struck ${on[1].toFixed(2)}, healed ${on[2].toFixed(2)}`);
    expect(on[0]).toBeGreaterThan(0); expect.soft(on[2]).toBeLessThanOrEqual(on[1]); expect.soft(on[0] / p[0]).toBeLessThanOrEqual(0.5);
  });
  it.each([['reynard', 'king'], ['cyrus', 'normal'], ['victor', 'adventure']] as const)('%s, %s: where he kneels, he mostly falls', (boss, diff) => { const n = SEEDS.filter((q) => stands(fx, boss, diff, q)).length; console.log(`[338] stands ${fx} ${boss} ${diff}: ${n} of ${SEEDS.length}`); expect(n).toBeLessThanOrEqual(2); });
});
