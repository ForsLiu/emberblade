// The stored roster's version (BACKLOG 189, SPEC M7 5.): `v` in ui/persist.ts ROSTER_KEY; one without it is version 0.
// Changing what is stored means one more step at the end of STEPS, and one more fixture in tests/fixtures/saves/. So does
// anything new a save can name (a piece, a skill, a branch, a class: SPEC M8 5.): an older game would quietly throw it away,
// only the number keeps it off. tests/fixtures/saves/ids.json holds what each version knows. Such a step is LIGHT. The
// fields filled in one by one as a character is put to use (logic/gear.ts fixSave) stay as they are. No storage here.

type Stored = Record<string, unknown>;

const isObj = (v: unknown): v is Stored => !!v && typeof v === 'object' && !Array.isArray(v);
/** The branches' basic skills, learned by level or star core before 拜师 (as they were at version 1: a step never changes). */
const BASIC: Record<string, readonly string[]> = { blood: ['cleave', 'drain'], rune: ['iceCircle', 'fireCircle'], saint: ['draw', 'slash'] };
/** `uses` without the other branches' basic skills: 你的影子 learns what was cast since 拜师, and an old save cannot tell when. None picked: nothing to change. */
function ownUses(s: Stored): Stored {
  if (typeof s.branch !== 'string' || !Object.hasOwn(BASIC, s.branch) || !isObj(s.uses)) return {};
  const out = Object.keys(BASIC).filter((b) => b !== s.branch).flatMap((b) => BASIC[b]);
  return { uses: Object.fromEntries(Object.entries(s.uses).filter(([k]) => !out.includes(k))) };
}

/** Chapter 1 had five dungeons at version 2 (a step never changes). */
const CH1 = 5;
/** M1's own ending, after 灰烬林, wrote `finished` too; since M2 it means 第一章结尾, which comes after all of chapter 1. Not there yet: not seen, or 镇门 and the letter would never come (BACKLOG 199). */
const ch1Unseen = (s: Stored): Stored => (s.finished === true && !(typeof s.cleared === 'number' && s.cleared >= CH1) ? { finished: false } : {});

/** STEPS[n] takes the contents of version n to n + 1 (`v` itself is written by `upgrade`). A step must not change what it is given. */
const STEPS: readonly ((r: Stored) => Stored)[] = [
  (r) => r, // 0 → 1: only the number, every character stays as it is
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...ownUses(s), time: null, timeEnd: null } : s)) }), // 1 → 2: casts from before 拜师 out, no play time known (BACKLOG 190)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...ch1Unseen(s) } : s)) }), // 2 → 3: M1's ending is not 第一章结尾
  (r) => r, // 3 → 4: only the number: the 枪手, the guns (BACKLOG 203)
];
export const SAVE_VERSION = STEPS.length;
/** Steps (by the version they start from) that write only the number and skills now learned: no copy of the text is kept for them, a dozen would fill the storage. 3 → 4 is not one: what v1.0.0 stored is kept. */
const LIGHT: ReadonlySet<number> = new Set<number>();
/** The text of a roster of version `from` is kept before it is upgraded: some step on the way is not a light one. */
export const keepsCopy = (from: number, to = SAVE_VERSION, light = LIGHT): boolean => { for (let v = from; v < to; v++) if (!light.has(v)) return true; return false; };

/** Contents of version `from`, step by step up to this game's version. */
export function upgrade(r: object, from: number, steps = STEPS): Stored {
  let out = r as Stored;
  for (let v = from; v < steps.length; v++) out = { ...steps[v](out), v: v + 1 };
  return out;
}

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
