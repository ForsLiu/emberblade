// Keyboard, joystick and touch-button listeners, plus the touch pad cooldown display.
import { cdOf } from '../logic/pace';
import type { SkillKey } from '../logic/data';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { arrowDown, inp, KEYMAP, keys, press, releaseAll, tap, type Action } from '../logic/input';
import { Sfx } from '../audio';
import { resize } from '../render/screen';
import { $ } from './dom';
import { menuKey, toTown } from './scenes';
import { panelKeyDown } from './panels';
import { ui } from './uiState';
import { act, skillBtns, syncPlaying, togglePause } from './overlays';
import { stepFrame, toggleTune } from './tune';
import { knows, learned } from '../logic/absorb';
import { skillLv } from '../logic/level';
import { fill, TXT } from '../logic/text';
import { cdText } from '../logic/skillKey';
import { hpCost } from '../logic/blood';
import { skillSpec } from '../logic/branch';

type PadBtn = HTMLElement & { _v?: string; _c?: string; _no?: boolean };
/** Joystick radius in CSS px. */
const JR = 48;

function onKeyDown(e: KeyboardEvent): void {
  const ae = document.activeElement, tag = ae && ae.tagName;
  if (tag === 'TEXTAREA') { if (e.code === 'Escape') act('back'); return; }
  // the bag filter in the equipment panel: I, K and Esc still work the panel (BACKLOG 82)
  if (tag === 'SELECT' && ui.panel && ['KeyI', 'KeyK', 'Escape'].includes(e.code)) (ae as HTMLElement).blur();
  else if (tag === 'INPUT' || tag === 'SELECT') { if (e.code === 'Escape') (ae as HTMLElement).blur(); return; }
  const c = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) e.preventDefault();
  Sfx.init();
  if (!e.repeat && panelKeyDown(c, toTown)) { releaseAll(); return; } // I, K and Esc for the panels (BACKLOG 82)
  if (c === 'Escape' || c === 'KeyP') { if (ui.curOv === 'ovHelp' || ui.curOv === 'ovEdit') act('back'); else togglePause(); return; }
  if (c === 'KeyM') { act('mute'); return; }
  // T is also a branch skill (BACKLOG 44): while fighting with it learned the key casts it; otherwise (and always with Shift) it opens the tuning panel
  if (c === 'KeyT' && !e.repeat && (e.shiftKey || game.mode !== 'play' || !knows('T'))) { toggleTune(); return; }
  if (c === 'KeyH' && !e.repeat) { game.showBoxes = !game.showBoxes; $<HTMLInputElement>('tBoxes').checked = game.showBoxes; return; }
  if (c === 'KeyN' && game.mode === 'play') { stepFrame(); return; }
  if (!e.repeat && menuKey(c)) { e.preventDefault(); return; }
  if (e.repeat) return;
  keys[c] = true;
  if (c === 'ArrowLeft' || c === 'ArrowRight') arrowDown(c === 'ArrowLeft' ? -1 : 1, performance.now());
  const a = KEYMAP[c]; if (a && game.mode === 'play') { inp.held[a] = true; press(a); }
}
function onKeyUp(e: KeyboardEvent): void {
  const c = e.code; keys[c] = false; const a = KEYMAP[c]; if (a) inp.held[a] = false;
  if ((c === 'ArrowLeft' && tap.runDir < 0) || (c === 'ArrowRight' && tap.runDir > 0)) tap.runDir = 0;
}

/** Dynamic joystick: it appears where the finger lands on the left half. */
function installJoystick(): void {
  const joy = $('joy'), jb = $('joyBase'), jk = $('joyKnob');
  joy.addEventListener('pointerdown', (e) => { e.preventDefault(); Sfx.init(); try { joy.setPointerCapture(e.pointerId); } catch { /* ignore */ } const r = joy.getBoundingClientRect(); inp.joy = { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; jb.style.left = (e.clientX - r.left) + 'px'; jb.style.top = (e.clientY - r.top) + 'px'; jb.classList.add('on'); jk.style.transform = 'translate(0,0)'; });
  joy.addEventListener('pointermove', (e) => { const j = inp.joy; if (!j.active || e.pointerId !== j.id) return; let dx = e.clientX - j.ox!, dy = e.clientY - j.oy!; const m = Math.hypot(dx, dy); if (m > JR) { dx *= JR / m; dy *= JR / m; } j.x = dx / JR; j.y = dy / JR; jk.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; });
  const joyEnd = (e: PointerEvent) => { if (e.pointerId !== inp.joy.id) return; inp.joy = { active: false, x: 0, y: 0, id: null }; jb.classList.remove('on'); jb.style.left = ''; jb.style.top = ''; jk.style.transform = 'translate(0,0)'; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
}
function installButtons(): void {
  for (const b of document.querySelectorAll<HTMLElement>('.b')) {
    const a = b.dataset.a as Action;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.mode !== 'play') return; Sfx.init(); try { b.setPointerCapture(e.pointerId); } catch { /* ignore */ } inp.held[a] = true; press(a); b.classList.add('on'); });
    const up = () => { inp.held[a] = false; b.classList.remove('on'); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  }
}

export function installControls(): void {
  document.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-act]'); if (!b) return; Sfx.init(); act(b.dataset.act!); });
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'play') togglePause(); });
  addEventListener('resize', resize);
  installJoystick();
  installButtons();
  $('pad').addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !ui.touchMode) { ui.touchMode = true; resize(); syncPlaying(); } }, true);
}

/** Cooldown sweep, seconds left and the no-MP frame on the touch skill buttons. */
export function updatePad(): void {
  const hero = W.hero;
  if (!ui.touchMode || !hero || game.mode !== 'play') return;
  for (const b of skillBtns as PadBtn[]) {
    // a skill not learned yet has no button (BACKLOG 24); a branch key shows the current branch's skill (BACKLOG 44)
    const k = b.dataset.k as SkillKey, sk = skillSpec(k), off = !sk || !learned(k);
    if (b.hidden !== off) b.hidden = off;
    if (off || !sk) continue;
    // below the skill's level: greyed with Lv at the bottom (BACKLOG 61)
    const low = !knows(k), lvT = low ? fill(TXT.level.lv, { 等级: skillLv(k) }) : '';
    if (b.dataset.lv !== lvT) { if (lvT) b.dataset.lv = lvT; else delete b.dataset.lv; b.classList.toggle('lvlock', low); }
    // the label follows the skill on the key (the 训练场 swaps the branch while walking from master to master, BACKLOG 49)
    const nm = String(sk.name).slice(0, 2), t = b.querySelector('.t')!.firstChild!; if (t.nodeValue !== nm) t.nodeValue = nm;
    const cd = hero.cds[k] || 0, v = (sk.cd ? clamp(cd / cdOf(sk.cd), 0, 1) : 0).toFixed(2);
    const cdT = cdText(cd); if (b._v !== v || b._c !== cdT) { b._v = v; b._c = cdT; b.style.setProperty('--cd', v); b.querySelector('.n')!.textContent = cdT; }
    // a skill paid in HP shows the HP it takes in red (BACKLOG 76); below its level only Lv, like the desktop bar
    const hpT = low ? '' : String(hpCost(hero, k) || ''); if ((b.dataset.hp || '') !== hpT) { if (hpT) b.dataset.hp = hpT; else delete b.dataset.hp; }
    const no = hero.mp < sk.mp; if (b._no !== no) { b._no = no; b.classList.toggle('nomp', no); }
  }
}
