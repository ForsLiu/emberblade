// 蒂莉的糖摊 (出售, 回购) and the forge's 分解 tab (BACKLOG 70, docs/STORY.md M3.5 用的文案, docs/ART.md 蒂莉的糖摊 /
// 铁匠铺的分解栏). Every rule is in logic/shop.ts; this file only lists pieces and wires the buttons.
import { W, save } from '../logic/state';
import { TIER_COL } from '../logic/consts';
import { fill, fmt, TXT } from '../logic/text';
import { SLOTS, type Slot } from '../logic/data';
import { bagOrder, isWorn } from '../logic/bag';
import { breakOne, breakYield, bulk, bulkPick, buyBack, canBuy, canLet, sellOne, sellPrice, SET_PIECE, type ShopFilter } from '../logic/shop';
import { fullArmorSet } from '../logic/sets';
import { storyLine } from '../logic/story';
import { drawPortrait, PIC_W, PIC_H } from '../render/townPeople';
import { drawMatIcon, MAT } from '../render/gearIcons';
import { el, icon, itemName } from './equip';
import { $ } from './dom';
import { showOv } from './overlays';

type ShopTab = 'sell' | 'back';
type ForgeTab = 'forge' | 'smash';
/** What each panel shows; the filters stay between openings. */
// The shop's 品级 filter starts on 普通 (BACKLOG 99: one click once sold 40 稀有); `sure` is the 一键出售 button
// having been clicked once (docs/STORY.md M3.5 遗留的小修: the second click sells).
const view: { shop: ShopTab; forge: ForgeTab; sf: ShopFilter; ff: ShopFilter; ask: number; sure: boolean } = { shop: 'sell', forge: 'forge', sf: { tier: 0, slot: 'all' }, ff: { tier: -1, slot: 'all' }, ask: -1, sure: false };

const matText = (mat: number, n: number): string => fill(TXT.mat, { 材料名: TXT.mats[mat] ?? '', 数量: n });
function portrait(id: string, who: string): void {
  const cv = $<HTMLCanvasElement>(id); cv.width = PIC_W; cv.height = PIC_H;
  const ctx = cv.getContext('2d'); if (ctx) drawPortrait(ctx, who);
}

/** The 品级 and 部位 filters (全部 first), written into `box`. */
function tools(box: HTMLElement, f: ShopFilter): void {
  box.textContent = '';
  const pick = (label: string, opts: [string, string][], val: string, key: 'tier' | 'slot'): HTMLLabelElement => {
    const l = el('label', ''), s = document.createElement('select');
    for (const [v, t] of opts) s.append(new Option(t, v));
    s.value = val; s.dataset.f = key; l.append(el('span', label), ' ', s);
    return l;
  };
  box.append(
    el('span', TXT.bag.filter, 'lb'),
    pick(TXT.bag.sorts.tier, [['-1', TXT.bag.all], ...TXT.tiers.map((t, i): [string, string] => [String(i), t])], String(f.tier), 'tier'),
    pick(TXT.bag.sorts.slot, [['all', TXT.bag.all], ...SLOTS.map((s): [string, string] => [s, TXT.slots[s]])], f.slot, 'slot'),
  );
}
/** Bag indices passing `f`, by grade then level (the worn and locked ones too: they show, but their button is off). */
function listed(f: ShopFilter): number[] {
  return bagOrder('tier').filter((i) => { const q = W.D.equipment[save.bag[i].id]; return (f.tier < 0 || q.tier === f.tier) && (f.slot === 'all' || q.slot === f.slot); });
}
/** One row: the piece's icon and name, its slot (and 穿着), and the action button. */
function row(i: number, label: string, attr: string): HTMLLIElement {
  const b = save.bag[i], q = W.D.equipment[b.id], li = el('li', ''), r = el('div', '', 'tr');
  const nm = el('span', itemName(q, b.lv), 'nm'); nm.style.color = TIER_COL[q.tier] ?? '';
  const tx = el('span', '', 'tx'); tx.append(nm, el('span', isWorn(i) ? `${TXT.slots[q.slot]} · ${TXT.wornTag}` : TXT.slots[q.slot], 'bn'));
  const btn = el('button', label); btn.dataset[attr] = String(i); btn.disabled = !canLet(i);
  r.append(icon(q, !!b.lock), tx, btn); li.append(r);
  return li;
}

// ---- 蒂莉的糖摊 ----

export function showShop(): void { view.shop = 'sell'; view.sure = false; renderShop(); showOv('ovShop'); }
function renderShop(): void {
  portrait('shPic', W.D.props.shop);
  $('shTitle').textContent = TXT.shop.title;
  // M5 (docs/STORY.md 落星镇里会提到装备的两句): a whole armor set worn, 蒂莉 says so instead
  $('shLine').textContent = fullArmorSet() ? storyLine('shop.set')?.text ?? TXT.shop.line : TXT.shop.line;
  $('shTabSell').textContent = TXT.shop.sellTab; $('shTabBack').textContent = TXT.shop.backTab;
  for (const [t, id] of [['sell', 'shTabSell'], ['back', 'shTabBack']] as const) { $(id).classList.toggle('on', view.shop === t); $(id).setAttribute('aria-selected', String(view.shop === t)); }
  $('shSell').hidden = view.shop !== 'sell'; $('shBack').hidden = view.shop !== 'back';
  $('shGold').textContent = fmt(TXT.hudGold, { gold: save.gold });
  if (view.shop === 'sell') {
    tools($('shTools'), view.sf);
    const list = $('shList'), ix = listed(view.sf); list.textContent = '';
    for (const i of ix) list.append(row(i, fill(TXT.shop.sell, { 价钱: sellPrice(i) }), 'sell'));
    if (!ix.length) list.append(el('li', TXT.bag.empty, 'none'));
    const n = bulkPick(view.sf).length, all = $<HTMLButtonElement>('shAll');
    if (!n) view.sure = false;
    all.textContent = fill(view.sure ? TXT.shop.sellAllAsk : TXT.shop.sellAll, { 件数: n }); all.disabled = !n;
    $('shNoEpic').textContent = TXT.shop.noEpic;
  } else {
    const list = $('shBuy'); list.textContent = '';
    save.buyback.forEach((s, k) => {
      const q = W.D.equipment[s.e.id], li = el('li', ''), r = el('div', '', 'tr');
      const nm = el('span', itemName(q, s.e.lv), 'nm'); nm.style.color = TIER_COL[q.tier] ?? '';
      const tx = el('span', '', 'tx'); tx.append(nm, el('span', TXT.slots[q.slot], 'bn'));
      const btn = el('button', s.n > 0 ? fill(TXT.shop.buyMat, { 材料名: TXT.mats[s.mat] ?? '', 数量: s.n }) : fill(TXT.shop.buyGold, { 价钱: s.gold }));
      btn.dataset.buy = String(k); btn.disabled = !canBuy(k);
      r.append(icon(q, !!s.e.lock), tx, btn); li.append(r); list.append(li);
    });
    if (!save.buyback.length) list.append(el('li', TXT.shop.empty, 'none'));
    $('shRecent').textContent = fill(TXT.shop.recent, { 数量: save.buyback.length });
  }
}

// ---- the forge: 强化 and 分解 tabs ----

/** A material's icon (docs/ART.md 材料: shown with ×{数量} in the forge panels). */
export function matIcon(t: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = MAT;
  const ctx = cv.getContext('2d'); if (ctx) drawMatIcon(ctx, t);
  return cv;
}
/** The five materials the save holds, icon and "{材料名} ×{数量}", into `box` (both forge tabs). */
export function matRow(box: HTMLElement): void {
  box.textContent = '';
  TXT.mats.forEach((_, t) => { const s = el('span', '', 'mat'); s.append(matIcon(t), el('span', matText(t, save.mats[t] ?? 0))); s.dataset.mat = String(t); box.append(s); });
}

/** Shows the forge on its 强化 tab (`renderForge`: the 强化 tab's own text, in ui/town.ts). */
export function forgeTabs(renderForge: () => void): void {
  portrait('fPic', W.D.props.forge);
  $('fTabForge').textContent = TXT.smash.forgeTab; $('fTabSmash').textContent = TXT.smash.tab;
  for (const [t, id] of [['forge', 'fTabForge'], ['smash', 'fTabSmash']] as const) { $(id).classList.toggle('on', view.forge === t); $(id).setAttribute('aria-selected', String(view.forge === t)); }
  $('fForgePane').hidden = view.forge !== 'forge'; $('fSmashPane').hidden = view.forge !== 'smash';
  if (view.forge === 'forge') renderForge(); else renderSmash();
}
let reForge: () => void = () => {};
export function openForge(renderForge: () => void): void { reForge = renderForge; view.forge = 'forge'; view.ask = -1; forgeTabs(renderForge); }

function renderSmash(): void {
  $('smLine').textContent = TXT.smash.line;
  matRow($('smMats'));
  tools($('smTools'), view.ff);
  const list = $('smList'), ix = listed(view.ff); list.textContent = '';
  for (const i of ix) { const y = breakYield(i); list.append(row(i, fill(TXT.smash.one, { 材料名: TXT.mats[y.mat] ?? '', 数量: y.n }), 'smash')); }
  if (!ix.length) list.append(el('li', TXT.bag.empty, 'none'));
  const n = bulkPick(view.ff).length, all = $<HTMLButtonElement>('smAll');
  all.textContent = fill(TXT.smash.all, { 件数: n }); all.disabled = !n;
  // the 史诗 confirm takes the place of the bulk button while it is up
  const ask = $('smAsk'); ask.hidden = view.ask < 0; $('smAllRow').hidden = view.ask >= 0;
  $('smNoEpic').textContent = TXT.smash.noEpic;
  const aq = save.bag[view.ask], at = aq ? W.D.equipment[aq.id]?.tier : -1;
  $('smAskT').textContent = at === SET_PIECE ? TXT.smash.askSet : TXT.smash.ask; $('smYes').textContent = TXT.smash.yes; $('smNo').textContent = TXT.smash.no;
}

export function installShop(): void {
  const setF = (f: ShopFilter, t: HTMLSelectElement): void => { if (t.dataset.f === 'tier') f.tier = Number(t.value); else f.slot = t.value as Slot | 'all'; t.blur(); };
  $('ovShop').addEventListener('change', (e) => { const t = e.target as HTMLSelectElement; if (t.dataset.f) { setF(view.sf, t); view.sure = false; renderShop(); } });
  $('ovForge').addEventListener('change', (e) => { const t = e.target as HTMLSelectElement; if (t.dataset.f) { setF(view.ff, t); renderSmash(); } });
  $('ovShop').addEventListener('click', (e) => {
    const t = e.target as Element, hit = (s: string): HTMLElement | null => t.closest<HTMLElement>(s);
    let b: HTMLElement | null;
    if (hit('#shTabSell')) { view.shop = 'sell'; view.sure = false; }
    else if (hit('#shTabBack')) { view.shop = 'back'; view.sure = false; }
    else if ((b = hit('[data-sell]'))) { sellOne(Number(b.dataset.sell)); view.sure = false; }
    else if ((b = hit('[data-buy]'))) buyBack(Number(b.dataset.buy));
    else if (hit('#shAll')) { if (view.sure) bulk(view.sf, false); view.sure = !view.sure; }
    else return;
    renderShop();
  });
  $('ovForge').addEventListener('click', (e) => {
    const t = e.target as Element, hit = (s: string): HTMLElement | null => t.closest<HTMLElement>(s);
    let b: HTMLElement | null;
    if (hit('#fTabForge')) { view.forge = 'forge'; view.ask = -1; }
    else if (hit('#fTabSmash')) view.forge = 'smash';
    else if ((b = hit('[data-smash]'))) { const i = Number(b.dataset.smash); view.ask = breakOne(i) === 'ask' ? i : -1; }
    else if (hit('#smYes')) { if (view.ask >= 0) breakOne(view.ask, true); view.ask = -1; }
    else if (hit('#smNo')) view.ask = -1;
    else if (hit('#smAll')) bulk(view.ff, true);
    else return;
    forgeTabs(reForge);
  });
}
