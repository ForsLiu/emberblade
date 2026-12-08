// Menus and panels: title, pause, result with weapon forge, game over, help, and the data editor.
import { checkData, clone, DEFAULT_DATA, merge, type GameData, type SkillKey } from '../logic/data';
import { game, W, save, writeSave } from '../logic/state';
import { clamp, fmtTime } from '../logic/util';
import { curEquip, forgeInfo, forgeOnce } from '../logic/loot';
import { nextWave, resetRun } from '../logic/flow';
import { setupDemo } from '../logic/title';
import { Sfx } from '../audio';
import { $ } from './dom';
import { ui } from './uiState';
import { DATA_KEY } from './persist';
import { dataReplaced, toggleTune } from './tune';

export const skillBtns = [...document.querySelectorAll<HTMLElement>('.b[data-k]')];

export function syncPlaying(): void { document.body.classList.toggle('playing', game.mode === 'play' && !ui.curOv); }
export function showOv(id: string): void { ui.curOv = id; document.querySelectorAll('.ov').forEach((o) => o.classList.toggle('show', o.id === id)); syncPlaying(); }
export function hideOv(): void { ui.curOv = null; document.querySelectorAll('.ov').forEach((o) => o.classList.remove('show')); syncPlaying(); }
export function togglePause(): void { if (game.mode === 'play') { game.mode = 'pause'; showOv('ovPause'); } else if (game.mode === 'pause' && ui.curOv === 'ovPause') resume(); }
function resume(): void { if (game.mode === 'pause') { game.mode = 'play'; hideOv(); } }
export function toTitle(): void { game.mode = 'title'; setupDemo(); $('tMeta').textContent = '金币 ' + save.gold + ' · 武器 +' + save.lv + ' ' + curEquip().name + ' · 最佳评价 ' + (save.best || '—'); showOv('ovTitle'); }

export function startGame(): void {
  resetRun();
  for (const b of skillBtns) { const sk = W.D.skills[b.dataset.k as SkillKey]; if (sk) b.querySelector('.t')!.firstChild!.nodeValue = String(sk.name).slice(0, 2); }
  hideOv(); nextWave();
}

export function showResultPanel(rank: string): void {
  const st = game.stats;
  $('rRank').textContent = rank;
  const rows = [['用时', fmtTime(st.t)], ['最高连击', st.maxCombo + ' 连击'], ['承受伤害', String(st.dmgTaken)], ['获得金币', String(st.gold)]];
  const box = $('rStats'); box.textContent = '';
  for (const [a, b] of rows) { const d = document.createElement('div'), s1 = document.createElement('span'), s2 = document.createElement('b'); s1.textContent = a; s2.textContent = b; d.append(s1, s2); box.append(d); }
  renderForge(''); showOv('ovResult');
}
export function showGameOverPanel(): void { $('oMeta').textContent = '坚持了 ' + fmtTime(game.stats.t) + '，打到第 ' + Math.max(1, game.wave + 1) + ' 波，获得 ' + game.stats.gold + ' 金币。'; showOv('ovOver'); }

function renderForge(m?: string): void {
  const f = forgeInfo(), eq = curEquip();
  $('fInfo').textContent = f.max ? '武器 +' + save.lv + ' ' + eq.name + '，已经强化到上限' : '武器 +' + save.lv + ' ' + eq.name + ' → +' + (save.lv + 1) + '，成功率 ' + Math.round(f.rate * 100) + '%，费用 ' + f.cost + ' 金币（现有 ' + save.gold + '）';
  $<HTMLButtonElement>('bForge').disabled = !!f.max || save.gold < (f.cost || 0);
  if (m !== undefined) $('fMsg').textContent = m;
}
function forge(): void { const m = forgeOnce(); if (m !== null) renderForge(m); }

function openSub(id: string): void { ui.subReturn = ui.curOv || 'ovTitle'; showOv(id); }
function openEditor(): void { openSub('ovEdit'); $<HTMLTextAreaElement>('edText').value = JSON.stringify(W.D, null, 2); $('edErr').textContent = ''; }
function applyData(): void {
  let d: unknown; try { d = JSON.parse($<HTMLTextAreaElement>('edText').value); } catch (err) { $('edErr').textContent = '格式错误：' + (err as Error).message; return; }
  // Any JSON is accepted here (null, arrays, numbers too): checkData explains what is wrong instead of throwing
  const nd = merge(clone(DEFAULT_DATA), d), m = checkData(nd); if (m) { $('edErr').textContent = m; return; }
  W.D = nd as GameData; dataReplaced(); try { localStorage.setItem(DATA_KEY, JSON.stringify(d)); } catch { /* storage blocked */ }
  save.equip = clamp(save.equip | 0, 0, W.D.equipment.length - 1); writeSave(); startGame();
}
function resetData(): void { W.D = clone(DEFAULT_DATA); dataReplaced(); try { localStorage.removeItem(DATA_KEY); } catch { /* storage blocked */ } $<HTMLTextAreaElement>('edText').value = JSON.stringify(W.D, null, 2); $('edErr').textContent = '已恢复默认数据'; }
export function setMute(m: boolean): void { Sfx.muted = m; save.mute = m; $('bMute').classList.toggle('off', m); }
function toggleFS(): void { try { if (document.fullscreenElement) document.exitFullscreen(); else { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } } catch { /* not allowed */ } }

/** Runs a `data-act` button action (also used by keyboard shortcuts). */
export function act(a: string): void {
  switch (a) {
    case 'start': case 'again': case 'restart': startGame(); break;
    case 'resume': resume(); break;
    case 'title': toTitle(); break;
    case 'help': openSub('ovHelp'); break;
    case 'edit': openEditor(); break;
    case 'back': showOv(ui.subReturn); break;
    case 'forge': forge(); break;
    case 'apply': applyData(); break;
    case 'reset': resetData(); break;
    case 'pause': togglePause(); break;
    case 'mute': setMute(!Sfx.muted); writeSave(); break;
    case 'fs': toggleFS(); break;
    case 'tune': toggleTune(); break;
  }
}
