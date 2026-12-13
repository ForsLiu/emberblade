// Keyboard, joystick and touch-button listeners, plus the touch pad cooldown display.
import { cdOf } from '../logic/pace';
import type { SkillKey } from '../logic/data';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { arrowDown, inp, keys, press, releaseAll, tap, type Action } from '../logic/input';
import { Sfx } from '../audio';
import { resize } from '../render/screen';
import { $ } from './dom';
import { menuKey, toTown } from './scenes';
import { panelKeyDown } from './panels';
import { ui } from './uiState';
import { act, skillBtns, syncPlaying, togglePause } from './overlays';
import { stepFrame, toggleTune } from './tune';
import { knows, learned } from '../logic/absorb';
import { barNow, keyAction } from '../logic/skillbar';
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
  guardMods(e);
  Sfx.init();
  if (!e.repeat && panelKeyDown(c, toTown)) { releaseAll(); return; } // I, K and Esc for the panels (BACKLOG 82)
  if (c === 'Escape' || c === 'KeyP') { if (ui.curOv === 'ovHelp' || ui.curOv === 'ovEdit') act('back'); else togglePause(); return; }
  if (c === 'KeyM') { act('mute'); return; }
  // T and H are skill keys (BACKLOG 83): the tuning panel and the hit boxes moved to Shift+T and Shift+H
  if (c === 'KeyT' && e.shiftKey && !e.repeat) { toggleTune(); return; }
  if (c === 'KeyH' && e.shiftKey && !e.repeat) { game.showBoxes = !game.showBoxes; $<HTMLInputElement>('tBoxes').checked = game.showBoxes; return; }
  if (c === 'KeyN' && game.mode === 'play') { stepFrame(); return; }
  if (!e.repeat && menuKey(c)) { e.preventDefault(); return; }
  if (e.repeat) return;
  keys[c] = true;
  if (c === 'ArrowLeft' || c === 'ArrowRight') arrowDown(c === 'ArrowLeft' ? -1 : 1, performance.now());
  const a = keyAction(c); if (a && game.mode === 'play') { inp.held[a] = true; press(a); }
}
function onKeyUp(e: KeyboardEvent): void {
  guardMods(e);
  const c = e.code; keys[c] = false; const a = keyAction(c); if (a) inp.held[a] = false;
  if ((c === 'ArrowLeft' && tap.runDir < 0) || (c === 'ArrowRight' && tap.runDir > 0)) tap.runDir = 0;
}

/**
 * Ctrl and Alt are skill keys (SPEC M3.6 2.): in a fight scene (地下城, 训练场, 镇门, 修炼场) whatever the browser would do
 * while they are held (Ctrl+S, Ctrl+D, Alt+D, Alt alone to the menu…) is stopped. Ctrl+W, Ctrl+T, Ctrl+N cannot be (BACKLOG 84).
 */
function guardMods(e: KeyboardEvent): void {
  if (!fightScene()) return;
  if (e.ctrlKey || e.altKey || e.key === 'Control' || e.key === 'Alt') e.preventDefault();
}
/** A fight scene is on: a run is going (playing, paused, or a panel open over it). */
const fightScene = (): boolean => game.mode === 'play' || game.mode === 'pause' || game.mode === 'pick';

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
    // a skill button presses the skill it shows now (the bar decides, BACKLOG 83); the others their fixed action
    let a = b.dataset.a as Action;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.mode !== 'play') return; if (b.dataset.p) { if (b.hidden || !b.dataset.k) return; a = b.dataset.k; } Sfx.init(); try { b.setPointerCapture(e.pointerId); } catch { /* ignore */ } inp.held[a] = true; press(a); b.classList.add('on'); });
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
  // the skills on the bar, in slot order, take the buttons in turn (two pages of 7 come in BACKLOG 84)
  const B = W.D.skillbar, on = barNow().map((k, i) => ({ k, i })).filter((s): s is { k: SkillKey; i: number } => !!s.k && learned(s.k));
  skillBtns.forEach((el, p) => {
    const b = el as PadBtn, s = on[p], k = s?.k ?? '', sk = s ? skillSpec(k) : undefined, off = !sk;
    if (b.hidden !== off) b.hidden = off;
    if ((b.dataset.k ?? '') !== k) { if (k) b.dataset.k = k; else delete b.dataset.k; }
    if (off || !sk) return;
    const lab = B.labels[s.i] ?? '', sm = b.querySelector('.t small')!; if (sm.textContent !== lab) sm.textContent = lab;
    // below the skill's level: greyed with Lv at the bottom (BACKLOG 61)
    const low = !knows(k), lvT = low ? fill(TXT.level.lv, { 等级: skillLv(k) }) : '';
    if (b.dataset.lv !== lvT) { if (lvT) b.dataset.lv = lvT; else delete b.dataset.lv; b.classList.toggle('lvlock', low); }
    // the name follows the skill on the button (the 训练场 lends a branch while walking from master to master, BACKLOG 49)
    const nm = String(sk.name).slice(0, 2), t = b.querySelector('.t')!.firstChild!; if (t.nodeValue !== nm) t.nodeValue = nm;
    const cd = hero.cds[k] || 0, v = (sk.cd ? clamp(cd / cdOf(sk.cd), 0, 1) : 0).toFixed(2);
    const cdT = cdText(cd); if (b._v !== v || b._c !== cdT) { b._v = v; b._c = cdT; b.style.setProperty('--cd', v); b.querySelector('.n')!.textContent = cdT; }
    // a skill paid in HP shows the HP it takes in red (BACKLOG 76); below its level only Lv, like the desktop bar
    const hpT = low ? '' : String(hpCost(hero, k) || ''); if ((b.dataset.hp || '') !== hpT) { if (hpT) b.dataset.hp = hpT; else delete b.dataset.hp; }
    const no = hero.mp < sk.mp; if (b._no !== no) { b._no = no; b.classList.toggle('nomp', no); }
  });
}
