// Speech bubbles over heads (BACKLOG 25, docs/ART.md 特效·对白气泡): they follow the speaker, never pause the fight or
// lock the hero, show one at a time in order, and vanish with the speaker.
import { game, W, save } from './state';
import { bubbleTime, moreLines, STORY, storyLine } from './story';
import type { Actor } from './types';

/** One bubble: line `key` said by `who` (people.json) over `ent`; `t` s shown of `dur`. */
export interface Bubble { key: string; who: string; text: string; ent: Actor; t: number; dur: number; /** said from far below (举灯的人, BACKLOG 166): along the bottom of the picture by the lamp */ low?: true }

/** The speaker is still in the room (the hero, or a monster not yet removed). */
const present = (e: Actor): boolean => (e.kind === 'hero' ? e === W.hero : !e.remove && W.ents.includes(e));

/**
 * Who a line is said over: the hero for a 'hero' line, a story prop in the room who is the speaker (a captive in its cart,
 * a pilot climbing down, BACKLOG 33), otherwise `fallback`; null when the speaker is someone else not in the room.
 */
export function speakerOf(key: string, fallback: Actor): Actor | null {
  const who = storyLine(key)?.who;
  if (who === 'hero') return W.hero;
  const prop = W.ents.find((e) => e.kind === 'prop' && e.prop?.who === who && !e.remove);
  if (prop) return prop;
  const own = fallback.kind === 'boss' ? W.D.bosses[fallback.bid] : undefined;
  return own && own.captives?.includes(who ?? '') ? null : fallback;
}

/** Queues line `key` over `ent`; false for an unknown key. */
export function say(key: string, ent: Actor): boolean {
  const l = storyLine(key); if (!l) return false;
  game.talk.push({ key, who: l.who, text: l.text, ent, t: 0, dur: bubbleTime(l.text) });
  return true;
}

/** Puts line `key` over `ent` at queue position `at` (clamped; 1 = right after the bubble on screen); false for an unknown key. */
export function sayAt(key: string, ent: Actor, at: number): boolean {
  const l = storyLine(key); if (!l) return false;
  game.talk.splice(Math.max(0, Math.min(at, game.talk.length)), 0, { key, who: l.who, text: l.text, ent, t: 0, dur: bubbleTime(l.text) });
  return true;
}

/** Queues a one-time line: skipped when already played (`flags.seen`), otherwise recorded as played. */
export function sayOnce(key: string, ent: Actor): boolean {
  if (save.flags.seen.includes(key) || !say(key, ent)) return false;
  save.flags.seen.push(key);
  return true;
}

/** After `key`, said by `boss`: the lines only this hero's class or branch hears (BACKLOG 210), each over its speaker, once. */
export function sayMore(key: string, boss: Actor): void { for (const k of moreLines(key)) { const s = speakerOf(k, boss); if (s) sayOnce(k, s); } }

/** A one-time line from someone in 落星镇 straight below (举灯的人, BACKLOG 166), at the bottom of the picture: only when nobody is speaking, never kept for later. */
export function sayLow(key: string): void {
  if (game.choice || game.talk.length || !W.hero || !sayOnce(key, W.hero)) return;
  game.talk[0].low = true;
}

/** 你的影子 kneels (BACKLOG 182): a line from below still up goes at once, and does not count as said: they say it the next time. */
export function hushLow(): void {
  const cut = game.talk.filter((b) => b.low).map((b) => b.key); if (!cut.length) return;
  game.talk = game.talk.filter((b) => !b.low); save.flags.seen = save.flags.seen.filter((k) => !cut.includes(k));
}

/**
 * Bubbles that `gone` picks give way (BACKLOG 271). One that never came up does not count as said, nor do the lines of its class or branch it
 * belongs with (story.json `more`): they go together and come again the next time.
 */
export function cutTalk(gone: (b: Bubble) => boolean): void {
  const sets = STORY.more.map((m) => m.lines), withIt = (keys: Set<string>): Set<string> => new Set([...keys, ...sets.filter((l) => l.some((k) => keys.has(k))).flat()]);
  const keys = withIt(new Set(game.talk.filter(gone).map((b) => b.key))), cut = game.talk.filter((b) => gone(b) || keys.has(b.key)), never = withIt(new Set(cut.filter((b) => b.t === 0).map((b) => b.key)));
  game.talk = game.talk.filter((b) => !cut.includes(b));
  if (never.size) save.flags.seen = save.flags.seen.filter((k) => !never.has(k));
}

/** A run is left or lost with lines still waiting: they have not been said (before the save is written). */
export const hushAll = (): void => cutTalk(() => true);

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
