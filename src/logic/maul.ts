// 重锤 (BACKLOG 318, docs/CLASS.md 骑士): up, and down on the shield's rim with both hands; where he lands everybody round him is thrown up, with what was on the shield in the blow (还礼); a
// moment later the floor splits open before him, as far as the wall, and whoever small stands on it goes down. Numbers: data/skills.json `maul`.
import { game, sfx, W } from './state';
import { DOOR_STOP, ROOM } from './consts';
import { dust, shake } from './fx';
import { hitTarget, meleeHits } from './combat';
import { blast } from './blast';
import { giftGone, gifted } from './gift';
import { bigBox } from './pace'; import { altarSlam } from './altar';
import { thunderBlast } from './thunderFlaw';
import { slamLanded } from './setMoves'; import { crackOpens } from './shieldSets'; // 巡夜者 5 件 (BACKLOG 327)
import type { Box, MoveSpec, SkillSpec } from './data';
import type { Hero } from './types';

const GOLD = '#ffd36b', ASH = '#8d8796';
/** The cast that has landed, and when on its own clock; whether the floor has split. */
const M = { cast: -1, at: 0, split: false };
export function resetMaul(): void { M.cast = -1; }

/** A crack from `near` to `far` px before him goes no farther than the wall or the shut door. */
export function crackEnd(h: Hero, far: number): number { const to = h.face > 0 ? (game.doorOpen ? ROOM.w : DOOR_STOP) - h.x : h.x; return Math.max(0, Math.min(far, to)); }

/** Each step of a move with `maul`, `t` s in. */
export function maulStep(h: Hero, d: MoveSpec, t: number): void {
  const K = (d as SkillSpec).maul; if (!K || !h.mkey) return; const big = (d as { big?: number }).big ?? 1;
  if (!h.slammed) {
    if (t <= 0.12 || h.z > 0) return; h.slammed = true; Object.assign(M, { cast: h.cast, at: t, split: false }); const B = gifted(K.blast as never) as typeof K.blast & { gave?: number };
    blast(h, B, { big, src: h.mkey, cast: h.cast, by: (m, s, x) => hitTarget(h, m, { ...s, ...(B.gave ? { gave: B.gave } : {}), ...(B.punish ? { punish: true } : {}) }, x, h.mkey!, h.cast) }); giftGone(h); altarSlam(h); /* 行走圣坛 (BACKLOG 335) */
    crackOpens(h); slamLanded(h.mkey); shake(5); sfx('maulDown'); dust(h.x, h.y, 12); W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 8, vr: (K.blast.r * big) / 0.2, life: 0.26, max: 0.26, col: ASH }, { t: 'ringfx', x: h.x, y: h.y, z: 0, r: 4, vr: (K.blast.r * big) / 0.24, life: 0.3, max: 0.3, col: GOLD }); return;
  }
  if (M.cast !== h.cast || M.split || t < M.at + K.crack.after - 1e-9) return; M.split = true;
  const { after: _a, from, to, deep, top, show, ...hit } = K.crack, b = bigBox([from, to, deep, 0, top], big), end = crackEnd(h, b[1]);
  if (end > b[0]) { const box: Box = [b[0], end, b[2], b[3], b[4]]; meleeHits(h, { ...hit, box }, false); sfx('crackRun'); W.parts.push({ t: 'crack', x: h.x + h.face * from, y: h.y, z: 0, face: h.face, len: end - from, life: show, max: show, col: GOLD }); }
  const r = K.blast.r * big; thunderBlast(h.mkey, h.x, h.y, r, r * K.blast.yScale); // 滚雷 (BACKLOG 328): where he came down; after the crack, so its mark is for the next blow
}
