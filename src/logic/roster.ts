// Character slots (BACKLOG 60): every character keeps its own save (name, class, branch, progress and flags, bag, gold,
// falls); settings such as mute are global. The live `save` is the current character's; `storeCurrent` copies it back
// into its slot. Storage itself (localStorage) is ui/persist.ts, so this runs in Node.
import { newSave, save, W, type BagEntry, type Save } from './state';
import { savedLv } from './level';
import { fixSave } from './gear';
import { fixBranch } from './branch';
import { classOf } from './classes';
import { fill, TXT } from './text';
import { PEOPLE } from './story';
import { chapterDungeons, clearedIn } from './chapter';
import { dropTime } from './playTime';
import { leaveTown } from './town';
import { SAVE_VERSION } from './saveVersion';
import type { OwnKeys } from './keys';
import type { Volumes } from './data';

/** What is stored: one save per slot (null = empty), when each was last played (ms), the last one played, global mute. */
export interface Roster { /** The version of what is stored (BACKLOG 189, logic/saveVersion.ts). */ v: number; slots: (Save | null)[]; at: number[]; last: number | null; mute: boolean; settings: Settings;
  /** 公会仓库 (BACKLOG 226, logic/stash.ts): pieces no character has, for any of them. */ stash: BagEntry[];
  /** How often it was written: a page finding another number stored than its own knows another page wrote since (ui/persist.ts). */ rev: number }
/** The settings page's (BACKLOG 174), for the whole machine: the volumes set, the keys changed (logic/keys.ts); what is missing is the default. */
export interface Settings { vol: Partial<Volumes>; keys: OwnKeys }

/** The stored roster, and the slot the live save belongs to (null: none picked yet, e.g. on a fresh title screen). */
/** `data` starts empty (no slots) until ui/persist.ts loads the stored roster, sized by data/hero.json `slots`. */
export const roster: { data: Roster; cur: number | null } = { data: { v: SAVE_VERSION, slots: [], at: [], last: null, mute: false, settings: { vol: {}, keys: {} }, stash: [], rev: 0 }, cur: null };

export const slotCount = (): number => W.D.hero.slots;
export function emptyRoster(n = slotCount()): Roster { return { v: SAVE_VERSION, slots: Array.from({ length: n }, () => null), at: Array.from({ length: n }, () => 0), last: null, mute: false, settings: { vol: {}, keys: {} }, stash: [], rev: 0 }; }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A slot holds a character once its game has been started (reached 落星镇); a slot left mid-naming counts as empty. */
export const filled = (r: Roster, i: number): boolean => !!r.slots[i]?.started;

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
/** The pieces of a stored 公会仓库: as fixSave does with a bag, one the game does not know is left out. */
export function readStash(v: unknown): BagEntry[] {
  return (Array.isArray(v) ? v as unknown[] : []).flatMap((o) => (isObj(o) && Number.isInteger(o.id) && W.D.equipment[o.id as number]
    ? [{ id: o.id as number, lv: Math.min(W.D.enhance.max, count(o.lv)), fails: count(o.fails), new: o.new === true, lock: false }] : []));
}

/** Reads stored roster data (already of this version, logic/saveVersion.ts), tolerating anything: slots padded or cut to the slot count, bad entries dropped. */
export function readRoster(v: unknown): Roster {
  const r = emptyRoster();
  if (!isObj(v)) return r;
  const slots = Array.isArray(v.slots) ? v.slots : [], at = Array.isArray(v.at) ? v.at : [];
  for (let i = 0; i < r.slots.length; i++) {
    if (isObj(slots[i])) r.slots[i] = slots[i] as unknown as Save;
    const t = at[i]; if (typeof t === 'number' && Number.isFinite(t)) r.at[i] = t;
  }
  if (typeof v.last === 'number' && Number.isInteger(v.last) && v.last >= 0 && v.last < r.slots.length) r.last = v.last;
  r.mute = v.mute === true;
  if (isObj(v.settings)) r.settings = { vol: isObj(v.settings.vol) ? { ...v.settings.vol } : {}, keys: isObj(v.settings.keys) ? { ...v.settings.keys } as OwnKeys : {} }; // (each value is checked when put to use: withVolumes, useKeys)
  r.stash = readStash(v.stash); r.rev = count(v.rev);
  return r;
}

/** The old single save (before BACKLOG 60) becomes character 1, exactly as it was; its mute becomes the global one. */
export function migrate(old: unknown): Roster {
  const r = emptyRoster();
  if (!isObj(old)) return r;
  r.mute = old.mute === true;
  // saves from before BACKLOG 12 have no `started`: any progress counts, as in fixSave (logic/gear.ts)
  const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
  if (old.started === true || old.finished === true || num(old.cleared) > 0 || num(old.gold) > 0 || (Array.isArray(old.bag) && old.bag.length > 1)) {
    r.slots[0] = { ...(old as unknown as Save), started: true }; r.last = 0;
  }
  return r;
}

/** Makes slot `i` (or nothing, for null) the live save: a stored save goes over a fresh one, then gets fixed up as on load. */
export function useSlot(i: number | null): void {
  const s = i === null ? null : roster.data.slots[i];
  dropTime();
  Object.assign(save, newSave()); leaveTown(); // what the last character was being told in 落星镇 is not this one's (BACKLOG 168)
  // a save without flags (M1) must not keep the fresh default ones: fixFlags then works out who was lit from `cleared`
  // and a save without a level (before BACKLOG 61) must not keep Lv 1: fixLevel works it out from `cleared`
  if (s) {
    const c = JSON.parse(JSON.stringify(s)) as Partial<Save>, o = save as { flags?: unknown; lv?: unknown; exp?: unknown };
    if (!('flags' in c)) delete o.flags;
    if (!('lv' in c)) { delete o.lv; delete o.exp; }
    // and a save without `fresh` (before BACKLOG 85) must not keep the default one: fixBar then puts on what the new rules teach
    if (!('fresh' in c)) delete (save as { fresh?: unknown }).fresh;
    // a save without `well` (before M5.5) must not keep the default one: fixWell then opens the well for a 已通关 one
    if (!('well' in c)) delete (save as { well?: unknown }).well;
    if (!('time' in c)) save.time = null; // not counted from its start (BACKLOG 190)
    Object.assign(save, c);
  }
  save.mute = roster.data.mute;
  roster.cur = i;
  fixSave();
}

/** Starts a new character in slot `i`: a fresh save (mute stays); it is stored once the game writes it. */
export function newInSlot(i: number): void { useSlot(null); roster.cur = i; }

/** 就选… on the class panel: the character still being made becomes a fresh one of class `cls` (BACKLOG 203: its own weapon and skills); the name stays. */
export function pickClass(cls: string): void {
  if (cls === save.cls) return;
  Object.assign(save, newSave(cls), { name: save.name, mute: save.mute }); fixSave();
}

/**
 * Copies the live save into its slot (and the global mute into the roster) as of time `now`. A character still being
 * made (not started) does not become the one 继续 goes to.
 */
export function storeCurrent(now: number): void {
  const r = roster.data; r.mute = !!save.mute;
  // a started game with no slot (the debug interface jumps straight into one) takes the first empty slot
  if (roster.cur === null && save.started) { const e = firstEmpty(); if (e >= 0) roster.cur = e; }
  const i = roster.cur; if (i === null) return;
  // 上次 moves only when something changed, so passing through (e.g. leaving the 修炼场) stores byte for byte the same
  const s = JSON.stringify(save);
  if (JSON.stringify(r.slots[i]) !== s) { r.slots[i] = JSON.parse(s) as Save; r.at[i] = now; }
  if (save.started) r.last = i;
}

/** Deletes slot `i`; when it is the live character the live save becomes a fresh one with no slot. */
export function removeSlot(i: number): void {
  const r = roster.data; r.slots[i] = null; r.at[i] = 0;
  if (r.last === i) r.last = null;
  if (roster.cur === i) useSlot(null);
}

/** The slot 继续 goes to: the last one played, when it still holds a character. */
export const continueSlot = (): number | null => (roster.data.last !== null && filled(roster.data, roster.data.last) ? roster.data.last : null);
export const firstEmpty = (): number => roster.data.slots.findIndex((_, i) => !filled(roster.data, i));

/** The card lines of a stored character (docs/STORY.md M3 用的文案·选择角色): class and branch (and the level, M3.5), progress, last played. */
export function cardLines(s: Save, at: number): { name: string; cls: string; progress: string; played: string } {
  const R = TXT.roster, cls = classOf(s.cls).name, b = fixBranch(s.branch, s.cls);
  const bn = b ? W.D.branches[b]?.name : undefined;
  // SPEC M4 2.: chapter 1 until 第一章结尾, chapter 2's own count after it; 终幕《天洞》 once 观星台 is beaten, 已通关 once 终幕 is over (BACKLOG 167)
  const c = s.finished && chapterDungeons(2).length ? 2 : 1, ch = R.chapters[c - 1] ?? R.chapters[0], total = chapterDungeons(c).length;
  return {
    name: s.name || PEOPLE.hero.name,
    cls: (bn ? fill(R.clsBranch, { 职业: cls, 分支: bn }) : cls) + fill(TXT.level.card, { 等级: savedLv(s) }), // · Lv (BACKLOG 61)
    progress: s.over ? R.progressDone : s.beat ? TXT.select.groups[2] ?? '' : fill(R.progress, { 章: ch, 座: Math.min(total, clearedIn(c, { ...s, cleared: Math.max(0, s.cleared | 0) })), 共: total }),
    played: fill(R.played, { 时间: stamp(at) }),
  };
}
/** MM-DD HH:mm in local time. */
export function stamp(ms: number): string {
  const d = new Date(ms), p = (n: number): string => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
