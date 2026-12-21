// 百星井's panel in 落星镇 (BACKLOG 148, docs/ART.md 界面·百星井的面板, docs/STORY.md 百星井（落星镇）): 老霍克's portrait
// and first line, the three ways down (a 12 px icon, the name and its line, 下井; a locked row dimmed with its note; 探底's
// 最深 line), and the well's 史诗保底 line at the bottom. 下井 starts the run.
import { TXT } from '../logic/text';
import { bestLine, hockLine, wellPityLine, wellRows } from '../logic/well';
import { abyssStarts } from '../logic/abyss';
import { fill } from '../logic/text';
import type { WellMode } from '../logic/wellGen';
import { drawPortrait, PIC_W, PIC_H } from '../render/townPeople';
import { $ } from './dom';
import { showOv } from './overlays';

/** The row's 12 px icon (docs/ART.md): 巡井 a lantern, 捞星 a bag, 探底 a rope hanging down to an arrow. */
function icon(m: WellMode): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 12; cv.height = 12;
  const c = cv.getContext('2d'); if (!c) return cv;
  const p = (x: number, y: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  if (m === 'rogue') { p(5, 0, 2, 2, '#3a3440'); p(3, 2, 6, 1, '#3a3440'); p(3, 3, 6, 6, '#e8902a'); p(4, 4, 4, 4, '#ffc46b'); p(3, 9, 6, 1, '#3a3440'); p(4, 10, 4, 1, '#3a3440'); }
  else if (m === 'dig') { p(4, 1, 4, 2, '#c0392b'); p(3, 3, 6, 1, '#7a5a3a'); p(2, 4, 8, 7, '#8a6a44'); p(3, 5, 2, 2, '#a88458'); p(5, 3, 2, 1, '#ffd36b'); }
  else { p(5, 0, 2, 7, '#8a6a44'); p(3, 7, 6, 1, '#cbbfd6'); p(4, 8, 4, 1, '#cbbfd6'); p(5, 9, 2, 1, '#cbbfd6'); }
  return cv;
}

/** Opens the panel; `go(mode, start)` starts a run down that way from floor `start` (探底's 从第 {层数} 层下, BACKLOG 156). */
export function showWell(go: (m: WellMode, start: number) => void): void {
  const pic = $<HTMLCanvasElement>('wlPic'); pic.width = PIC_W; pic.height = PIC_H;
  const ctx = pic.getContext('2d'); if (ctx) drawPortrait(ctx, 'hock');
  $('wlTitle').textContent = TXT.well.title;
  $('wlLine').textContent = hockLine();
  const box = $('wlRows'); box.textContent = '';
  for (const r of wellRows()) {
    const row = document.createElement('div'); row.className = 'wlRow' + (r.lock ? ' lock' : ''); row.dataset.mode = r.mode;
    const tx = document.createElement('div'); tx.className = 'wlText';
    const b = document.createElement('b'); b.textContent = r.name;
    const sub = document.createElement('span'); sub.textContent = r.lock ?? r.sub;
    tx.append(b, sub);
    const best = r.mode === 'abyss' && !r.lock ? bestLine() : '';
    if (best) { const s2 = document.createElement('span'); s2.className = 'wlBest'; s2.textContent = best; tx.append(s2); }
    const starts = r.mode === 'abyss' && !r.lock ? abyssStarts().slice(1) : [];
    if (starts.length) { // 从第 11 层下, 21, … (the floor after each 10 reached)
      const box2 = document.createElement('div'); box2.className = 'wlStarts';
      for (const d of starts) { const b2 = document.createElement('button'); b2.textContent = fill(TXT.well.start, { 层数: d }); b2.dataset.start = String(d); b2.addEventListener('click', () => go(r.mode, d)); box2.append(b2); }
      tx.append(box2);
    }
    const btn = document.createElement('button'); btn.textContent = TXT.well.go; btn.disabled = !!r.lock; btn.dataset.well = r.mode;
    btn.addEventListener('click', () => { if (!btn.disabled) go(r.mode, 1); });
    row.append(icon(r.mode), tx, btn); box.append(row);
  }
  $('wlPity').textContent = wellPityLine();
  showOv('ovWell');
}

/** The 落星镇 button: shown once the hero has a master. */
export function wellButton(shown: boolean): void { const b = $<HTMLButtonElement>('bWell'); b.hidden = !shown; b.textContent = TXT.well.btn; }
