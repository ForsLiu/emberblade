// 观星台's end (BACKLOG 119, SPEC M4 15., docs/STORY.md D10): a boss with `end: staff` (奥古斯丁) beaten on a first clear
// does not kneel. It holds its staff out level in both hands and says the `giveLines` line picked by how many of its
// questions the hero waited through (save flags `augustine_heard`); `hold` s later the staff drops on the floor at its
// feet (docs/ART.md 物件·摘星杖) and it stands there, looking at the hero. Nothing happens until the hero walks onto
// the staff: that picks it up, and the hero says `takeLine`. Once that line is over the dungeon counts as cleared (its
// first-clear EXP, the loot on the floor picked up), the save is marked `beat`, and the chapter end plays
// (hooks.staffDone: 第二章结尾, the credits, the title). No star core, no skill; the hero keeps the controls throughout.
import { ROOM } from './consts';
import { game, W, save, writeSave } from './state';
import { clamp } from './util';
import { dust } from './fx';
import { say } from './bubbles';
import { bossOf } from './rooms';
import type { Mon } from './types';

/** The line it says holding the staff out: by the questions heard (0 to 3). */
export const giveLine = (e: Mon): string | undefined => bossOf(e).giveLines?.[String(save.flags.augustine_heard ?? 0)];

/** Beaten: holds the staff out and says its line. */
export function giveStaff(e: Mon): void {
  e.end = 'give'; e.st = 0; e.vx = 0;
  game.talk = game.talk.filter((b) => b.ent !== e); // a question still up gives way
  const k = giveLine(e); if (k) say(k, e);
}

/** One step of a boss giving its staff; `make` builds a bare 'prop' entity (as in logic/bossEnd.ts). */
export function giveStep(e: Mon, make: (x: number, y: number) => Mon): void {
  const h = W.hero; if (h) e.face = h.x >= e.x ? 1 : -1;
  if (e.end === 'give' && e.z <= 0 && e.st >= W.D.props.staff.hold) { e.end = 'gave'; e.st = 0; dropStaff(e, make); }
}

/** Debug (window.__game.holdStaff, BACKLOG 140): freeze the game the step the staff drops, so a test walks onto it itself. */
export const holdStaff = { on: false };

/** The staff on the floor at its feet, on the hero's side, lying along the room. */
function dropStaff(e: Mon, make: (x: number, y: number) => Mon): void {
  const S = W.D.props.staff, x = clamp(e.x + e.face * (e.w / 2 + S.len / 2 + 4), S.len / 2 + 10, ROOM.w - S.len / 2 - 70);
  const p = make(x, e.y);
  Object.assign(p, { w: S.len, h: 6, face: e.face, state: 'idle', inv: 0 });
  p.prop = { kind: 'staff', who: e.bid, flag: '', line: bossOf(e).takeLine ?? '', hits: 0, casts: [], side: -1, t: 0 };
  W.ents.push(p); dust(x, e.y, 8);
  if (holdStaff.on) { holdStaff.on = false; game.frozen = true; }
}

/**
 * The hero touches the staff: on the ground over any part of it, within its `depth` row, and moving (walking onto it:
 * a hero standing still where it dropped has not picked it up; one step does).
 */
export function touchesStaff(p: Mon): boolean {
  const h = W.hero; if (!h || h.dead || h.z > 0 || (h.vx === 0 && h.vy === 0)) return false;
  return Math.abs(h.x - p.x) < p.w / 2 + h.w / 2 && Math.abs(h.y - p.y) < W.D.props.staff.depth;
}

/** One step of the staff on the floor: picked up when touched (it is gone from the floor; the hero says the line). Not on the very step it drops, so it always lies there first. */
export function staffStep(p: Mon): void {
  if (p.prop && p.prop.t === 0) { p.prop.t = 1; return; }
  if (p.state !== 'idle' || !touchesStaff(p)) return;
  p.state = 'taken'; p.remove = true;
  game.staff = 'taken';
  if (p.prop?.line && W.hero) say(p.prop.line, W.hero);
}

/** The staff scene holds the room (no door, no result): a giving boss is in it, or the staff was taken and the chapter has not ended yet. */
export const staffScene = (): boolean => game.staff !== null || W.ents.some((e) => e.kind === 'boss' && !e.remove && (e.end === 'give' || e.end === 'gave'));

/** The hero's line after taking it is over: the chapter is ready to end (once). */
export function staffDone(): boolean {
  if (game.staff !== 'taken' || game.talk.some((b) => b.ent === W.hero && TAKE().has(b.key))) return false;
  game.staff = 'done';
  return true;
}
const TAKE = (): Set<string> => new Set(Object.values(W.D.bosses).flatMap((B) => (B.takeLine ? [B.takeLine] : [])));

/** Marks the save: 已通关 (BACKLOG 119). */
export function markBeat(): void { save.beat = true; writeSave(); }

/** The staff lying on the floor, waiting to be taken (the bots walk to it once the boss's line is over). */
export const staffOnFloor = (): Mon | undefined => W.ents.find((e) => e.prop?.kind === 'staff' && e.state === 'idle' && !e.remove);
/** The boss holding out its staff is still saying its line (the bots listen first). */
export const staffSpeaking = (): boolean => W.ents.some((e) => (e.end === 'give' || e.end === 'gave') && game.talk.some((b) => b.ent === e));
