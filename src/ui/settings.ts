// The settings page (BACKLOG 174, SPEC M6 14., docs/STORY.md 设置, docs/ART.md 界面·设置): the four volumes, and on a keyboard
// the key of every action. From the title, 落星镇 and the pause menu; one copy for the whole machine (the roster's settings).
import { CHANNELS, type Channel } from '../logic/data';
import { VOL_MAX } from '../logic/sfxSchema';
import { W } from '../logic/state';
import { actName, codesOf, keyActs, keyName, ownKeys, rebind, resetKeys, slotAct, slotLabel, usable, useKeys, type KeyAct } from '../logic/keys';
import { releaseAll } from '../logic/input';
import { roster } from '../logic/roster';
import { fill, TXT } from '../logic/text';
import { Sfx } from '../audio';
import { $ } from './dom';
import { ui } from './uiState';
import { writeSettings } from './persist';
import { setMute } from './overlays';
import { renderPadPage } from './padPage';

type Tab = 'sound' | 'keys' | 'pad';
const TABS = { sound: ['stTabSound', 'stSound'], keys: ['stTabKeys', 'stKeys'], pad: ['stTabPad', 'stPad'] } as const;
/** The page shown, the action waiting for its new key, and the line written on a row (`act`: which one). */
const view = { tab: 'sound' as Tab, wait: null as KeyAct | null, note: null as { act: KeyAct; text: string } | null };

/** Puts the stored settings to use (once the characters are loaded). */
export function applySettings(): void {
  Sfx.setVol(roster.data.settings.vol); useKeys(roster.data.settings.keys);
}

/** Called as the page opens (ui/overlays.ts): always on 声音, nothing waiting. */
export function renderSettings(): void { Object.assign(view, { tab: 'sound', wait: null, note: null }); render(); }

function render(): void {
  const T = TXT.settings; if (ui.touchMode) view.tab = 'sound'; // a touch screen has only 声音
  $('stTitle').textContent = T.title; $('stReset').textContent = T.reset;
  for (const t of ['sound', 'keys', 'pad'] as const) {
    const b = $(TABS[t][0]), on = view.tab === t;
    b.textContent = T.tabs[t]; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.hidden = ui.touchMode && t !== 'sound'; $(TABS[t][1]).hidden = !on;
  }
  $('stReset').hidden = view.tab === 'pad'; // its layout is fixed (docs/STORY.md 设置)
  if (view.tab === 'sound') syncSound(); else if (view.tab === 'keys') renderKeys(); else renderPadPage();
}

const slider = (c: Channel): HTMLInputElement => $('stSound').querySelector<HTMLInputElement>(`[data-vol="${c}"]`)!;
/** The sliders and 静音 as they are now (the M key and the corner button change it too). */
export function syncSound(): void {
  const v = Sfx.volumes();
  for (const c of CHANNELS) {
    const i = slider(c); i.value = String(v[c]); i.style.setProperty('--v', String(v[c] / VOL_MAX));
    i.parentElement!.querySelector('output')!.textContent = String(v[c]);
  }
  $('stMute').setAttribute('aria-pressed', String(Sfx.muted));
}

const span = (tag: string, text: string, cls = ''): HTMLElement => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
function renderKeys(): void {
  const box = $('stKeys'), top = box.scrollTop; box.textContent = '';
  for (const a of keyActs()) {
    const b = span('button', '', 'kRow'); b.dataset.act2 = a;
    b.append(span('span', actName(a)));
    if (view.note?.act === a) b.append(span('i', view.note.text));
    if (view.wait === a) b.append(span('em', TXT.settings.press)); else for (const c of codesOf(a)) b.append(span('kbd', keyName(c)));
    box.append(b);
  }
  box.scrollTop = top;
}

/** The keys written on the 操作说明 page and on the four fixed touch buttons. */
export function syncKeyWords(): void {
  document.querySelectorAll<HTMLElement>('[data-key]').forEach((e) => { e.textContent = keyName(codesOf(e.dataset.key as KeyAct)[0]); });
  const n = W.D.skillbar.keys.length, all = Array.from({ length: n }, (_, i) => slotLabel(i)), own = ownKeys();
  // the ranges A–H and Q–Y hold only while no slot was changed
  const box = $('helpSlots'), kb = (t: string): HTMLElement => span('kbd', t); box.textContent = '';
  if (all.some((_, i) => own[slotAct(i)])) all.forEach((t) => box.append(kb(t)));
  else box.append(kb(all[0]), '–', kb(all[5]), '、', kb(all[6]), '–', kb(all[11]), '、', kb(all[12]), '、', kb(all[13]));
}

function keysChanged(): void { releaseAll(); roster.data.settings.keys = ownKeys(); writeSettings(); syncKeyWords(); renderKeys(); }

/** The key the page last took: held on, its repeats are not the game's either (Esc would close the page). */
let took = '';
/** A key went down while a row waits for its new key: true when it was used up here. */
export function settingsKey(e: KeyboardEvent): boolean {
  if (e.repeat && e.code === took) { e.preventDefault(); return true; }
  took = ''; const a = view.wait; if (!a || ui.curOv !== 'ovSettings') return false;
  e.preventDefault(); if (e.repeat) return true;
  took = e.code;
  if (!usable(e.code)) { view.note = { act: a, text: TXT.settings.bad }; if (e.code === 'Escape') view.wait = null; renderKeys(); return true; }
  const r = rebind(a, e.code)!; view.wait = null;
  view.note = r.swapped ? { act: a, text: fill(TXT.settings.swapped, { 动作: actName(r.swapped) }) } : null;
  keysChanged(); return true;
}

/** Stops waiting for a new key; false when none was waited for (B on a gamepad, BACKLOG 175). */
export function stopWaiting(): boolean { if (!view.wait) return false; view.wait = null; renderKeys(); return true; }

function reset(): void {
  view.wait = null; view.note = null;
  if (view.tab === 'keys') { resetKeys(); keysChanged(); return; }
  Sfx.setVol(W.D.sfx.mix.vol); roster.data.settings.vol = {}; setMute(false); writeSettings(); syncSound();
}

export function installSettings(): void {
  const box = $('stSound'), mute = $('stMute');
  for (const c of CHANNELS) {
    const l = span('label', '', 'vRow'), i = document.createElement('input');
    Object.assign(i, { type: 'range', min: '0', max: String(VOL_MAX), step: '1' }); i.dataset.vol = c;
    l.append(span('span', TXT.settings.vol[c]), i, document.createElement('output')); box.insertBefore(l, mute);
  }
  mute.textContent = TXT.settings.mute;
  box.addEventListener('input', (e) => {
    const c = (e.target as HTMLElement).dataset.vol as Channel | undefined; if (!c) return;
    Sfx.init(); roster.data.settings.vol = Sfx.setVol({ [c]: Number((e.target as HTMLInputElement).value) }); syncSound();
  });
  box.addEventListener('change', writeSettings);
  $('stTabs').addEventListener('click', (e) => { const t = (e.target as HTMLElement).dataset.tab as Tab | undefined; if (t) { Object.assign(view, { tab: t, wait: null, note: null }); render(); } });
  $('stKeys').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-act2]'); if (!b) return;
    view.wait = b.dataset.act2 as KeyAct; view.note = null; renderKeys(); // (the row is made anew, so no button has the focus and the key does not press it)
  });
  $('stReset').addEventListener('click', reset);
  syncKeyWords();
}
