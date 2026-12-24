// 黄铜大厅's seat of honour (BACKLOG 34, SPEC M2 剧情事件, docs/STORY.md D5「上座」). On a first clear a boss with
// `seat` (鲍尔) does not drop in: it waits seated at the far end of the long table and never attacks until the hero
// strikes it, then says its `wake` line (another one if the hero sat in the seat before) and the fight starts. Standing
// in the empty seat (the 'seat' prop, logic/props.ts) while it still waits is sitting down: the ending card 《招牌》 shows
// (hooks.showSign); its button goes back to before sitting (flow.beforeSeat). On a replay there is no seat and the
// boss (a star shade) drops in and fights like any other.
import { bossRoom, propRoom } from './rooms';
import { game, W, save, hooks, writeSave } from './state';
import { say, sayMore } from './bubbles';
import type { Mon } from './types';

/** The seat in the current room (dungeons.json props), or undefined. */
export const seatData = () => W.D.dungeons[game.dungeon]?.props?.find((p) => p.kind === 'seat' && p.room === propRoom());
/** Where the long table stands: the seat's place, also in 百星井's 星影 boss room (the table is scenery; the seat is not, BACKLOG 150). */
export const tableData = () => (game.well ? (bossRoom() ? W.D.dungeons[game.dungeon]?.props?.find((p) => p.kind === 'seat') : undefined) : seatData());

/** The seat and its boss are there: a first clear of a dungeon with a seat. */
export const seatOn = (): boolean => game.dungeon >= save.cleared;

/** A boss is seated waiting (no fight yet). */
export const bossSeated = (): boolean => W.ents.some((e) => e.kind === 'boss' && e.state === 'seated');

/** A `seat` boss arriving on a first clear sits at the far end of the table (props.json `host` px right of the seat), facing the hero; false when it fights at once. */
export function seatBoss(e: Mon): boolean {
  const p = seatData();
  if (!p || !W.D.bosses[e.bid]?.seat || !seatOn()) return false;
  Object.assign(e, { x: p.x + W.D.props.host, y: p.y ?? W.D.props.y, z: 0, vz: 0, face: -1, state: 'seated', st: 0 });
  return true;
}

/** The hero struck the seated boss: the fight starts (its first move after props.json `wakeCd` s at the earliest), with its `wake` line (the second one if the hero has sat in the seat). The seat stops counting. */
export function wakeBoss(e: Mon): void {
  if (e.state !== 'seated') return;
  e.state = 'idle'; e.st = 0; e.cd = Math.max(e.cd, W.D.props.wakeCd);
  for (const s of W.ents) if (s.prop?.kind === 'seat' && s.state === 'idle') s.state = 'off';
  const wake = W.D.bosses[e.bid]?.wake;
  game.talk = game.talk.filter((b) => b.ent !== e); // its offer gives way
  if (wake) { const k = wake[save.flags.sat_down ? 1 : 0]; say(k, e); sayMore(k, e); }
}

/** The hero sat down: `sat_down` is saved and the ending card shows; the run waits (mode 'sign') until its button is pressed. */
export function sitDown(flag: string): void {
  (save.flags as unknown as Record<string, boolean>)[flag] = true; writeSave();
  game.mode = 'sign'; hooks.showSign();
}
