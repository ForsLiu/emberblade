// The stored roster's version (BACKLOG 189, SPEC M7 5.): `v` in ui/persist.ts ROSTER_KEY; one without it is version 0.
// Changing what is stored means one more step at the end of STEPS, and one more fixture in tests/fixtures/saves/. The
// fields filled in one by one as a character is put to use (logic/gear.ts fixSave) stay as they are. No storage here.

type Stored = Record<string, unknown>;

/** STEPS[n] takes the contents of version n to n + 1 (`v` itself is written by `upgrade`). A step must not change what it is given. */
const STEPS: readonly ((r: Stored) => Stored)[] = [
  (r) => r, // 0 → 1: only the number, every character stays as it is
];
export const SAVE_VERSION = STEPS.length;

/** Contents of version `from`, step by step up to this game's version. */
export function upgrade(r: object, from: number, steps = STEPS): Stored {
  let out = r as Stored;
  for (let v = from; v < steps.length; v++) out = { ...steps[v](out), v: v + 1 };
  return out;
}

const isObj = (v: unknown): v is Stored => !!v && typeof v === 'object' && !Array.isArray(v);

/** What a stored text holds: nothing, a roster of version `from`, one from a newer game, or something that cannot be read. */
export type Opened = { is: 'none' | 'newer' | 'bad' } | { is: 'ok'; from: number; data: Stored };
export function openRoster(text: string | null): Opened {
  if (!text) return { is: 'none' };
  let r: unknown;
  try { r = JSON.parse(text); } catch { return { is: 'bad' }; }
  if (r === null) return { is: 'none' };
  if (!isObj(r)) return { is: 'bad' };
  const v = r.v ?? 0; // the version first: a newer game may well store something else than slots
  if (typeof v !== 'number' || v < 0 || !Number.isInteger(v)) return { is: 'bad' };
  if (v > SAVE_VERSION) return { is: 'newer' };
  return Array.isArray(r.slots) ? { is: 'ok', from: v, data: r } : { is: 'bad' };
}
