// A person's reactions for the walking bot (BACKLOG 170, SPEC M6 11.; `bot.react`, off by default): it notices each warning
// of a boss (a wind-up, circles on the floor, a 慢半拍, something flying) `delay` s after it first shows, and lets one in
// 1 / `miss` go by altogether. Until it notices one it plays on as if nothing were coming. The draws come from the seeded
// stream, and only while it is on: every other simulation replays as before.
import { game } from './state';
import { random } from './rng';
import type { Mon } from './types';

export const reactCfg = {
  /** Seconds from a warning first showing to the bot acting on it. */
  delay: 0.25,
  /** Chance that it never acts on that one. */
  miss: 0.2,
};
/** What it has seen so far: per warning, when it first showed and whether it lets it go by; the boss's wind-up now. */
let seen = new WeakMap<object, { at: number; miss: boolean }>();
const mem = { on: false, foe: null as Mon | null, mv: '', st: 0, state: '', key: {} as object };
export function resetReactBot(): void { seen = new WeakMap(); Object.assign(mem, { on: false, foe: null, mv: '', st: 0, state: '', key: {} }); }

/** Once a step, before the bot looks at anything: `on` and which wind-up `boss` is in (a new one is a new warning). */
export function reactLook(on: boolean, boss: Mon | undefined): void {
  mem.on = on; if (!on) return;
  const e = boss ?? null, st = e?.st ?? 0, state = e?.state ?? '', mv = e?.mv ?? '';
  if (e !== mem.foe || (state === 'wind' && (mem.state !== 'wind' || st < mem.st || mv !== mem.mv))) mem.key = {};
  Object.assign(mem, { foe: e, st, state, mv });
}
/** The warning `key` (any object that lasts as long as it does; none: the boss's wind-up now) has been noticed. */
export function notices(key: object = mem.key): boolean {
  if (!mem.on) return true;
  let s = seen.get(key); if (!s) { s = { at: game.atime, miss: random() < reactCfg.miss }; seen.set(key, s); }
  return !s.miss && game.atime - s.at >= reactCfg.delay - 1e-9;
}
/** What a boss threw is part of the wind-up (or 慢半拍) it came from: noticed, or let go by, with it. */
export function noticesShot(p: object): boolean {
  if (mem.on && !seen.has(p)) { const from = seen.get(mem.foe?.echo?.on ? mem.foe.echo : mem.key); if (from) seen.set(p, from); }
  return notices(p);
}
