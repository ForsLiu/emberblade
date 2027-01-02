// BACKLOG 339b: a 骑士 who stands where he is and presses nothing but X, five times a second, in front of the bosses on 王者 at Lv40, all in 稀有 +8: he mostly falls (the first two of his 普攻 hold no boss off, of his lance the first: `quick`, data/moves.json). Each branch, none at all, a 惩戒骑士 in 空匣子 or 判罪. With MASH=1 every boss. And a 龙骑士 in all of his own (BACKLOG 340) who changes her as soon as he can besides.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { resetRun, skipToRoom } from '../../src/logic/flow';
import { inp, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { STORY } from '../../src/logic/story';
import { nightOn } from '../../src/logic/night';
import { heroShape, setShape, takeShape } from '../../src/logic/shapes';
import { runStats } from '../../src/logic/stats';
import { setBox } from '../../src/logic/sins';
import { tickFacing } from './turning';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.MASH, EQ = DEFAULT_DATA.equipment, SEEDS = [1, 2, 3, 4, 5, 6];
afterEach(() => { fixSeed(null); game.god = false; game.dungeon = 0; game.diff = 'normal'; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
/** The dragon as his lance, or the 夜罚者 with a box that never runs out, the whole time. */
type As = 'drill' | 'mount' | 'night';
/** True: the boss fell. He falls, or two minutes are over: false. */
function mash(boss: string, branch: BranchId | null, seed: number, own?: string, as?: As, /** these on, and 换形 whenever it is ready */ sets?: string[]): { won: boolean; t: number; left: number; teeth: number } {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 40, cleared: 9, branch }); save.bag = [];
  for (const s of SLOTS) { const id = s === 'weapon' && own ? EQ.findIndex((q) => q.name === own) : EQ.findIndex((q) => q.slot === s && q.tier === 2 && q.lv === 40 && (!q.cls || q.cls === 'knight')); save.bag.push({ id, lv: s === 'weapon' ? 8 : 0, fails: 0, new: false, lock: false }); save.worn[s] = save.bag.length - 1; }
  for (const n of sets ?? []) for (const q of EQ.filter((e) => e.set === n)) { save.bag.push({ id: EQ.indexOf(q), lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; }
  if (as === 'night') save.bar = ['avatar', ...Array(13).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed); const n = W.D.dungeons.findIndex((d) => d.boss === boss); save.flags.seen = Object.keys(STORY.lines); resetRun(); game.dungeon = n; game.diff = 'king'; skipToRoom(W.D.dungeons[n].rooms.length - 1); const h = W.hero!; h.hp = h.maxHp; if (as && as !== 'night') setShape(as); let t = 0;
  for (let i = 0; i < 60 * 120 && !h.dead; i++) { const b = game.boss; if (b?.dead) return { won: true, t, left: h.hp / h.maxHp, teeth: runStats().gear['龙牙']?.n ?? 0 }; if (b && b.state !== 'spawn') { t += STEP; if (as === 'night') setBox(100); if (as === 'night' && !nightOn()) press('avatar'); else if (sets && (h.cds.shape ?? 0) <= 0 && h.mp > 20 && ['idle', 'walk', 'run'].includes(h.state) && h.z <= 0) { const now = heroShape()!, to = (['ward', 'drill'] as const).find((k) => k !== now)!; takeShape(h, to); } else if (i % 12 === 0) press('atk'); } tickFacing(h, b ? Math.sign(b.x - h.x) || 1 : 1); } return { won: false, t, left: h.hp / h.maxHp, teeth: runStats().gear['龙牙']?.n ?? 0 };
}
const WHO: [string, BranchId | null, string?, As?][] = [['没转职', null], ['圣骑士', 'paladin'], ['惩戒骑士', 'judge'], ['龙骑士', 'dragon'], ['空匣子', 'judge', '空匣子'], ['判罪', 'judge', '判罪'], ['剑形', 'dragon', undefined, 'drill'], ['骑乘', 'dragon', undefined, 'mount'], ['夜罚者', 'judge', undefined, 'night']], BOSSES = env ? DEFAULT_DATA.dungeons.slice(5).map((d) => d.boss) : ['reynard', 'cyrus', 'victor', 'augustine'];
it.each(WHO)('%s: standing, X alone, the bosses on 王者: two in six at the most; 雷纳德, sixteen levels below him, may fall, but not without a third of his HP', (who, branch, own, as) => {
  for (const b of BOSSES) { const l = SEEDS.map((s) => mash(b, branch, s, own, as)), n = l.filter((r) => r.won).length, m = (k: 't' | 'left'): string => (l.reduce((a, r) => a + r[k], 0) / l.length).toFixed(2); console.log(`[339b] ${who} ${b}: ${n} of ${l.length}, ${m('t')} s, ${m('left')} of his HP left`); if (b === 'reynard') expect.soft(l.reduce((a, r) => a + r.left, 0) / l.length, b).toBeLessThanOrEqual(0.66); else expect.soft(n, b).toBeLessThanOrEqual(2); }
}, 60_000);
it.each(['龙牙', '火种'])('龙骑士 in 红鳞, 缰绳 and %s: standing, X and 换形 (the shield, the lance): no more than it is now, the gear being what it is (349), and hardly a tooth in it', (own) => {
  for (const b of ['cyrus', 'victor', 'augustine']) { const l = [...SEEDS, 7, 8, 9, 10, 11, 12].map((s) => mash(b, 'dragon', s, own, undefined, ['redScales', 'reins'])), n = l.filter((r) => r.won).length; console.log(`[340] X + 换形, ${own} ${b}: ${n} of ${l.length}`); expect.soft(n, b).toBeLessThanOrEqual(b === 'augustine' ? 0 : 7); expect(Math.max(...l.map((r) => r.teeth))).toBeLessThanOrEqual(6); /* (one, and what it set on fire) */ }
}, 60_000);
