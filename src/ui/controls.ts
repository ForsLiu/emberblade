// Keyboard, joystick and touch-button listeners, plus the touch pad cooldown display.
import { choiceRects, circleHits, dangerRects, padAlpha } from '../logic/padFade';
import { awakeCell } from '../render/awake';
import { castable } from '../logic/possess';
import { wholeCd } from '../logic/night';
import { dbg, game, W } from '../logic/state';
import { traits } from '../logic/heroClass';
import { clamp } from '../logic/util';
import { arrowDown, inp, keys, press, releaseAll, tap, type Action } from '../logic/input';
import { Sfx } from '../audio';
import { resize, view } from '../render/screen';
import { $ } from './dom';
import { choiceShow } from '../logic/choice';
import { menuKey, toTown } from './scenes';
import { panelKeyDown } from './panels';
import { ui } from './uiState';
import { act, skillBtns, syncPlaying, pauseKey, togglePause } from './overlays';
import { stepFrame, toggleTune } from './tune';
import { knows, learned } from '../logic/absorb';
import { barNow, barPages, keyAction } from '../logic/skillbar';
import { keptForLoad } from '../logic/gunner';
import { againShare } from '../logic/cannonGear'; import { callShare } from '../logic/knifeSets'; import { seamShare } from '../logic/setMoves';
import { skillLv } from '../logic/level';
import { fill, TXT } from '../logic/text';
import { cdText } from '../logic/skillKey';
import { hpCost, mpCost } from '../logic/blood';
import { barName, skillSpec } from '../logic/branch';
import { cutFlash } from '../logic/boonGun';
import { letGo, pointKey, selectAgain, unpoint } from '../logic/swap';
import { actOf, canon, codesOf, isKey, keyActs } from '../logic/keys';
import { slotWord } from '../logic/padKeys';
import { heldSlots } from '../logic/pad';
import { writeTimeAway } from './persist';
import { settingsKey } from './settings';
import { boonMv } from '../logic/boonMoves';
import { trialPage } from '../logic/train';
import { pointer, used } from './pad';
import { nameBack } from './naming';
import { installSwapPad, updateSwapPad } from './swapPad';

type PadBtn = HTMLElement & { _v?: string; _c?: string; _no?: boolean };
/** Joystick radius in CSS px. */
const JR = 48;

function onKeyDown(e: KeyboardEvent): void {
  used('key');
  if (settingsKey(e)) return; // a row of the settings waits for its new key (BACKLOG 174)
  const ae = document.activeElement, tag = ae && ae.tagName;
  if (tag === 'TEXTAREA') { if (e.code === 'Escape') act('back'); return; }
  // the bag filter in the equipment panel: the panel keys and Esc still work the panel (BACKLOG 82)
  if (tag === 'SELECT' && ui.panel && (e.code === 'Escape' || isKey(e.code, 'gear') || isKey(e.code, 'skills'))) (ae as HTMLElement).blur();
  // a volume slider keeps the arrow keys; the rest go on to the page (Esc closes it)
  else if (tag === 'INPUT' && (ae as HTMLInputElement).type === 'range' && ui.curOv === 'ovSettings') { if (/^(Arrow|Page|Home|End)/.test(e.code)) return; }
  else if (tag === 'INPUT' || tag === 'SELECT') { if (e.code === 'Escape') (ae as HTMLElement).blur(); return; }
  const c = canon(e.code), does = actOf(c);
  // the page does not scroll or search with the game's keys; Enter still presses a focused button of a menu
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c) || (does && !e.ctrlKey && !e.altKey && !e.metaKey && (c !== 'Enter' || game.mode === 'play'))) e.preventDefault();
  guardMods(e);
  Sfx.init();
  if (!e.repeat && panelKeyDown(c, toTown)) { e.preventDefault(); releaseAll(); return; } // I, K (the keys now, logic/keys.ts) and Esc for the panels (BACKLOG 82)
  if (c === 'Escape' || does === 'pause') { pauseOrBack(); return; }
  if (does === 'mute') { act('mute'); return; }
  // the dev tools' keys, only with ?dev (BACKLOG 191). T and H are skill keys (BACKLOG 83): the tuning panel and the hit boxes moved to Shift+T and Shift+H
  // (a key given to an action by the player, Shift or N, does only that: BACKLOG 174)
  const shift = e.shiftKey && !actOf('ShiftLeft');
  if (dbg.dev && c === 'KeyT' && shift && !e.repeat) { toggleTune(); return; }
  if (dbg.dev && c === 'KeyH' && shift && !e.repeat) { game.showBoxes = !game.showBoxes; $<HTMLInputElement>('tBoxes').checked = game.showBoxes; return; }
  if (dbg.dev && c === 'KeyN' && !does && game.mode === 'play') { stepFrame(); return; }
  if (!e.repeat && menuKey(c)) { e.preventDefault(); return; }
  if (e.repeat) return;
  // the 换剑 panel (BACKLOG 92): while it is open, or 换剑 waits in the input buffer (BACKLOG 101), W A S D and the arrow keys only point at a weapon; let go, it is picked (BACKLOG 235)
  if (game.mode === 'play' && pointKey(c)) return;
  keys[c] = true;
  if (does === 'left' || does === 'right') arrowDown(does === 'left' ? -1 : 1, performance.now());
  const a = keyAction(c); if (a && game.mode === 'play') { inp.held[a] = true; press(a); }
}
/** The pause key (a gamepad's too, ui/pad.ts): a page over a menu closes, else the game pauses or goes on. */
export function pauseOrBack(): void {
  if (ui.curOv === 'ovHelp' || ui.curOv === 'ovSettings' || ui.curOv === 'ovEdit') act('back'); else if (ui.curOv === 'ovWellQuit') act('quitStay'); else if (ui.curOv === 'ovName') nameBack(); else pauseKey();
}
function onKeyUp(e: KeyboardEvent): void {
  guardMods(e);
  const c = canon(e.code); if (game.mode === 'play') letGo(c); else unpoint(c); keys[c] = false; const a = keyAction(c); if (a) inp.held[a] = false;
  if ((isKey(c, 'left') && tap.runDir < 0) || (isKey(c, 'right') && tap.runDir > 0)) tap.runDir = 0;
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

/**
 * Ctrl+W, Ctrl+T, Ctrl+N (SPEC M3.6 2.): full screen locks the keys the game uses with the browser's keyboard lock (when
 * it has one; Esc stays the browser's, so it still leaves full screen); out of full screen, leaving the page in a fight
 * scene asks first. 落星镇 and the title never ask.
 */
type KbLock = { lock?: (codes?: string[]) => Promise<void>; unlock?: () => void };
const kb = (): KbLock | undefined => (navigator as Navigator & { keyboard?: KbLock }).keyboard;
function onFullscreen(): void {
  const k = kb(); if (!k) return;
  try {
    if (document.fullscreenElement) { const r = k.lock?.([...new Set([...W.D.skillbar.keys.flat(), 'KeyN', ...keyActs().flatMap(codesOf)])]); if (r && r.catch) r.catch(() => {}); } else k.unlock?.();
  } catch { /* not allowed */ }
}
function onLeave(e: BeforeUnloadEvent): void {
  if (ui.crashed || !fightScene() || document.fullscreenElement) return;
  e.preventDefault(); e.returnValue = '';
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
  // 翻页 (BACKLOG 84): the other 7 slots of the bar
  $('bFlip').addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.mode !== 'play') return; Sfx.init(); ui.padPage = (ui.padPage + 1) % barPages().length; });
  for (const b of document.querySelectorAll<HTMLElement>('.b[data-a], .b[data-p]')) {
    // a skill button presses the skill it shows now (the bar decides, BACKLOG 83); the others their fixed action
    let a = b.dataset.a as Action;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.mode !== 'play') return; if (b.dataset.p) { if (b.hidden || !b.dataset.k) return; if (a !== b.dataset.k) inp.held[a] = false; /* turned over with a finger still on it: the skill held there is let go (BACKLOG 214) */ a = b.dataset.k; } Sfx.init(); if (selectAgain(a)) return; try { b.setPointerCapture(e.pointerId); } catch { /* ignore */ } inp.held[a] = true; press(a); b.classList.add('on'); });
    const up = () => { inp.held[a] = false; b.classList.remove('on'); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  }
}

/** The first click anywhere starts the sound (the title's music too). A button of a panel or of the corner menu is heard (BACKLOG 172), unless what it does makes a sound of its own at once (穿上, 卖掉…). */
function clickSound(e: Event): void {
  Sfx.init(); if (!(e.target as Element).closest('.ov button, #tools button')) return;
  const n = Sfx.count; setTimeout(() => { if (Sfx.count === n) Sfx.play('click'); });
}

export function installControls(): void {
  document.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-act]'); if (!b) return; Sfx.init(); act(b.dataset.act!); });
  document.addEventListener('click', clickSound, true);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', () => { unpoint(); releaseAll(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'play') togglePause(); if (document.hidden) Sfx.hold(null); Sfx.hide(document.hidden); }); // (no frame is drawn while hidden to stop a held note; the next one starts it again)
  addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', onFullscreen);
  addEventListener('beforeunload', onLeave);
  addEventListener('pagehide', writeTimeAway); document.addEventListener('visibilitychange', () => { if (document.hidden) writeTimeAway(); }); // 游玩时长 (BACKLOG 190); a phone may never say pagehide
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => pointer(false));
  installJoystick();
  installButtons();
  installSwapPad();
  $('pad').addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', (e) => { pointer(true); used(e.pointerType === 'touch' ? 'touch' : 'key'); if (e.pointerType === 'touch' && !ui.touchMode) { ui.touchMode = true; resize(); syncPlaying(); } }, true);
}

/** Cooldown sweep, seconds left and the no-MP frame on the touch skill buttons. */
export function updatePad(): void {
  document.body.classList.toggle('show', choiceShow()); // an ending plays: the keys do nothing, and step off the picture (BACKLOG 166b)
  updateSwapPad();
  const hero = W.hero;
  if (!ui.touchMode || !hero || game.mode !== 'play') { document.body.classList.remove('behind'); return; }
  heroBehindPad(hero);
  padStepAside();
  // the shown page of the bar (`skillbar.pages`, BACKLOG 84): button p is slot pages[page][p]; an empty slot is not drawn
  trialFlip();
  const pages = barPages(), bar = barNow(), page = pages[ui.padPage] ?? pages[0];
  const fl = $('bFlipT'), dots = $('bFlipDots'), dT = '•'.repeat(ui.padPage + 1);
  if (fl.textContent !== TXT.skillsPanel.flip) fl.textContent = TXT.skillsPanel.flip;
  if (dots.textContent !== dT) dots.textContent = dT;
  skillBtns.forEach((el, p) => {
    const b = el as PadBtn, slot = page[p] ?? -1, k0 = bar[slot] ?? null, s = k0 && learned(k0) ? { k: k0, i: slot } : null;
    const k = s?.k ?? '', sk = s ? skillSpec(k) : undefined, off = !sk;
    if (b.hidden !== off) b.hidden = off;
    if ((b.dataset.k ?? '') !== k) { if (k) b.dataset.k = k; else delete b.dataset.k; }
    const lit = !!s && (!!heldSlots.now?.includes(slot) || keptForLoad(k) || againShare(k) > 0 || callShare(k) > 0 || seamShare(k) > 0), dull = !!heldSlots.now && !lit; if (b.classList.contains('lit') !== lit) b.classList.toggle('lit', lit); if (b.classList.contains('dull') !== dull) b.classList.toggle('dull', dull); // (BACKLOG 183b)
    if (off || !sk || !s) return;
    const lab = slotWord(s.i), sm = b.querySelector('.t small')!; if (sm.textContent !== lab) sm.textContent = lab;
    // below the skill's level: greyed with Lv at the bottom (BACKLOG 61)
    const low = !knows(k), lvT = low ? fill(TXT.level.lv, { 等级: skillLv(k) }) : '';
    if (b.dataset.lv !== lvT) { if (lvT) b.dataset.lv = lvT; else delete b.dataset.lv; b.classList.toggle('lvlock', low); }
    // the name follows the skill on the button (the 训练场 lends a branch while walking from master to master, BACKLOG 49)
    const nm = barName(k), t = b.querySelector('.t')!.firstChild!; if (t.nodeValue !== nm) t.nodeValue = nm;
    const aw = awakeCell(k), unl = !!aw && !aw.dim; // 觉醒技 in its state, not released: the press is the 解放 (no cost, no cooldown shown)
    const ag = againShare(k) || callShare(k) || seamShare(k), cd = aw || ag ? 0 : hero.cds[k] || 0, v = (ag ? 1 - ag : sk.cd ? clamp(cd / wholeCd(k, sk.cd), 0, 1) : 0).toFixed(2); // 炮匠's second shell (BACKLOG 221): lit, the time for it running out round the key
    const cdT = aw ? aw.left : cdText(cd); if (b._v !== v || b._c !== cdT) { b._v = v; b._c = cdT; b.style.setProperty('--cd', v); b.querySelector('.n')!.textContent = cdT; }
    const sh = cd > 0 && boonMv.shatter > 0; if (b.classList.contains('shat') !== sh) b.classList.toggle('shat', sh); // 碎星 (BACKLOG 153): glints flow down the cooldown
    // a skill paid in HP shows the HP it takes in red (BACKLOG 76); below its level only Lv, like the desktop bar
    const hpT = low || aw ? '' : String(hpCost(hero, k) || ''); if ((b.dataset.hp || '') !== hpT) { if (hpT) b.dataset.hp = hpT; else delete b.dataset.hp; }
    const no = !unl && (hero.mp < mpCost(k) || !castable(k)); const idle = no && traits().idleGrey && hero.mp >= mpCost(k), cut = cutFlash(k) > 0; if (b._no !== no) { b._no = no; b.classList.toggle('nomp', no); } if (b.classList.contains('idle') !== idle) b.classList.toggle('idle', idle); if (b.classList.contains('cut') !== cut) b.classList.toggle('cut', cut); // (idle, 备件: BACKLOG 227) // 血星 (BACKLOG 114): paid in HP in its state
    // 觉醒技 in its state (BACKLOG 113): the branch colour round the key, dimmed once released
    // (a class, not an inline opacity: landscape keys are already see-through, and 0.5 there was brighter, playtest 114)
    const bc = aw ? aw.col : '', spent = !!aw?.dim;
    if (b.style.borderColor !== bc) b.style.borderColor = bc; if (b.classList.contains('spent') !== spent) b.classList.toggle('spent', spent);
  });
}

/** Joystick opacity now and the real time it was last set (ms); a key steps back too. */
export const pad = { a: 1, t: 0, under: false };
/** The circle `e` is drawn as, in buffer px (x along the room, y down the screen). */
function circleOf(e: Element): { x: number; y: number; r: number } {
  const r = e.getBoundingClientRect(), c = view.css;
  return { x: (r.left + r.width / 2 - view.left) / c + view.x0 + game.camX, y: (r.top + r.height / 2 - view.topPx) / c - view.top, r: r.width / 2 / c };
}
/**
 * The joystick fades while its circle lies over a boss, an elite or a boss's ground warning (SPEC M5 1d, logic/padFade.ts).
 */
function padStepAside(): void {
  const now = performance.now(), dt = pad.t ? Math.min(0.1, (now - pad.t) / 1000) : 0; pad.t = now;
  const circ = circleOf($('joyBase'));
  const a = padAlpha(pad.a, dangerRects().some((b) => circleHits(circ, b)), dt);
  if (a !== pad.a) { pad.a = a; $('joyBase').style.opacity = a < 1 ? a.toFixed(2) : ''; }
  // the keys over 天洞's light or the shadow's hand step back the same way (BACKLOG 183b): each by itself, index.html .b.under
  const rects = choiceRects(); if (!rects.length && !pad.under) return;
  pad.under = false;
  for (const b of document.querySelectorAll<HTMLElement>('#btns .b')) {
    const on = !b.hidden && rects.some((z) => circleHits(circleOf(b), z));
    b.classList.toggle('under', on); if (on) pad.under = true;
  }
}

/** In the 训练场 the keys turn to the page with the lent skill while a master is tried, and back when walking away (M4). */
let flipped: number | null = null;
function trialFlip(): void {
  const want = trialPage(); if (want === flipped) return; // once as it changes: 翻页 still turns them after that (BACKLOG 227)
  flipped = want;
  if (want !== null) { ui.padBack ??= ui.padPage; ui.padPage = want; }
  else if (ui.padBack !== null) { ui.padPage = ui.padBack; ui.padBack = null; }
}

/**
 * Landscape touch (Q62, BACKLOG 97): the skill keys sit over the right of the scene, and a dash to the room's right wall can
 * leave the hero behind them. While the hero's body box (`w` × `h` above the feet) overlaps the key cluster, the keys fade further (CSS `body.behind`).
 */
function heroBehindPad(hero: { x: number; y: number; z: number; w: number; h: number }): void {
  const land = !document.body.classList.contains('portrait');
  let on = false;
  if (land) {
    const r = $('btns').getBoundingClientRect(), c = view.css;
    const x = view.left + (hero.x - game.camX - view.x0) * c, y = view.topPx + (view.top + hero.y - hero.z) * c;
    on = x + (hero.w / 2) * c > r.left && x - (hero.w / 2) * c < r.right && y > r.top && y - hero.h * c < r.bottom;
  }
  if (document.body.classList.contains('behind') !== on) document.body.classList.toggle('behind', on);
}
