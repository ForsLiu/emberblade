// BACKLOG 316 (SPEC M11 验收·举盾和还礼): every move of every boss met once with the 骑士's 举盾, in time and held. What it can hold off: in time nothing lost, as much on the shield as the blow's
// `hit.mult`; held, a fifth lost and `keep` of it. What it cannot is written down here, move by move, with why. The table for people: reports/316-接招表.md (`WRITE_316=1` writes it again).
import fs from 'node:fs';
import { afterEach, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BossAttack } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv } from '../../src/logic/dojo';
import { spawnFoe } from '../../src/logic/dojoFoes';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { startGuard } from '../../src/logic/guard';
import { giftNow } from '../../src/logic/gift';
import { runStats } from '../../src/logic/stats';
import { tidyLayout } from '../../src/logic/skillbar';
import type { Hero, Mon } from '../../src/logic/types';

const KEEP = DEFAULT_DATA.skills.guard.byCls!.knight.guard.gift!.keep;
afterEach(() => { endDojo(); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

interface Got { /** blows that reached him */ n: number; lost: number; v: number; perfects: number; blocks: number; back: number }
/**
 * Boss `bid` does `mv` at him, once, he standing `dist` px off. `how` 'in time': the shield is raised anew at every step nothing holds it, so that whatever comes is in the first
 * moments of it; 'held': up long before, turned to the boss all the while.
 */
function meet(bid: string, mv: string, how: 'in time' | 'held' | 'none', dist: number, seed: number): Got {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); fixSeed(seed); startDojo('title', true); setClass('knight'); setHeroLv(40); save.bar = tidyLayout();
  for (const e of posts()) e.remove = true; tick(STEP); const h = (): Hero => W.hero!, h0 = h(); Object.assign(h0, { x: 480, y: (ROOM.top + ROOM.bot) / 2, inv: 0, maxHp: 1e7, hp: 1e7 });
  spawnFoe(bid, { act: true, repeat: mv }); const b = W.ents.find((e) => e.kind === 'boss') as Mon; Object.assign(b, { x: 480 + dist, y: h0.y, hp: b.maxHp, face: -1, state: 'idle', st: 0, cd: 0, phase: 2, inv: 0, hit: 1e9 });
  const got: Got = { n: 0, lost: 0, v: 0, perfects: 0, blocks: 0, back: 0 }; let began = false, rest = 0, hp = h0.hp, top = 0;
  for (let i = 0; i < 60 * 9; i++) {
    const s = h(); if (!began && b.state === 'wind' && b.mv === mv) began = true; if (began && !['wind', 'act', 'chain'].includes(b.state) && !W.projs.some((p) => p.k !== 'back') && ++rest > 50) break;
    if (began && b.state !== 'wind' && b.state !== 'act' && b.cd < 5) b.cd = 99; // (once)
    if (['idle', 'walk', 'run'].includes(s.state) && how !== 'none') { s.state = 'guard'; s.st = 0; s.cds.guard = 0; raiseRaw(s, how === 'held' ? 0.25 : 0); } else if (s.state === 'guard') { s.st = how === 'held' ? Math.max(0.25, s.st) : 0.05; inp.held.guard = true; s.face = b.x >= s.x ? 1 : -1; }
    tick(STEP); const now = h(); if (now.hp < hp - 0.5) { got.n++; got.lost += hp - now.hp; } hp = now.hp; top = Math.max(top, giftNow()!.v);
  }
  const B = runStats().branch; return { ...got, v: top, perfects: B.perfects, blocks: B.blocks, back: B.thrownBack };
}
function raiseRaw(s: Hero, st: number): void { startGuard(s); s.st = st; inp.held.guard = true; }

/** What the held shield lets by, and why. In time nothing gets by. */
const NOT: Record<string, string> = { 'hawk.fog': '圈画在脚下，从背后那一侧炸开的挡不住', 'baul.barrage': '同上，满地的圈', 'augustine.dawn': '同上，满地的圈' };
/** What goes back; a chain, a cart, a ring, a beam, what comes up out of the floor does not. */
const BACK = ['buck.keg', 'buck.kegs3', 'baul.volley', 'cyrus.orb'];
/** What strikes nobody. */
const NONE = ['cyrus.rewind'];
const BOSSES = Object.entries(DEFAULT_DATA.bosses), f = (v: number): string => String(Number(v.toFixed(2)));
it('every move of every boss', () => {
  const rows: string[] = [], wrong: string[] = [], never: string[] = [], by: string[] = [], back: string[] = []; expect(BOSSES).toHaveLength(11);
  for (const [bid, D] of BOSSES) for (const [mv, A] of Object.entries(D.attacks) as [string, BossAttack][]) {
    const at = `${bid}.${mv}`, mult = A.hit?.mult ?? 1; let best: { dist: number; seed: number; none: Got } | null = null;
    for (const seed of A.safe ? [1, 2, 3, 4, 5, 6, 7, 8] : [5]) for (const dist of A.safe ? [70, 240] : [40, 70, 110, 170, 240]) if (!best) { const g = meet(bid, mv, 'none', dist, seed); if (g.n) best = { dist, seed, none: g }; }
    if (!best) { never.push(at); rows.push(`| ${D.name} | ${mv} | — | 不打人 | | |`); continue; }
    const t = meet(bid, mv, 'in time', best.dist, best.seed), k = meet(bid, mv, 'held', best.dist, best.seed);
    if (t.back) back.push(at);
    if (t.lost || !t.perfects || Math.abs(t.v - (t.back ? 0 : mult * t.perfects)) > 0.01) wrong.push(`${at} 完美 ${JSON.stringify(t)}`);
    if (!k.blocks || k.n > k.blocks) by.push(at); else if (Math.abs(k.v - mult * KEEP * k.blocks) > 0.01 || k.lost / best.none.lost > 0.3) wrong.push(`${at} 按住 ${JSON.stringify(k)} ${best.none.lost}`);
    rows.push(`| ${D.name} | ${mv} | ${f(mult)} | 不掉血，${t.back ? `弹回去 ${t.back} 个` : `存 ${f(t.v)}`} | ${NOT[at] ? '照常掉血' : `掉 ${Math.round((100 * k.lost) / best.none.lost)}%，存 ${f(k.v)}`} | ${NOT[at] ?? ''} |`);
  }
  if (process.env.WRITE_316) fs.writeFileSync('reports/316-接招表.md', `# 316 十一个首领每一招，举盾接一次\n\n\`WRITE_316=1 npx vitest run tests/sim/bosses316.test.ts\` 写的，和测试是同一次模拟。“掉”是和不举盾时（正面已经 ×0.85）比。\n\n| 首领 | 招（数据里的名字） | 倍率 | 完美举盾 | 按住 | 接不住的原因 |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n\n背后来的，按住一律挡不住；刚举起来的那 0.2 秒，不分前后。\n`);
  expect(wrong).toEqual([]); expect(never).toEqual(NONE); expect(by).toEqual(Object.keys(NOT)); expect(back).toEqual(BACK);
}, 60000);
