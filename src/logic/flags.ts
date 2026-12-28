// Story flags in the save (BACKLOG 25, docs/STORY.md 旗标一览): who has been lit or freed, the cage, the seat, the
// invitation, and the one-time lines already played.
import { newSave, save, W, type Flags } from './state';
import { bossCleared } from './chapter';
import { PEOPLE } from './story';

/** M1 saves have no flags: the people lit by clearing the first n dungeons (SPEC M2 剧情事件). */
const LEGACY_RESCUED: string[][] = [['hock'], ['bruno'], ['tilly', 'harold']];

export const newFlags = (): Flags => newSave().flags;

/** Flags rebuilt from whatever the save holds: unknown people and bad values dropped; an M1 save gets `rescued` from `cleared`. */
export function fixFlags(): void {
  const raw = (save as { flags?: unknown }).flags, f = newFlags();
  if (raw && typeof raw === 'object') {
    const o = raw as Partial<Record<keyof Flags, unknown>>;
    if (o.rescued && typeof o.rescued === 'object') for (const [k, v] of Object.entries(o.rescued)) if (v === true && PEOPLE[k]) f.rescued[k] = true;
    f.cage_broken = o.cage_broken === true; f.sat_down = o.sat_down === true;
    f.invitation = o.invitation === 'cut' || o.invitation === 'kept' ? o.invitation : null;
    f.reynard_waited = typeof o.reynard_waited === 'boolean' ? o.reynard_waited : null;
    f.augustine_heard = typeof o.augustine_heard === 'number' && Number.isFinite(o.augustine_heard) ? Math.min(3, Math.max(0, Math.floor(o.augustine_heard))) : 0; // 0 to 3 (three questions)
    f.awakened = o.awakened === true;
    if (Array.isArray(o.shards)) f.shards = [...new Set(o.shards.filter((k): k is string => typeof k === 'string' && Object.hasOwn(W.D.bosses, k)))];
    if (typeof o.breaks === 'number' && Number.isFinite(o.breaks)) f.breaks = Math.max(0, Math.floor(o.breaks));
    if (typeof o.visits === 'number' && Number.isFinite(o.visits) && o.visits >= 0) f.visits = Math.floor(o.visits);
    if (Array.isArray(o.seen)) f.seen = [...new Set(o.seen.filter((k): k is string => typeof k === 'string'))];
  } else for (const ids of LEGACY_RESCUED.slice(0, save.cleared)) for (const id of ids) f.rescued[id] = true;
  // BACKLOG 231: he fell with her still bound (before his fall let her go): free all the same, so the story goes on
  for (const [id, B] of Object.entries(W.D.bosses)) if (B.freeOnFall && bossCleared(id, save)) for (const who of B.captives ?? []) f.rescued[who] = true;
  save.flags = f;
}

/** Sets flags (tests and screenshots): `rescued` entries merge, everything else replaces; then the result is cleaned. */
export function setFlags(p: Partial<Flags>): Flags {
  const { rescued, ...rest } = p;
  Object.assign(save.flags, rest);
  if (rescued) Object.assign(save.flags.rescued, rescued);
  fixFlags();
  return JSON.parse(JSON.stringify(save.flags)) as Flags;
}
