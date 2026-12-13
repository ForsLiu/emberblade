// 灵阵师 (BACKLOG 47, SPEC M3 6.): circles on the ground and 剑灵附体. A circle is a thing of its own (kind, place, time
// left): it is laid in front of the hero, hits the enemies inside as it lands (起阵), puts its ailment on them every tick,
// blinks out at the end (no cap on how many, BACKLOG 81). The hero deals more damage standing in any circle.
// 镇魂斩 blows up every circle at once. 剑灵附体 adds a ghost slash to 重劈. All numbers come from data/branches.json.
import { random } from './rng';
import { ROOM, inert } from './consts';
import { clamp } from './util';
import { game, save, W } from './state';
import { arcFx, burst, dbgBox } from './fx';
import { boxHit, hitTarget } from './combat';
import { afflict } from './afflict';
import { branchData, skillSpec } from './branch';
import { branchTally } from './stats';
import { inEllipse, type Ellipse } from './zones';
import { bigOf } from './pace';
import type { Ailment, SkillKey, SkillSpec, GhostSpec, HitSpec } from './data';
import type { Hero, Mon } from './types';

export type CircleKind = NonNullable<SkillSpec['circle']>['kind'];
/** One circle on the ground: `life` s left of `max`, `tick` s to its next ailment tick; `src` the skill key that laid it (stats). */
export interface Circle extends Ellipse { kind: CircleKind; life: number; max: number; tick: number; src: SkillKey; status: Ailment; freeze: number }

/** The circles in the room, oldest first. */
export const circles: Circle[] = [];
/** A new run, room or 一键复位: no circles. */
export function resetRune(): void { circles.length = 0; ghost.until = -1; }

/** The circle shape (data/circles.json), or undefined when the hero is not a 灵阵师 (BACKLOG 86 opens circles to everyone). */
const core = () => (save.branch === 'rune' ? W.D.circles : undefined);

/** Moments of a move already done, kept in `hitDone` next to the hit indexes (which are 0 and up). */
const LAID = -1, BLOWN = -2, GHOST = -3;

/** Enemies whose feet are inside ellipse `z`. */
const inside = (z: Ellipse): Mon[] => W.ents.filter((e) => !e.dead && !inert(e.kind) && inEllipse(z, e.x, e.y));

/** Until when (game time) the left-arm runes glow after 剑灵附体 (drawn in render/heroSprite.ts). */
const ghost = { until: -1 };
export const ghostFlare = (): boolean => game.atime < ghost.until;

/** HUD (BACKLOG 81): how many rings to draw for the circles on the ground (at most `hud`), and the count to write after them when there are more (else 0). */
export function circleHud(): { rings: number; more: number } {
  const C = core(), n = circles.length, cap = C?.hud ?? n;
  return { rings: Math.min(n, cap), more: n > cap ? n : 0 };
}

/** The kind colours (docs/ART.md 法阵): ice ghost blue, fire lamp orange, plague poison green. */
export const CIRCLE_COL: Record<CircleKind, string> = { ice: '#bcd7ff', fire: '#ff8a2a', plague: '#b6e04a' };

/** Lays circle `c` of skill `k` in front of the hero; no cap on how many are out (each goes when its time is up). */
function lay(h: Hero, k: SkillKey, c: NonNullable<SkillSpec['circle']>): void {
  const C = core(); if (!C) return;
  // skill range (BACKLOG 67): the ellipse grows with the skill's range factor, and so do its ring and 镇魂斩's blast (scaled from it)
  const x = clamp(h.x + h.face * C.ahead, 20, ROOM.w - 20), y = clamp(h.y, ROOM.top, ROOM.bot), big = bigOf(h);
  const z: Circle = { kind: c.kind, x, y, rx: C.rx * big, ry: C.ry * big, life: C.life, max: C.life, tick: C.tick, src: k, status: c.status, freeze: c.freeze ?? 0 };
  circles.push(z); branchTally.circles++;
  // 起阵: the ring sends up a ring of light in its colour, and strikes whoever stands in it
  const col = CIRCLE_COL[c.kind];
  W.parts.push({ t: 'ringfx', x, y, z: 0, r: z.rx * 0.5, vr: 120 * big, life: 0.3, max: 0.3, col });
  burst(x, y, 4, 8, col, 50, 0.4, 2);
  for (const e of inside(z)) hitTarget(h, e, c.erupt, x, k);
}

/** 镇魂斩: every circle hits the enemies in its ellipse (scaled by `scale`) once, sends up a pillar of light and breaks. */
function blowUp(h: Hero, k: SkillKey, d: HitSpec & { scale: number }): void {
  if (!circles.length) return;
  branchTally.detonated++;
  for (const c of circles.splice(0)) {
    const z = { x: c.x, y: c.y, rx: c.rx * d.scale, ry: c.ry * d.scale };
    W.parts.push({ t: 'pillar', x: c.x, y: c.y, z: 0, w: c.rx * 0.6, life: 0.45, max: 0.45, col: CIRCLE_COL.ice });
    burst(c.x, c.y, 10, 12, CIRCLE_COL.ice, 120, 0.5, 2);
    for (const e of inside(z)) hitTarget(h, e, d, c.x, k);
  }
}

/** 剑灵附体: a ghost slash past the sword's reach, counted as `ghost`. */
function ghostSlash(h: Hero, g: GhostSpec): void {
  dbgBox(h, g.box, 0.16); ghost.until = game.atime + 0.3;
  arcFx(h.x + h.face * 4, h.y, h.z + 22, h.face, 44, -2.3, 1.3, CIRCLE_COL.ice, 0.24, 4);
  for (const m of W.ents) if (!m.dead && boxHit(h, g.box, m) && hitTarget(h, m, g, h.x, 'ghost')) branchTally.ghostHits++;
}

/** Per step of a hero move `t` s in: 剑灵附体 on 重劈, and a skill's circle or detonation at its moment. */
export function runeMove(h: Hero, t: number): void {
  const k = h.mkey; if (save.branch !== 'rune' || !k) return;
  if (k === 'atk3') {
    const g = branchData()?.core?.ghost;
    if (g && !h.hitDone.has(GHOST) && t >= g.t) { h.hitDone.add(GHOST); ghostSlash(h, g); }
    return;
  }
  const s = skillSpec(k);
  if (s?.circle && !h.hitDone.has(LAID) && t >= s.circle.t) { h.hitDone.add(LAID); lay(h, k, s.circle); }
  if (s?.detonate && !h.hitDone.has(BLOWN) && t >= s.detonate.t) { h.hitDone.add(BLOWN); blowUp(h, k, s.detonate); }
}

/** Each step: circles run down and tick their ailment on the enemies inside (冰魂阵 may freeze, on the seeded stream). */
export function runeTick(dt: number): void {
  const C = core(); if (!C) { circles.length = 0; return; }
  const slowFor = W.D.status.slow.linger;
  for (const c of circles) {
    c.life -= dt; c.tick -= dt;
    if (c.tick > 0) continue;
    c.tick += C.tick;
    for (const e of inside(c)) {
      afflict(e, c.status, c.src, c.status === 'slow' ? slowFor : undefined);
      if (c.freeze > 0 && random() < c.freeze) afflict(e, 'freeze', c.src);
    }
  }
  for (let i = circles.length - 1; i >= 0; i--) if (circles[i].life <= 0) circles.splice(i, 1);
}

/** The hero stands in any circle: their hits deal `inBuff` more ("deal more" share; several circles do not stack). */
export function runeUp(): number {
  const up = save.branch === 'rune' ? branchData()?.core?.inBuff ?? 0 : 0, h = W.hero; if (!up || !h) return 0;
  return circles.some((c) => inEllipse(c, h.x, h.y)) ? up : 0;
}

/** How many circles hold at least one enemy (the bot's 镇魂斩 rule). */
export const filledCircles = (): number => circles.filter((c) => inside(c).length > 0).length;
