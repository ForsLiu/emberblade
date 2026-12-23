// Game data: every number the editor ("修改数据") and the tuning panel can change.
// The defaults live in data/*.json (bundled at build time); their shape is checked by ./schema.
import hero from '../../data/hero.json';
import moves from '../../data/moves.json';
import skills from '../../data/skills.json';
import monsters from '../../data/monsters.json';
import drops from '../../data/drops.json';
import equipment from '../../data/equipment.json';
import enhance from '../../data/enhance.json';
import dungeons from '../../data/dungeons.json';
import bosses from '../../data/bosses.json';
import absorb from '../../data/absorb.json';
import props from '../../data/props.json';
import town from '../../data/town.json';
import sfx from '../../data/sfx.json';
import music from '../../data/music.json';
import dojo from '../../data/dojo.json';
import branches from '../../data/branches.json';
import status from '../../data/status.json';
import growth from '../../data/growth.json';
import skillbar from '../../data/skillbar.json';
import keys from '../../data/keys.json';
import pad from '../../data/pad.json';
import circles from '../../data/circles.json';
import view from '../../data/view.json';
import difficulty from '../../data/difficulty.json';
import sets from '../../data/sets.json';
import epics from '../../data/epics.json';
import well from '../../data/well.json';
import type { GameData } from './schema';

export * from './schema';

/**
 * The bundled default data, unchecked: main.ts validates it with `dataIssues` at startup and shows the
 * problems instead of starting the game when it is broken. Never mutate it; clone first.
 */
export const DEFAULT_DATA = { hero, moves, skills, monsters, bosses, drops, equipment, enhance, dungeons, absorb, props, town, sfx, music, dojo, branches, status, growth, skillbar, keys, pad, circles, view, difficulty, sets, epics, well } as unknown as GameData;

/** A deep copy of plain data; a key that is undefined is left out, as JSON would, but a NaN stays one (by hand, not through a string: the tests copy the whole of data/ over a thousand times, BACKLOG 187). */
export function clone<T>(o: T): T {
  if (Array.isArray(o)) return o.map(clone) as T;
  if (o === null || typeof o !== 'object') return o;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) { const v = (o as Record<string, unknown>)[k]; if (v !== undefined) out[k] = clone(v); }
  return out as T;
}

/** Deep-merges plain object `o` into `b` (in place); arrays and other values replace. */
export function merge(b: unknown, o: unknown): unknown {
  if (o === undefined) return b;
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
  const t = (!b || typeof b !== 'object' || Array.isArray(b) ? {} : b) as Record<string, unknown>;
  const src = o as Record<string, unknown>;
  for (const k in src) t[k] = merge(t[k], src[k]);
  return t;
}
