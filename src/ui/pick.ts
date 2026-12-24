// 拜师 panel (BACKLOG 49b, docs/STORY.md M3 用的文案·拜师面板, docs/ART.md 界面·拜师面板): walking into the 训练场 door with
// no master yet opens three wide cards (a small master portrait on the left; branch, master, one line and the skills on
// the right; a thin edge in the branch colour) with a 拜{师父名}为师 button each, and 再试试 under them. Picking asks once
// more (转职以后不能再换。, or in the test stage 测试阶段：随时可以在落星镇的「转职」里换。; 就这样 / 再想想); 就这样 hands over to logic/train.ts pickMaster.
import { game, save, testOn, W } from '../logic/state';
import { fmt, TXT } from '../logic/text';
import type { BranchId } from '../logic/data';
import { myBranches } from '../logic/heroClass';
import { PEOPLE } from '../logic/story';
import { pickBack, pickKeys, pickMaster } from '../logic/train';
import { drawMasterCard } from '../render/train';
import { drawClassCard, CH, CW } from '../render/classCards';
import { $ } from './dom';
import { passiveLine } from './passiveLine';
import { hideOv, showOv } from './overlays';

const PW = 40, PH = 48;
/** The branch whose 拜…为师 was pressed, waiting for the confirm. */
let chosen: BranchId | null = null;

/** Builds the three cards and shows the panel (hooks.showPick, mode 'pick'). */
export function showPick(): void {
  $('pkTitle').textContent = TXT.pickTitle; $('pkBack').textContent = TXT.pickBack;
  const box = $('pkCards'); box.textContent = '';
  for (const b of myBranches()) {
    const card = branchCard(b); if (!card) continue;
    const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.pick = b; btn.textContent = fmt(TXT.pickBtn, { name: masterName(b) });
    card.querySelector('.ptx')!.append(btn); box.append(card);
  }
  chosen = null; showOv('ovPick');
}

const masterName = (b: BranchId): string => PEOPLE[W.D.branches[b]?.master ?? '']?.name ?? '';

/**
 * A branch card of the 拜师 panel (also 落星镇's 转职, BACKLOG 79): a small master portrait; branch, master, one line and
 * the skills, a thin edge in the branch colour. The caller adds the button to `.ptx`. Null for an unknown branch.
 */
export function branchCard(b: BranchId): HTMLElement | null {
  const B = W.D.branches[b]; if (!B) return null;
  const card = document.createElement('div'); card.className = 'pcard'; card.dataset.branch = b; card.style.borderColor = B.col;
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const ctx = cv.getContext('2d'); if (ctx && !drawMasterCard(ctx, B.master, PW, PH)) heroCard(ctx, b); // (the 枪手's masters are drawn with BACKLOG 210: until then what the hero turns into)
  const txt = document.createElement('div'); txt.className = 'ptx';
  const nm = document.createElement('b'); nm.textContent = B.name; nm.style.color = B.col;
  const lines = [fmt(TXT.pickMaster, { name: masterName(b) }), B.line];
  txt.append(nm, ...lines.map((l) => { const s = document.createElement('span'); s.textContent = l; return s; }), learnLine(b), passiveLine(b));
  card.append(cv, txt); return card;
}

/** The hero as branch `b`, in a master's card. */
function heroCard(ctx: CanvasRenderingContext2D, b: BranchId): void {
  const keep = save.branch; save.branch = b; ctx.save(); ctx.translate((PW - CW) / 2, PH - CH);
  try { drawClassCard(ctx, save.cls); } finally { save.branch = keep; ctx.restore(); }
}

/** 学会：{技能名}、{技能名}, each name its own element carrying `data-tip` so the mouse shows its info (BACKLOG 77). */
function learnLine(b: BranchId): HTMLElement {
  const line = document.createElement('span'), names = pickKeys(b), [pre, post = ''] = TXT.pickLearn.split('{skills}');
  line.append(pre);
  names.forEach(({ k, name }, i) => { if (i) line.append('、'); const n = document.createElement('span'); n.className = 'tipName'; n.dataset.tip = k + '@' + b; n.textContent = name; line.append(n); });
  line.append(post); return line;
}

function ask(b: BranchId): void {
  if (game.mode !== 'pick') return;
  chosen = b; $('pkText').textContent = testOn() ? TXT.pickConfirmTest : TXT.pickConfirm; // BACKLOG 79
  $('pkYes').textContent = TXT.pickYes; $('pkNo').textContent = TXT.pickNo;
  showOv('ovPickOk');
}

/** `data-act` actions of the two panels; false for anything else. */
export function pickAct(a: string): boolean {
  switch (a) {
    case 'pickBack': pickBack(); hideOv(); return true;
    case 'pickNo': chosen = null; showOv('ovPick'); return true;
    case 'pickYes': if (chosen && pickMaster(chosen)) hideOv(); chosen = null; return true;
    default: return false;
  }
}

export function installPick(): void {
  $('pkCards').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-pick]')?.dataset.pick as BranchId | undefined;
    if (b && myBranches().includes(b)) ask(b);
  });
}
