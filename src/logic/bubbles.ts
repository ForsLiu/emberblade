// Speech bubbles over heads (BACKLOG 25, docs/ART.md 特效·对白气泡): they follow the speaker, never pause the fight or
// lock the hero, show one at a time in order, and vanish with the speaker.
import { game, W, save } from './state';
import { bubbleTime, storyLine } from './story';
import type { Actor } from './types';

/** One bubble: line `key` said by `who` (people.json) over `ent`; `t` s shown of `dur`. */
export interface Bubble { key: string; who: string; text: string; ent: Actor; t: number; dur: number }

/** The speaker is still in the room (the hero, or a monster not yet removed). */
const present = (e: Actor): boolean => (e.kind === 'hero' ? e === W.hero : !e.remove && W.ents.includes(e));

/** Queues line `key` over `ent`; false for an unknown key. */
export function say(key: string, ent: Actor): boolean {
  const l = storyLine(key); if (!l) return false;
  game.talk.push({ key, who: l.who, text: l.text, ent, t: 0, dur: bubbleTime(l.text) });
  return true;
}

/** Queues a one-time line: skipped when already played (`flags.seen`), otherwise recorded as played. */
export function sayOnce(key: string, ent: Actor): boolean {
  if (save.flags.seen.includes(key) || !say(key, ent)) return false;
  save.flags.seen.push(key);
  return true;
}

/** Advances the bubble on screen (game time) and drops bubbles whose speaker is gone. */
export function updateBubbles(dt: number): void {
  const q = game.talk;
  while (q.length && !present(q[0].ent)) q.shift();
  if (!q.length) return;
  q[0].t += dt;
  if (q[0].t >= q[0].dur) q.shift();
  while (q.length && !present(q[0].ent)) q.shift();
}

/** The bubble on screen, or null. */
export const curBubble = (): Bubble | null => game.talk[0] ?? null;
