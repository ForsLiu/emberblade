// Skill info (BACKLOG 77, docs/CLASS.md 技能栏): one DOM box that shows logic/skillInfo.ts for a skill. Desktop: while the
// mouse is over a skill key on the skill bar, the skill card after a star core, a skill name on the 拜师 panel or a skill
// row of the 修炼场 table (any element with `data-tip="K"` or `data-tip="K@branch"`); it goes when the mouse leaves.
// Over a status on the HUD (BACKLOG 236): what it is, logic/statusInfo.ts. The fight does not pause. Touch: only while paused, a long press on a skill key; in K's skill panel, on a skill name (BACKLOG 82). The box sits at a fixed place
// (BACKLOG 80, ui/tipPlace.ts): top right of the view in the fight, beside the panel, top centre on touch.
import type { BranchId, SkillKey } from '../logic/data';
import { isBranchId, isSkillKey } from '../logic/branch';
import { skillInfo, type SkillInfo } from '../logic/skillInfo';
import { passiveInfo } from '../logic/passiveInfo';
import { panelInfo } from '../logic/optionInfo';
import { statusInfo, type StatusRef } from '../logic/statusInfo';
import { pickNow, pointed, swapOpen, type PickId } from '../logic/swap';
import { game, W } from '../logic/state';
import { hudInfo } from '../render/hud';
import { cardInfo } from '../render/absorb';
import { cv, view } from '../render/screen';
import { $ } from './dom';
import { hotAt, hotZones, inBox, tipClear, tipPlace, same, TIP_GAP, type Box } from './tipPlace';
import { onPad } from '../logic/padKeys';
import { focused } from './padFocus';
import { padHold } from './skillPage';
import { ui } from './uiState';

/** `r`: the panel the skill name is on (`panel`); unused for the others. `pas`: a branch's passive instead of a skill (BACKLOG 89). */
/** `opt`: an option of the open 换剑 or 换弹 panel (BACKLOG 235). */
/** `st`: a status on the HUD instead of a skill (BACKLOG 236). */
type Target = { k?: SkillKey; st?: StatusRef; opt?: PickId; b?: BranchId | null; pas?: { b: BranchId; name: string }; r: Box; at: 'fight' | 'panel' | 'touch'; /** the skill's own box on a phone's skill page */ item?: Box };

/** Where the mouse was last seen (CSS px); `on` false once it left the page. */
const mouse = { x: 0, y: 0, on: false };
/** The touch long press: its timer and the key it is on. */
let hold: { timer: number; k: SkillKey } | null = null;
/** What the box shows now (for tests too): the skill, its branch and the text it was built from. */
export const tipInfo = { st: null as StatusRef | null, opt: null as PickId | null, k: null as SkillKey | null, b: null as BranchId | null, pas: null as string | null, sig: '', box: null as Box | null };
/** How long a touch has to stay on a skill key while paused (ms). */
const HOLD_MS = 450;

/** The status being read (BACKLOG 271): the row shuffles as things run out, so it stays this one until the mouse leaves the place it was pointed at. */
let held: { st: StatusRef; r: Box } | null = null;
/** The lower edge of the boss's bar the box hangs under, kept while one thing is read, a status or (306b) a skill: the boss falling does not throw it up over the buttons (BACKLOG 272). */
let hung: { id: string; y: number } | null = null;

const tipEl = (): HTMLElement => $('skillTip');

/** `data-tip` → the key and branch it names ("iceCircle@rune"; no branch: the save's), or a passive ("pas:blood:血怒"). */
function parse(v: string | undefined): { k: SkillKey; b?: BranchId | null; pas?: { b: BranchId; name: string } } | null {
  if (!v) return null;
  if (v.startsWith('pas:')) {
    const [, b, name] = v.split(':');
    return isBranchId(b) && name ? { k: W.D.branches[b].sig as SkillKey, pas: { b, name } } : null;
  }
  const [k, b] = v.split('@');
  if (!isSkillKey(k)) return null;
  return b && isBranchId(b) ? { k, b } : { k };
}

/** The 换剑 or 换弹 panel is open: the cell pointed at, else what is in hand; where a skill of the bar would show. */
function optionTarget(): Target | null {
  const opt = !ui.touchMode && game.mode === 'play' && swapOpen() ? pointed() ?? pickNow() : null;
  return opt ? { k: opt in W.D.branches.saint.core!.weapons! ? 'swap' : 'ammo', opt, r: viewBox(), at: 'fight' } : null;
}

/** The status under (x, y), the one being read first; once that one has run out there is nothing there until the mouse moves. */
function statusAt(x: number, y: number): Target | null {
  const w = hotAt(hotZones(hudInfo.states), held, x, y); if (w === 'gone') return null;
  held = w && { st: { id: w.id, who: w.who }, r: held && same(held.st, w) ? held.r : { x: w.x, y: w.y, w: w.w, h: w.h } };
  return held && { st: held.st, r: held.r, at: 'fight' };
}

/** The skill under (x, y): a key of the desktop skill bar, the skill card (split evenly by its skills), or a `data-tip` element. */
function targetAt(x: number, y: number): Target | null {
  const o = optionTarget(); if (o) { held = null; return o; }
  const el = document.elementFromPoint(x, y); if (el !== cv || ui.curOv) held = null; // a panel over the fight: not on it any more
  if (!el) return null;
  if (el === cv && !ui.curOv) {
    for (const [k, r] of Object.entries(hudInfo.keyRects)) if (isSkillKey(k) && inBox(r, x, y)) return { k, r, at: 'fight' };
    const st = statusAt(x, y); if (st) return st;
    const c = cardInfo.rect;
    if (c && cardInfo.keys.length && inBox(c, x, y)) { const i = Math.min(cardInfo.keys.length - 1, Math.floor((x - c.x) / c.w * cardInfo.keys.length)); return { k: cardInfo.keys[i], r: c, at: 'fight' }; }
    return null;
  }
  return tipOf(el.closest<HTMLElement>('[data-tip]'));
}
/** The info of the skill name `t` is, or holds. */
function tipOf(e: HTMLElement | null): Target | null {
  const t = e?.dataset.tip ? e : e?.querySelector<HTMLElement>('[data-tip]'), p = parse(t?.dataset.tip);
  if (!t || !p) return null;
  const r = (t.closest<HTMLElement>('.panel, #dojo') ?? t).getBoundingClientRect();
  const i = t.getBoundingClientRect();
  return { ...p, r: { x: r.left, y: r.top, w: r.width, h: r.height }, at: 'panel', item: { x: i.left, y: i.top, w: i.width, h: i.height } };
}

/** The game view on screen (CSS px) below the portrait hero strip: where the fight and touch boxes go. */
const viewBox = (): Box => ({ x: view.left, y: view.topPx + view.top * view.css, w: view.w * view.css, h: 0 });

/** The lower edge of the boss's HP bar and what hangs from it (the lamps of 你的影子); undefined with no boss about. */
const underBoss = (): number | undefined => (game.boss && !game.boss.remove && hudInfo.bossBar ? hudInfo.bossBar.y + hudInfo.bossBar.h + (game.boss.tide?.lamps.length ? LAMPS * view.css : 0) : undefined);
/** The row of lamps under that bar, logical px. */
const LAMPS = 11;
/** More rows of text than this go in two columns (BACKLOG 271). */
const ROWS = 9;
/** Two columns when it is long, then lines closer together when it still runs off the window; no line is left out. */
function fold(el: HTMLElement, t: Target): void {
  el.classList.remove('cols', 'tight'); if (t.at !== 'fight' || t.opt) return;
  const rows = [...el.querySelectorAll('p')].reduce((n, p) => n + Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)), 1);
  el.classList.toggle('cols', rows > ROWS && !el.classList.contains('wide'));
  const top = Math.max(viewBox().y, underBoss() ?? 0) + TIP_GAP; el.classList.toggle('tight', top + el.getBoundingClientRect().height + TIP_GAP > innerHeight);
}

/** Where the box goes for target `t` (ui/tipPlace.ts): fixed, whichever skill it is about and wherever the hero is. */
function place(t: Target, w: number, h: number): Box {
  const win = { w: innerWidth, h: innerHeight };
  if (ui.touchMode && ui.curOv === 'ovSkills') { const b = $('skBar').getBoundingClientRect(); return tipClear({ x: b.left, y: b.top, w: b.width, h: b.height }, t.item ?? t.r, w, h, win); }
  if (t.at === 'panel') return tipPlace({ kind: 'panel', panel: t.r }, w, h, win);
  if (t.at === 'fight') {
    const now = t.opt ? undefined : underBoss(), id = t.st ? t.st.id + '/' + (t.st.who ?? '') : t.opt ? '' : 'key ' + t.k; if (!id) hung = null; else if (now !== undefined) hung = { id, y: now }; else if (hung && hung.id !== id) hung = null;
    return tipPlace({ kind: 'fight', view: viewBox(), under: now ?? hung?.y }, w, h, win);
  }
  return tipPlace({ kind: 'touch', view: viewBox() }, w, h, win);
}

const TAIL = 5;
function render(info: Pick<SkillInfo, 'name' | 'lines' | 'blocks'>): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  /** The last few signs of a line stay together: no "秒。" alone in a row of its own (BACKLOG 306b). */
  const tail = (s: string): string => (s.length > TAIL * 2 ? esc(s.slice(0, -TAIL)) + '<span class="end">' + esc(s.slice(-TAIL)) + '</span>' : esc(s));
  const ps = (ls: SkillInfo['lines']): string => ls.map((l) => '<p' + (l.col ? ' class="' + l.col + '"' : '') + '>' + tail(l.text) + '</p>').join('');
  return '<b>' + esc(info.name) + '</b><div class="ls">' + ps(info.lines) + '</div>' + (info.blocks ? '<div class="opts">' + info.blocks.map((b) => '<div>' + ps(b) + '</div>').join('') + '</div>' : '');
}

/** Shows the info of target `t` (rebuilt only when its text changed), or hides the box for null. */
function show(t: Target | null): void {
  const el = tipEl();
  hudInfo.read = null; if (!t) { hung = null; if (!el.hidden) el.hidden = true; tipInfo.k = null; tipInfo.st = null; tipInfo.opt = null; tipInfo.b = null; tipInfo.pas = null; tipInfo.sig = ''; tipInfo.box = null; return; }
  const info = t.st ? statusInfo(t.st) : t.opt ? panelInfo(t.opt) : t.pas ? passiveInfo(t.pas.b, t.pas.name) : t.k ? skillInfo(t.k, t.b === undefined ? undefined : t.b) : null;
  if (!info) { show(null); return; }
  const html = render(info);
  const n = (info as Pick<SkillInfo, 'blocks'>).blocks?.length ?? 0; el.classList.toggle('wide', n > 0); el.classList.toggle('three', n > 4);
  el.hidden = false; if (html !== tipInfo.sig) { el.innerHTML = html; tipInfo.sig = html; el.style.left = el.style.top = '0'; el.style.setProperty('--half', Math.floor(view.w * view.css / 2) + 'px'); fold(el, t); }
  const r = el.getBoundingClientRect(), b = place(t, r.width, r.height);
  el.style.left = Math.round(b.x) + 'px'; el.style.top = Math.round(b.y) + 'px';
  hudInfo.read = t.st ?? null; tipInfo.k = t.k ?? null; tipInfo.st = t.st ?? null; tipInfo.opt = t.opt ?? null; tipInfo.b = t.pas?.b ?? t.b ?? null; tipInfo.pas = t.pas?.name ?? null; tipInfo.box = b;
}

/** Each frame: follows the mouse (keys move and numbers change while it rests); a touch tip stays until the game resumes. */
export function updateSkillTip(): void {
  if (carrying) { if (tipInfo.sig) show(null); return; } // a skill being dragged in the skill page (BACKLOG 84)
  const o = optionTarget(); if (o) { show(o); return; }
  if (onPad() && !hold) { show(padHold() ? null : tipOf(focused())); return; } // the skill under the gamepad's frame (BACKLOG 175)
  if (hold || (ui.touchMode && tipInfo.sig)) { if (!touchTips()) { cancelHold(); show(null); } return; }
  if (ui.touchMode || !mouse.on) { if (tipInfo.sig) show(null); return; }
  point(mouse.x, mouse.y);
}
/** The info of what is under the mouse; over the fight the arrow turns into a question mark where there is something to read (BACKLOG 271). */
function point(x: number, y: number): void { const t = targetAt(x, y); show(t); cv.style.cursor = tipInfo.sig && t && !t.opt && t.at === 'fight' ? 'help' : ''; }

/** Touch tips work while paused (skill keys) and in K's skill panel (skill names; BACKLOG 82). */
const touchTips = (): boolean => (game.mode === 'pause' && ui.curOv === 'ovPause') || ui.curOv === 'ovSkills';

function cancelHold(): void { if (hold) { clearTimeout(hold.timer); hold = null; } }

/** Touch while paused: a long press on a skill key shows its info; any other touch hides it. */
function onPointerDown(e: PointerEvent): void {
  if (e.pointerType === 'mouse') return;
  cancelHold(); if (tipInfo.sig) show(null);
  if (!touchTips()) return;
  const t = e.target as Element | null;
  if (ui.curOv === 'ovSkills') { // K's skill panel: a long press on a skill name, the box at the touch place (top centre)
    const n = t?.closest<HTMLElement>('[data-tip]'), p = parse(n?.dataset.tip); if (!n || !p) return;
    hold = { k: p.k, timer: window.setTimeout(() => {
      hold = null; const r = n.getBoundingClientRect();
      show({ ...p, r: { x: r.left, y: r.top, w: r.width, h: r.height }, at: 'touch' });
    }, HOLD_MS) };
    return;
  }
  const b = t?.closest<HTMLElement>('.b[data-k]'), k = b?.dataset.k;
  if (!b || !k || !isSkillKey(k) || b.hidden) return;
  e.preventDefault();
  hold = { k, timer: window.setTimeout(() => {
    hold = null; const r = b.getBoundingClientRect();
    show({ k, r: { x: r.left, y: r.top, w: r.width, h: r.height }, at: 'touch' });
  }, HOLD_MS) };
}

/** The skill page is carrying a skill (BACKLOG 84): no info box meanwhile (the mouse stops reporting moves while dragging). */
let carrying = false;
export function setCarrying(on: boolean): void { carrying = on; if (on) { cancelHold(); show(null); } }

export function installSkillTip(): void {
  addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; if (!ui.touchMode && !onPad()) { if (held && !hudInfo.states.some((s) => same(s, held!.st))) held = null; point(mouse.x, mouse.y); } });
  document.documentElement.addEventListener('mouseleave', () => { mouse.on = false; held = null; show(null); });
  addEventListener('pointerdown', onPointerDown, true);
  const end = (): void => cancelHold();
  addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
}
