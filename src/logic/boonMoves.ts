// 残光, second batch (BACKLOG 153, SPEC M5.5 残光总表, docs/CLASS.md 残光): 回锋 on a 完美格挡 (a long light ahead,
// through every enemy once), 碎星 on an interrupt (the skill cooldowns run `rate` × for `time` s), 连冲 on a 冲刺斩 (pressed
// again within `within` s of move time, another dash at × `mult`, at most `times` more, back the way it came with the
// other direction held (`turn`, BACKLOG 161b); its 霸体 / 无敌 windows from
// well.json, so logic/status.ts statusOf reads them like any move's) and 连珠 on the combo reaching each `every`. 回锋's
// and 连珠's hits are 跟出来的 (logic/boonHits.ts boonHit: counted under the boon); 连冲's dashes are the 冲刺斩 itself.
import { game, W } from './state';
import { boonOn, boonTally, boonNums } from './boons';
import { boonHit, boonRing, boonFx, lightPasses } from './boonHits';
import { extraBig } from './extraHit';
import { burst } from './fx';
import { heroMoves } from './heroClass';
import { inp } from './input';
import { STEP, inert } from './consts';
import { heroSpeeds, topRate } from './pace';
import { midCharge } from './shieldSets';
import type { HitSpec, MoveSpec } from './data';
import type { Hero, Mon } from './types';

const B = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
const GOLD = '#e8c872', WHITE = '#fff6d8';

/** 回锋's lights in flight; 碎星's seconds left; 连冲's dashes added to this 冲刺斩 and the cast of the one under way (−1 none); 连珠's last multiple fired. */
export interface RiposteLight { x: number; y: number; face: number; went: number; hit: Set<Mon>; /** still in front of it */ ahead: Set<Mon> }
export const boonMv = { blades: [] as RiposteLight[], shatter: 0, chain: 0, chainCast: -1, beads: 0, beadsDue: false };
/** A new run: nothing under way; a new room (`keep`): 碎星's seconds go on (the cooldowns do too). */
export function resetBoonMoves(keep = false): void { Object.assign(boonMv, { blades: [], shatter: keep ? boonMv.shatter : 0, chain: 0, chainCast: -1, beads: 0, beadsDue: false }); }

/** 回锋: a 完美格挡 (logic/guard.ts guardPerfect; a block held past the window never) sends a long light ahead, from `from` px in front. */
export function boonPerfect(h: Hero): void {
  if (!boonOn('riposte')) return;
  boonMv.blades.push({ x: h.x + h.face * B('riposte').from, y: h.y, face: h.face, went: 0, hit: new Set(), ahead: new Set() }); boonTally('riposte');
}
/** 碎星: an interrupt landed (logic/combat.ts interrupt): the cooldowns run fast for `time` s (a new one starts it again). */
export function boonBreak(): void { if (boonOn('shatter')) { boonMv.shatter = B('shatter').time; boonTally('shatter'); } }
/** How fast the skill cooldowns run now (logic/hero.ts): `rate` in 碎星's seconds, else 1. */
export const cdRate = (): number => (boonMv.shatter > 0 && boonOn('shatter') ? B('shatter').rate : 1);

interface DashChain { within: number; times: number; mult: number; turn: boolean; back: number; armor: [number, number] | null; inv: [number, number] | null; /** layers a 毒牙's leaves (BACKLOG 309): two more dashes were two stabs of his own, and theirs, the less */ coat?: number }
const chainData = (): DashChain => boonNums('dashChain') as unknown as DashChain;

/** A 冲刺斩 of the hero's own began (logic/hero.ts startAtk): 连冲 counts again. */
export function dashStarted(): void { boonMv.chain = 0; boonMv.chainCast = -1; }
/**
 * 连冲: attack pressed in a 冲刺斩's cancel window (logic/hero.ts heroCancel, `fresh` a new press): within `within` s of
 * move time (so a faster attack speed shrinks it with the move) and fewer than `times` added, the next dash (× `mult`,
 * windows from the data). Returns the move to start, else null.
 */
export function chainPress(h: Hero, fresh: boolean): MoveSpec | null {
  const b = chainData();
  if (!fresh || h.mkey !== 'dash' || !boonOn('dashChain') || boonMv.chain >= b.times || h.mt > b.within + 1e-9 || midCharge(h)) return null;
  const d = heroMoves().dash;
  boonMv.chain++; boonTally('dashChain');
  return { ...d, hits: d.hits?.map((x) => ({ ...x, mult: (x.mult ?? 1) * b.mult, ...(b.coat ? { coat: b.coat } : {}) })), ...(d.shots ? { shots: d.shots.map((x) => ({ ...x, mult: (x.mult ?? 1) * b.mult })) } : {}), armor: b.armor ?? undefined, inv: b.inv ?? undefined, faceTo: b.turn && inp.ax ? (inp.ax > 0 ? 1 : -1) : h.face } as MoveSpec; // `faceTo`: logic/hero.ts startMove
}
/**
 * The bots' 连冲 (BACKLOG 161b): the way (1 / -1) to press attack again now, 0 for none — in a 冲刺斩 whose window opens
 * within a step or two, another dash left. On at an enemy ahead within `back` px, else back at one that far behind.
 */
export function chainWay(h: Hero): 1 | -1 | 0 {
  const b = chainData();
  if (h.mkey !== 'dash' || !h.move || h.state !== 'move' || !boonOn('dashChain') || boonMv.chain >= b.times) return 0;
  if (midCharge(h) || h.mt > b.within || h.mt + 2 * STEP * topRate(h.mkey, h.move, heroSpeeds(h.mkey)) < h.move.cancel) return 0;
  let behind = false;
  for (const m of W.ents) {
    const dx = (m.x - h.x) * h.face;
    if (m.dead || inert(m.kind) || m.state === 'spawn' || Math.abs(m.y - h.y) > (h.move.hits?.[0]?.box[2] ?? 0) || Math.abs(dx) > b.back) continue;
    if (dx >= 0) return h.face as 1 | -1;
    behind = true;
  }
  return behind && b.turn ? (-h.face as 1 | -1) : 0;
}
/** The 连冲 dash just started (its cast): the trail is drawn for it. */
export function chainStarted(h: Hero): void { boonMv.chainCast = h.cast; }
/** Whether the hero's move now is a 连冲 dash (render: the trail of afterimages). */
export const inChain = (h: Hero): boolean => h.state === 'move' && h.mkey === 'dash' && h.cast === boonMv.chainCast;

/** 连珠: a hit of the hero's counted in the combo (logic/combat.ts): each multiple of `every` once; the chain broken, counting starts over. */
export function boonCombo(): void {
  if (!boonOn('beads')) return;
  const n = Math.floor(game.combo / B('beads').every);
  if (n < boonMv.beads) boonMv.beads = 0; // the combo broke and began again
  if (n > boonMv.beads) { boonMv.beads = n; boonMv.beadsDue = true; }
}

const spec = (b: Record<string, number>): HitSpec => ({ mult: b.mult, ...(b.lift ? { lift: b.lift } : {}), ...(b.knock ? { knock: b.knock } : {}), stun: b.stun } as HitSpec);

/** One step: 碎星 runs out; 回锋's lights fly (each enemy once); 连珠's ring goes off round the hero. */
export function boonMoveTick(dt: number): void {
  if (boonMv.shatter > 0) boonMv.shatter = Math.max(0, boonMv.shatter - dt);
  if (game.combo === 0) boonMv.beads = 0;
  if (boonMv.blades.length) {
    const b = B('riposte'), big = extraBig(), far = b.range * big;
    for (const l of boonMv.blades) {
      const step = Math.min(b.speed * dt, far - l.went); l.went += step; const x1 = l.x + l.face * l.went;
      for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && lightPasses(l, m, step, b.depth * big)) { l.hit.add(m); boonHit('riposte', m, spec(b), l.x - l.face * b.from); } // by the centre (as 追光), knocked away from the hero
      if (l.went >= far - 1e-6) burst(x1, l.y, 16, 10, WHITE, 90, 0.35, 2); // it breaks into points of light
    }
    boonMv.blades = boonMv.blades.filter((l) => l.went < far - 1e-6);
  }
  const h = W.hero;
  if (boonMv.beadsDue) {
    boonMv.beadsDue = false;
    if (h && !h.dead && boonOn('beads')) {
      const b = B('beads'); boonTally('beads'); boonRing('beads', h.x, h.y, spec(b), b.r);
      boonFx.rings.push({ x: h.x, y: h.y, r: b.r * extraBig(), t: 0, max: 0.4, w: 3 });
      burst(h.x, h.y, h.z + h.h * 0.5, 18, GOLD, 160, 0.45, 2); game.comboPop = 1;
    }
  }
}
