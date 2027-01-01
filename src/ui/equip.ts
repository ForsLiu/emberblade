// The equipment panel (BACKLOG 66, SPEC M3.5 10., docs/ART.md 装备面板): nine slots around the hero, the stats from
// heroStats(), and the bag with sorting, a filter, the 新 / 能穿 marks and locks. Tapping a piece shows it with what
// wearing it would change; 穿上, 卸下, 上锁 / 解锁 act on it.
import { W, save } from '../logic/state';
import { perClass } from '../logic/heroClass';
import { TIER_COL } from '../logic/consts';
import { fill, fmt, tierName, TXT } from '../logic/text';
import { unwear, wear } from '../logic/gear';
import { gearLv, heroStats, itemStats, lvFits } from '../logic/heroStats';
import { MAIN_STATS, SLOTS, STAT_KEYS, type Equip, type Slot, type StatKey } from '../logic/data';
import { bagOrder, canWear, compareWear, FILTERS, isWorn, seeBag, setLock, SORTS, type BagFilter, type BagSort } from '../logic/bag';
import { drawGearIcon, ICON, type WeaponPic } from '../render/gearIcons';
import { cannotWear, gearInfo } from '../logic/gearInfo';
import { drawClassCard, CW, CH } from '../render/classCards';
import { $ } from './dom';
import { fillWords, onPad } from '../logic/padKeys';
import { showOv } from './overlays';
import { ui } from './uiState';
import { petName } from '../logic/story';
import { petHead } from '../render/pet';

/** Stats kept as fractions, written as percentages. */
const PCT = new Set<StatKey>(['crit', 'critDmg', 'aspd', 'cspd', 'ms', 'range', 'cdr', 'dotUp']);
/** "力量 23", "暴击率 3.6%" (`plus`: "力量 +3", "暴击率 +0.5%"; a negative value is written "力量 -3"). */
export function statText(k: StatKey, v: number, plus = false): string {
  const pct = PCT.has(k), n = pct ? Math.round(v * 1000) / 10 : k === 'mpRegen' ? Math.round(v * 100) / 100 : Math.round(v);
  return fmt(plus && n >= 0 ? (pct ? TXT.statPlusPct : TXT.statPlus) : pct ? TXT.statValPct : TXT.statVal, { name: TXT.statNames[k], v: n });
}

/** What a piece gives, e.g. "物理攻击 +56 · 力量 +3". */
function bonusText(q: Equip): string {
  const s = itemStats(q);
  return STAT_KEYS.filter((k) => s[k]).map((k) => statText(k, s[k]!, true)).join(' · ');
}
/** "【高级】+3 巡夜者长剑 · Lv 5" (the enhance level only for weapons). */
export function itemName(q: Equip, lv: number): string {
  const name = q.slot === 'weapon' ? fmt(TXT.itemLv, { lv, name: q.name }) : q.name;
  return fmt(TXT.lootItem, { tier: tierName(q.tier), name }) + fill(TXT.level.card, { 等级: q.lv });
}
/** The same in the bag and the slots' detail: a 神器 or 史诗 counted higher adds "（照 Lv 45 算）" (BACKLOG 169). */
export const ownName = (q: Equip, lv: number): string => { const at = gearLv(q); return itemName(q, lv) + (at > q.lv ? fill(TXT.gear.grown, { 等级: at }) : ''); };
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}
/** A piece's icon (`q` null: an empty slot's frame), with its 档位 written in the corner. */
export function icon(q: Equip | null, lock = false): HTMLElement {
  const box = el('span', '', 'gi'), cv = document.createElement('canvas'); cv.width = cv.height = ICON;
  // M5 (docs/ART.md 神器): the set's mark, the branch's dot, a 史诗's own look
  const st = q?.set ? W.D.sets[q.set] : undefined, mark = st?.mark, hollow = st?.kind === 'acc', pip = st?.pip, dot = q?.branch ? W.D.branches[q.branch]?.col : undefined;
  const ctx = cv.getContext('2d'); if (ctx) drawGearIcon(ctx, q?.slot ?? 'weapon', q ? q.tier : -1, { ring: q?.ring, lock, mark, hollow, pip, dot, fx: q?.fx, pic: q?.cls ? perClass(WEAPON_ICON, q.cls) : undefined });
  box.append(cv);
  if (q) { const at = gearLv(q); box.append(el('small', String(at), at > q.lv ? 'grown' : '')); } // the level it counts as (BACKLOG 183b)
  if (lock) box.dataset.lock = '1';
  return box;
}

/**
 * The 神器 / 史诗 block under a piece (docs/ART.md 装备信息（M5 起）, logic/gearInfo.ts): after the name, "{分支名}专属" in
 * the branch colour; the set's lines with its mark (the ones not working dimmed), a 史诗's effect after a gold star; for a
 * piece of another branch, "别派专属，特效不生效。" and the whole piece dimmed. The bag and the slots share it.
 */
export function gearBlock(box: HTMLElement, q: Equip, nm: HTMLElement): void {
  const g = gearInfo(q);
  if (g.only) { const o = el('small', ' ' + g.only.text, 'only'); o.style.color = g.only.col; nm.append(o); }
  box.classList.toggle('offPiece', !!g.off); // ART: another branch's own piece, dimmed whole
  if (!g.lines.length && !g.off) return;
  const blk = el('div', '', 'gearFx'); blk.classList.toggle('off', !!g.off);
  for (const l of g.lines) {
    const row = el('div', '', l.miss ? 'on miss' : l.on ? 'on' : 'dim');
    if (l.mark) { const m = el('i', '', l.ring ? 'mark ring' : 'mark'); if (l.ring) m.style.borderColor = l.mark; else m.style.background = l.pip ? `radial-gradient(circle, ${l.pip} 38%, ${l.mark} 40%)` : l.mark; row.append(m); }
    if (l.star) row.append(el('i', '', 'star'));
    row.append(el('span', l.text)); blk.append(row);
  }
  if (g.off) blk.append(el('div', g.off, 'offNote'));
  box.append(blk);
}

/** Panel state kept while it is open (and between openings, apart from the 新 marks). */
// `note`: the 穿不上 note for a branch's own piece (docs/STORY.md 装备信息), until another piece is picked
const view: { sort: BagSort; filter: BagFilter; sel: number; fresh: Set<number>; fold: boolean; note: string } = { sort: 'slot', filter: 'all', sel: -1, fresh: new Set(), fold: true, note: '' };

/** Opens the panel: every piece counts as seen from now on, but this time the 新 marks still show. */
export function showEquip(): void {
  view.fresh = seeBag(); view.sel = -1;
  renderEquip(); showOv('ovEquip');
}

/** What a class's weapon looks like on its icon (the 枪手's: BACKLOG 203, 法杖: 248, 匕首: 283, 剑盾: 317). */
const WEAPON_ICON: Record<string, WeaponPic> = { swordsman: 'sword', gunner: 'gun', mage: 'staff', assassin: 'daggers', knight: 'shield' };
/** Main stats in four rows, then every result stat in two columns (all from heroStats()); in portrait the result stats fold. */
function renderStats(): void {
  const s = heroStats(), box = $('eqStats'); box.textContent = '';
  box.classList.toggle('fold', view.fold);
  const main = el('button', '', 'main'); main.dataset.fold = '1';
  for (const k of MAIN_STATS) main.append(el('span', statText(k, s[k])));
  const res = el('div', '', 'res');
  for (const k of STAT_KEYS) if (!(MAIN_STATS as readonly string[]).includes(k)) res.append(el('span', statText(k, s[k])));
  box.append(main, res);
}

/** 火花's small picture with her name under the hero (BACKLOG 325): pressed, she can have another (ui/scenes.ts). */
function petButton(): HTMLElement {
  const b = el('button', '', 'pet'), cv = document.createElement('canvas'); b.dataset.pet = '1'; const [w, h] = petHead(null); cv.width = w; cv.height = h; const ctx = cv.getContext('2d'); if (ctx) petHead(ctx);
  const was = el('b', petName()), say = (t: string) => (): void => { was.textContent = t; }; b.append(cv, was); for (const k of ['pointerenter', 'focus']) b.addEventListener(k, say(TXT.petRename)); for (const k of ['pointerleave', 'blur']) b.addEventListener(k, say(petName())); return b;
}
/** The nine slots around the hero: weapon, top, bottom, head, shoes on the left; the other four on the right. */
function renderSlots(): void {
  const box = $('eqSlots'), left = el('div', '', 'col'), right = el('div', '', 'col');
  box.textContent = '';
  SLOTS.forEach((slot, n) => {
    const i = save.worn[slot], b = save.bag[i], q = b ? W.D.equipment[b.id] : null, cell = el('button', '', 'slot');
    cell.dataset.slot = slot; if (q) cell.dataset.i = String(i);
    cell.classList.toggle('sel', q !== null && view.sel === i);
    const txt = el('span', '', 'st');
    txt.append(el('span', TXT.slots[slot], 'sl'));
    const name = el('b', q ? q.name : TXT.slotEmpty); if (q) name.style.color = TIER_COL[q.tier] ?? ''; txt.append(name);
    cell.append(icon(q, !!b?.lock), txt);
    (n < 5 ? left : right).append(cell);
  });
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; cv.className = 'eqHero';
  const ctx = cv.getContext('2d'); if (ctx) drawClassCard(ctx, save.cls);
  const mid = el('div', '', 'mid'); mid.append(cv); if (save.branch === 'dragon' && ui.panel?.back === 'town') mid.append(petButton());
  box.append(left, mid, right);
}

/** The sort buttons and the filter. */
function renderTools(): void {
  const s = $('eqSort'); s.textContent = '';
  s.append(el('span', TXT.bag.sort, 'lb'));
  for (const k of SORTS) { const b = el('button', TXT.bag.sorts[k]); b.dataset.sort = k; b.classList.toggle('on', view.sort === k); b.setAttribute('aria-pressed', String(view.sort === k)); s.append(b); }
  const f = $<HTMLSelectElement>('eqFilter');
  if (!f.options.length) for (const k of FILTERS) f.append(new Option(k === 'all' ? TXT.bag.all : k === 'fits' ? TXT.bag.fits : TXT.slots[k], k));
  f.value = view.filter;
  $('eqFilterL').textContent = TXT.bag.filter;
}

function renderBag(): void {
  const list = $('eqBag'); list.textContent = '';
  const order = bagOrder(view.sort, view.filter);
  for (const i of order) {
    const b = save.bag[i], q = W.D.equipment[b.id], fits = lvFits(q), li = el('li', ''), btn = el('button', '');
    btn.dataset.bag = String(i);
    btn.classList.toggle('low', !fits); btn.classList.toggle('sel', view.sel === i); btn.classList.toggle('worn', isWorn(i));
    const top = el('span', ownName(q, b.lv), 'nm'); top.style.color = TIER_COL[q.tier] ?? ''; top.classList.toggle('grown', gearLv(q) > q.lv);
    const marks = el('span', '', 'mk');
    if (view.fresh.has(i)) { const m = el('i', '', 'new'); m.title = TXT.bag.new; m.setAttribute('aria-label', TXT.bag.new); marks.append(m); }
    if (canWear(i)) { const m = el('i', '', 'fit'); m.title = TXT.bag.fits; m.setAttribute('aria-label', TXT.bag.fits); marks.append(m); }
    const sub = el('span', isWorn(i) ? `${TXT.slots[q.slot]} · ${TXT.wornTag}` : TXT.slots[q.slot], 'bn');
    if (!fits) sub.append(' · ', el('span', fill(TXT.level.need, { 等级: q.lv }), 'need'));
    const txt = el('span', '', 'tx'); txt.append(top, sub);
    btn.append(icon(q, !!b.lock), txt, marks);
    li.append(btn); list.append(li);
  }
  if (!order.length) list.append(el('li', TXT.bag.empty, 'none'));
}

/** The chosen piece: its name, what it gives, what wearing it changes (green more, 酒红 less), and its buttons. */
function renderDetail(): void {
  const box = $('eqDetail'); box.textContent = '';
  const b = save.bag[view.sel], q = b && W.D.equipment[b.id]; box.hidden = !q; if (!q) return;
  const worn = isWorn(view.sel), fits = lvFits(q);
  const nm = el('b', ownName(q, b.lv), 'nm'); nm.style.color = TIER_COL[q.tier] ?? ''; box.append(nm);
  if (view.note) box.append(el('div', view.note, 'note'));
  box.append(el('div', `${TXT.slots[q.slot]} · ${bonusText(q)}`, 'bn'));
  gearBlock(box, q, nm);
  if (q.desc) box.append(el('div', q.desc, 'ds'));
  if (!worn) {
    const d = compareWear(view.sel), cmp = el('div', '', 'cmp');
    for (const k of STAT_KEYS) { const v = d[k]; if (v === undefined) continue; cmp.append(el('span', statText(k, v, true), v > 0 ? 'up' : 'down')); }
    if (cmp.childElementCount) box.append(cmp);
  }
  const row = el('div', '', 'acts');
  if (worn) {
    if (q.slot !== 'weapon') { const u = el('button', TXT.ui.unwear ?? ''); u.dataset.unwear = q.slot; row.append(u); }
  } else {
    const w = el('button', fits ? TXT.bag.wear : fill(TXT.level.need, { 等级: q.lv }), 'pri'); w.id = 'eqWear'; w.disabled = !fits; row.append(w);
  }
  const l = el('button', b.lock ? TXT.bag.unlock : TXT.bag.lock); l.id = 'eqLock'; row.append(l);
  box.append(row);
}

/** How to close the panel, desktop only (BACKLOG 82): on the keyboard, or on the gamepad (BACKLOG 175). */
export function refreshEquipWords(): void { $('eqClose').textContent = onPad() ? TXT.pad.closeEquip : fillWords(TXT.skillsPanel.closeEquip); }
function renderEquip(): void {
  $('eqTitle').textContent = TXT.equipTitle;
  $('eqBagTitle').textContent = TXT.bagTitle;
  refreshEquipWords();
  if (view.sel >= save.bag.length) view.sel = -1;
  renderSlots(); renderStats(); renderTools(); renderBag(); renderDetail();
}

export function installEquip(): void {
  $('ovEquip').addEventListener('click', (e) => {
    const t = e.target as Element, hit = <T extends HTMLElement>(s: string): T | null => t.closest<T>(s);
    let b: HTMLElement | null;
    if ((b = hit('[data-bag]')) || (b = hit('#eqSlots [data-i]'))) { const i = Number(b.dataset.bag ?? b.dataset.i); view.sel = i; view.note = ''; renderEquip(); return; }
    if ((b = hit('[data-sort]'))) { view.sort = b.dataset.sort as BagSort; renderEquip(); return; }
    if (hit('[data-fold]')) { view.fold = !view.fold; renderStats(); return; }
    if (hit('#eqWear')) { const x = save.bag[view.sel], no = x ? cannotWear(W.D.equipment[x.id]) : null; if (no) { view.note = no; renderEquip(); } else if (wear(view.sel)) renderEquip(); return; }
    if ((b = hit('[data-unwear]'))) { if (unwear(b.dataset.unwear as Slot)) renderEquip(); return; }
    if (hit('#eqLock')) { const x = save.bag[view.sel]; if (x && setLock(view.sel, !x.lock)) renderEquip(); }
  });
  // the filter lets go of the keyboard once picked, so I and Esc close the panel again (BACKLOG 82)
  $<HTMLSelectElement>('eqFilter').addEventListener('change', (e) => { const f = e.target as HTMLSelectElement; view.filter = f.value as BagFilter; f.blur(); renderEquip(); });
}
