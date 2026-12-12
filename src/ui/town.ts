// 落星镇 panels (BACKLOG 09): 装备 (nine slots, stats and the bag) and 强化 (the worn weapon); 皮普的本子 (BACKLOG 35).
import { W, save } from '../logic/state';
import { TIER_COL } from '../logic/consts';
import { fill, fmt, tierName, TXT } from '../logic/text';
import { curEquip, forgeInfo, forgeOnce, unwear, wear, weaponLv, wornEntry } from '../logic/gear';
import { heroStats, itemStats, lvFits, type Stats } from '../logic/heroStats';
import { MAIN_STATS, SLOTS, STAT_KEYS, type Equip, type StatKey } from '../logic/data';
import { bookView } from '../logic/book';
import { $ } from './dom';
import { showOv } from './overlays';

/** Stats kept as fractions, written as percentages. */
const PCT = new Set<StatKey>(['crit', 'critDmg', 'aspd', 'cspd', 'ms', 'range', 'cdr', 'dotUp']);
/** "力量 23", "暴击率 3.6%" (`plus`: "力量 +3", "暴击率 +0.5%"). */
export function statText(k: StatKey, v: number, plus = false): string {
  const pct = PCT.has(k), n = pct ? Math.round(v * 1000) / 10 : k === 'mpRegen' ? Math.round(v * 100) / 100 : Math.round(v);
  return fmt(plus ? (pct ? TXT.statPlusPct : TXT.statPlus) : pct ? TXT.statValPct : TXT.statVal, { name: TXT.statNames[k], v: n });
}
/** The town line's numbers (物理攻击, 生命上限, 暴击率), rounded for display. */
export const statVars = (s: Stats = heroStats()): { atk: number; hp: number; crit: number } => ({ atk: Math.round(s.patk), hp: Math.round(s.hp), crit: Math.round(s.crit * 1000) / 10 });

/** What a piece gives, e.g. "物理攻击 +56 · 力量 +3". */
function bonusText(q: Equip): string {
  const s = itemStats(q);
  return STAT_KEYS.filter((k) => s[k]).map((k) => statText(k, s[k]!, true)).join(' · ');
}
/** "【高级】+3 巡夜者长剑 · Lv 5" (the enhance level only for weapons). */
function itemName(q: Equip, lv: number): string {
  const name = q.slot === 'weapon' ? fmt(TXT.itemLv, { lv, name: q.name }) : q.name;
  return fmt(TXT.lootItem, { tier: tierName(q.tier), name }) + fill(TXT.level.card, { 等级: q.lv });
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}

export function showEquip(): void { renderEquip(); showOv('ovEquip'); }

/** The stats block: the four main stats, then every result stat (all from heroStats()). */
function renderStats(): void {
  const s = heroStats(), box = $('eqStats'); box.textContent = '';
  box.append(el('div', MAIN_STATS.map((k) => statText(k, s[k])).join(' · '), 'main'));
  box.append(el('div', STAT_KEYS.filter((k) => !(MAIN_STATS as readonly string[]).includes(k)).map((k) => statText(k, s[k])).join(' · '), 'res'));
}

function renderEquip(): void {
  $('eqTitle').textContent = TXT.equipTitle;
  renderStats();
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
    const worn = save.worn[q.slot] === i, fits = lvFits(q), li = el('li', ''), btn = el('button', '');
    btn.dataset.bag = String(i); btn.disabled = worn || !fits;
    if (!fits) btn.classList.add('low');
    const top = el('span', itemName(q, b.lv), 'nm'); top.style.color = TIER_COL[q.tier] ?? '';
    const tag = worn ? ` · ${TXT.wornTag}` : fits ? '' : ` · ${fill(TXT.level.need, { 等级: q.lv })}`;
    btn.append(top, el('span', `${TXT.slots[q.slot]} · ${bonusText(q)}${tag}`, 'bn'));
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
