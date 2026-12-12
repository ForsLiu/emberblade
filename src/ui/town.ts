// 落星镇 panels (BACKLOG 09): 装备 (ui/equip.ts) and 强化 (the worn weapon); 皮普的本子 (BACKLOG 35); 蒂莉的糖摊 and 分解 (ui/shop.ts, BACKLOG 70).
import { save } from '../logic/state';
import { fmt, TXT } from '../logic/text';
import { curEquip, forgeInfo, forgeOnce, weaponLv } from '../logic/gear';
import { bookView } from '../logic/book';
import { $ } from './dom';
import { showOv } from './overlays';
import { installEquip } from './equip';
import { installShop, openForge } from './shop';
export { showShop } from './shop';
export { showEquip, statVars } from './equip';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}

/** The forge on its 强化 tab (the 分解 tab: ui/shop.ts, BACKLOG 70). */
export function showForge(): void { $('fMsg').textContent = ''; openForge(() => renderForge()); showOv('ovForge'); }
function renderForge(m?: string): void {
  const f = forgeInfo(), eq = curEquip(), lv = weaponLv();
  $('fTitle').textContent = TXT.forgeTitle;
  $('fInfo').textContent = f.max ? fmt(TXT.forgeMax, { lv, weapon: eq.name }) : fmt(TXT.forgeNext, { lv, weapon: eq.name, next: lv + 1, rate: Math.round((f.rate ?? 0) * 100), fails: !f.max && f.fails > 0 ? fmt(TXT.forgeFails, { n: f.fails }) : '', cost: f.cost ?? 0, gold: save.gold });
  $<HTMLButtonElement>('bForge').disabled = !!f.max || save.gold < (f.cost || 0);
  if (m !== undefined) $('fMsg').textContent = m;
}
export function forge(): void { const m = forgeOnce(); if (m !== null) renderForge(m); }

/** 皮普的本子: the people lit and the things forgotten, in order; an empty column says 还没有。 */
export function showBook(): void {
  const v = bookView(save);
  $('bkTitle').textContent = TXT.bookTitle; $('bkLine').textContent = TXT.bookLine;
  $('bkLitT').textContent = TXT.bookLit; $('bkForgotT').textContent = TXT.bookForgot;
  for (const [id, items] of [['bkLit', v.lit], ['bkForgot', v.forgot]] as const) {
    const ol = $(id); ol.textContent = '';
    for (const t of items) ol.append(el('li', t));
    if (!items.length) ol.append(el('li', TXT.bookEmpty, 'none'));
  }
  showOv('ovBook');
}

export function installTown(): void { installEquip(); installShop(); }
