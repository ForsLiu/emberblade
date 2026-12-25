// A boss that stops to talk (BACKLOG 107, SPEC M4 5.: 雷纳德's outstretched hand) and a boss that stays where it gave up.
// `pauses`: the first time its HP drops under a share of the most, it stands still for a while (state 'pause': no moves,
// no super armor, the weak spot dark, it takes hits as usual) and says a line; whether the hero struck it meanwhile goes
// into a save flag (or, 奥古斯丁's three questions, BACKLOG 119, adds one to a count). Several pauses due at once (one
// blow through two shares) come one after another. Its rage waits until that pause is over. Only on a first clear (not a star shade, not the 修炼场).
// `stay`: once it has given up and the star core is in the hero, it gets up and stands where it is, never attacking;
// the first time the hero walks past it (crosses the spot it stands on) it says one of its `passLines`, by that flag.
// The hero keeps the controls throughout.
import { ROOM } from './consts';
import { game, W, save, writeSave } from './state';
import { say } from './bubbles';
import { bossOf } from './rooms';
import { newestCast } from './exosuit';
import type { BossData } from './data';
import type { Mon } from './types';

type Pause = NonNullable<BossData['pauses']>[number];

/** Pauses are on for this boss now: a first clear, not a star shade, not the 修炼场 (SPEC M4 数据改动: 伸手、问话关掉). */
const pausesOn = (e: Mon): boolean => !!bossOf(e).pauses?.length && !e.shade && !game.dojo && game.dungeon >= save.cleared;

/** The next pause still to come, or undefined. */
const nextPause = (e: Mon): Pause | undefined => (pausesOn(e) ? bossOf(e).pauses![e.pn ?? 0] : undefined);

/** Its HP is under the next pause's share: the pause is due (it starts as soon as the boss is free). */
export const pauseDue = (e: Mon): boolean => { const p = nextPause(e); return !!p && e.hp < e.maxHp * p.at; };

/**
 * A boss with a pause still to come cannot fall yet (SPEC M4 15.: 一下打掉两档时，问话一句一句接着来 — no question is
 * skipped, not even by a blow through the last share and the rest of its HP): its HP stops at 1 until its counted
 * pauses (`count`, 奥古斯丁's questions, BACKLOG 119) are done. 雷纳德's one `flag` pause can still be skipped by falling (struck).
 */
export const pauseFloor = (e: Mon): void => { if (e.kind === 'boss' && e.hp < 1 && nextPause(e)?.count) e.hp = 1; };

/** The boss is standing in a pause now. */
export const pausing = (e: Mon): boolean => e.kind === 'boss' && e.state === 'pause' && !e.dead;

/** Which pose the pause shows ('hand': 雷纳德's shield down, right hand held out), or null outside a pause. */
export const pausePose = (e: Mon): string | null => (pausing(e) ? bossOf(e).pauses?.[e.pn ?? 0]?.pose ?? null : null);

/**
 * One AI step of pauses; true when it took the step (the boss is pausing). A due pause starts once the boss is free
 * (not winding up or attacking): it stops, faces the hero and says the line.
 */
export function pauseStep(e: Mon): boolean {
  const p = nextPause(e); if (!p) return false;
  if (e.state === 'pause') {
    e.vx = 0; e.vy = 0; const h = W.hero; if (h) e.face = h.x >= e.x ? 1 : -1;
    if (e.st >= p.time) endPause(e);
    return true;
  }
  if (!pauseDue(e) || !['idle', 'walk', 'recover', 'flinch', 'interrupted'].includes(e.state)) return false;
  e.state = 'pause'; e.st = 0; e.vx = 0; e.vy = 0; e.mv = ''; e.struck = false; e.pz = true; e.pc = W.hero ? newestCast(W.hero) : 0;
  // a count starts over with the first pause of a fight (a first clear tried again after a fall counts afresh, review 119)
  if (p.count && (e.pn ?? 0) === 0) save.flags[p.count] = 0;
  say(p.line, e);
  return true;
}

/**
 * The hero struck the boss: remembered while it pauses (logic/combat.ts hitTarget), after the pause's `grace` s (a combo
 * already under way), and only by a move the hero started in the pause (`cast`, Hero.cast): a knight, a circle or a
 * lord already out keeps fighting on its own, and that is not the hero striking (CI 119: 灵阵师's 亡骑 counted).
 */
export function struckWhilePausing(e: Mon, cast: number): void { if (pausing(e) && e.st >= (nextPause(e)?.grace ?? 0) && cast > (e.pc ?? -1)) e.struck = true; }

/** The pause ends (its time is up, or the boss fell during it): the flag says whether the hero held back. */
export function endPause(e: Mon): void {
  const p = nextPause(e); if (!p || !e.pz) return;
  e.pz = false;
  if (p.flag) save.flags[p.flag] = !e.struck;
  else if (p.count && !e.struck) save.flags[p.count] = (save.flags[p.count] ?? 0) + 1; // 奥古斯丁's questions heard (BACKLOG 119)
  writeSave();
  e.pn = (e.pn ?? 0) + 1;
  if (!e.dead) { e.state = 'idle'; e.st = 0; e.cd = Math.max(e.cd, p.after); }
}

/** A staying boss (`stay`, standing after it gave up): the first time the hero crosses its spot, it says its pass line. */
export function stayStep(e: Mon): void {
  const h = W.hero, L = bossOf(e).passLines; if (!h || !L || e.side === 0) return;
  const side = h.x >= e.x ? 1 : -1;
  if (e.side === undefined) e.side = side;
  // he stands between the hero and the door: reaching the door is walking past him too
  if (side === e.side && h.x < ROOM.w - W.D.props.passNear) return;
  e.side = 0; // said once
  const flag = bossOf(e).pauses?.[0]?.flag;
  say(flag && save.flags[flag] === true ? L.waited : L.struck, e);
}

/**
 * The door waits (logic/flow.ts) while a boss that stays has its pass line still to say or saying it, so the line is
 * never cut off by the result screen.
 */
export function passWait(): boolean {
  const keys = new Set<string>();
  for (const e of W.ents) {
    const L = e.kind === 'boss' ? bossOf(e).passLines : undefined; if (!L || !bossOf(e).stay || e.remove) continue;
    if (e.end === 'bow' || (e.end === 'stay' && e.side !== 0)) return true;
    keys.add(L.waited); keys.add(L.struck);
  }
  return keys.size > 0 && game.talk.some((b) => keys.has(b.key));
}
