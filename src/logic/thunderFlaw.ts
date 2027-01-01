// The 史诗 that hang on 蓄满 and 打断成功 (BACKLOG 134, SPEC M5 7. and 史诗总表, docs/CLASS.md 剑士的史诗武器):
// - 雷鸣: the moment 拔刀术's charge fills (logic/draw.ts), the nearest enemy within `range` px in front (±`depth` of the
//   row, both × 技能范围) takes a bolt and wears 雷印 for `mark.time` s: the next hit of the hero's own (the attack chain or a
//   skill; never a 跟出来的伤害) launches it (`mark.lift`), whatever its weight; a boss (or a boss-size 修炼场 post), which no
//   hit launches, takes that hit as a 重击 instead (a 修炼场 post with 浮空倒地 off keeps its setting), so its wind-up can be interrupted. Used once, it is gone.
//   A 枪手's 惊雷 (BACKLOG 212) is the same bolt and mark, where a 手雷 goes off (logic/grenade.ts; not 巡夜者's small ones); 冷枪 is 破绽.
//   A 魔法师's 晴雷 (BACKLOG 257) comes down where 引星 lands (logic/arcane.ts; not his 旧我's); 哑钟 is 破绽.
//   A 刺客's 旱雷 (BACKLOG 292) comes down where 甩刀 does (logic/hero.ts; not as its knives are called back); 袖里刀 is 破绽.
//   A 骑士's 滚雷 (BACKLOG 328) comes down where he does with 重锤, once the floor has split (logic/maul.ts; not as 巡夜者's light goes along it); 缺口 is 破绽.
// - 破绽: the attack chain deals × `atk` (combat's one formula, logic/damage.ts heroTerms); when a wind-up is interrupted
//   (logic/combat.ts interrupt: a boss's, an elite's armored one, a boss-size post's; by any heavy hit that may interrupt,
//   剑域's 巨剑 swords and a 雷印 hit included; the boss's interrupt cooldown holds as ever), the one interrupted takes a
//   `mult` hit and a ring bursts round it (`ring`: radius `r`, depth `depth`, × 技能范围) on every other enemy, knocked outward.
// All of it is 跟出来的伤害 (logic/extraHit.ts), counted under the 史诗's name. Every number comes from data/epics.json.
import { W, game, sfx } from './state';
import { epicName, epicNow, epicSpec } from './sets';
import { perClass } from './heroClass';
import { statusOf } from './status';
import { isAttack } from './pace';
import { extraBig, extraHit } from './extraHit';
import { gashFrom } from './numMerge';
import { inRing } from './setMoves';
import { STAR } from './draw';
import { shake } from './fx';
import { boxHit } from './combat';
import type { Box, Thunder, Flaw } from './data';
import type { Hero, Mon } from './types';

/** 雷印 on each enemy: the game time it runs out. */
const marks = new Map<Mon, number>();
/** Bolts struck (for the drawing: where, the game time). */
const bolts: { x: number; y: number; z: number; h: number; at: number }[] = [];
/** The game time of the last 破绽 (the black blade flares once, render/epicBlade.ts), and how many there were. */
let flare = -9, flaws = 0;

/** A new run, room, branch or 一键复位: no marks, no bolts. */
export function resetThunderFlaw(): void { marks.clear(); bolts.length = 0; flare = -9; flaws = 0; }

/** The worn 史诗's name if its effect is `fx` (the stats key), else null. */
function worn(fx: 'thunder' | 'flaw'): string | null {
  return epicName(fx);
}

/** 拔刀术's charge filled (logic/draw.ts chargeStep): with 雷鸣 worn, the nearest enemy in front takes a bolt and 雷印. */
export function thunderFull(h: Hero, k: string): void {
  const name = worn('thunder'), T = W.D.epics.thunder as Thunder; if (!name || !epicSpec('thunder')!.skills!.includes(k)) return;
  const big = extraBig(), range = T.range * big, depth = T.depth * big;
  let best: Mon | null = null, bd = Infinity;
  for (const m of W.ents) {
    if (m.dead || m.kind === 'prop') continue;
    const dx = (m.x - h.x) * h.face; if (dx < 0 || dx > range || Math.abs(m.y - h.y) > depth) continue;
    const d = Math.hypot(dx, m.y - h.y); if (d < bd) { bd = d; best = m; }
  }
  if (best) bolt({ x: best.x, y: best.y, z: best.z, h: best.h }, best, name);
}
/** A bolt comes down at `at` and strikes `m`, who wears 雷印 from then on. */
function bolt(at: { x: number; y: number; z: number; h: number }, m: Mon | null, name: string): void {
  const T = epicSpec('thunder') as Thunder; bolts.push({ ...at, at: game.atime });
  if (bolts.length > 8) bolts.shift();
  sfx('crit'); shake(3);
  if (m && extraHit(m, { mult: T.mult, stun: T.stun }, W.hero!.x, name) && !m.dead) marks.set(m, game.atime + T.mark.time);
}
/** 惊雷 (BACKLOG 212): a 手雷 of skill `k` went off at (x, y), reaching `r` (`ry` deep): a bolt comes down there on the nearest it reached (nobody: only the bolt). */
export function thunderBlast(k: string, x: number, y: number, r: number, ry: number): void {
  const name = worn('thunder'); if (!name || !epicSpec('thunder')!.skills!.includes(k)) return;
  const d = (m: Mon): number => Math.hypot(m.x - x, m.y - y);
  const near = W.ents.filter((m) => !m.dead && !m.remove && m.kind !== 'prop' && m.state !== 'spawn' && statusOf(m) !== 'inv' && inRing(x, y, r + m.w / 2, ry, m.x, m.y)).sort((a, b) => d(a) - d(b))[0] ?? null;
  bolt({ x, y, z: 0, h: 0 }, near, name);
}
/** 旱雷 (BACKLOG 292): the fan of skill `k` came down over `box` in front of `h`: a bolt on whoever it reached nearest its middle (nobody: only the bolt, in the middle). */
export function thunderBox(k: string | null, h: Hero, box: Box): void {
  const name = worn('thunder'); if (!name || !k || !epicSpec('thunder')!.skills!.includes(k)) return;
  const x = h.x + (h.face * (box[0] + box[1])) / 2, d = (m: Mon): number => Math.hypot(m.x - x, m.y - h.y);
  const near = W.ents.filter((m) => !m.dead && !m.remove && m.kind !== 'prop' && m.state !== 'spawn' && statusOf(m) !== 'inv' && boxHit(h, box, m)).sort((a, b) => d(a) - d(b))[0] ?? null;
  bolt(near ? { x: near.x, y: near.y, z: near.z, h: near.h } : { x, y: h.y, z: 0, h: 0 }, near, name);
}

/** Whether `m` wears 雷印 now. */
export const marked = (m: Mon): boolean => (marks.get(m) ?? -1) > game.atime;

/**
 * A hit of the hero's own (combat.hitTarget: not a 跟出来的伤害) lands on `t`: its 雷印 is used up, and the hit becomes a
 * launch (`lift`: the mark's height, whatever the enemy's weight or juggle) or, on a boss or boss-size post, a 重击 (`heavy`).
 * Null: no mark.
 */
export function takeMark(t: Mon): { lift: number } | { heavy: true } | null {
  if (!marked(t)) { marks.delete(t); return null; }
  marks.delete(t);
  if (t.kind === 'boss' || (t.kind === 'post' && t.post?.size === 'boss')) return { heavy: true };
  // a 修炼场 post with 浮空倒地 off keeps its setting: the mark is used, the hit stays as it is
  if (t.kind === 'post' && !t.post?.juggle) return null;
  return { lift: (W.D.epics.thunder as Thunder).mark.lift };
}

/** The attack chain's multiplier with 破绽 worn (logic/damage.ts heroTerms): × `atk`; anything else × 1. */
export const flawAtk = (key: string | null | undefined): number => (isAttack(key) && epicNow() === 'flaw' ? (W.D.epics.flaw as Flaw).atk : 1);

/** How the 重创 marks its enemy by class: a gash, a 枪手's bullet hole; a 魔法师's (哑钟, BACKLOG 257) no mark on it but the ripples of a bell; a 刺客's (袖里刀, BACKLOG 292) a thin cross; a 骑士's (缺口, BACKLOG 328) the print of a shield's rim. */
const MARKS: Record<string, (F: Flaw) => { hole?: true; bell?: true; cross?: true; rim?: true; life?: number; max?: number }> = { swordsman: () => ({}), gunner: (F) => ({ hole: true, life: F.hole, max: F.hole }), mage: (F) => ({ bell: true, life: F.hole, max: F.hole }), assassin: (F) => ({ cross: true, life: F.hole, max: F.hole }), knight: (F) => ({ rim: true, life: F.hole, max: F.hole }) };
/** What is heard of it. */
const HEARD: Record<string, 'crit' | 'knell'> = { swordsman: 'crit', gunner: 'crit', mage: 'knell', assassin: 'crit', knight: 'crit' };
/**
 * A wind-up of `t` was interrupted (logic/combat.ts interrupt, before `t` goes into its interrupted state): with 破绽 worn,
 * `t` takes the 重创 and the ring bursts round it on every other enemy.
 */
export function flawBreak(t: Mon): void {
  const name = worn('flaw'), h = W.hero; if (!name || !h || h.dead) return;
  const F = W.D.epics.flaw as Flaw, R = F.ring, big = extraBig();
  flare = game.atime; flaws++;
  // the long thick white-gold gash across it (docs/ART.md 破绽: it stays 0.2 s), then the white-gold ring
  W.parts.push({ t: 'gash', x: t.x, y: t.y, z: t.z + t.h * 0.55, face: h.face, life: F.gash, max: F.gash, col: STAR, wide: 3.4, ...perClass(MARKS)(F) });
  // two rings a few px apart from the first frame, so it reads as one thick bright ring (playtest 134: one was faint)
  for (const r0 of [24, 30]) W.parts.push({ t: 'ringfx', x: t.x, y: t.y, z: 0, r: r0, vr: (R.r * big - r0) / 0.25, life: 0.25, max: 0.25, col: STAR });
  const others = W.ents.filter((m) => m !== t && !m.dead && m.kind !== 'prop' && inRing(t.x, t.y, R.r * big, R.depth * big, m.x, m.y));
  // a boss keeps the 重击's push; the number is the 重创's own (docs/ART.md 伤害数字 重创, BACKLOG 145)
  const kb = t.kb; gashFrom(() => extraHit(t, { mult: F.mult, knock: 0, stun: F.stun }, h.x, name)); t.kb = kb;
  for (const m of others) extraHit(m, { mult: R.mult, knock: R.knock, stun: R.stun }, t.x, name);
  shake(6); sfx(perClass(HEARD));
}

/** What the tests, the drawing and state().epics read: the marks (time left), the bolts, the 破绽 flare. */
export function thunderFlawNow(): { marks: { m: Mon; left: number }[]; bolts: { x: number; y: number; z: number; h: number; age: number }[]; flare: number; flaws: number } {
  const now = game.atime;
  return {
    marks: [...marks].filter(([m, end]) => end > now && !m.dead).map(([m, end]) => ({ m, left: end - now })),
    bolts: bolts.map((b) => ({ x: b.x, y: b.y, z: b.z, h: b.h, age: now - b.at })),
    flare: now - flare, flaws,
  };
}
