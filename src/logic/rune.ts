// 灵阵师 (BACKLOG 47, SPEC M3 6.): circles on the ground. A circle is a thing of its own (kind, place, time
// left): it is laid in front of the hero, hits the enemies inside as it lands (起阵), puts its ailment on them every tick,
// blinks out at the end (no cap on how many, BACKLOG 81). Anyone with a circle skill lays them (BACKLOG 86); only a
// 灵阵师 deals more damage standing in any circle.
// 镇魂斩 blows up every circle at once; 降灵 (logic/possess.ts) takes the last one in.
// All numbers come from data/circles.json, data/skills.json and data/branches.json.
import { ROOM, inert } from './consts';
import { clamp } from './util';
import { game, save, W } from './state';
import { burst } from './fx';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { afflict } from './afflict';
import { branchData, skillSpec } from './branch';
import { branchTally } from './stats';
import { inEllipse, type Ellipse } from './zones';
import { bigOf } from './pace';
import { lordBurst, lordRedetonate } from './commander';
import { graveSize } from './runeSets';
import { requiemRise, resetRequiem } from './runeEpics';
import { boonBr, boonEye } from './boonBranch';
import type { Ailment, SkillKey, SkillSpec, HitSpec } from './data';
import type { Hero, Mon } from './types';

export type CircleKind = NonNullable<SkillSpec['circle']>['kind'];
/** One circle on the ground: `life` s left of `max`, `tick` s to its next ailment tick; `src` the skill key that laid it (stats). */
export interface Circle extends Ellipse { kind: CircleKind; life: number; max: number; tick: number; src: SkillKey; status: Ailment }

/** The circles in the room, oldest first. */
export const circles: Circle[] = [];
/** A new run, room or 一键复位: no circles. */
export function resetRune(): void { circles.length = 0; resetRequiem(); boonBr.back = []; } // 回阵's on their way go too (BACKLOG 154) // 镇魂's ghosts go with them (BACKLOG 136)

/** The circle shape (data/circles.json): the same for everyone (BACKLOG 86). */
const core = () => W.D.circles;

/** Moments of a move already done, kept in `hitDone` next to the hit indexes (which are 0 and up). */
const LAID = -1, BLOWN = -2;

/** Enemies whose feet are inside ellipse `z`. */
export const insideOf = (z: Ellipse): Mon[] => W.ents.filter((e) => !e.dead && !inert(e.kind) && inEllipse(z, e.x, e.y));

/** HUD (BACKLOG 81): how many rings to draw for the circles on the ground (at most `hud`), and the count to write after them when there are more (else 0). */
export function circleHud(): { rings: number; more: number } {
  const n = circles.length, cap = core().hud;
  return { rings: Math.min(n, cap), more: n > cap ? n : 0 };
}

/** The kind colours (docs/ART.md 法阵): ice ghost blue, fire lamp orange, plague poison green. */
export const CIRCLE_COL: Record<CircleKind, string> = { ice: '#bcd7ff', fire: '#ff8a2a', plague: '#b6e04a' };

/** Lays circle `c` of skill `k` in front of the hero; no cap on how many are out (each goes when its time is up). */
function lay(h: Hero, k: SkillKey, c: NonNullable<SkillSpec['circle']>): void {
  const C = core();
  // skill range (BACKLOG 67): the ellipse grows with the skill's range factor, and so do its ring and 镇魂斩's blast (scaled from it)
  // 守墓人 3 件 (BACKLOG 136): bigger and longer, whoever's circle skill it is (the hero laid it)
  const g = graveSize(), x = clamp(h.x + h.face * C.ahead, 20, ROOM.w - 20), y = clamp(h.y, ROOM.top, ROOM.bot), big = bigOf(h) * g.size, life = g.life ?? C.life;
  const z: Circle = { kind: c.kind, x, y, rx: C.rx * big, ry: C.ry * big, life, max: life, tick: C.tick, src: k, status: c.status };
  circles.push(z); branchTally.circles++;
  // 起阵: the ring sends up a ring of light in its colour, and strikes whoever stands in it
  const col = CIRCLE_COL[c.kind];
  W.parts.push({ t: 'ringfx', x, y, z: 0, r: z.rx * 0.5, vr: 120 * big, life: 0.3, max: 0.3, col });
  burst(x, y, 4, 8, col, 50, 0.4, 2);
  for (const e of insideOf(z)) hitTarget(h, e, c.erupt, x, k);
  strikeSpots((s) => s.z <= 0 && inEllipse(z, s.x, s.y), { cast: h.cast, key: k }); // BACKLOG 166b
  lordBurst(h, k, c.status); // 统领降临 (BACKLOG 115): the 魂爆 as it is laid
  requiemRise(z); // 镇魂 (BACKLOG 136): a small ghost stands up in it
  boonEye(z); // 阵眼 (BACKLOG 154): its heart strikes those inside
}

/** 镇魂斩: every circle hits the enemies in its ellipse (scaled by `scale`) once, sends up a pillar of light and breaks. */
function blowUp(h: Hero, k: SkillKey, d: HitSpec & { scale: number }): void {
  if (!circles.length) return;
  branchTally.detonated++;
  const zones: Ellipse[] = [];
  for (const c of circles.splice(0)) {
    const z = { x: c.x, y: c.y, rx: c.rx * d.scale, ry: c.ry * d.scale }; zones.push(z);
    W.parts.push({ t: 'pillar', x: c.x, y: c.y, z: 0, w: c.rx * 0.6, life: 0.45, max: 0.45, col: CIRCLE_COL.ice });
    burst(c.x, c.y, 10, 12, CIRCLE_COL.ice, 120, 0.5, 2);
    for (const e of insideOf(z)) hitTarget(h, e, d, c.x, k);
    // 天洞 (BACKLOG 166b): only a circle laid since the three spots were there
    strikeSpots((s) => s.z <= 0 && inEllipse(z, s.x, s.y), { heavy: d.heavy, cast: h.cast, key: k, own: game.choice?.phase === 'lit' && c.max - c.life < game.choice.t - ENDINGS.choice.come });
  }
  lordRedetonate(h, k, zones, d); // 统领降临 (BACKLOG 115): he blows them all again
}

/** Per step of a hero move `t` s in: a skill's circle or detonation at its moment. */
export function runeMove(h: Hero, t: number): void {
  const k = h.mkey; if (!k) return;
  const s = skillSpec(k);
  if (s?.circle && !h.hitDone.has(LAID) && t >= s.circle.t) { h.hitDone.add(LAID); lay(h, k, s.circle); }
  if (s?.detonate && !h.hitDone.has(BLOWN) && t >= s.detonate.t) { h.hitDone.add(BLOWN); blowUp(h, k, s.detonate); }
}

/** Each step: circles run down and tick their ailment on the enemies inside (冰魂阵: one more slow layer each tick, BACKLOG 86). */
export function runeTick(dt: number): void {
  const C = core();
  for (const c of circles) {
    c.life -= dt; c.tick -= dt;
    if (c.tick > 0) continue;
    c.tick += C.tick;
    for (const e of insideOf(c)) afflict(e, c.status, c.src);
  }
  for (let i = circles.length - 1; i >= 0; i--) if (circles[i].life <= 0) circles.splice(i, 1);
}

/** The hero stands in any circle: their hits deal `inBuff` more ("deal more" share; several circles do not stack). */
export function runeUp(): number {
  const up = save.branch === 'rune' ? branchData()?.core?.inBuff ?? 0 : 0, h = W.hero; if (!up || !h) return 0;
  return circles.some((c) => inEllipse(c, h.x, h.y)) ? up : 0;
}

/** How many circles hold at least one enemy (the bot's 镇魂斩 rule). */
export const filledCircles = (): number => circles.filter((c) => insideOf(c).length > 0).length;

/** 降灵 (BACKLOG 91): the circle laid last that is still on the ground, taken off the ground (null when there is none). */
export const takeLast = (): Circle | null => circles.pop() ?? null;
