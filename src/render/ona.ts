// 奥娜 in the 镜湖 (docs/ART.md 奥娜在镜湖, about 34; BACKLOG 113, redrawn for M6, BACKLOG 178): an old stargazer standing with
// both hands on the cane made from a telescope, facing the hero, a cloth tied over her eyes. A blow lands on the cane and its
// lens flashes; winding up (state 'wind') she lifts the cane, the lens brighter and brighter. The light in it is the hero's
// own, so it is star white-gold.
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { lakeData } from '../logic/lake';
import type { Mon } from '../logic/types';
import { g, px, tinted } from './gfx';
import { bitmap, figure, limb, type Ramp } from './figure';
import { bootAt, hull, poly, RISE, tatters } from './bossFigure';

/** The lens at rest is old ivory glass (never the cold cyan of the long night). */
const STAR = '#fff6d8', LENS = '#d8c49a';
/** White hair, a grey cloth over her eyes, a deep indigo shawl over a stone grey robe, the brass telescope cane (docs/ART.md). */
const HAIR: Ramp = ['#ece8de', '#bdb7b4', '#86818c'], CLOTH: Ramp = ['#7c7688', '#5a5466', '#3c3846'], SHAWL: Ramp = ['#56588a', '#3a3a5e', '#25253f'], ROBE: Ramp = ['#77727f', '#55525e', '#383542'], SKIN: Ramp = ['#dcb498', '#b48a72', '#7c5a4c'], BRASS: Ramp = ['#d0aa58', '#a07a34', '#624a20'];

/** A small bowed head: the cloth across the eyes, knotted behind, its ends hanging; the white hair in a loose knot. */
const HEAD: readonly string[] = [
  '...hhhhh.....', '..hhiihhhh...', 'hhhihhihhhh..', 'hiihihhihhh..', 'hijhhihSSSh..', '.jhiaaaaaaaa.', 'ahhibbbbbbbb.', 'babbcssSSSSs.', '.bchissSSSSS.', '.b.hiscSccS..', '.b..icsSSSs..', '......ccs....',
];
/** 奥娜 at (x, y), her feet there, turned to `e.face`. */
export function drawOna(e: Mon, x: number, y: number): void {
  const wind = e.state === 'wind' ? clamp(e.st / lakeData().light.wind, 0, 1) : 0, hit = clamp(1 - (e.prop?.t ?? 9) / 0.25, 0, 1);
  const f = Math.floor(game.atime * 1.6) % 4, up = wind > 0 ? 0 : RISE[f], sway = Math.sin(game.atime * 1.5) * 0.8, back = hit > 0 ? -1 : 0, u = Math.min(1, wind * 1.5);
  // the cane: planted ahead of her, lifted and tipped at the hero while winding up; the lens at its head
  const lift = Math.round(u * 13), cx0 = 11 + back, tip = Math.round(cx0 + u * 6), top = -29 - lift, foot = -Math.round(u * 13), glow = Math.max(wind, hit);
  g.save(); g.translate(x, y); g.scale(e.face, 1);
  figure(e, (pix) => {
    const by = -up;
    bootAt(-3, 0, 5, ROBE); bootAt(3, 0, 5, ROBE);
    hull([[-20, -5, 5], [-12, -6, 6], [-4 - by, -8 - sway, 8]], ROBE, back, by, 1, 0.35); tatters(back - 8 - sway, back + 8, -4, [1, 2, 1, 2, 1], 0, ROBE); for (const u2 of [-3, 2]) px(back + u2, by - 13, 1, 9, ROBE[2]);
    // the shawl over her bent shoulders, a fringe along its hem
    hull([[-25, -5, 4], [-22, -7, 6], [-17, -8, 7], [-13, -8, 5]], SHAWL, back, by, 2, 0.3); for (let i = 0; i < 6; i++) px(back - 8 + i * 2.4, by - 13, 1, 2 + (i & 1), SHAWL[i & 1 ? 1 : 2]); poly([[back - 7, by - 16], [back - 10 - sway, by - 7], [back - 5, by - 11]], SHAWL[2]);
    pix.cloth = false; bitmap(back - 5, by - 35, HEAD, { h: HAIR[0], i: HAIR[1], j: HAIR[2], a: CLOTH[0], b: CLOTH[1], c: CLOTH[2], S: SKIN[0], s: SKIN[1] });
    // three brass tubes one in another, narrower to the foot, the wide lens hood on top
    const at = (k: number): [number, number] => [tip + (cx0 - tip) * k, top + (foot - 1 - top) * k];
    limb(...at(0.62), ...at(1), 1, 1, [BRASS[2], BRASS[2], BRASS[2]]); limb(...at(0.3), ...at(0.62), 2, 2, BRASS); limb(...at(0), ...at(0.3), 3, 3, BRASS); px(at(0.3)[0] - 2, at(0.3)[1], 4, 1, BRASS[0]); px(at(0.62)[0] - 1, at(0.62)[1], 3, 1, BRASS[0]);
    px(tip - 3, top - 2, 6, 5, BRASS[1]); px(tip - 3, top - 2, 6, 1, BRASS[0]); px(tip + 2, top - 1, 1, 4, BRASS[2]);
    pix.cloth = true;
    // both hands folded on it
    const [gx, gy] = at(0.42); limb(back + 3, by - 19, gx - 1, gy + 2, 4, 3, [SHAWL[1], SHAWL[2], SHAWL[2]]); limb(back - 4, by - 19, gx - 3, gy, 5, 4, SHAWL); pix.cloth = false; px(gx - 2, gy - 1, 4, 4, SKIN[1]); px(gx - 2, gy - 1, 4, 1, SKIN[0]); px(gx - 2, gy + 1, 4, 1, SKIN[2]);
  });
  if (!tinted()) {
    if (glow > 0) {
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(tip, top, 0, tip, top, 4 + glow * 10); rg.addColorStop(0, `rgba(255,246,216,${0.9 * glow})`); rg.addColorStop(1, 'rgba(255,246,216,0)');
      g.fillStyle = rg; g.fillRect(tip - 16, top - 16, 32, 32); g.globalCompositeOperation = 'source-over';
    }
    px(tip - 1, top - 1, 3, 3, glow > 0 ? STAR : LENS);
  }
  g.restore();
}
