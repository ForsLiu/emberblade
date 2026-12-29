// 时停 (BACKLOG 254, SPEC M9 9., docs/CLASS.md 奇术师): whoever is in front stands still for a while (an elite half as long, a boss not at all), and what the hero's side does
// to them goes into a book instead of off their HP: direct blows, 百分比掉血, damage over time. `book` s later, or at once when the key is
// pressed again (no MP, whatever the cooldown), it is settled: the sum × `more` in one 重击, no crit. Dead or gone before that, the book is
// void. On whoever cannot be struck just then it waits. While 终焉时刻 (logic/still.ts) holds the world, all goes into its own books and these stand still.
// One stopped again and again stands still for less each time, × `again.k`, until it has gone `again.reset` s without (BACKLOG 280); its book is as ever.
// Numbers: `halt` in data/skills.json.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { TXT } from './text';
import { burst, dbgPush, shake } from './fx';
import { boxHit, breakable, hitTarget } from './combat';
import { recordDmg, branchTally } from './stats';
import { tierOf } from './afflict';
import { statusOf } from './status';
import { skillSpec } from './branch';
import type { Box, HaltSpec, MoveSpec, Way } from './data';
import type { DmgTerms } from './damage';
import { stands, stillBook, stillNow, stillBooks } from './still';
import { corridorBursts } from './corridor';
import { boonOver } from './boonMage';
import { haltAs } from './chronoGear';
import type { Hero, Mon } from './types';

const TIME = '#9b6bff', STAR = '#fff6d8';
type Entry = { key: string; v: number; way: Exclude<Way, 'cost'>; terms?: DmgTerms; row?: string };
/** `stop`: s it still stands still; `left`: s until it is settled; `sum`: what is in it; `at`: game time of the last entry (the drawing). */
export interface Book { m: Mon; K: Pick<HaltSpec, 'more' | 'cap' | 'hit'>; cast: number; stop: number; left: number; /** s it was opened for */ of: number; sum: number; at: number; rows: Entry[] }
export const bookFor = (m: Mon, K: Book['K'], cast: number, stop = 0, left = Infinity): Book => ({ m, K, cast, stop, left, of: left, sum: 0, at: -Infinity, rows: [] });
const S = { books: new Map<Mon, Book>(), beat: 0, last: -Infinity, /** when they were opened */ open: -Infinity };

/** How often each has been stopped, and the s it has gone without since (BACKLOG 280). */
const worn = new Map<Mon, { n: number; free: number; reset: number }>();
/** A new run or room, 一键复位, a fall, another branch or class: void, everybody goes on. */
export function resetLedger(): void { worn.clear(); S.books.clear(); S.beat = 0; S.last = S.open = -Infinity; }
export const booksNow = (): Book[] => [...S.books.values()];
export const bookOf = (m: object): Book | undefined => (S.books.size ? S.books.get(m as Mon) : undefined);
/** Time stands still for `m`: it does not move, act or fall. */
export const halted = (m: object): boolean => (bookOf(m)?.stop ?? 0) > 0 || stands(m);
/** Every book there is, 终焉时刻's too (the drawing). */
export const allBooks = (): Book[] => [...S.books.values(), ...stillBooks()];
/** Some book is open: the key settles. */
export const booked = (): boolean => S.books.size > 0;
/** A press of the key at `at` settles: it came after they were opened (not one more tap of the press that opened them), and there is something in one. */
export const calls = (at: number): boolean => !stillNow() && at >= S.open && booksNow().some((b) => b.sum > 0);
/** Game time the last one was settled (the drawing: his hand comes down). */
export const settledAt = (): number => S.last;

/** How long 时停 stops `m` this time (a boss: not at all); never less than what is left of the last one. */
function stopFor(m: Mon, K: HaltSpec): number {
  const r = tierOf(m); if (r === 'boss') return 0; const n = worn.get(m)?.n ?? 0; worn.set(m, { n: n + 1, free: 0, reset: K.again.reset });
  return Math.max(bookOf(m)?.stop ?? 0, (r === 'elite' ? K.stop * K.elite : K.stop) * K.again.k ** n);
}
/** Each step of 时停: at `t`, everybody in front. */
export function haltMove(e: Hero, d: MoveSpec, t: number): void {
  if (!d.halt || t < d.halt.t || e.hitDone.has(-1)) return; const K = haltAs(d.halt); e.hitDone.add(-1); S.open = game.atime; const box = K.box as Box, lo = e.x + (e.face > 0 ? box[0] : -box[1]); dbgPush(lo, lo + box[1] - box[0], e.y, box[2], box[3], box[4], 0, 0.16);
  sfx('halt'); shake(2); S.beat = 0; for (let i = 0; i < 10; i++) burst(e.x + e.face * (box[0] + (box[1] - box[0]) * (i / 9)), e.y, 4 + (i % 3) * 14, 1, TIME, 24, 0.5, 2);
  for (const m of W.ents) if (!m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && boxHit(e, box, m)) S.books.set(m, bookFor(m, K, e.cast, stopFor(m, K), K.book));
}
/** 时空回廊 (BACKLOG 265): a book on `m` though it goes on moving. False: none can be, or there is one. */
export function openBook(h: Hero, m: Mon): boolean {
  const K0 = skillSpec('halt')?.halt, K = K0 && haltAs(K0); if (!K || S.books.has(m) || m.dead || m.remove || m.state === 'spawn' || inert(m.kind)) return false;
  if (!S.books.size) S.beat = 0; S.open = game.atime; S.books.set(m, bookFor(m, K, h.cast, 0, K.book)); sfx('tick'); burst(m.x, m.y, m.z + m.h * 0.55, 10, TIME, 100, 0.4, 2); return true;
}
/** The hero's side takes `v` off `m`: true, it is in the book instead. */
export function enter(m: object, v: number, way: Entry['way'], key: string, terms?: DmgTerms, row?: string): boolean {
  const b = stillBook(m) ?? bookOf(m); if (!b) return false; b.sum += v; b.at = game.atime; b.rows.push({ key, v, way, terms, row }); return true;
}
/** The key pressed again: every book is due, now. */
export function callIn(h: Hero): void { for (const b of S.books.values()) b.left = 0; pay(h); }

/** What a settling counts as: the blow's own key, under what (`row`: the line of the 修炼场) what came on top is counted. */
interface As { src: string; under: string; row?: string }
/** One book: all of it at once (more than `cap`: in as many as it takes); whom it takes from counts each entry under its own skill, what came on top under `as`. */
function settle(h: Hero, b: Book, first: boolean, as: As): void {
  const { m, K } = b; if (b.sum <= 0) return; const total = Math.round(b.sum * K.more), endless = m.kind === 'post' && m.post?.hp === null, hp = endless ? Infinity : Math.max(0, m.hp); let due = total, one = first;
  while (due > 0 && !m.dead) { const v = Math.min(K.cap, due); due -= v; if (!hitTarget(h, m, { ...K.hit, mult: 1, fix: v, ...(one ? {} : { stop: 0 }) }, h.x, as.src, b.cast)) break; one = false; }
  const took = endless ? total - due : Math.min(total - due, hp - Math.max(0, m.hp)); let left = took; // (a boss may stop at a line of its story)
  // each entry under its own name, what came on top under `as.under`
  for (const r of b.rows) { const v = Math.min(left, r.v); if (v <= 0) break; left -= v; recordDmg(r.key, v, r.way, r.terms, r.row); } if (left > 0) recordDmg(as.under, left, 'direct', undefined, as.row);
  if (m.dead) boonOver(m, total - took, K.cap, b.cast); // 旧账 (BACKLOG 269)
  branchTally.settles++; branchTally.settleDmg += took; burst(m.x, m.y, m.z + m.h * 0.55, 16, TIME, 150, 0.4, 3); burst(m.x, m.y, m.z + m.h * 0.55, 8, STAR, 110, 0.35, 2);
}
/** Settles whatever is due in `books`; those there was something in, or null: none was due. */
export function settleAll(h: Hero, books: Map<Mon, Book>, as: As): Book[] | null {
  // whoever can be broken off first: the one stop of the blow is his
  const due = [...books.values()].filter((b) => b.left <= 1e-9 && statusOf(b.m) !== 'inv').sort((a, b) => Number(breakable(b.m)) - Number(breakable(a.m))); if (!due.length) return null;
  const full = due.filter((b) => b.sum > 0); if (full.length) { sfx('settle'); shake(5); } S.last = game.atime; for (const b of due) books.delete(b.m); due.forEach((b, i) => settle(h, b, i === 0, as)); return full;
}
/** Each step (game time; logic/hero.ts). */
export function ledgerTick(h: Hero, dt: number): void {
  if (!S.books.size && !worn.size) return; if (h.dead) { resetLedger(); return; } if (stillNow()) return; // 终焉时刻: they stand still with the world
  for (const [m, w] of worn) { w.free = halted(m) ? 0 : w.free + dt; if (m.dead || m.remove || !W.ents.includes(m) || w.free >= w.reset - 1e-9) worn.delete(m); }
  if (!S.books.size) return;
  const beat = S.beat; S.beat += dt; if (Math.floor(S.beat / 0.5) > Math.floor(beat / 0.5)) sfx('tick');
  for (const [m, b] of S.books) { if (m.dead || m.remove || !W.ents.includes(m)) { S.books.delete(m); continue; } branchTally.haltT += Math.min(b.stop, dt); b.stop = Math.max(0, b.stop - dt); b.left -= dt; }
  pay(h);
}
/** Settles whatever is due of 时停's; in 时空回廊 one burst more at the feet of each (BACKLOG 265). */
function pay(h: Hero): void { const l = settleAll(h, S.books, { src: 'halt', under: TXT.tip.parts.settle }); if (l?.length) corridorBursts(h, l.map((b) => b.m), l[0].cast); }
/** How far the book open longest has come, 0 to 1, with s left and the sum of them all (the HUD); null: none. */
export function ledgerNow(): { left: number; k: number; sum: number } | null {
  const W0 = stillNow(); if (W0) return { left: W0.left, k: 1 - W0.left / W0.of, sum: Math.round(stillBooks().reduce((n, b) => n + b.sum, 0)) };
  const l = booksNow(); if (!l.length) return null; const left = Math.max(0, Math.min(...l.map((b) => b.left))), of = Math.max(...l.map((b) => b.of)); return { left, k: 1 - left / of, sum: Math.round(l.reduce((n, b) => n + b.sum, 0)) };
}
