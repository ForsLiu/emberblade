// 转职 in 落星镇 (BACKLOG 79, docs/STORY.md M3.5 用的文案·转职界面): only in the test stage (data/hero.json `test`).
// Four cards, left to right: 没转职, then the class's branches as on the 拜师 panel (ui/pick.ts branchCard). The card of
// what the hero is now has its button greyed out. Pressing one changes at once (no confirm; logic/train.ts changeBranch),
// closes the panel and, for a branch, 落星镇's note says what was learned (学会：…).
import { save, testOn, W } from '../logic/state';
import { fmt, TXT } from '../logic/text';
import type { BranchId } from '../logic/data';
import { myBranches } from '../logic/heroClass';
import { changeBranch, pickKeys } from '../logic/train';
import { drawClassCard, CW, CH } from '../render/classCards';
import { $ } from './dom';
import { showOv, syncSkillNames } from './overlays';
import { branchCard } from './pick';

function button(b: BranchId | null, text: string, now: string): HTMLButtonElement {
  const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.change = b ?? '';
  const cur = save.branch === b; btn.disabled = cur; btn.textContent = cur ? now : text;
  return btn;
}

/** The 没转职 card: the hero of no branch, its name and one line. */
function noneCard(): HTMLElement {
  const C = TXT.change, card = document.createElement('div'); card.className = 'pcard'; card.dataset.branch = '';
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const ctx = cv.getContext('2d'), keep = save.branch;
  if (ctx) { save.branch = null; try { drawClassCard(ctx, save.cls); } finally { save.branch = keep; } }
  const txt = document.createElement('div'); txt.className = 'ptx';
  const nm = document.createElement('b'); nm.textContent = C.none;
  const line = document.createElement('span'); line.textContent = TXT.byCls[save.cls]?.noneLine ?? C.noneLine;
  txt.append(nm, line, button(null, C.noneBtn, C.noneNow));
  card.append(cv, txt); return card;
}

/** Builds the four cards and shows the panel (落星镇's 转职 button). */
export function showChange(): void {
  if (!testOn()) return;
  const C = TXT.change;
  $('chTitle').textContent = C.title; $('chLine').textContent = C.line; $('chHover').textContent = TXT.pickHover;
  const box = $('chCards'); box.textContent = '';
  box.append(noneCard());
  for (const b of myBranches()) {
    const card = branchCard(b); if (!card) continue;
    card.querySelector('.ptx')!.append(button(b, fmt(C.btn, { branch: W.D.branches[b].name }), C.now));
    box.append(card);
  }
  showOv('ovChange');
}

/** Installs the card buttons; `back` goes back to 落星镇 (which refreshes its words) after a change. */
export function installChange(back: () => void): void {
  $('chCards').addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-change]');
    if (!btn || btn.disabled) return;
    const b = (btn.dataset.change || null) as BranchId | null;
    if (b !== null && !myBranches().includes(b)) return;
    if (!changeBranch(b)) return;
    syncSkillNames(); back();
    if (b) $('townNote').textContent = fmt(TXT.skillLearned, { name: pickKeys(b).map((x) => x.name).join('、') });
  });
}
