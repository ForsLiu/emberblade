// 终幕's part of the save (SPEC M6 3., BACKLOG 162): `over`, `endings` and `uses`. Only repaired here; the scenes that
// write them come with 你的影子 (BACKLOG 165) and the endings (166b, 167).
import { ENDING_IDS, save, type EndingId } from './state';
import { isSkillKey } from './branch';

/** Repairs a loaded save's 终幕 fields: an M5.5 save has none — not over, no casts counted, 《招牌》 seen when the hero took 鲍尔's seat. Needs `flags` repaired first. */
export function fixEnding(): void {
  const s = save as { over?: unknown; endings?: unknown; uses?: unknown };
  const seen = Array.isArray(s.endings) ? [...new Set(s.endings.filter((e): e is EndingId => (ENDING_IDS as readonly unknown[]).includes(e)))] : [];
  if (save.flags.sat_down && !seen.includes('sign')) seen.unshift('sign');
  const uses: Record<string, number> = {};
  if (s.uses && typeof s.uses === 'object') for (const [k, n] of Object.entries(s.uses)) if (isSkillKey(k) && typeof n === 'number' && Number.isFinite(n) && n >= 1) uses[k] = Math.floor(n);
  save.over = s.over === true; save.endings = seen; save.uses = uses;
}
