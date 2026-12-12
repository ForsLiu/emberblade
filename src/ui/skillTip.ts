// Skill info (BACKLOG 77, docs/CLASS.md 技能栏): one DOM box that shows logic/skillInfo.ts for a skill. Desktop: while the
// mouse is over a skill key on the skill bar, the skill card after a star core, a skill name on the 拜师 panel or a skill
// row of the 修炼场 table (any element with `data-tip="K"` or `data-tip="K@branch"`); it goes when the mouse leaves.
// The fight does not pause and the box keeps off the hero. Touch: only while paused, a long press on a skill key.
import type { BranchId, SkillKey } from '../logic/data';
import { isBranchId, isSkillKey } from '../logic/branch';
import { skillInfo, type SkillInfo } from '../logic/skillInfo';
import { game, W } from '../logic/state';
import { hudInfo } from '../render/hud';
import { cardInfo } from '../render/absorb';
import { cv, view } from '../render/screen';
import { $ } from './dom';
import { ui } from './uiState';

type Box = { x: number; y: number; w: number; h: number };
type Target = { k: SkillKey; b?: BranchId | null; r: Box; canvas: boolean };

/** Where the mouse was last seen (CSS px); `on` false once it left the page. */
const mouse = { x: 0, y: 0, on: false };
/** The touch long press: its timer and the key it is on. */
let hold: { timer: number; k: SkillKey } | null = null;
/** What the box shows now (for tests too): the skill, its branch and the text it was built from. */
export const tipInfo = { k: null as SkillKey | null, b: null as BranchId | null, sig: '', box: null as Box | null };
/** How long a touch has to stay on a skill key while paused (ms). */
const HOLD_MS = 450;

const tipEl = (): HTMLElement => $('skillTip');

/** `data-tip` → the key and branch it names ("Q@rune"; no branch: the save's). */
function parse(v: string | undefined): { k: SkillKey; b?: BranchId | null } | null {
  if (!v) return null;
  const [k, b] = v.split('@');
  if (!isSkillKey(k)) return null;
  return b && isBranchId(b) ? { k, b } : { k };
}
const inBox = (r: Box, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** The skill under (x, y): a key of the desktop skill bar, the skill card (split evenly by its skills), or a `data-tip` element. */
function targetAt(x: number, y: number): Target | null {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  if (el === cv && !ui.curOv) {
    for (const [k, r] of Object.entries(hudInfo.keyRects)) if (isSkillKey(k) && inBox(r, x, y)) return { k, r, canvas: true };
    const c = cardInfo.rect;
    if (c && cardInfo.keys.length && inBox(c, x, y)) { const i = Math.min(cardInfo.keys.length - 1, Math.floor((x - c.x) / c.w * cardInfo.keys.length)); return { k: cardInfo.keys[i], r: c, canvas: true }; }
    return null;
  }
  const t = el.closest<HTMLElement>('[data-tip]'), p = parse(t?.dataset.tip);
  if (!t || !p) return null;
  const r = t.getBoundingClientRect();
  return { ...p, r: { x: r.left, y: r.top, w: r.width, h: r.height }, canvas: false };
}

/** The hero's box on screen in CSS px (with some room around the sprite), or null off the canvas. */
function heroBox(): Box | null {
  const h = W.hero; if (!h || game.mode === 'title') return null;
  const lx = h.x - game.camX - view.x0, ly = view.top + h.y - h.z;
  return { x: view.left + (lx - 20) * view.css, y: view.topPx + (ly - 58) * view.css, w: 40 * view.css, h: 64 * view.css };
}
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where the box goes for target `t` (CSS px): next to it, on the side away from the hero; above it for the skill bar and
 * the card. When that would still cover the hero, a top corner of the view away from the hero. Always inside the window.
 */
function place(t: Target, w: number, h: number): Box {
  const W0 = innerWidth, H0 = innerHeight, m = 6, hero = t.canvas ? heroBox() : null;
  const fit = (x: number, y: number): Box => ({ x: Math.max(m, Math.min(W0 - w - m, x)), y: Math.max(m, Math.min(H0 - h - m, y)), w, h });
  const cx0 = t.r.x + t.r.w / 2, heroLeft = hero ? hero.x + hero.w / 2 < cx0 : false;
  let b: Box;
  if (t.canvas) b = fit(heroLeft ? t.r.x : t.r.x + t.r.w - w, t.r.y - h - m);
  else b = fit(t.r.x + t.r.w + m + w <= W0 ? t.r.x + t.r.w + m : t.r.x - w - m, t.r.y);
  if (hero && overlap(b, hero)) {
    const top = view.topPx + m, c = fit(heroLeft ? view.left + view.w * view.css - w - m : view.left + m, top);
    if (!overlap(c, hero)) b = c;
  }
  return b;
}

function render(info: SkillInfo): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return '<b>' + esc(info.name) + '</b>' + info.lines.map((l) => '<p' + (l.col ? ' class="' + l.col + '"' : '') + '>' + esc(l.text) + '</p>').join('');
}

/** Shows the info of target `t` (rebuilt only when its text changed), or hides the box for null. */
function show(t: Target | null): void {
  const el = tipEl();
  if (!t) { if (!el.hidden) el.hidden = true; tipInfo.k = null; tipInfo.b = null; tipInfo.sig = ''; tipInfo.box = null; return; }
  const info = skillInfo(t.k, t.b === undefined ? undefined : t.b);
  if (!info) { show(null); return; }
  const html = render(info);
  if (html !== tipInfo.sig) { el.innerHTML = html; tipInfo.sig = html; }
  el.hidden = false;
  const r = el.getBoundingClientRect(), b = place(t, r.width, r.height);
  el.style.left = Math.round(b.x) + 'px'; el.style.top = Math.round(b.y) + 'px';
  tipInfo.k = t.k; tipInfo.b = t.b ?? null; tipInfo.box = b;
}

/** Each frame: follows the mouse (keys move and numbers change while it rests); a touch tip stays until the game resumes. */
export function updateSkillTip(): void {
  if (hold || (ui.touchMode && tipInfo.k)) { if (game.mode !== 'pause' || ui.curOv !== 'ovPause') { cancelHold(); show(null); } return; }
  if (ui.touchMode || !mouse.on) { if (tipInfo.k) show(null); return; }
  show(targetAt(mouse.x, mouse.y));
}

function cancelHold(): void { if (hold) { clearTimeout(hold.timer); hold = null; } }

/** Touch while paused: a long press on a skill key shows its info; any other touch hides it. */
function onPointerDown(e: PointerEvent): void {
  if (e.pointerType === 'mouse') return;
  cancelHold(); if (tipInfo.k) show(null);
  if (game.mode !== 'pause') return;
  const b = (e.target as Element | null)?.closest<HTMLElement>('.b[data-k]'), k = b?.dataset.k;
  if (!b || !k || !isSkillKey(k) || b.hidden) return;
  e.preventDefault();
  hold = { k, timer: window.setTimeout(() => {
    hold = null; const r = b.getBoundingClientRect();
    show({ k, r: { x: r.left, y: r.top, w: r.width, h: r.height }, canvas: true });
  }, HOLD_MS) };
}

export function installSkillTip(): void {
  addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; if (!ui.touchMode) show(targetAt(mouse.x, mouse.y)); });
  document.documentElement.addEventListener('mouseleave', () => { mouse.on = false; show(null); });
  addEventListener('pointerdown', onPointerDown, true);
  const end = (): void => cancelHold();
  addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);
}
