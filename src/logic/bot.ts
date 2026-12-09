// Auto-fight bot (from prototype/tests/test_game.py): walks up to the nearest foe, holds attack, sometimes casts a
// skill, and walks into the door once the room is clear. Runs inside the fixed step, so with a fixed seed it is replayable.
import { ROOM } from './consts';
import { game, W } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { resetWalkBot, walkStep } from './walkBot';
import { knownSkills } from './absorb';

export const bot = {
  on: false,
  /** Keep the hero's HP at 50% or more, like the prototype test bot. Turn off to measure real deaths. */
  guard: true,
  /** Chance per step to buffer a random skill. */
  skillRate: 0.05,
  /** 'fast': teleports next to the nearest foe and holds attack; 'walk': plays with real inputs only (logic/walkBot.ts, BACKLOG 23). */
  style: 'fast' as BotStyle,
};
export type BotStyle = 'fast' | 'walk';

const FREE = ['idle', 'walk', 'run'];
export function botStep(): void {
  const h = W.hero;
  if (!bot.on || !h || h.dead) return;
  if (bot.guard && h.hp < h.maxHp * 0.5) h.hp = h.maxHp * 0.5;
  if (bot.style === 'walk') { walkStep(h); return; }
  const alive = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && e.kind !== 'dummy'), free = FREE.includes(h.state);
  if (!alive.length) {
    inp.held.atk = false;
    if (game.doorOpen && free) h.x = ROOM.w - 50;
    return;
  }
  let t = alive[0];
  for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
  if (free) { const d = t.x >= h.x ? 1 : -1; h.x = t.x - 30 * d; h.y = t.y; h.face = d; }
  inp.held.atk = true;
  // only skills already learned (BACKLOG 24)
  if (random() < bot.skillRate) { const ks = knownSkills(); press(ks[Math.floor(random() * ks.length)] as Action); }
}

export function setBot(on: boolean, style?: BotStyle): void {
  if (style) bot.style = style;
  bot.on = on; resetWalkBot();
  if (!on) { inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false; }
}
