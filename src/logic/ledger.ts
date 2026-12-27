// 时停 (BACKLOG 254, SPEC M9 9., docs/CLASS.md 奇术师): whoever is in front stands still for a while (an elite half as long, a boss not at all), and what the hero's side does
// to them goes into a book instead of off their HP: direct blows, 百分比掉血, damage over time. `book` s later, or at once when the key is
// pressed again (no MP, whatever the cooldown), it is settled: the sum × `more` in one 重击, no crit. Dead or gone before that, the book is
// void. On whoever cannot be struck just then it waits. Numbers: `halt` in data/skills.json.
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
import type { Hero, Mon } from './types';

const TIME = '#9b6bff', STAR = '#fff6d8';
type Entry = { key: string; v: number; way: Exclude<Way, 'cost'>; terms?: DmgTerms; row?: string };
/** `stop`: s it still stands still; `left`: s until it is settled; `sum`: what is in it; `at`: game time of the last entry (the drawing). */
export interface Book { m: Mon; K: HaltSpec; cast: number; stop: number; left: number; sum: number; at: number; rows: Entry[] }
const S = { books: new Map<Mon, Book>(), beat: 0, last: -Infinity, /** when they were opened */ open: -Infinity };

/** A new run or room, 一键复位, a fall, another branch or class: void, everybody goes on. */
export function resetLedger(): void { S.books.clear(); S.beat = 0; S.last = S.open = -Infinity; }
export const booksNow = (): Book[] => [...S.books.values()];
export const bookOf = (m: object): Book | undefined => (S.books.size ? S.books.get(m as Mon) : undefined);
/** Time stands still for `m`: it does not move, act or fall. */
export const halted = (m: object): boolean => (bookOf(m)?.stop ?? 0) > 0;
/** Some book is open: the key settles. */
export const booked = (): boolean => S.books.size > 0;
/** A press of the key at `at` settles: it came after they were opened (not one more tap of the press that opened them), and there is something in one. */
export const calls = (at: number): boolean => at >= S.open && booksNow().some((b) => b.sum > 0);
/** Game time the last one was settled (the drawing: his hand comes down). */
export const settledAt = (): number => S.last;

/** Each step of 时停: at `t`, everybody in front. */
export function haltMove(e: Hero, d: MoveSpec, t: number): void {
  const K = d.halt; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1); S.open = game.atime; const box = K.box as Box, lo = e.x + (e.face > 0 ? box[0] : -box[1]); dbgPush(lo, lo + box[1] - box[0], e.y, box[2], box[3], box[4], 0, 0.16);
  sfx('halt'); shake(2); S.beat = 0; for (let i = 0; i < 10; i++) burst(e.x + e.face * (box[0] + (box[1] - box[0]) * (i / 9)), e.y, 4 + (i % 3) * 14, 1, TIME, 24, 0.5, 2);
  for (const m of W.ents) if (!m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && boxHit(e, box, m)) { const r = tierOf(m); S.books.set(m, { m, K, cast: e.cast, stop: r === 'boss' ? 0 : r === 'elite' ? K.stop * K.elite : K.stop, left: K.book, sum: 0, at: -Infinity, rows: [] }); }
}
/** The hero's side takes `v` off `m`: true, it is in the book instead. */
export function enter(m: object, v: number, way: Entry['way'], key: string, terms?: DmgTerms, row?: string): boolean {
  const b = bookOf(m); if (!b) return false; b.sum += v; b.at = game.atime; b.rows.push({ key, v, way, terms, row }); return true;
}
/** The key pressed again: every book is due, now. */
export function callIn(h: Hero): void { for (const b of S.books.values()) b.left = 0; pay(h); }

/** One book: all of it at once (more than `cap`: in as many as it takes); whom it takes from counts each entry under its own skill, what came on top under 结账. */
function settle(h: Hero, b: Book, first: boolean): void {
  const { m, K } = b; S.books.delete(m); if (b.sum <= 0) return; const total = Math.round(b.sum * K.more), endless = m.kind === 'post' && m.post?.hp === null, hp = endless ? Infinity : Math.max(0, m.hp); let due = total, one = first;
  while (due > 0 && !m.dead) { const v = Math.min(K.cap, due); due -= v; if (!hitTarget(h, m, { ...K.hit, mult: 1, fix: v, ...(one ? {} : { stop: 0 }) }, h.x, 'halt', b.cast)) break; one = false; }
  const took = endless ? total - due : Math.min(total - due, hp - Math.max(0, m.hp)); let left = took; // (a boss may stop at a line of its story)
  // each entry under its own name, what came on top under 结账
  for (const r of b.rows) { const v = Math.min(left, r.v); if (v <= 0) break; left -= v; recordDmg(r.key, v, r.way, r.terms, r.row); } if (left > 0) recordDmg(TXT.tip.parts.settle, left);
  branchTally.settles++; branchTally.settleDmg += took; burst(m.x, m.y, m.z + m.h * 0.55, 16, TIME, 150, 0.4, 3); burst(m.x, m.y, m.z + m.h * 0.55, 8, STAR, 110, 0.35, 2);
}
/** Each step (game time; logic/hero.ts). */
export function ledgerTick(h: Hero, dt: number): void {
  if (!S.books.size) return; if (h.dead) { resetLedger(); return; }
  const beat = S.beat; S.beat += dt; if (Math.floor(S.beat / 0.5) > Math.floor(beat / 0.5)) sfx('tick');
  for (const [m, b] of S.books) { if (m.dead || m.remove || !W.ents.includes(m)) { S.books.delete(m); continue; } branchTally.haltT += Math.min(b.stop, dt); b.stop = Math.max(0, b.stop - dt); b.left -= dt; }
  pay(h);
}
/** Settles whatever is due. */
function pay(h: Hero): void {
  // whoever can be broken off first: the one stop of the blow is his
  const due = booksNow().filter((b) => b.left <= 1e-9 && statusOf(b.m) !== 'inv').sort((a, b) => Number(breakable(b.m)) - Number(breakable(a.m))); if (!due.length) return;
  if (due.some((b) => b.sum > 0)) { sfx('settle'); shake(5); } S.last = game.atime; due.forEach((b, i) => settle(h, b, i === 0));
}
/** How far the book open longest has come, 0 to 1, with s left and the sum of them all (the HUD); null: none. */
export function ledgerNow(): { left: number; k: number; sum: number } | null {
  const l = booksNow(); if (!l.length) return null; const left = Math.max(0, Math.min(...l.map((b) => b.left))), of = skillSpec('halt')?.halt?.book ?? 1; return { left, k: 1 - left / of, sum: Math.round(l.reduce((n, b) => n + b.sum, 0)) };
}
