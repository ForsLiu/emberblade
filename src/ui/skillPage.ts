// The skill page (SPEC M3.6 2., BACKLOG 84, docs/ART.md 技能页): K, 落星镇's 技能 and the pause menu's 技能 open it. On top
// the 14 slots of the skill bar (two rows, like the fight's); below every skill by school (learned ones bright, the rest
// greyed with the level and where they come from), the hero's school last with its passives; then the fixed-key moves.
// A learned skill is dragged with the mouse, or picked up by a long touch (`skillbar.hold` seconds): into a slot, between
// slots (they swap), or out of the slots (that slot is left empty). Names still show their info (ui/skillTip.ts).
import { SCHOOLS } from '../logic/skillSchema';
import type { BranchId, School, SkillKey } from '../logic/data';
import { classSkill, myBranches } from '../logic/heroClass';
import { ownMoves } from '../logic/branch';
import { gearSkillLines } from '../logic/gearInfo';
import { game, save, W, writeSave } from '../logic/state';
import { knows, learned } from '../logic/absorb';
import { barName, schoolName, skillIds, skillSpec } from '../logic/branch';
import { barNow, dropSkill } from '../logic/skillbar';
import { skillLv } from '../logic/level';
import { fromLine } from '../logic/skillInfo';
import { fill, TXT } from '../logic/text';
import { $ } from './dom';
import { fillWords, onPad, slotWord } from '../logic/padKeys';
import { ui } from './uiState';
import { setCarrying } from './skillTip';
import { passiveLine } from './passiveLine';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e;
}

/** The 14 slots, in the fight bar's two rows. */
function renderBar(): void {
  const B = W.D.skillbar, bar = barNow(), box = $('skBar'); box.textContent = '';
  for (const row of B.rows) for (const i of row) {
    const k = bar[i] ?? null, sk = k ? skillSpec(k) : undefined, on = !!k && !!sk && learned(k);
    const d = el('div', '', 'skSlot'); d.dataset.slot = String(i);
    d.append(el('small', slotWord(i)));
    if (on) {
      const nm = el('span', barName(k)); nm.dataset.tip = k; d.append(nm);
      d.dataset.drag = k; if (!knows(k)) d.classList.add('lvlow');
    } else { d.classList.add('empty'); d.append(el('span', TXT.skillsPanel.empty)); }
    box.append(d);
  }
}

/** The schools in order: 通用, the hero's own branch, then the class's others. */
function schools(): School[] {
  const own = save.branch, mine: School[] = ['common', ...(own ? [own] : []), ...myBranches().filter((b) => b !== own)];
  // the basic skills of a branch not made yet (BACKLOG 204) are there too
  return [...new Set([...mine, ...SCHOOLS.filter((s) => skillIds().some((k) => classSkill(k) && W.D.skills[k].school === s))])];
}

/** Every skill of the hero's class by school (the default order of `skillbar.order`). */
function renderList(): void {
  const T = TXT.skillsPanel, bar = barNow(), list = $('skList'); list.textContent = '';
  for (const sc of schools()) {
    const ids = W.D.skillbar.order.filter((k) => classSkill(k) && skillSpec(k)?.school === sc);
    const extra = skillIds().filter((k) => classSkill(k) && skillSpec(k)?.school === sc && !ids.includes(k));
    list.append(el('h4', schoolName(sc), 'skGroup'));
    const ul = el('ul', '', 'skList');
    for (const k of [...ids, ...extra]) {
      const sk = skillSpec(k); if (!sk) continue;
      const li = el('li', ''); li.dataset.row = k;
      const nm = el('span', String(sk.name), 'tipName'); nm.dataset.tip = k;
      if (learned(k)) {
        if (!sk.teaches) li.dataset.drag = k;
        const at = bar.indexOf(k);
        li.append(el('kbd', at >= 0 ? slotWord(at) : '—'), nm);
        if (at < 0) li.append(el('span', sk.teaches ? TXT.pick.shapes.wing.listed : T.notOnBar, 'nb'));
        if (!knows(k)) { li.classList.add('low'); li.append(el('span', fill(TXT.level.lv, { 等级: skillLv(k) }), 'lv')); }
      } else {
        li.classList.add('off');
        li.append(el('kbd', '—'), nm, el('span', fill(TXT.level.need, { 等级: sk.lv }), 'nb'));
        const f = fromLine(sk); if (f) li.append(el('span', f, 'ds'));
      }
      ul.append(li);
    }
    // the hero's own school ends with its passives (not draggable)
    const pas = sc !== 'common' && sc === save.branch ? W.D.branches[sc]?.passives ?? [] : [];
    if (pas.length) { const li = el('li', '', 'pas'); li.append(passiveLine(sc as BranchId, T.passives, '被动名')); ul.append(li); } // each name shows its 被动的信息 (BACKLOG 89)
    list.append(ul);
  }
}

export function renderSkillPage(): void {
  const T = TXT.skillsPanel;
  $('skTitle').textContent = T.title;
  $('skLine').textContent = onPad() ? TXT.pad.line : ui.touchMode ? T.lineTouch : T.line;
  $('skLine2').textContent = onPad() ? TXT.pad.line2 : T.line2;
  $('skBarT').textContent = T.bar;
  $('skClose').textContent = onPad() ? TXT.pad.closeSkills : fillWords(T.closeSkills);
  $('skLearnedT').textContent = T.learned; $('skFixedT').textContent = T.fixed;
  renderBar(); renderList();
  const fixed = $('skFixed'); fixed.textContent = '';
  const own = ownMoves(); // another class's words for the same keys (BACKLOG 202)
  T.moves.forEach((m, i) => { const li = el('li', ''); li.append(el('kbd', fillWords(m.key)), el('b', m.name), el('span', fillWords(own?.[i] ?? m.desc), 'ds')); if (!i) for (const l of gearSkillLines('dash')) li.append(el('span', l, 'ds')); /* 黄铜 on a 骑士 (BACKLOG 327) */ fixed.append(li); });
}

/** A drag: the skill, the slot it came from (-1: the list), where the pointer went down, and whether it is picked up yet. */
type Drag = { k: SkillKey; from: number; id: number; x0: number; y0: number; on: boolean; touch: boolean; timer: number; over: HTMLElement | null };
let drag: Drag | null = null;
/** For the tests: the skill being dragged now (picked up), or null. */
export const dragInfo = { k: null as SkillKey | null };

/** How far (CSS px) a mouse moves before a press becomes a drag, and a finger before a long press is given up (a scroll). */
const MOUSE_GO = 5, TOUCH_SLIP = 10;

const ghost = (): HTMLElement => $('skGhost');
function moveGhost(x: number, y: number): void { const g = ghost(); g.style.left = x + 'px'; g.style.top = y + 'px'; }

function pickUp(d: Drag, x: number, y: number): void {
  d.on = true; dragInfo.k = d.k;
  const g = ghost(); g.textContent = String(skillSpec(d.k)?.name ?? ''); g.hidden = false; moveGhost(x, y);
}

/** The slot under (x, y), or null. */
function slotAt(x: number, y: number): HTMLElement | null {
  const e = document.elementFromPoint(x, y);
  return e?.closest<HTMLElement>('#skBar [data-slot]') ?? null;
}

function setOver(d: Drag, s: HTMLElement | null): void {
  if (d.over === s) return;
  d.over?.classList.remove('over'); d.over = s; s?.classList.add('over');
}

function end(): void {
  if (!drag) return;
  clearTimeout(drag.timer); drag.over?.classList.remove('over');
  drag = null; dragInfo.k = null; ghost().hidden = true; setCarrying(false);
}

function onDown(e: PointerEvent): void {
  // near a master in the 训练场 the bar shown is the lent branch's (logic/skillbar.ts barNow): nothing to rearrange there
  if (ui.curOv !== 'ovSkills' || drag || game.train?.near) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const t = (e.target as Element | null)?.closest<HTMLElement>('#ovSkills [data-drag]'), k = t?.dataset.drag;
  if (!t || !k || !learned(k)) return;
  const from = t.dataset.slot !== undefined ? Number(t.dataset.slot) : -1, touch = e.pointerType !== 'mouse';
  if (!touch) e.preventDefault(); // no text selection
  const d: Drag = { k, from, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, touch, timer: 0, over: null };
  if (touch) d.timer = window.setTimeout(() => { if (drag === d) pickUp(d, d.x0, d.y0); }, W.D.skillbar.hold * 1000);
  drag = d;
}

function onMove(e: PointerEvent): void {
  const d = drag; if (!d || e.pointerId !== d.id) return;
  const far = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
  if (!d.on) {
    if (d.touch) { if (far > TOUCH_SLIP) end(); return; } // the finger moved before the long press: a scroll
    if (far < MOUSE_GO) return;
    pickUp(d, e.clientX, e.clientY);
  }
  if (far > MOUSE_GO) setCarrying(true);
  moveGhost(e.clientX, e.clientY);
  setOver(d, slotAt(e.clientX, e.clientY));
}

function onUp(e: PointerEvent): void {
  const d = drag; if (!d || e.pointerId !== d.id) return;
  if (d.on) {
    const s = slotAt(e.clientX, e.clientY), to = s ? Number(s.dataset.slot) : null;
    // let go over the list: from the list nothing happens; from a slot it leaves the bar
    if (dropSkill(d.k, d.from, to)) { writeSave(); renderSkillPage(); }
  }
  end();
}

/**
 * The gamepad picks up and puts down instead of dragging (BACKLOG 175): `padTake` the skill of slot or list row `e`,
 * `padDrop` it on slot `to` (null: outside the slots, as with a drag; undefined: back where it was).
 */
let held: { k: SkillKey; from: number } | null = null;
export const padHold = (): boolean => { if (held && ui.curOv !== 'ovSkills') setHeld(null); return !!held; };
function setHeld(h: typeof held): void {
  held = h; dragInfo.k = h?.k ?? null; const g = ghost(); g.hidden = !h; if (h) g.textContent = String(skillSpec(h.k)?.name ?? '');
}
export function padTake(e: HTMLElement): boolean {
  const k = e.dataset.drag; if (drag || game.train?.near || !k || !learned(k)) return false;
  setHeld({ k, from: e.dataset.slot !== undefined ? Number(e.dataset.slot) : -1 }); return true;
}
export function padDrop(to: number | null | undefined): void {
  const h = held; setHeld(null);
  if (h && to !== undefined && dropSkill(h.k, h.from, to)) { writeSave(); renderSkillPage(); }
}
/** Each frame: what is carried sits by the frame's button. */
export function followHeld(e: HTMLElement | null): void { if (!padHold() || !e) return; const r = e.getBoundingClientRect(); moveGhost(r.left + r.width / 2, r.top - 14); } // (above it, off its key)

export function installSkillPage(): void {
  addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', end);
  // a picked-up skill is carried, not a scroll of the list
  addEventListener('touchmove', (e) => { if (drag?.on) e.preventDefault(); }, { passive: false });
}
