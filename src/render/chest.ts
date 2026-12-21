// 探底's 旧矿灯 (BACKLOG 156, docs/ART.md 物件·旧矿灯): a lamp post a head taller than the 井灯 with two miner's lanterns on
// its crossbar (灯火橙, lit), and at its foot an iron-bound wooden chest (木褐, dark-gold corners, a padlock) with a film
// of dust on the lid. Each knock shakes it and the padlock jumps; the third drops the lock, the lid springs open and the
// chest stays open (a little warm light inside fading). The line 敲三下。 floats over it while the hero is near.
import { game, W } from '../logic/state';
import { TXT } from '../logic/text';
import { ROOM } from '../logic/consts';
import { chestNow } from '../logic/abyss';
import { g, px, ell } from './gfx';
import { view } from './screen';
import { T } from './hud';
import type { Mon } from '../logic/types';

/** The old lamp's post, px from the floor where the chest stands. */
const POST = 84;
const IRON = '#2a2630', IRON_L = '#4a4452', LAMP = '#e8902a', LAMP_L = '#ffc46b', WOOD = '#6a4a2e', WOOD_D = '#3e2a1a', WOOD_L = '#8a6a44', GOLD = '#b08d57', DUST = '#8d8f99';

/** One caged miner's lantern hanging from the crossbar at (x, y). */
function lantern(x: number, y: number): void {
  px(x, y, 1, 4, IRON); px(x - 3, y + 4, 7, 8, IRON); px(x - 2, y + 5, 5, 6, LAMP); px(x - 1, y + 6, 3, 3, LAMP_L); px(x - 2, y + 8, 5, 1, IRON);
  g.globalAlpha = 0.22 + 0.04 * Math.sin(game.atime * 5 + x); ell(x, y + 8, 11, 10, LAMP); g.globalAlpha = 1;
}

/** The old lamp and its chest at screen (sx, sy) (the chest's foot). */
export function drawChest(e: Mon, sx: number, sy: number): void {
  const p = e.prop!, w = e.w, h = e.h, open = e.state === 'open';
  // the post: left of the chest, a crossbar with two lanterns
  const lx = sx - w / 2 - 8;
  const top = sy - POST; // a head taller than the 井灯 (whose post stands on the back wall's foot)
  px(lx - 3, sy - 2, 8, 2, IRON); px(lx - 1, top, 3, POST, IRON); px(lx, top, 1, POST, IRON_L);
  px(lx - 12, top, 26, 3, IRON); lantern(lx - 9, top + 3); lantern(lx + 10, top + 3);
  // the chest: shaking a little right after a knock
  const shake = !open && p.t < 0.15 && p.hits > 0 ? Math.round(Math.sin(p.t * 90) * 1.5) : 0, x = Math.round(sx - w / 2) + shake, y = sy - h;
  g.globalAlpha = 0.35; ell(sx, sy, w / 2 + 3, 3, '#000'); g.globalAlpha = 1;
  if (open) {
    // the lid thrown back (a board standing behind), the inside dark with warm light fading out
    px(x, y - 10, w, 10, WOOD_D); px(x + 1, y - 9, w - 2, 8, WOOD); px(x, y - 10, 3, 10, GOLD); px(x + w - 3, y - 10, 3, 10, GOLD);
    px(x, y, w, h, WOOD); px(x + 2, y + 1, w - 4, 4, '#140e18');
    const k = Math.max(0, 1 - e.st / 1.2); if (k > 0) { g.globalAlpha = 0.6 * k; ell(sx, y + 2, w / 2, 5, LAMP_L); g.globalAlpha = 1; }
  } else {
    // the closed lid: a rounded top, dust on it
    px(x, y - 4, w, 5, WOOD); px(x + 1, y - 5, w - 2, 1, WOOD_L); px(x + 2, y - 6, w - 4, 2, DUST); px(x + 4, y - 7, w - 10, 1, '#b4b6c0'); px(x, y, w, h, WOOD);
  }
  px(x, y + 1, w, 1, WOOD_D); px(x, y + h - 3, w, 2, IRON_L); px(x, y + h * 0.45, w, 2, IRON_L); // the iron bands
  px(x, y - (open ? 0 : 4), 3, 3, GOLD); px(x + w - 3, y - (open ? 0 : 4), 3, 3, GOLD); px(x, y + h - 3, 3, 3, GOLD); px(x + w - 3, y + h - 3, 3, 3, GOLD); // corners
  if (!open) { // the padlock, jumping on each knock
    const hop = p.t < 0.12 && p.hits > 0 ? -2 : 0, cx = Math.round(sx) + shake;
    px(cx - 2, y - 2 + hop, 4, 1, IRON_L); px(cx - 2, y - 2 + hop, 1, 3, IRON_L); px(cx + 1, y - 2 + hop, 1, 3, IRON_L);
    px(cx - 3, y + 1 + hop, 6, 5, GOLD); px(cx - 1, y + 3 + hop, 2, 2, WOOD_D);
  } else { px(Math.round(sx) + 6, sy - 3, 6, 3, GOLD); px(Math.round(sx) + 7, sy - 5, 4, 2, IRON_L); } // the lock on the floor
}

/** Screen layer: 敲三下。 over the chest while it waits and the hero is near. */
export function drawChestLine(cam: number): void {
  const e = chestNow(), hero = W.hero;
  if (!e || e.state !== 'idle' || !hero || Math.abs(hero.x - e.x) >= W.D.well.gear.near) return;
  const size = Math.max(7, 9 / view.css);
  T(TXT.well.chest, Math.round(e.x - cam) - view.x0, view.top + ROOM.top - 46, size, '#efe6d8', 'center', 700);
}
