// 落星镇 panels (BACKLOG 09): 装备 (ui/equip.ts) and 强化 (the worn weapon); 皮普的本子 (BACKLOG 35); 蒂莉的糖摊 and 分解 (ui/shop.ts, BACKLOG 70); 公会仓库 (ui/stash.ts, BACKLOG 226).
import { save } from '../logic/state';
import { atkKey } from '../logic/heroClass';
import { fill, fmt, TXT } from '../logic/text';
import { curEquip, forgeGain, forgeInfo, forgeOnce, matWorthOf, matDefault, matEnough, matMin, weaponLv } from '../logic/gear';
import { bookTime } from '../logic/playTime';
import { bookView, bookWho } from '../logic/book';
import { epicWorn } from '../logic/sets';
import { storyLine } from '../logic/story';
import { faceOn } from '../render/faces';
import { $ } from './dom';
import { showOv } from './overlays';
import { installEquip } from './equip';
import { installStash } from './stash';
import { installShop, matIcon, matRow, openForge } from './shop';
export { showShop } from './shop';
export { showStash } from './stash';
export { showEquip } from './equip';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}

/** The 材料 button's grade: null = the default (matDefault), else the one the small arrow picked. */
let matPick: number | null = null;
const shownMat = (lv: number): number => matPick ?? matDefault(lv);

/** The forge on its 强化 tab (the 分解 tab: ui/shop.ts, BACKLOG 70). */
export function showForge(): void { $('fMsg').textContent = ''; matPick = null; openForge(() => renderForge()); showOv('ovForge'); }
function renderForge(m?: string): void {
  const f = forgeInfo(), eq = curEquip(), lv = weaponLv();
  $('fTitle').textContent = TXT.forgeTitle;
  // M5 (docs/STORY.md 落星镇里会提到装备的两句): 布鲁诺 on a 史诗 in the forge
  const ep = epicWorn() ? storyLine('forge.epic')?.text ?? '' : ''; $('fLine').textContent = ep; $('fLine').hidden = !ep;
  $('fInfo').textContent = f.max ? fmt(TXT.forgeMax, { lv, weapon: eq.name }) : fmt(TXT.forgeNext, { lv, weapon: eq.name, next: lv + 1, rate: Math.round((f.rate ?? 0) * 100), fails: !f.max && f.fails > 0 ? fmt(TXT.forgeFails, { n: f.fails }) : '', cost: f.cost ?? 0, gold: save.gold });
  // what one more level gives, and that a failure takes nothing while it can fail (BACKLOG 235)
  const g = f.max ? null : forgeGain(); $('fGain').hidden = !g;
  if (g) $('fGain').textContent = fill(TXT.forgeGain, { 攻击: TXT.statNames[atkKey()], 旧: g[0], 新: g[1] }) + (!f.max && f.rate < 1 ? TXT.forgeSafe : '');
  // at the top there is nothing to pay: the pay row goes, the M2 line stays
  $('fPay').hidden = !!f.max; $('fMats').hidden = !!f.max; matRow($('fMats'));
  const gold = $<HTMLButtonElement>('bForge'), mat = $<HTMLButtonElement>('bForgeMat');
  if (f.max) { gold.disabled = mat.disabled = true; $('fMatNote').textContent = ''; }
  else {
    gold.textContent = fill(TXT.pay.gold, { 价钱: f.cost });
    gold.disabled = save.gold < f.cost;
    // the 材料 button: icon and the shown grade's count; off when short, or (with the 这一级要… note) when the grade is too low
    const t = shownMat(lv), low = t < matMin(lv);
    mat.textContent = ''; mat.append(matIcon(t), fill(TXT.pay.mat, { 材料名: TXT.mats[t] ?? '', 数量: matWorthOf(lv, t) }));
    mat.disabled = !matEnough(lv, t); mat.dataset.mat = String(t);
    $('fMatNote').textContent = low ? fill(TXT.pay.low, { 材料名: TXT.mats[matMin(lv)] ?? '' }) : '';
  }
  if (m !== undefined) $('fMsg').textContent = m;
}
export function forge(): void { const m = forgeOnce(); if (m !== null) renderForge(m); }
/** Pays the enhance with the 材料 button's grade. */
export function forgeMat(): void { const m = forgeOnce(shownMat(weaponLv())); if (m !== null) renderForge(m); }
/** The small arrow: the 材料 button moves to the next grade (all five, round). */
export function matNext(): void { matPick = (shownMat(weaponLv()) + 1) % TXT.mats.length; renderForge(); }

/** 皮普的本子: the people lit, the things forgotten and the endings seen (BACKLOG 167), in order; an empty column says 还没有。 */
export function showBook(): void {
  const v = bookView(save);
  $('bkTitle').textContent = TXT.bookTitle; $('bkLine').textContent = TXT.bookLine; $('bkTime').textContent = bookTime(); $('bkTime').hidden = !bookTime();
  $('bkLitT').textContent = TXT.bookLit; $('bkForgotT').textContent = TXT.bookForgot; $('bkEndsT').textContent = TXT.bookEnds;
  for (const [id, items] of [['bkLit', v.lit], ['bkForgot', v.forgot], ['bkEnds', v.ends]] as const) {
    const ol = $(id); ol.textContent = '';
    for (const t of items) ol.append(el('li', t));
    if (id === 'bkLit') bookWho(save).forEach((who, i) => ol.children[i]?.prepend(faceOn(document.createElement('canvas'), who))); // their 对话头像 (BACKLOG 182)
    if (!items.length) ol.append(el('li', TXT.bookEmpty, 'none'));
  }
  if (v.shards) $('bkEnds').append(el('li', v.shards, 'shards'));
  showOv('ovBook');
}

export function installTown(): void { installEquip(); installShop(); installStash(); }
