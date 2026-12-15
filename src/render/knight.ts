// 亡骑召唤's 亡灵骑士 (BACKLOG 95, docs/ART.md 亡灵骑士): a see-through ghost-blue armored knight about 40 px tall whose
// lower body fades into mist, one spirit flame in its empty helm and a longsword broken halfway. It floats bobbing beside
// the hero; a strike drags a ghost-blue arc behind the broken blade. It takes no hits, so it never gets an outline.
// Colours: ghost blue and night-indigo shade only (no cold cyan, no star white-gold).
import { knightsAll, KNIGHT_COL } from '../logic/knight';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { g } from './gfx';

const SHADE = '#2a3566', DEEP = '#141a33';
/** Seconds a strike's arc stays. */
const SWING = 0.22;

function rect(x: number, y: number, w: number, h: number, col: string): void { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }

/** Every knight out: the hero's own and 统领降临's extra ones (BACKLOG 115), drawn alike. */
export function drawKnight(cam: number): void { for (const k of knightsAll()) drawOne(k, cam); }
function drawOne(k: ReturnType<typeof knightsAll>[number], cam: number): void {
  const t = game.atime, f = k.face, bob = Math.sin(t * 3) * 1.5;
  const x = Math.round(k.x - cam), foot = Math.round(k.y - 6 + bob); // it floats a little above the ground
  // coming in and the last second: fades
  const a = clamp(Math.min((k.life - k.left) / 0.3, k.left / 1), 0, 1);
  g.save(); g.translate(x, 0); g.scale(f, 1);
  // mist where its legs would be: a few soft puffs drifting
  for (let i = 0; i < 4; i++) {
    const px = -6 + i * 4 + Math.sin(t * 2 + i) * 2, py = foot - 2 - i * 2;
    g.globalAlpha = a * (0.18 + i * 0.06); g.fillStyle = KNIGHT_COL; g.beginPath(); g.ellipse(px, py, 6 - i, 3, 0, 0, Math.PI * 2); g.fill();
  }
  const top = foot - 40;
  g.globalAlpha = a * 0.6;
  // body: a breastplate over a dark shade, pauldrons, a tasset fading into the mist
  rect(-7, top + 12, 14, 14, SHADE);
  rect(-6, top + 12, 12, 12, KNIGHT_COL);
  rect(-9, top + 11, 4, 4, KNIGHT_COL); rect(5, top + 11, 4, 4, KNIGHT_COL);
  g.globalAlpha = a * 0.35; rect(-5, top + 26, 10, 5, KNIGHT_COL);
  g.globalAlpha = a * 0.6;
  // helm: closed, a dark slit, empty inside but for one spirit flame
  rect(-5, top + 2, 10, 10, KNIGHT_COL); rect(-4, top + 6, 8, 2, DEEP);
  const fl = Math.sin(t * 12) > 0 ? 1 : 0;
  g.globalAlpha = a; rect(-1, top + 5 - fl, 3, 3, '#ffffff'); rect(0, top + 4 - fl, 1, 1, KNIGHT_COL);
  // the arm and the broken longsword: held forward, raised during a strike
  const sw = k.swing < SWING ? k.swing / SWING : 1, up = sw < 1 ? -10 + sw * 18 : 0;
  g.globalAlpha = a * 0.7; rect(5, top + 16, 6, 3, KNIGHT_COL);
  g.save(); g.translate(11, top + 17); g.rotate((up * Math.PI) / 60);
  rect(0, -1, 4, 3, SHADE); rect(3, -3, 1, 7, KNIGHT_COL); // grip and cross-guard
  rect(4, -1, 10, 2, KNIGHT_COL); rect(14, -1, 2, 1, KNIGHT_COL); // the blade, snapped off with a jagged end
  g.restore();
  // a strike drags a ghost-blue arc behind the blade
  if (sw < 1) {
    g.globalAlpha = a * (1 - sw) * 0.8; g.strokeStyle = KNIGHT_COL; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.arc(8, top + 18, 18, -1.1, -1.1 + sw * 2.2); g.stroke();
  }
  g.restore(); g.globalAlpha = 1;
}
