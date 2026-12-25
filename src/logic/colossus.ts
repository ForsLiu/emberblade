// 总装巨像 (BACKLOG 219, SPEC M8 三个觉醒的数, docs/CLASS.md): 总动员's 解放. The machines out fly up and put themselves together: a colossus behind the
// hero's back, for `time` s. One punch as it stands; then one for each move of the hero's (a skill, the third 普攻), `every` s apart at
// most (one that comes sooner waits), on the nearest enemy up to `reach` px in front, a 重击, the harder the more machines went into it.
// They are still out (发条军团 counts them) but do nothing of their own, and cannot be called; set down meanwhile, one works as ever. A 发条兵
// under way goes on. At the end each is back where it stood, its spring full. The state going out does not break it up sooner.
// Its blows are the 解放's (the stats' row). Numbers: data/skills.json `unleash.colossus`.
import { game, W, sfx } from './state';
import { ROOM } from './consts';
import { clamp } from './util';
import { dust, shake } from './fx';
import { mergedFrom } from './numMerge';
import { blast } from './blast';
import { isSkillKey, skillSpec } from './branch';
import { rangeK } from './pace';
import { foe, gap, machinesJoin, machinesPart, striking } from './machines';
import type { BlastSpec, SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

type Spec = NonNullable<NonNullable<SkillSpec['unleash']>['colossus']>;
/** `n`: how many went into it; `t`: s since they set off; `seen`: the hero's last move it has answered; `want`: a punch is owed; `next`: s to when it may; `fist`: one on its way down, `at` whom or where. */
export interface Colossus { C: Spec; k: SkillKey; cast: number; n: number; t: number; x: number; y: number; face: number; seen: number; want: boolean; /** the move that called the punch owed or on its way (its number) */ by: number; next: number; fist: { t: number; by: number; m: Mon | null; x: number; y: number } | null; /** the last blow: when, where */ hit: { at: number; x: number; y: number } | null }
const S = { now: null as Colossus | null, cast: -1, by: null as number | null };
export function resetColossus(): void { S.now = null; S.cast = W.hero?.cast ?? -1; }
export const colossusNow = (): Colossus | null => S.now;
/** How hard one of `n` machines strikes. */
export const punchMult = (C: Spec, n: number): number => C.mult + C.per * n;

/** Each step of a move of his (logic/hero.ts moveStep): the 解放 has begun: up they go. */
export function colossusMove(h: Hero): void {
  const k = h.mkey as SkillKey | null, U = k ? skillSpec(k)?.unleash : undefined, C = U?.colossus; if (!k || !C || h.move?.name !== U!.name || S.cast === h.cast) return;
  S.cast = h.cast; sfx('muster'); shake(3);
  S.now = { C, k, cast: h.cast, n: machinesJoin(), t: 0, x: clamp(h.x - h.face * C.behind, 20, ROOM.w - 20), y: h.y, face: h.face, seen: h.cast, want: true, by: h.cast, next: 0, fist: null, hit: null };
}
/** Each step, whatever the hero is at. */
export function colossusTick(h: Hero, dt: number): void {
  const q = S.now; if (!q) return; const C = q.C, up = q.t >= C.join; q.t += dt; q.next = Math.max(0, q.next - dt);
  if (h.dead || q.t >= C.join + C.time) { S.now = null; machinesPart(q); dust(q.x, q.y, 14); sfx('scrap'); return; }
  q.face = h.face; const s = Math.min(1, 9 * dt); q.x += (clamp(h.x - h.face * C.behind, 20, ROOM.w - 20) - q.x) * s; q.y += (h.y - q.y) * s;
  if (h.cast !== q.seen) { q.seen = h.cast; if (h.state === 'move' && h.mkey !== q.k && (h.mkey === 'atk3' || isSkillKey(h.mkey ?? ''))) { q.want = true; q.by = h.cast; } }
  if (!up) return; if (q.t - dt < C.join) { dust(q.x, q.y, 16); shake(6); sfx('suitLand'); }
  if (q.fist) { const f = q.fist; f.t += dt; if (f.m && foe(f.m) && W.ents.includes(f.m)) { f.x = f.m.x; f.y = f.m.y; } if (f.t >= C.wind - 1e-9) punch(q); return; }
  if (!q.want || q.next > 1e-9) return;
  q.want = false; q.next = C.every; const m = W.ents.filter((e) => foe(e) && (e.x - h.x) * h.face + e.w / 2 >= 0 && gap(h, e) <= C.reach * rangeK(q.k) && Math.abs(e.y - h.y) <= C.depth).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] ?? null;
  q.fist = { t: 0, by: q.by, m, x: m ? m.x : clamp(h.x + h.face * C.plain, 20, ROOM.w - 20), y: m ? m.y : h.y };
}
function punch(q: Colossus): void {
  const f = q.fist!, big = rangeK(q.k), L: BlastSpec = { ...q.C.blast, mult: punchMult(q.C, q.n) }; q.fist = null; q.hit = { at: game.atime, x: f.x, y: f.y };
  shake(7); sfx('fist'); dust(f.x, f.y, 14); W.parts.push({ t: 'ringfx', x: f.x, y: f.y, z: 0, r: 10, vr: (L.r * big - 10) / 0.2, life: 0.2, max: 0.2, col: '#ffb347' });
  S.by = f.by; try { striking(() => mergedFrom('colossus', () => blast(f, L, { big, src: q.k, cast: q.cast, own: false }))); } finally { S.by = null; }
}
/** While its fist lands: the number of the hero's move that called it (a boss that stops to talk goes by that, not by the 解放's), else null. */
export const punchBy = (): number | null => S.by;
/** A new room (logic/flow.ts): it is behind the hero there too; a fist on its way is owed again. */
export function colossusFollow(h: Hero): void {
  const q = S.now; if (q) Object.assign(q, { x: clamp(h.x - h.face * q.C.behind, 20, ROOM.w - 20), y: h.y, face: h.face, want: q.want || !!q.fist, fist: null, hit: null });
}
