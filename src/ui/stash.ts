// 公会仓库 (BACKLOG 226, docs/STORY.md M8 用的文案·落星镇「仓库」, docs/ART.md 公会仓库): the bag on the left, the cupboard on the
// right (two tabs in portrait), sorted and filtered together, written as in the bag. Every rule is in logic/stash.ts.
import { W, save, type BagEntry } from '../logic/state';
import { TIER_COL } from '../logic/consts';
import { fill, TXT } from '../logic/text';
import { bagOrder, FILTERS, isWorn, SORTS, type BagFilter, type BagSort } from '../logic/bag';
import { canLet } from '../logic/shop';
import { canTake, stashPut, stashShown, stashTake } from '../logic/stash';
import { roster } from '../logic/roster';
import { classOf } from '../logic/classes';
import { lvFits } from '../logic/heroStats';
import { faceOn } from '../render/faces';
import { el, icon, ownName } from './equip';
import { $ } from './dom';
import { showOv } from './overlays';
import { stored, writeSaveToStorage } from './persist';

/** The sort and the filter stay between openings. `failed`: the last piece could not be stored, so it did not move. */
const view: { tab: 'put' | 'take'; sort: BagSort; filter: BagFilter; failed: boolean } = { tab: 'put', sort: 'slot', filter: 'all', failed: false };

export function showStash(): void { if (!stashShown()) return; Object.assign(view, { tab: 'put', failed: false }); render(); showOv('ovStash'); }

/** Piece `i` of `list`: icon, name, its slot (穿着, or the level it needs), and the button; another class's weapon says whose it is. */
function row(list: readonly BagEntry[], i: number, attr: 'put' | 'take', can: boolean): HTMLLIElement {
  const b = list[i], q = W.D.equipment[b.id], li = el('li', ''), r = el('div', '', 'tr'), tx = el('span', '', 'tx'), nm = el('span', ownName(q, b.lv).replace(/Lv /g, 'Lv\u00a0'), 'nm');
  nm.style.color = TIER_COL[q.tier] ?? '';
  const not = attr === 'take' && !can, sub = el('span', not ? fill(TXT.stash.other, { 职业: classOf(q.cls ?? '').name }) : TXT.slots[q.slot], 'bn');
  if (attr === 'put' && isWorn(i)) sub.append(` · ${TXT.wornTag}`);
  if (!not && !lvFits(q)) sub.append(' · ', el('span', fill(TXT.level.need, { 等级: q.lv }), 'need'));
  tx.append(nm, sub); r.classList.toggle('not', not);
  const btn = el('button', TXT.stash[attr]); btn.dataset[attr] = String(i); btn.disabled = !can;
  r.append(icon(q, !!b.lock), tx, btn); li.append(r); return li;
}

function lists(): void {
  for (const [id, list, attr, can] of [['stashBag', save.bag, 'put', canLet], ['stashList', roster.data.stash, 'take', canTake]] as const) {
    const ul = $(id), at = ul.scrollTop, ix = bagOrder(view.sort, view.filter, list);
    ul.replaceChildren(...ix.map((i) => row(list, i, attr, can(i))), ...(ix.length ? [] : [el('li', TXT.bag.empty, 'none')])); ul.scrollTop = at;
  }
}

function render(): void {
  const T = TXT.stash; faceOn($<HTMLCanvasElement>('stashPic'), 'pip');
  $('stashTitle').textContent = T.title; $('stashLine').textContent = T.line;
  $('ovStash').dataset.tab = view.tab;
  for (const [t, id, h] of [['put', 'stashTabPut', 'stashPutT'], ['take', 'stashTabTake', 'stashTakeT']] as const) {
    const b = $(id); b.textContent = $(h).textContent = T[t]; b.classList.toggle('on', view.tab === t); b.setAttribute('aria-selected', String(view.tab === t));
  }
  $('stashSort').replaceChildren(el('span', TXT.bag.sort, 'lb'), ...SORTS.map((k) => { const b = el('button', TXT.bag.sorts[k]); b.dataset.sort = k; b.classList.toggle('on', view.sort === k); b.setAttribute('aria-pressed', String(view.sort === k)); return b; }));
  const f = $<HTMLSelectElement>('stashFilter');
  if (!f.options.length) for (const k of FILTERS) f.append(new Option(k === 'all' ? TXT.bag.all : k === 'fits' ? TXT.bag.fits : TXT.slots[k], k));
  f.value = view.filter; $('stashFilterL').textContent = TXT.bag.filter;
  $('stashNote').textContent = !view.failed ? T.note : stored.note === 'other' ? TXT.saveOther[0] : TXT.saveNote[stored.note === 'newer' ? 'newer' : 'blocked'];
  if (view.failed) $('otherPage').hidden = true; // said once: here, not over the panel too (BACKLOG 227)
  lists();
}

export function installStash(): void {
  const p = $('ovStash'), f = $<HTMLSelectElement>('stashFilter');
  p.addEventListener('click', (e) => {
    const hit = (s: string): HTMLElement | null => (e.target as Element).closest<HTMLElement>(s); let b: HTMLElement | null;
    if (hit('#stashTabPut')) view.tab = 'put';
    else if (hit('#stashTabTake')) view.tab = 'take';
    else if ((b = hit('[data-sort]'))) view.sort = b.dataset.sort as BagSort;
    else if ((b = hit('[data-put]'))) view.failed = !stashPut(Number(b.dataset.put), writeSaveToStorage);
    else if ((b = hit('[data-take]'))) view.failed = !stashTake(Number(b.dataset.take), writeSaveToStorage);
    else return;
    render();
  });
  f.addEventListener('change', () => { view.filter = f.value as BagFilter; f.blur(); render(); }); // (lets go of the keyboard, as the bag's does)
}
