// 维克多 (BACKLOG 111, SPEC M4 7., docs/ART.md 首领·维克多 M4 一段): his 锁链 (`chain`: aimed along a band drawn on the floor
// from the start of the wind-up, a hit drags the hero to `pullTo` px in front of him, logic/mobs6.ts updateChain), his
// 处刑斩 (a `marks` move from the `floor` with `safeBack`: the whole floor is hit except the `safeBack` px behind him; he
// turns where he stands to face 玛格 while she is still bound on the 刑台, otherwise the hero, and never walks; SPEC M4 7.
// 处刑斩朝哪边, 贴墙时的安全区), and the
// change into 夜罚者 when rage starts (`form`: `time` s of super armor and no moves, then the bigger body; once).
import { atkOf } from './afflict';
import { moveTag } from './stats';
import { ROOM, ROOM_EDGE } from './consts';
import { game, W, save, sfx } from './state';
import { clamp, fxRnd } from './util';
import { burst, dbgPush, shake } from './fx';
import { go, hitTarget } from './combat';
import { say, speakerOf } from './bubbles';
import { shotLane } from './zones';
import { bossOf, propRoom } from './rooms';
import { aimOf, turnTo } from './face';
import type { BossAttack } from './data';
import type { Mon } from './types';

/** Cold cyan of the night pouring out of the reliquary (docs/ART.md: enemies are 夜墨 and 冷青). */
const CYAN = '#5fd0e0', INK = '#0b0d18';
/** How high the chain leaves his hand. */
const CHAIN_Z = 30;

/** The chain leaves his hand along the band aimed when the wind-up started (`cdir`); logic/mobs6.ts updateChain flies it. */
export function throwBossChain(e: Mon, A: BossAttack): void {
  const lane = shotLane(e, A), from = e.cdir > 0 ? lane.x0 : lane.x1;
  W.projs.push({ isProj: true, k: 'chain', x: from, from, y: e.y, z: CHAIN_Z, vx: e.cdir * (A.speed ?? 0), lane, owner: e, atk: atkOf(e), lv: e.lv, t: 0, A, hitHero: false, drag: 0, tag: moveTag(e) });
  sfx('swing');
}

/** The 刑台 of the current room (a `captive` prop on the `scaffold` in the dungeon data; drawn whether or not anyone is still bound, render/victor.ts): its x, or null. */
export function scaffoldX(): number | null {
  if (game.dojo) return null;
  const p = W.D.dungeons[game.dungeon]?.props?.find((q) => q.room === propRoom() && q.kind === 'captive' && q.scaffold);
  return p ? p.x : null;
}

/** The person still bound on the 刑台 in this room (a captive prop not yet freed), or undefined. */
const bound = (): Mon | undefined => W.ents.find((c) => c.kind === 'prop' && c.prop?.kind === 'captive' && c.prop.scaffold && c.state === 'idle');

/**
 * On entering the room with 玛格 still bound on the 刑台, the camera looks over at her for a moment and comes back (the
 * controls stay with the player; playtest 111: she was off the first screen while 维克多 speaks of her).
 */
export const scaffoldLook = { t: 0 };
/** props.json `scaffoldLook` s. */
export function startScaffoldLook(): void { scaffoldLook.t = bound() ? W.D.props.scaffoldLook : 0; }
/** The x the camera looks at now (null when it follows the hero); counts the look down by `dt`. */
export function lookAt(dt: number): number | null {
  if (scaffoldLook.t <= 0) return null;
  scaffoldLook.t -= dt; const m = bound();
  return m ? m.x : null;
}

/**
 * Which way a `faceProp` move turns him (SPEC M4 7. 处刑斩朝哪边): toward 玛格 while she is still bound (less than 1 px
 * apart: as he faces), otherwise toward the hero (the 修炼场, a replay with her rescued, after she was let go this fight).
 */
export function faceFor(e: Mon): number {
  const t = bound()?.x ?? (W.hero ? aimOf(e).x : undefined);
  if (t === undefined || Math.abs(t - e.x) < 1) return e.face;
  return t > e.x ? 1 : -1;
}

/**
 * The open strip [lo, lo + safeBack] of a `safeBack` move (SPEC M4 7. 贴墙时的安全区): from his feet `safeBack` px behind
 * him (behind = away from where he faces), slid along the room to lie wholly where the hero can stand
 * ([ROOM_EDGE, ROOM.w − ROOM_EDGE]), never narrower.
 */
export function safeSpan(e: Mon, A: BossAttack): [number, number] {
  const w = A.safeBack ?? 0, lo = clamp(e.face > 0 ? e.x - w : e.x, ROOM_EDGE, ROOM.w - ROOM_EDGE - w);
  return [lo, lo + w];
}

/** The hero at x is inside the open strip. */
export const inSafe = (s: [number, number], x: number): boolean => x >= s[0] && x <= s[1];

/** First frame of a `safeBack` wind-up: he turns (`faceProp`) and the open strip is fixed from then on. */
export function startExecute(e: Mon, A: BossAttack): void {
  if (A.faceProp) turnTo(e, faceFor(e), 'move');
  e.safe = safeSpan(e, A);
}

/** The blade comes down: the whole floor shakes; a hero outside the open strip and under `top` is hit (no invincibility: hitTarget checks). */
export function executeFall(e: Mon, A: BossAttack): void {
  const h = W.hero, s = e.safe ?? safeSpan(e, A), mid = (ROOM.top + ROOM.bot) / 2;
  shake(10); sfx('boom');
  dbgPush(0, s[0], mid, (ROOM.bot - ROOM.top) / 2 + 2, 0, A.top ?? 0, 1, 0.3); dbgPush(s[1], ROOM.w, mid, (ROOM.bot - ROOM.top) / 2 + 2, 0, A.top ?? 0, 1, 0.3);
  for (let x = 20; x < ROOM.w; x += 60) if (!inSafe(s, x)) burst(x, mid, 2, 2, CYAN, 70, 0.4, 2);
  if (h && !h.dead && !inSafe(s, h.x) && h.z < (A.top ?? 0)) hitTarget(e, h, A.hit, e.x);
}

/** Rage starts (logic/boss.ts): a boss with a `form` changes now, once; false when it has none or has changed already. */
export function startForm(e: Mon): boolean {
  const F = bossOf(e).form;
  if (!F || e.form) return false;
  e.form = true; go(e, 'form'); e.mv = ''; e.mk = []; e.vx = 0; e.vy = 0;
  // said on a first clear only (a star shade and the 修炼场 say nothing)
  if (!e.shade && !game.dojo && game.dungeon >= save.cleared) { const s = speakerOf(F.line, e); if (s) say(F.line, s); }
  sfx('roar'); shake(5);
  return true;
}

/** One step of the change: super armor (data `armor` lists 'form'), no moves; the night pours out of the reliquary; then the bigger body. */
export function formStep(e: Mon): void {
  const F = bossOf(e).form!;
  e.vx = 0; e.vy = 0;
  if (fxRnd(0, 1) < 0.5) W.parts.push({ t: 'smoke', x: e.x - e.face * 10 + fxRnd(-15, 15), y: e.y, z: fxRnd(20, 60), vx: 0, vz: 20, life: 0.6, max: 0.6, size: 6, col: fxRnd(0, 1) < 0.3 ? CYAN : INK });
  if (e.st >= F.time) { [e.w, e.h] = F.body; go(e, 'idle'); e.cd = 0.3; }
}
