// 终焉时刻 (BACKLOG 265, SPEC M9 三个觉醒, docs/CLASS.md 奇术师的觉醒技): 时空回廊's 解放. For `time` s the whole world stands still but the hero and his 旧我: every enemy, a boss too, and all
// they have sent. This is the one thing in the game that stops a boss, once a 觉醒. It is no interrupt: the wind-up under way goes on from where it was, and the boss's cooldown before the
// next interrupt stands still with it. What the hero's side does meanwhile goes into a book for each (logic/ledger.ts); time goes on, all are settled at once, × `more`, a 重击.
// Who comes in, a boss that has stopped to talk (logic/bossPause.ts: his seconds run as ever) and whoever is down already are let be. A book of 时停 open already stands still
// too: nothing goes into it, it is not settled, until time goes on. The hero's cooldowns run `cd` × as fast. It never ends the 觉醒 sooner, nor does that end it.
// Numbers: data/skills.json `unleash.still`.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { burst, shake } from './fx';
import { skillSpec } from './branch';
import { pausing } from './bossPause';
import { heroLocked } from './absorb';
import { bookFor, settleAll, type Book } from './ledger';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon, Proj } from './types';

export type StillSpec = NonNullable<NonNullable<SkillSpec['unleash']>['still']>;
const TIME = '#9b6bff', STAR = '#fff6d8';
/** `on`: it stands still, `left` s more; `at`, `over`: when it stopped and when it went on again, `x`, `y`: where he stood then (the drawing). */
const S = { on: null as { K: StillSpec; cast: number; left: number } | null, key: '' as SkillKey, books: new Map<Mon, Book>(), beat: 0, at: -Infinity, over: -Infinity, x: 0, y: 0 };
/** A new run or room, 一键复位, a fall, another branch or class: it goes on, what was booked is void. */
export function resetStill(): void { S.on = null; S.books.clear(); S.beat = 0; S.at = S.over = -Infinity; }
/** The world stands still now: s left, of how many, how fast his cooldowns run. */
export const stillNow = (): { left: number; of: number; cd: number } | null => (S.on ? { left: S.on.left, of: S.on.K.time, cd: S.on.K.cd } : null);
/** For the drawing. */
export const stillSeen = (): Readonly<typeof S> => S;
export const stillBooks = (): Book[] => [...S.books.values()];

const enemy = (m: Mon): boolean => m.team === 1 && !m.dead && !m.remove && !inert(m.kind);
/** `m` stands still with the world. */
export const stands = (m: object): boolean => !!S.on && enemy(m as Mon) && (m as Mon).state !== 'spawn' && !pausing(m as Mon);
/** The book what is done to `m` goes into while the world stands still (and after, if it could not be settled at once); undefined: none. */
export function stillBook(m: object): Book | undefined {
  const b = S.books.get(m as Mon), Q = S.on; if (b || !Q || !enemy(m as Mon)) return b;
  const n = bookFor(m as Mon, Q.K, Q.cast); S.books.set(m as Mon, n); return n;
}
/** What an enemy sent, whatever it is. */
const THEIRS: ReadonlySet<Proj['k']> = new Set(['orb', 'shot', 'cart', 'bomb', 'chain', 'ring', 'rewind']);
/** `p` hangs where it is (logic/projectiles.ts): it does not move, go off or strike. */
export const hangs = (p: Proj): boolean => !!S.on && THEIRS.has(p.k);

/** Each step of a move of his (logic/hero.ts): his hands are apart, the world stops. */
export function stillMove(h: Hero, t: number): void {
  const U = h.mkey ? skillSpec(h.mkey)?.unleash : undefined, K = U?.still; if (!K || h.move?.name !== U!.name || t < K.t || h.hitDone.has(-1)) return;
  h.hitDone.add(-1); S.books.clear(); Object.assign(S, { key: h.mkey, on: { K, cast: h.cast, left: K.time }, beat: 0, at: game.atime, over: -Infinity, x: h.x, y: h.y }); shake(4); sfx('still');
}
/** Each step (game time; logic/hero.ts), before 时停's own books. */
export function stillTick(h: Hero, dt: number): void {
  const Q = S.on; if (h.dead) { if (Q || S.books.size) resetStill(); return; }
  if (Q) {
    Q.left -= dt; const beat = S.beat; S.beat += dt; if (Math.floor(S.beat) > Math.floor(beat) && Q.left > 0.2) sfx('tick');
    if (Q.left > 1e-9 && !heroLocked()) return;
    Object.assign(S, { on: null, over: game.atime, x: h.x, y: h.y }); shake(6); sfx('stillEnd'); W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 10, vr: 700, life: 0.35, max: 0.35, col: TIME }); burst(h.x, h.y, 20, 16, STAR, 160, 0.4, 2);
    for (const b of S.books.values()) b.left = 0;
  }
  if (!S.books.size) return;
  for (const m of S.books.keys()) if (m.dead || m.remove || !W.ents.includes(m)) S.books.delete(m);
  if (settleAll(h, S.books, { src: S.key, under: S.key, row: S.key + '.unleash' })) game.flashT = Math.max(game.flashT, 0.06);
}
