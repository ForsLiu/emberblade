// 落星镇 panels (BACKLOG 09): 装备 (three slots and the bag) and 强化 (the worn weapon); 皮普的本子 (BACKLOG 35).
import { W, save } from '../logic/state';
import { TIER_COL } from '../logic/consts';
import { fmt, tierName, TXT } from '../logic/text';
import { curEquip, forgeInfo, forgeOnce, heroAtk, heroCrit, heroMaxHp, unwear, wear, weaponLv, wornEntry } from '../logic/gear';
import { SLOTS, type Equip } from '../logic/data';
import { bookView } from '../logic/book';
import { $ } from './dom';
import { showOv } from './overlays';

/** Hero stats with the current gear, rounded for display. */
export const statVars = (): { atk: number; hp: number; crit: number } => ({ atk: Math.round(heroAtk()), hp: heroMaxHp(), crit: Math.round(heroCrit() * 100) });

/** What a piece adds, e.g. "攻击 +12%". */
function bonusText(q: Equip): string {
  if (q.slot === 'weapon') return fmt(TXT.bonusAtk, { v: Math.round((q.atk || 0) * 100) });
  if (q.slot === 'armor') return fmt(TXT.bonusHp, { v: Math.round(q.hp || 0) });
  return fmt(TXT.bonusCrit, { v: Math.round((q.crit || 0) * 100) });
}
/** "【高级】+3 巡夜者长剑" (the level only for weapons). */
function itemName(q: Equip, lv: number): string {
  const name = q.slot === 'weapon' ? fmt(TXT.itemLv, { lv, name: q.name }) : q.name;
  return fmt(TXT.lootItem, { tier: tierName(q.tier), name });
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}

export function showEquip(): void { renderEquip(); showOv('ovEquip'); }

function renderEquip(): void {
  $('eqTitle').textContent = TXT.equipTitle;
  $('eqStats').textContent = fmt(TXT.heroStats, statVars());
  const slots = $('eqSlots'); slots.textContent = '';
  for (const slot of SLOTS) {
    const b = wornEntry(slot), q = b ? W.D.equipment[b.id] : null, row = el('div', '');
    row.dataset.slot = slot;
    row.append(el('span', TXT.slots[slot], 'sl'));
    const name = el('b', q ? itemName(q, b!.lv) : TXT.slotEmpty); if (q) name.style.color = TIER_COL[q.tier] ?? ''; row.append(name);
    row.append(el('small', q ? bonusText(q) : ''));
    if (q && slot !== 'weapon') { const u = el('button', TXT.ui.unwear ?? ''); u.dataset.unwear = slot; row.append(u); }
    slots.append(row);
  }
  $('eqBagTitle').textContent = TXT.bagTitle;
  const list = $('eqBag'); list.textContent = '';
  save.bag.forEach((b, i) => {
    const q = W.D.equipment[b.id]; if (!q) return;
    const worn = save.worn[q.slot] === i, li = el('li', ''), btn = el('button', '');
    btn.dataset.bag = String(i); btn.disabled = worn;
    const top = el('span', itemName(q, b.lv), 'nm'); top.style.color = TIER_COL[q.tier] ?? '';
    btn.append(top, el('span', `${TXT.slots[q.slot]} · ${bonusText(q)}` + (worn ? ` · ${TXT.wornTag}` : ''), 'bn'));
    if (q.desc) btn.append(el('span', q.desc, 'ds'));
    li.append(btn); list.append(li);
  });
}

export function showForge(): void { renderForge(''); showOv('ovForge'); }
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

export function installTown(): void {
  $('eqBag').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-bag]');
    if (b && !b.disabled && wear(Number(b.dataset.bag))) renderEquip();
  });
  $('eqSlots').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-unwear]');
    if (b && unwear(b.dataset.unwear as Equip['slot'])) renderEquip();
  });
}
