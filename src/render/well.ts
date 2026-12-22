// 百星井's floor end (BACKLOG 148, drawn for real in BACKLOG 150, docs/ART.md 物件·井灯, 井口): the 井灯 on the left half of a
// floor's last room — a black iron post with a hooked arm, a caged miner's lantern (dark until lit; once lit, a pool of
// warm light and, while the hero stands in it, a ring of 灯火橙 filling over `dig.lamp` seconds), a rope from above with a
// small cage beside it — and the 井口 on the far right: a square black hole in a timber frame, a wooden winch and rope over
// it (an empty rope until the brass-rimmed iron cage comes down, which then sinks into the hole); their lines (docs/STORY.md
// 井里的 HUD 和提示), and the screen going dark while the cage sinks.
import { ROOM, VW, VH } from '../logic/consts';
import { game, W } from '../logic/state';
import { lastRoom } from '../logic/rooms';
import { downLine, lampFarLine, lampLine } from '../logic/well';
import { g, px, ell } from './gfx';
import { view } from './screen';
import { hudInfo, T, textWidth } from './hud';
import { overCard, type Box } from '../logic/hudDodge';
import { drawChestLine } from './chest';

const IRON = '#2a2630', IRON_L = '#4a4452', LAMP = '#e8902a', LAMP_L = '#ffc46b', WOOD = '#6a4a2e', WOOD_D = '#3e2a1a', BRASS = '#b08d57', ROPE = '#8a6a44';

/** World layer, where the door is in a dungeon: the lamp, the 井口 and its cage. */
export function drawWellGear(cam: number): void {
  const r = game.well; if (!r || !lastRoom()) return;
  const G = W.D.well.gear, y0 = ROOM.top - 1;
  // 井灯: an iron post with a hooked arm and a caged lantern; lit, a flattened pool of light on the floor
  const lx = Math.round(G.lampX - cam);
  if (lx > -60 && lx < VW + 60) {
    // a rope from above (to the 井口's winch) with a small cage, just left of the post
    px(lx - 9, 0, 1, y0 - 30, ROPE); px(lx - 13, y0 - 30, 9, 8, BRASS); px(lx - 12, y0 - 29, 7, 6, '#1a1422'); px(lx - 10, y0 - 29, 1, 6, IRON_L);
    px(lx - 3, y0 - 2, 8, 2, IRON); // the post's foot
    px(lx - 2, y0 - 44, 4, 44, IRON); px(lx - 1, y0 - 44, 1, 44, IRON_L); px(lx - 2, y0 - 46, 14, 3, IRON); px(lx + 10, y0 - 44, 2, 4, IRON);
    px(lx + 7, y0 - 40, 8, 9, IRON); px(lx + 8, y0 - 39, 6, 7, r.lit ? LAMP : '#3a3440');
    if (r.lit) { px(lx + 9, y0 - 38, 4, 4, LAMP_L); g.globalAlpha = 0.25; ell(lx + 11, y0 - 35, 14, 12, LAMP); g.globalAlpha = 1; }
    px(lx + 8, y0 - 36, 6, 1, IRON); px(lx + 10, y0 - 39, 1, 7, IRON); // the wire round the glass
  }
  // 井口: a dark square hole in a timber frame, a winch and a rope; the cage hangs at the mouth once down
  const sx = Math.round(G.shaftX - cam), hw = G.shaftW / 2, fy = (ROOM.top + ROOM.bot) / 2;
  if (sx > -80 && sx < VW + 80) {
    // the hole spans the walkable depth: walking right into it at any depth takes the cage (QUESTIONS Q153 9.)
    const hy = ROOM.top + 2, hh = ROOM.bot - ROOM.top + 4;
    px(sx - hw - 3, hy - 3, G.shaftW + 6, hh + 6, WOOD); px(sx - hw, hy, G.shaftW, hh, '#050308'); px(sx - hw, hy, G.shaftW, 2, '#1a1422');
    px(sx - hw - 3, y0 - 60, 4, 60, WOOD); px(sx + hw - 1, y0 - 60, 4, 60, WOOD); px(sx - hw - 3, y0 - 62, G.shaftW + 6, 4, WOOD);
    px(sx - hw - 3, y0 - 60, 2, 60, WOOD_D); px(sx + hw - 1, y0 - 60, 1, 60, WOOD_D);
    // the winch: a wooden drum on the frame, rope wound on it, a crank
    px(sx - 9, y0 - 70, 18, 8, WOOD); px(sx - 9, y0 - 70, 18, 1, '#8a6a44'); for (let i = 0; i < 4; i++) px(sx - 7 + i * 4, y0 - 69, 1, 6, ROPE);
    px(sx + 9, y0 - 67, 6, 2, IRON); px(sx + 13, y0 - 67, 2, 6, IRON);
    const sinkK = r.sink > 0 ? 1 - r.sink / G.sink : 0, cy = r.cage ? fy - 30 + sinkK * 40 : y0 - 50;
    px(sx - 1, y0 - 62, 2, Math.max(0, cy - (y0 - 62)), ROPE);
    if (r.cage) { // sinks into the hole: nothing of it below the hole's far edge
      g.save(); g.beginPath(); g.rect(sx - 20, 0, 40, sinkK > 0 ? fy + 4 : VH); g.clip();
      px(sx - 14, cy, 28, 26, BRASS); px(sx - 12, cy + 2, 24, 22, '#1a1422'); for (let i = 0; i < 4; i++) px(sx - 10 + i * 6, cy + 2, 2, 22, IRON_L);
      px(sx - 14, cy, 28, 2, '#d8b878'); g.restore();
    }
  }
}

/**
 * World layer, right after the rising 夜雾 (render/digFx.ts drawDigRise) and under everyone: the lit 井灯's pool of light
 * and the ring of its progress. The fog waits while the hero stands in it (BACKLOG 161b), so it stays 灯火橙, never greyed.
 */
export function drawLampPool(cam: number): void {
  const r = game.well; if (!r || !r.lit || !lastRoom() || r.engulf > 0 || r.end === 'fog') return;
  const G = W.D.well.gear, lx = Math.round(G.lampX - cam); if (lx <= -60 || lx >= VW + 60) return;
  // bright in the middle, gone at the rim (flattened to an ellipse)
  g.save(); g.translate(lx, G.lampY); g.scale(1, 0.5);
  const pool = g.createRadialGradient(0, 0, 2, 0, 0, G.lampR); pool.addColorStop(0, 'rgba(255,196,107,.55)'); pool.addColorStop(0.6, 'rgba(232,144,42,.25)'); pool.addColorStop(1, 'rgba(232,144,42,0)');
  g.fillStyle = pool; g.beginPath(); g.arc(0, 0, G.lampR, 0, Math.PI * 2); g.fill(); g.restore();
  if (r.stand > 0) { // the progress round the pool's rim (docs/ART.md: like 黄铜大厅's seat)
    const k = Math.min(1, r.stand / W.D.well.dig.lamp);
    g.strokeStyle = LAMP_L; g.lineWidth = 2; g.beginPath(); g.ellipse(lx, G.lampY, G.lampR, G.lampR / 2, 0, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
  }
}

/** Screen layer: the lines over the lamp and the 井口, and the dark while the cage sinks. */
/** Tests: the lamp's line drawn at the left edge in the last frame, '' for none (`__game.lampFar`). */
export const lampFarInfo = { text: '' };
/** Tests: the 井口's line in the last frame, logical px of the screen canvas (`__game.downLine`); null for none. */
export const downInfo = { box: null as Box | null };
export function drawWellLines(cam: number): void {
  lampFarInfo.text = ''; downInfo.box = null;
  const r = game.well; if (!r || !lastRoom() || game.mode !== 'play' || r.end || r.engulf > 0) return; // engulfed (捞星, BACKLOG 155): no lines over the show
  const G = W.D.well.gear, hero = W.hero, size = Math.max(7, 9 / view.css), y = view.top + ROOM.top - 58;
  if (r.lit && hero && Math.abs(hero.x - G.lampX) < G.near) T(lampLine(r), Math.round(G.lampX - cam) - view.x0, y, size, '#ffc46b', 'center', 700);
  // the lit lamp off the left of the view: its line at that edge, as the 井口's at the right (BACKLOG 160)
  if (r.lit && r.sink <= 0 && G.lampX - cam - view.x0 < 0) { lampFarInfo.text = lampFarLine(r); T(lampFarInfo.text, 8, y, size, '#ffc46b', 'left', 700); }
  // the 井口 off to the right still has its line on screen, at the right edge (the way to go)
  drawChestLine(cam); // 探底's 旧矿灯: 敲三下。 (BACKLOG 156)
  if (r.cage && r.sink <= 0) {
    const t = downLine(r), x1 = Math.min(Math.round(G.shaftX - cam) - view.x0 - 20, view.w - 8), w = textWidth(t, size, 700), box = { x: x1 - w, y: y + 12 - size * 0.6, w, h: size * 1.2 };
    box.y = overCard(box, hudInfo.card); downInfo.box = box; // up over 残光's card when it would be under it (BACKLOG 161b)
    T(t, x1, box.y + size * 0.6, size, '#efe6d8', 'right', 700);
  }
}

/** The dark of the cage sinking, over the world (before the crop). */
export function drawWellDark(): void {
  const r = game.well; if (!r || !(r.sink > 0)) return;
  const k = 1 - r.sink / W.D.well.gear.sink;
  g.fillStyle = `rgba(5,3,8,${Math.min(1, 0.4 + k).toFixed(3)})`; g.fillRect(0, 0, VW, VH);
}
