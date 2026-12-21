// 奥德里克国王 (docs/ART.md 落星镇的人, 物件·王座上的国王, BACKLOG 111): a frail old king, his crown askew (he never puts
// it straight), a long white beard, a wine-red robe with dark-gold trim worn at the cuffs. Out on the throne of the sealed
// chapel he is a grey statue (statue grey, thin cold cyan veins, a faint warm glow in the chest: still warm), slumped;
// three hits light him: the grey peels from the crown down, then he stands and walks out to the left. In 落星镇 he sits
// hunched on a bench under the beacon tower, a brown wool blanket on his knees. Also the throne itself (it stays, dusty,
// once he has gone). `x, y` is the foot; he faces right, mirrored for face −1.
import { propRoom } from '../logic/rooms';
import { DARK_GOLD } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { STATUE_GREY } from '../logic/props';
import type { Mon } from '../logic/types';
import { g, px, ell } from './gfx';

const LIT = { robe: '#6e1a2a', robeD: '#4a1020', trim: DARK_GOLD, skin: '#d9a27a', skinD: '#b07a58', beard: '#d8d6cc', crown: DARK_GOLD, crownD: '#7a6440', legs: '#3a2a30', shoe: '#241a14', blanket: '#6b4a2f', blanketD: '#4a321e' };
type Pal = typeof LIT;
/** The statue: everything statue grey, the darker parts darker (docs/ART.md 灰像灰). */
const GREY: Pal = { robe: STATUE_GREY, robeD: '#6c6e78', trim: '#a4a6b0', skin: STATUE_GREY, skinD: '#6c6e78', beard: '#a4a6b0', crown: '#a4a6b0', crownD: '#6c6e78', legs: '#6c6e78', shoe: '#5a5c66', blanket: STATUE_GREY, blanketD: '#6c6e78' };
const CYAN = '#5fd0e0';

/** The crown tipped to one side on a head at (hx, hy). */
function crown(c: Pal, hx: number, hy: number): void {
  g.save(); g.translate(hx + 1, hy - 5); g.rotate(0.35);
  px(-4, -1, 8, 2, c.crown); px(-4, -4, 2, 3, c.crown); px(-1, -5, 2, 4, c.crown); px(2, -4, 2, 3, c.crown); px(-4, 0, 8, 1, c.crownD);
  g.restore();
}
/** The head at (hx, hy): bald crown of the head under the crown, white hair at the back, a long white beard. */
function head(c: Pal, hx: number, hy: number): void {
  ell(hx, hy, 4, 4, c.skin); px(hx - 4, hy - 2, 2, 5, c.beard); px(hx + 2, hy - 1, 1, 1, '#2a1a14');
  px(hx - 1, hy + 2, 5, 7, c.beard); px(hx, hy + 9, 3, 2, c.beard);
  crown(c, hx, hy);
}

/** Seated, hunched, on a seat `seat` px up: thighs forward, shins down, hands on the knees; `blanket` over the knees (落星镇). */
function seated(c: Pal, x: number, y: number, seat: number, blanket: boolean): void {
  const sy = y - seat;
  // shins and shoes, thighs along the seat
  px(x + 5, sy, 4, seat - 2, c.legs); px(x + 5, y - 2, 6, 2, c.shoe);
  px(x - 5, sy - 5, 13, 6, c.robe); px(x - 5, sy, 13, 1, c.robeD);
  // the robe's back and the hunched shoulders, dark-gold trim down the front
  px(x - 6, sy - 20, 9, 16, c.robe); px(x - 4, sy - 24, 9, 6, c.robe); px(x + 2, sy - 18, 1, 13, c.trim);
  px(x - 6, sy - 6, 2, 6, c.robeD);
  // the arm resting on the knee, the worn cuff
  px(x + 1, sy - 18, 3, 11, c.robeD); px(x + 2, sy - 8, 5, 3, c.robeD); px(x + 6, sy - 8, 2, 3, c.trim); px(x + 8, sy - 8, 2, 2, c.skin);
  if (blanket) { px(x - 2, sy - 6, 12, 5, c.blanket); px(x + 7, sy - 2, 4, 8, c.blanket); px(x - 2, sy - 2, 12, 1, c.blanketD); px(x + 1, sy - 6, 1, 5, c.blanketD); }
  head(c, x + 4, sy - 26);
}

/** Standing, bent over, walking (`walk`): the long robe to his ankles, the crown still askew. */
function standing(c: Pal, e: Mon, x: number, y: number, walk: boolean): void {
  const s = walk ? Math.sin(e.anim * 8) * 2 : 0;
  px(x - 4 + s * 0.5, y - 6, 3, 6, c.legs); px(x + 1 - s * 0.5, y - 6, 3, 6, c.legs); px(x - 5 + s * 0.5, y - 2, 5, 2, c.shoe); px(x - s * 0.5, y - 2, 6, 2, c.shoe);
  px(x - 6, y - 28, 11, 23, c.robe); px(x - 6, y - 7, 11, 2, c.robeD); px(x + 2, y - 28, 1, 21, c.trim); px(x - 6, y - 7, 11, 1, c.trim);
  px(x - 4, y - 32, 10, 6, c.robe);
  px(x + 2, y - 26, 3, 12, c.robeD); px(x + 2, y - 15, 3, 2, c.trim); px(x + 3, y - 13, 2, 2, c.skin);
  head(c, x + 4, y - 34);
}

/** Cold cyan veins and the faint warm glow in the chest of the seated statue (docs/ART.md 熄灭的人: still warm). */
function veins(e: Mon, x: number, y: number): void {
  const k = e.prop!.hits, sy = y - THRONE_SEAT, a0 = g.globalAlpha;
  g.globalAlpha = a0 * Math.min(1, 0.55 + 0.2 * k);
  px(x - 4, sy - 18, 1, 5, CYAN); px(x - 3, sy - 13, 2, 1, CYAN); px(x + 1, sy - 4, 4, 1, CYAN); px(x + 5, sy - 24, 1, 3, CYAN); px(x - 5, sy - 8, 1, 4, CYAN);
  g.globalAlpha = a0 * Math.min(1, 0.4 + 0.2 * k + 0.15 * Math.sin(game.atime * 3));
  ell(x - 1, sy - 15, 2, 2, DARK_GOLD);
  g.globalAlpha = a0;
}

/** Seat height of the throne (its cushion) and of the town bench. */
const THRONE_SEAT = 14, BENCH_SEAT = 10;

/** The king on his throne (the throne itself is room furniture, drawThrone): grey and slumped, lit from the crown down, or alive and walking out. */
export function drawThroneKing(e: Mon, sx: number, sy: number): void {
  const flip = (f: () => void): void => { g.save(); g.translate(sx, 0); g.scale(e.face, 1); g.translate(-sx, 0); f(); g.restore(); };
  if (e.state === 'idle') { flip(() => { seated(GREY, sx, sy, THRONE_SEAT, false); veins(e, sx, sy); }); return; }
  if (e.state === 'lit') {
    // the grey peels from the crown down (docs/ART.md 物件·王座上的国王)
    const u = clamp(e.st / Math.max(0.01, W.D.props.light), 0, 1), top = sy - 46, edge = top + (sy - top) * u;
    flip(() => {
      seated(LIT, sx, sy, THRONE_SEAT, false);
      g.save(); g.beginPath(); g.rect(sx - 30, edge, 60, sy - edge + 2); g.clip(); seated(GREY, sx, sy, THRONE_SEAT, false); g.restore();
    });
    return;
  }
  flip(() => standing(LIT, e, sx, sy, e.state === 'leave'));
}

/** The king in 落星镇: hunched on a bench under the beacon tower, the blanket on his knees (foot at x, y; already mirrored by the caller). */
export function drawTownKing(x: number, y: number): void {
  // the bench: a plank on two legs
  px(x - 12, y - BENCH_SEAT - 1, 24, 3, '#6b4a2f'); px(x - 12, y - BENCH_SEAT - 1, 24, 1, '#8a6440');
  px(x - 10, y - BENCH_SEAT + 2, 2, BENCH_SEAT - 2, '#4a321e'); px(x + 8, y - BENCH_SEAT + 2, 2, BENCH_SEAT - 2, '#4a321e');
  seated(LIT, x - 2, y, BENCH_SEAT, true);
}

/** Faded throne colours: worn wine velvet, tarnished dark gold, old stone; the dust on an empty seat. */
const VELVET = '#3e2430', VELVET_D = '#2a1820', FRAME = '#7a6a4a', FRAME_D = '#4e4434', STONE = '#2e2a36', DUST = '#8d8f99';

/** The chapel's throne (docs/ART.md 物件·王座上的国王, 28 × 48): drawn from the dungeon data whether or not the king still sits on it; an empty seat is dusty. */
export function drawThrone(cam: number): void {
  if (game.dojo) return;
  const p = W.D.dungeons[game.dungeon]?.props?.find((q) => q.room === propRoom() && q.throne);
  if (!p) return;
  const [w, h] = W.D.props.throne, x = Math.round(p.x - cam), y = Math.round(p.y ?? W.D.props.y), l = x - w / 2;
  if (x < -40 || x > 520) return;
  // a step of old stone under it
  px(l - 4, y - 2, w + 8, 4, STONE); px(l - 4, y - 2, w + 8, 1, '#3c3846');
  // the high back with a pointed top and finials, the velvet inset
  px(l + 2, y - h + 6, w - 4, h - 6 - THRONE_SEAT, FRAME_D); px(l + 5, y - h + 10, w - 10, h - 14 - THRONE_SEAT, VELVET); px(l + 5, y - h + 10, 2, h - 14 - THRONE_SEAT, VELVET_D);
  g.fillStyle = FRAME_D; g.beginPath(); g.moveTo(l + 2, y - h + 6); g.lineTo(x, y - h - 2); g.lineTo(l + w - 2, y - h + 6); g.fill();
  px(l + 1, y - h + 2, 3, h - 2 - THRONE_SEAT, FRAME); px(l + w - 4, y - h + 2, 3, h - 2 - THRONE_SEAT, FRAME);
  px(l + 1, y - h, 3, 3, FRAME); px(l + w - 4, y - h, 3, 3, FRAME); px(x - 1, y - h - 4, 2, 3, FRAME);
  // the seat, the armrests and the legs
  px(l, y - THRONE_SEAT - 3, w, 4, VELVET); px(l, y - THRONE_SEAT - 3, w, 1, FRAME);
  px(l - 1, y - THRONE_SEAT - 9, 4, 7, FRAME_D); px(l + w - 3, y - THRONE_SEAT - 9, 4, 7, FRAME_D);
  px(l + 1, y - THRONE_SEAT + 1, 3, THRONE_SEAT - 2, FRAME_D); px(l + w - 4, y - THRONE_SEAT + 1, 3, THRONE_SEAT - 2, FRAME_D);
  // once he has gone (or on a replay), a film of grey dust on the empty seat
  const sat = W.ents.some((e) => e.prop?.throne && (e.state === 'idle' || e.state === 'lit'));
  if (!sat) { g.globalAlpha = 0.7; px(l + 2, y - THRONE_SEAT - 3, w - 4, 1, DUST); for (let i = 0; i < 6; i++) px(l + 3 + i * 4, y - THRONE_SEAT - 2 + (i % 2), 2, 1, DUST); g.globalAlpha = 1; }
}
