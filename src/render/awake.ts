// 觉醒 on the HUD (BACKLOG 113, docs/ART.md 主角身上的增益, 技能栏): the leftmost icon of the hero's buff row, a size
// bigger (9×9), with the whole seconds left after it — 血星 a small blood-red star, 统领降临 a ghost blue-white helmet with
// a plume, 剑域 a ring of small white-gold swords, 天降重装 an iron frame with four arms, 总动员 a key in a cog, 双弹舱 two 弹巢, 元素轮转 a ring of three colours, 共鸣核心 three threads from a grain of light, 时空回廊 a gate within a gate, 影缚 two of him back to back, 毒巢 a vial broken open, 围猎 antlers out of a 捕兽夹, 行走圣坛 a blaze on an altar, 宣判 a blunt sword before two chains, 人龙一体 the mark in a blaze under two horns; while the 解放 is still to come, dots of the branch colour blink round
// it. The skill bar cell of the 觉醒技 takes the branch colour for its frame in the state and dims once released.
import { game, W } from '../logic/state';
import { awakeNow } from '../logic/awake';
import { skillSpec } from '../logic/branch';
import { ammoCol, kindsNow } from '../logic/ammo';
import type { BranchId } from '../logic/data';
import { cycleIcon } from './orbs';
import { netIcon } from './net';
import { corridorIcon } from './corridor';
import { twinIcon } from './twinShade';
import { nestIcon } from './nest';
import { chaseIcon } from './chase';
import { altarIcon } from './altar'; import { sentenceIcon } from './sentence'; import { bodyIcon } from './oneBody';
import { MARK_COL } from './elementOutfit';
import { MARKS } from '../logic/reaction';
import { cx, S } from './screen';

const INK = '#141a33';

/** The branch colour of 觉醒技 `k` (data/branches.json `col`). */
export const awakeCol = (k: string): string => W.D.branches[skillSpec(k)?.school as BranchId]?.col ?? '#fff6d8';

/** The icon centred at (`x0`, `y0`); returns the whole seconds left, or null when no state is on. */
export function drawAwakeHud(x0: number, y0: number): number | null {
  const a = awakeNow(); if (!a) return null;
  const x = x0 * S, y = y0 * S, u = S, col = awakeCol(a.key), school = skillSpec(a.key)?.school;
  cx.lineWidth = Math.max(1, u * 0.6); cx.strokeStyle = INK; cx.fillStyle = col;
  if (school === 'blood') {
    cx.beginPath();
    for (let i = 0; i < 10; i++) { const r = (i % 2 ? 1.9 : 4.4) * u, t = -Math.PI / 2 + (i * Math.PI) / 5; cx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); }
    cx.closePath(); cx.fill(); cx.stroke();
  } else if (school === 'rune') {
    // the helmet: dome, cheek guards, the eye slit, the plume
    cx.beginPath(); cx.arc(x, y + 0.5 * u, 3.6 * u, Math.PI, 0); cx.lineTo(x + 3.6 * u, y + 3.8 * u); cx.lineTo(x + 1.2 * u, y + 3.8 * u); cx.lineTo(x + 1.2 * u, y + 1.6 * u);
    cx.lineTo(x - 1.2 * u, y + 1.6 * u); cx.lineTo(x - 1.2 * u, y + 3.8 * u); cx.lineTo(x - 3.6 * u, y + 3.8 * u); cx.closePath(); cx.fill(); cx.stroke();
    cx.fillStyle = INK; cx.fillRect(x - 2.6 * u, y + 0.2 * u, 5.2 * u, 0.9 * u);
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - 0.6 * u, y - 3 * u); cx.quadraticCurveTo(x + 2 * u, y - 5.5 * u, x + 4.4 * u, y - 4 * u); cx.lineTo(x + 0.6 * u, y - 2.8 * u); cx.fill();
  } else if (school === 'cannon') {
    // the frame (BACKLOG 217): a chest of iron, two arms up and two down, a barrel at the end of each
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { cx.beginPath(); cx.moveTo(x + sx * 1.4 * u, y + sy * u); cx.lineTo(x + sx * 4.2 * u, y + sy * 3.4 * u); cx.strokeStyle = INK; cx.lineWidth = 2.6 * u; cx.stroke(); cx.strokeStyle = col; cx.lineWidth = 1.4 * u; cx.stroke(); }
    cx.fillStyle = INK; cx.fillRect(x - 2.6 * u, y - 3 * u, 5.2 * u, 6 * u); cx.fillStyle = col; cx.fillRect(x - 1.9 * u, y - 2.3 * u, 3.8 * u, 4.6 * u); cx.fillStyle = INK; cx.fillRect(x - 0.6 * u, y - 0.6 * u, 1.2 * u, 1.2 * u);
  } else if (school === 'clock') {
    // a wind-up key standing up in a cog (BACKLOG 219)
    cx.strokeStyle = INK; cx.lineWidth = 3 * u; cx.beginPath(); cx.arc(x, y, 3.4 * u, 0, Math.PI * 2); cx.stroke();
    for (let i = 0; i < 8; i++) { const t = (i * Math.PI) / 4; cx.fillStyle = INK; cx.fillRect(x + Math.cos(t) * 4.4 * u - u, y + Math.sin(t) * 4.4 * u - u, 2 * u, 2 * u); cx.fillStyle = col; cx.fillRect(x + Math.cos(t) * 4.2 * u - 0.6 * u, y + Math.sin(t) * 4.2 * u - 0.6 * u, 1.2 * u, 1.2 * u); }
    cx.strokeStyle = col; cx.lineWidth = 1.5 * u; cx.beginPath(); cx.arc(x, y, 3.4 * u, 0, Math.PI * 2); cx.stroke();
    cx.fillStyle = col; cx.fillRect(x - 2 * u, y - 2.2 * u, 4 * u, 2 * u); cx.fillRect(x - 0.5 * u, y - 0.4 * u, u, 2.8 * u); cx.fillStyle = INK; cx.fillRect(x - 1.2 * u, y - 1.6 * u, 0.8 * u, 0.8 * u); cx.fillRect(x + 0.4 * u, y - 1.6 * u, 0.8 * u, 0.8 * u);
  } else if (school === 'pistol') {
    // two 弹巢 side by side, the holes in each in the colour of what is in it (BACKLOG 220)
    kindsNow().forEach((id, i) => { const u0 = x + (i ? 2.7 : -2.7) * u; cx.fillStyle = INK; cx.beginPath(); cx.arc(u0, y, 3.5 * u, 0, Math.PI * 2); cx.fill(); cx.fillStyle = col; cx.beginPath(); cx.arc(u0, y, 2.7 * u, 0, Math.PI * 2); cx.fill(); cx.fillStyle = INK; cx.fillRect(u0 - 1.7 * u, y - 1.7 * u, 3.4 * u, 3.4 * u); cx.fillStyle = ammoCol(id)!; for (const [a, b] of [[-1.3, -1.3], [0.2, -1.3], [-1.3, 0.2], [0.2, 0.2]]) cx.fillRect(u0 + a * u, y + b * u, 1.1 * u, 1.1 * u); });
  } else if (school === 'element') cycleIcon(x, y, u); // (BACKLOG 262)
  else if (school === 'summon') netIcon(x, y, u); // (BACKLOG 263)
  else if (school === 'chrono') corridorIcon(x, y, u); // (BACKLOG 265)
  else if (school === 'raven') twinIcon(x, y, u); // (BACKLOG 297)
  else if (school === 'venom') nestIcon(x, y, u); // (BACKLOG 298)
  else if (school === 'hunter') chaseIcon(x, y, u); // (BACKLOG 299)
  else if (school === 'paladin') altarIcon(x, y, u); // (BACKLOG 335)
  else if (school === 'judge') sentenceIcon(x, y, u); // (BACKLOG 336)
  else if (school === 'dragon') bodyIcon(x, y, u); // (BACKLOG 337)
  else {
    // eight small swords pointing out round a ring
    for (let i = 0; i < 8; i++) {
      const t = (i * Math.PI) / 4, c = Math.cos(t), s = Math.sin(t);
      cx.beginPath(); cx.moveTo(x + c * 1.6 * u, y + s * 1.6 * u); cx.lineTo(x + c * 4.4 * u, y + s * 4.4 * u); cx.strokeStyle = INK; cx.lineWidth = 2 * u; cx.stroke();
      cx.strokeStyle = col; cx.lineWidth = u; cx.stroke();
    }
  }
  // the 解放 still to come: dots of the branch colour blink round it
  if (!a.released && Math.floor(game.atime * 4) % 2 === 0) {
    cx.fillStyle = col;
    for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3 + game.atime; if (school === 'element') cx.fillStyle = MARK_COL[MARKS[i % 3]]; cx.fillRect(x + Math.cos(t) * 6 * u - 0.5 * u, y + Math.sin(t) * 6 * u - 0.5 * u, u, u); }
  }
  return Math.ceil(a.left);
}

/**
 * The skill bar cell of 觉醒技 `k` in its state (null: none, the usual cell): the frame colour, whether it is dimmed
 * (released), and the state's whole seconds left, written where the cooldown goes (docs/STORY.md 觉醒技: 照常写觉醒剩下的秒数).
 */
export function awakeCell(k: string): { col: string; dim: boolean; left: string } | null {
  const a = awakeNow(); if (!a || a.key !== k) return null;
  return { col: awakeCol(k), dim: a.released, left: String(Math.max(0, Math.ceil(a.left))) };
}
