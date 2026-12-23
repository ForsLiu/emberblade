// The visible canvas and page layout: scales the 480×270 buffer to the window, leaves room for the tuning panel.
// Portrait phones get a bigger, cropped view: at least PORTRAIT_VIEW_W logical px wide, following the hero,
// with a HUD strip above the world so the stage fills at least 45% of the screen height.
import { VW, VH } from '../logic/consts';
import { $ } from '../ui/dom';
import { ui } from '../ui/uiState';
import { cam } from '../logic/camera';
import { newRes } from '../logic/res';
import { frameCtx } from './gfx';
import { drawWall } from './wall';

export const stage = $('stage'), cv = $<HTMLCanvasElement>('cv'), cx = frameCtx(cv);
/** How sharp the canvas may be (logic/res.ts, BACKLOG 188). `auto`: steps down by itself; off in an automated browser, whose slow frames say nothing of a player's (`__game.res(true)` turns it on). */
export const res = Object.assign(newRes(), { auto: !navigator.webdriver });
/** The canvas was cleared since the last picture: draw even without a step (main.ts). */
export const drawn = { stale: true };
/** Canvas pixels per logical pixel. */
export let S = 1;
/** Narrowest portrait view in logical px, the HUD strip above the world, and the share of the screen height wanted. */
const PORTRAIT_VIEW_W = 320, PORTRAIT_STRIP = 50, PORTRAIT_MIN_H = 0.46, PORTRAIT_MAX_H = 0.55;
/**
 * What the canvas shows, in logical px: `w` wide, `top` px of HUD strip above the world, and the world part cropped
 * from buffer column `x0` (0 unless the view is narrower than the buffer). `css` is CSS px per logical px.
 */
export const view = { w: VW, top: 0, x0: 0, css: 1, left: 0, topPx: 0 };

export function resize(): void {
  const iw = innerWidth, ih = innerHeight, dpr = Math.min(res.cap, window.devicePixelRatio || 1), portrait = ui.touchMode && ih > iw;
  document.body.classList.toggle('portrait', portrait); document.body.classList.toggle('touch', ui.touchMode);
  // the tuning panel and the 修炼场 panel (BACKLOG 41) take room on the right of a wide desktop window; the 修炼场 panel sits left of the tuning one
  const wide = !ui.touchMode && iw >= 900, tuneW = ui.tuneOpen && wide ? 360 : 0, dojoW = ui.dojoOpen && wide && document.body.classList.contains('dojo') ? 300 : 0, tw = tuneW + dojoW;
  let sc: number, vw = VW, top = 0;
  if (portrait) {
    top = PORTRAIT_STRIP; sc = iw / PORTRAIT_VIEW_W;
    if ((VH + top) * sc < ih * PORTRAIT_MIN_H) sc = ih * PORTRAIT_MIN_H / (VH + top);
    if ((VH + top) * sc > ih * PORTRAIT_MAX_H) sc = ih * PORTRAIT_MAX_H / (VH + top);
    vw = Math.min(VW, Math.floor(iw / sc));
  } else sc = Math.min((iw - tw) / VW, ih / VH);
  const cw = Math.max(1, Math.floor(vw * sc)), ch = Math.max(1, Math.floor((VH + top) * sc));
  const left = Math.floor((iw - tw - cw) / 2), topPx = portrait ? 0 : Math.floor((ih - ch) / 2);
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px'; stage.style.left = left + 'px'; stage.style.top = portrait ? '' : topPx + 'px';
  Object.assign(view, { w: vw, top, x0: 0, css: cw / vw, left, topPx: portrait ? stage.getBoundingClientRect().top : topPx });
  cam.viewW = vw; // the camera's nudge keeps the hero inside what is shown (logic/camera.ts)
  document.documentElement.style.setProperty('--tuneW', tw + 'px');
  document.documentElement.style.setProperty('--dojoR', tuneW + 'px');
  document.documentElement.style.setProperty('--toolsR', (ui.tuneOpen && !portrait ? (tw || Math.round($('tune').getBoundingClientRect().width)) : dojoW) + 'px');
  document.documentElement.style.setProperty('--stageH', ch + 'px');
  for (const [k, v] of [['--stageW', cw], ['--stageL', left], ['--stageT', view.topPx]] as const) document.documentElement.style.setProperty(k, v + 'px'); // the title's words lie on the left of the picture
  drawWall(portrait ? iw : 0, ih - ch - view.topPx, sc);
  drawn.stale = true; // sizing it clears it
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); S = cv.width / vw;
}

/** Crops the view around the hero's buffer column (no crop when the view is as wide as the buffer). */
export function followView(heroSx: number | null): void {
  const room = VW - view.w;
  view.x0 = room <= 0 ? 0 : Math.round(Math.max(0, Math.min(room, heroSx === null ? room / 2 : heroSx - view.w / 2)));
}
