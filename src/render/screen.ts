// The visible canvas and page layout: scales the 480×270 buffer to the window, leaves room for the tuning panel.
import { VW, VH } from '../logic/consts';
import { $ } from '../ui/dom';
import { ui } from '../ui/uiState';

export const stage = $('stage'), cv = $<HTMLCanvasElement>('cv'), cx = cv.getContext('2d')!;
/** Canvas pixels per logical pixel. */
export let S = 1;

export function resize(): void {
  const iw = innerWidth, ih = innerHeight, dpr = Math.min(3, window.devicePixelRatio || 1), portrait = ui.touchMode && ih > iw;
  document.body.classList.toggle('portrait', portrait); document.body.classList.toggle('touch', ui.touchMode);
  const tw = ui.tuneOpen && !ui.touchMode && iw >= 900 ? 360 : 0;
  const availH = portrait ? Math.min(ih * 0.5, iw * 9 / 16) : ih, sc = Math.min((iw - tw) / VW, availH / VH);
  const cw = Math.max(1, Math.floor(VW * sc)), ch = Math.max(1, Math.floor(VH * sc));
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px'; stage.style.left = Math.floor((iw - tw - cw) / 2) + 'px'; stage.style.top = portrait ? '' : Math.floor((ih - ch) / 2) + 'px';
  document.documentElement.style.setProperty('--tuneW', tw + 'px');
  document.documentElement.style.setProperty('--toolsR', (ui.tuneOpen && !portrait ? (tw || Math.round($('tune').getBoundingClientRect().width)) : 0) + 'px');
  document.documentElement.style.setProperty('--stageH', ch + 'px');
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); S = cv.width / VW;
}
