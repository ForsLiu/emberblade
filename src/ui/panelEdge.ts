// The edge of the open panel (BACKLOG 183d, docs/ART.md 面板能往下滑的提示): a gold arrow by its foot while there is more under
// it, and its upper right scroll giving way when a system button (≡, pause) lies on it. Looked at once a drawn frame.
import { $ } from './dom';
import { ui } from './uiState';

/** Under this many CSS px left to slide is not worth an arrow; the corner scroll's reach from the panel's edge. */
const LEFT = 6, KNOT = 34;
let was = '';
/** The result's loot has a slide of its own (BACKLOG 227): its foot fades while there is more under it. */
function lootEdge(): void { const l = $('rLoot'), on = ui.curOv === 'ovResult' && l.scrollHeight - l.clientHeight - l.scrollTop > LEFT; if (l.classList.contains('under') !== on) l.classList.toggle('under', on); }

export function syncPanelEdge(): void {
  lootEdge();
  const p = ui.curOv ? $(ui.curOv).querySelector<HTMLElement>(':scope > .panel') : null, more = $('more');
  if (!p || ui.curOv === 'ovTitle' || ui.curOv === 'ovStory' || ui.curOv === 'ovCredits') { if (was) { more.hidden = true; was = ''; } return; } // no frame there
  const r = p.getBoundingClientRect(), on = p.scrollHeight - p.clientHeight - p.scrollTop > LEFT;
  const under = [...$('tools').querySelectorAll('button')].some((b) => { const q = b.getBoundingClientRect(); return q.width > 0 && q.left < r.right && q.right > r.right - KNOT && q.top < r.top + KNOT && q.bottom > r.top; });
  const key = [ui.curOv, on, under, r.left, r.bottom, r.width].join(); if (key === was) return; was = key;
  p.classList.toggle('noKnot', under); more.hidden = !on;
  Object.assign(more.style, { left: `${r.right - KNOT - 30}px`, top: `${Math.min(r.bottom - 10, innerHeight - 20)}px` }); // on the frame's lower line, beside the corner scroll: clear of what is on the panel
}
