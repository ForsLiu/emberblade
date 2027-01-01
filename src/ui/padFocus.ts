// The gamepad's focus on the menus (BACKLOG 175, SPEC M6 15., docs/ART.md 手柄的焦点框): four ivory corners round one button of
// the panel shown; the stick or the cross moves it (logic/padNav.ts), A presses it, B goes back. It is a class on the
// element, not the browser's focus: panels are rebuilt after every press, and the frame has to find its place again.
import { nameBack } from './naming';
import { nextBox, type NavBox } from '../logic/padNav';
import { game } from '../logic/state';
import { onPad } from '../logic/padKeys';
import type { Dir } from '../logic/swap';
import { $ } from './dom';
import { ui } from './uiState';
import { followHeld, padDrop, padHold, padTake } from './skillPage';
import { stopWaiting } from './settings';

/** What can have the focus. (The skill page's slots and learned skills are not buttons: they are picked up and put down.) */
const CAN = 'button,select,input[type=range],[role=button],#skBar [data-slot],#skList [data-drag]';
/** Where the focus starts on a panel, when not on its highlighted button. */
const START: Record<string, string> = { ovEquip: '#eqBag button', ovSkills: '#skList [data-drag]', ovSettings: '#stTabs .on', ovForge: '#fTabForge', ovShop: '#shTabSell', ovStash: '#ovStash .bag button:not(:disabled)', ovWell: '#wlRows button:not(:disabled)' };
/** B presses the first of these that shows. */
const BACK = ['#smNo', '#cfNo', '#wqStay', '#pkNo', '#pkBack', '[data-act="resume"]', '[data-act="panelBack"]', '[data-act="back"]', '[data-t="back"]'];
/** Sells or breaks everything shown: the focus is only ever moved there by hand. */
const BULK = ['smAll', 'shAll'];
/** Menus come back to from another panel: the focus is where it was. */
const KEEP = ['ovTitle', 'ovTown', 'ovPause', 'ovRoster', 'ovSelect'];

/** `row`: which row of a list of pieces (`.bag`) it is on, -1 off one, `asked` the one 分解 last asked about: selling or breaking one moves the others up. */
const F = { ov: null as string | null, el: null as HTMLElement | null, sig: '', box: null as NavBox | null, list: '', row: -1, asked: 0 };
const kept = new Map<string, string>();

/** A row's button stands for the whole row. */
const navBox = (e: Element): NavBox => boxOf(e.closest('.bag li') ?? e);
const rowsOf = (all: HTMLElement[], list: string): HTMLElement[] => all.filter((e) => e.closest('.bag')?.id === list);
const boxOf = (e: Element): NavBox => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
/** Tells an element from the others after its panel was rebuilt: its id, else its data and words. */
const sigOf = (e: HTMLElement): string => (e.id ? '#' + e.id : e.tagName + JSON.stringify({ ...e.dataset }));
const shows = (e: Element): boolean => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const panel = (): HTMLElement | null => (ui.curOv ? $(ui.curOv) : null);
/** A page turned by pressing anywhere on it (the story lines, the credits): only what is in sight can have the focus. */
const pageAct = (p: HTMLElement): boolean => !!p.dataset.act;
function choices(p: HTMLElement): HTMLElement[] {
  return [...p.querySelectorAll<HTMLElement>(CAN)].filter((e) => {
    if ((e as HTMLButtonElement).disabled || e.getAttribute('aria-disabled') === 'true' || !shows(e)) return false;
    if (!pageAct(p)) return true;
    const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight;
  });
}

function mark(e: HTMLElement | null): void {
  if (F.el !== e) F.el?.classList.remove('padfocus');
  F.el = e; F.sig = e ? sigOf(e) : ''; F.box = e ? boxOf(e) : null;
  F.list = e?.closest('.bag')?.id ?? ''; F.row = F.list ? rowsOf(choices(panel()!), F.list).indexOf(e!) : -1;
  if (e && F.ov && KEEP.includes(F.ov)) kept.set(F.ov, F.sig);
}
const same = (all: HTMLElement[], sig: string): HTMLElement | undefined => all.find((e) => sigOf(e) === sig);

/** Each frame: the frame stays on its button, finds it again after a rebuild (else the nearest one), and starts anew on a new panel. */
export function updateFocus(): void {
  const p = panel(); if (game.mode === 'play' && !ui.curOv) kept.clear();
  if (!onPad() || !p) { if (F.el) F.el.classList.remove('padfocus'); if (!p) { F.ov = null; F.el = null; } corners(); return; }
  const all = choices(p);
  if (F.ov !== p.id) {
    F.ov = p.id; const k = kept.get(p.id), s = START[p.id];
    mark((k && same(all, k)) || (s ? all.find((e) => e.matches(s)) : undefined) || all.find((e) => e.classList.contains('pri')) || all[0] || null);
    if (all.length > 1) see(F.el); // (a page with one button, 操作说明 or the result, is read from its top)
  } else if (!F.el || !all.includes(F.el)) {
    const b = F.box, near = (): HTMLElement | undefined => (b ? all.filter((e) => !BULK.includes(e.id)).map((e) => ({ e, r: boxOf(e) })).sort((m, n) => dist(b, m.r) - dist(b, n.r))[0]?.e : all[0]);
    // 拆 or 留着 answered: back to the row it was about. (The bag's own rows keep their numbers.)
    const ask = F.sig === '#smYes' || F.sig === '#smNo', rows = ask ? rowsOf(all, 'smList') : F.list && F.list !== 'eqBag' ? rowsOf(all, F.list) : [];
    mark(rows[Math.min(ask ? F.asked : F.row, rows.length - 1)] ?? same(all, F.sig) ?? near() ?? null); see(F.el);
  } else F.box = boxOf(F.el);
  if (F.el && !F.el.classList.contains('padfocus')) F.el.classList.add('padfocus');
  followHeld(F.el); corners();
}
const dist = (a: NavBox, b: NavBox): number => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2);
const see = (e: HTMLElement | null): void => e?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
/** The button with the frame (its skill's info shows, ui/skillTip.ts). */
export const focused = (): HTMLElement | null => (onPad() && F.el?.isConnected ? F.el : null);

/** The lists around `e` that scroll, the inmost first. */
function scrollers(e: Element, p: HTMLElement): HTMLElement[] {
  const l: HTMLElement[] = [];
  for (let q = e.parentElement; q && p.contains(q); q = q.parentElement) if (scrolls(q)) l.push(q);
  return l;
}
const scrolls = (e: HTMLElement): boolean => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY);

export function moveFocus(d: Dir): void {
  const p = panel(), at = F.el; if (!p) return;
  if (at instanceof HTMLInputElement && (d === 'left' || d === 'right')) { // a volume
    if (d === 'left') at.stepDown(); else at.stepUp();
    for (const t of ['input', 'change']) at.dispatchEvent(new Event(t, { bubbles: true }));
    return;
  }
  // a row scrolled out of its list is only reached from inside that list
  const mine = at ? scrollers(at, p) : [], all = choices(p).filter((e) => e !== at && scrollers(e, p).every((s) => mine.includes(s) || meets(boxOf(s), boxOf(e))));
  // up and down go through the list it is in to its end before anything beside or below the list
  const inner = mine.length && (d === 'up' || d === 'down') ? all.filter((e) => mine[0].contains(e)) : [];
  for (const l of [inner, all]) { const i = at ? nextBox(navBox(at), l.map(navBox), d, p.id === 'ovEquip' || p.id === 'ovStash') : l.length ? 0 : -1; if (i >= 0) { mark(l[i]); see(l[i]); return; } }
  if (d === 'left' || d === 'right') return;
  // nothing further that way: what is long is read by scrolling
  for (const s of [...mine, p.querySelector<HTMLElement>('.panel'), ...p.querySelectorAll<HTMLElement>('.panel *')]) {
    if (!s || !scrolls(s)) continue;
    const was = s.scrollTop; s.scrollTop += d === 'up' ? -SCROLL : SCROLL; if (s.scrollTop !== was) return;
  }
}
/** How far (CSS px) one push scrolls a long text. */
const SCROLL = 60;
const meets = (a: NavBox, b: NavBox): boolean => b.x + b.w / 2 >= a.x && b.x + b.w / 2 <= a.x + a.w && b.y + b.h / 2 >= a.y && b.y + b.h / 2 <= a.y + a.h;

/** LB, RB (`s` −1, 1): a long list goes on by as much of it as shows, the focus to the row there; a long text scrolls (BACKLOG 183b). */
export function pageFocus(s: -1 | 1): void {
  const p = panel(), at = F.el; if (!p) return;
  const l = (at ? scrollers(at, p) : [])[0] ?? [...p.querySelectorAll<HTMLElement>('.panel, .panel *')].find(scrolls); if (!l) return;
  const rows = choices(p).filter((e) => l.contains(e)), box = boxOf(l), from = at && l.contains(at) ? boxOf(at) : { ...box, h: 0 };
  if (!rows.length) { l.scrollTop += s * l.clientHeight * PAGE; return; }
  const y = from.y + from.h / 2 + s * l.clientHeight * PAGE, off = (e: HTMLElement): number => { const r = boxOf(e); return Math.abs(r.y + r.h / 2 - y) * 4 + Math.abs(r.x + r.w / 2 - from.x - from.w / 2); };
  const to = rows.reduce((a, b) => (off(b) < off(a) ? b : a)); mark(to); see(to);
}
/** How much of a list one page is. */
const PAGE = 0.85;

/** The four corners round the focus (docs/ART.md 手柄的焦点框): a layer of its own, so no list cuts it off. */
function corners(): void {
  const c = $('padMark'), e = F.el, on = !!e && e.classList.contains('padfocus') && e.isConnected; if (c.hidden === on) c.hidden = !on; if (!on) return;
  const r = e!.getBoundingClientRect(), g = e!.matches('.bag *, .kRow, .slot, .skSlot, #skList *, .eqStats *') ? -2 : 3; // a row's lie inside it
  Object.assign(c.style, { left: `${r.left - g}px`, top: `${r.top - g}px`, width: `${r.width + g * 2}px`, height: `${r.height + g * 2}px` });
}

/** A: presses the button with the frame. */
export function pressFocus(): void {
  const p = panel(), e = F.el; if (!p) return;
  if (!e) { if (pageAct(p)) p.click(); return; } // the next line; the credits faster
  if (p.id === 'ovSkills') {
    if (padHold()) { const to = e.dataset.slot; padDrop(to === undefined ? null : Number(to)); if (!e.closest('.row')) return; }
    else if (e.dataset.drag) { if (padTake(e) && e.dataset.slot === undefined) toBar(p); return; } else if (e.dataset.slot !== undefined) return;
  }
  if (e instanceof HTMLSelectElement) { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (e instanceof HTMLInputElement) return;
  const bag = e.dataset.bag !== undefined, wear = e.id === 'eqWear', to = (s: string): void => { const b = p.querySelector<HTMLButtonElement>(s); if (b && shows(b) && !b.disabled) { mark(b); see(b); } };
  if (e.dataset.smash) F.asked = F.row;
  e.click(); if (ui.curOv !== p.id) return;
  // a piece picked: on to 穿上; put on: back to its row; 神器 about to be broken: 留着
  if (bag) to('#eqWear'); else if (wear && !p.querySelector('#eqWear')) to('#eqBag .sel'); else if (e.dataset.smash) to('#smNo');
}
/** A skill picked up from the list: on to the bar, the first empty slot. */
function toBar(p: HTMLElement): void { const s = p.querySelector<HTMLElement>('#skBar .empty') ?? p.querySelector<HTMLElement>('#skBar [data-slot]'); if (s) mark(s); }

/** B: puts down what is carried, stops waiting for a key, or goes back; nothing on a menu with no way back. */
export function backFocus(): void {
  const p = panel(); if (!p) return;
  if (p.id === 'ovSkills' && padHold()) { padDrop(undefined); return; }
  if (p.id === 'ovSettings' && stopWaiting()) return; if (p.id === 'ovName') { nameBack(); return; } // (BACKLOG 325)
  for (const s of BACK) { const b = [...p.querySelectorAll<HTMLButtonElement>(s)].find((e) => shows(e) && !e.disabled); if (b) { b.click(); return; } }
}
