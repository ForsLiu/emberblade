// Which key does what (BACKLOG 174, SPEC M6 14.): the defaults (data/keys.json, and data/skillbar.json for the 14 slots)
// with the player's own keys over them. Everything that reads a key or writes a key's name on screen asks here.
import { W } from './state';
import { fill, TXT } from './text';
import { FIXED_ACTS, type FixedAct } from './keysSchema';

export type SlotAct = `slot${number}`;
export type KeyAct = FixedAct | SlotAct;
/** The player's own keys: only the actions changed, one key each. */
export type OwnKeys = Partial<Record<KeyAct, string>>;
export const slotAct = (i: number): SlotAct => `slot${i}`;
const slotNo = (a: KeyAct): number => (a.startsWith('slot') ? Number(a.slice(4)) : -1);
/** Every action, in the order the settings list them. */
export const keyActs = (): KeyAct[] => [...FIXED_ACTS, ...W.D.skillbar.keys.map((_, i) => slotAct(i))];

/** Whole-machine, not per character: kept in the roster's settings (logic/roster.ts). */
let own: OwnKeys = {};
export const ownKeys = (): OwnKeys => ({ ...own });
/** Uses stored keys, tolerating anything: unknown actions and unusable keys are dropped; all of them when two actions would share a key. */
export function useKeys(v: unknown): void {
  const acts = keyActs(), next: OwnKeys = {};
  if (v && typeof v === 'object') for (const a of acts) { const c = (v as Record<string, unknown>)[a]; if (typeof c === 'string' && usable(c)) next[a] = canon(c); }
  own = next;
  const all = acts.flatMap(codesOf); if (new Set(all).size !== all.length) own = {};
}

/** Both Shift keys are one key, both Ctrl keys too. */
export const canon = (code: string): string => (code === 'ControlRight' ? 'ControlLeft' : code === 'ShiftRight' ? 'ShiftLeft' : code);
function defaults(a: KeyAct): string[] {
  const i = slotNo(a), l = i >= 0 ? W.D.skillbar.keys[i] ?? [] : W.D.keys[a as FixedAct];
  return [...new Set(l.map(canon))];
}
/** The keys of action `a` now, its main one first. */
export function codesOf(a: KeyAct): string[] { const c = own[a]; return c ? [c] : defaults(a); }
export const mainKey = (a: KeyAct): string => codesOf(a)[0] ?? '';
/** The action key `code` does now, or null. */
export function actOf(code: string): KeyAct | null { const c = canon(code); return keyActs().find((a) => codesOf(a).includes(c)) ?? null; }
export const isKey = (code: string, a: KeyAct): boolean => codesOf(a).includes(canon(code));
/** The slot of the skill bar key `code` presses, or -1. */
export function slotOfCode(code: string): number { const a = actOf(code); return a ? slotNo(a) : -1; }

/** What is written for key `code` (docs/STORY.md 设置); '' for a key that cannot be used. */
export function keyName(code: string): string {
  const c = canon(code), m = /^(?:Key([A-Z])|Digit(\d)|Numpad(\d))$/.exec(c), N = TXT.settings.keyNames;
  if (m) return m[3] ? fill(TXT.settings.numpad, { 键: m[3] }) : m[1] ?? m[2];
  const n = Object.hasOwn(N, c) ? N[c] : ''; return n && c.startsWith('Numpad') ? fill(TXT.settings.numpad, { 键: n }) : n;
}
/** Esc, F1 to F12, Tab, the Windows key and anything without a name cannot be given to an action. */
export const usable = (code: string): boolean => keyName(code) !== '';
/** The label of slot `i`. */
export const slotLabel = (i: number): string => (own[slotAct(i)] ? keyName(mainKey(slotAct(i))) : W.D.skillbar.labels[i] ?? '');
export const actName = (a: KeyAct): string => { const i = slotNo(a); return i >= 0 ? fill(TXT.settings.slot, { 第几: i + 1 }) : TXT.settings.acts[a as FixedAct]; };

/**
 * Gives key `code` to action `a`. Null: it cannot be used. When it is another action's main key the two swap (that action is
 * returned in `swapped`); when it is only a spare of another, that one keeps its main key.
 */
export function rebind(a: KeyAct, code: string): { swapped: KeyAct | null } | null {
  if (!usable(code)) return null;
  const c = canon(code), old = mainKey(a), from = actOf(c); if (c === old) return { swapped: null };
  let swapped: KeyAct | null = null;
  if (from && from !== a) { if (mainKey(from) === c) { own[from] = old; swapped = from; } else own[from] = mainKey(from); }
  own[a] = c; tidy(); return { swapped };
}
/** An action back on its default main key is not a change any more, unless another one took its spare. */
function tidy(): void {
  for (const a of Object.keys(own) as KeyAct[]) {
    const d = defaults(a); if (own[a] !== d[0]) continue;
    if (d.slice(1).every((c) => { const b = actOf(c); return !b || b === a; })) delete own[a];
  }
}
export function resetKeys(): void { own = {}; }

const MOVES: FixedAct[] = ['up', 'left', 'down', 'right'];
/** The move keys `l` as words: 方向键, or the keys themselves once any of the four was changed. */
const moves = (l: FixedAct[]): string => (MOVES.some((a) => own[a]) ? ` ${l.map((a) => keyName(mainKey(a))).join(' ')} ` : TXT.settings.arrows);
/** `tpl` with its {动作} placeholders filled with the keys now ({移动}: all four, {左右}, {上下}: two). */
export function fillKeys(tpl: string): string {
  const v: Record<string, string> = { 移动: moves(MOVES), 左右: moves(['left', 'right']), 上下: moves(['up', 'down']) };
  for (const a of FIXED_ACTS) v[TXT.settings.acts[a]] = keyName(mainKey(a));
  return fill(tpl, v).trimStart();
}
