// Menus and panels: title, pause, result, game over, help, and the data editor.
import { boonLines, boonsOn } from '../logic/boons';
import { boonMark } from '../render/boons';
import { lootMark } from '../logic/dropShow';
import { resultPityLine } from '../logic/pity';
import { diffLabel, startDiff } from '../logic/difficulty';
import { lakeOpen } from '../logic/lake';
import { fmt, TXT } from '../logic/text';
import { ownMoves } from '../logic/branch';
import { checkData, clone, DEFAULT_DATA, merge, type GameData, type SkillKey } from '../logic/data';
import { game, testOn, W, save, writeSave } from '../logic/state';
import { hushAll } from '../logic/bubbles';
import { clamp, fmtTime } from '../logic/util';
import { fixSave } from '../logic/gear';
import { TIER_COL } from '../logic/consts';
import { tierName } from '../logic/text';
import { beforeSeat, nextWave, resetRun, settleChoice, startGate, startLake, startTrain, startWell, startYard, rating } from '../logic/flow';
import type { WellMode } from '../logic/wellGen';
import { wellRecap, wellResultPity } from '../logic/wellEnd';
import { wellPityLine } from '../logic/well';
import { endTrain, resultNext } from '../logic/train';
import { endYard } from '../logic/gunYard';
import { clearWorld } from '../logic/title';
import { forgotLine } from '../logic/fall';
import { fill, recapLines } from '../logic/recap';
import { runStats } from '../logic/stats';
import { heroName } from '../logic/story';
import { monName } from '../logic/rooms';
import { Sfx } from '../audio';
import { $ } from './dom';
import { ui } from './uiState';
import { kitsIn, whenKits } from '../render/kits';
import { DATA_KEY, onOther, stored, writeSettings } from './persist';
import { renderSettings, syncKeyWords, syncSound } from './settings';
import { fillWords } from '../logic/padKeys';
import { dataReplaced, toggleTune } from './tune';
import { menu, playStory, sceneAct, skipStory } from './scenes';
import { skipShow } from '../logic/choice';
import { ENDINGS, endingPages } from '../logic/endings';
import { forge, forgeMat, matNext } from './town';
import { enterDojo } from './dojo';
import { endDojo, resetDojo } from '../logic/dojo';
import { skillSpec } from '../logic/branch';
import { pickAct } from './pick';
import { foldTime, timeText } from '../logic/playTime';
import { continueSlot } from '../logic/roster';
import { askBag, digOverPanel, digResult, quitTo } from './dig';

/** The touch skill buttons: the n-th one holds the n-th skill on the bar (BACKLOG 83; `data-k` is set to its id while shown). */
export const skillBtns = [...document.querySelectorAll<HTMLElement>('.b[data-p]')];

export function syncPlaying(): void { document.body.classList.toggle('playing', game.mode === 'play' && !ui.curOv); document.body.classList.toggle('paused', game.mode === 'pause' && ui.curOv === 'ovPause'); }
export function showOv(id: string): void { if (id !== 'ovEquip' && id !== 'ovSkills') ui.panel = null; ui.curOv = id; document.querySelectorAll('.ov').forEach((o) => o.classList.toggle('show', o.id === id)); syncPlaying(); }
export function hideOv(): void { ui.panel = null; ui.curOv = null; document.querySelectorAll('.ov').forEach((o) => o.classList.remove('show')); syncPlaying(); }
/** The pause key or button (not the page going to the background): over an ending seen before it goes straight to the result (BACKLOG 167). */
export function pauseKey(): void { if (!skipStory() && !(game.mode === 'play' && skipShow())) togglePause(); }
export function togglePause(): void { if (game.mode === 'play') { game.mode = 'pause'; syncPauseBoons(); syncPauseOut(); showOv('ovPause'); } else if (game.mode === 'pause' && ui.curOv === 'ovPause') resume(); }
/** In 百星井 the pause menu's 重新开始 goes back to 落星镇, and says so (回落星镇; BACKLOG 155, docs/STORY.md 陨落和被夜雾吞没). */
function syncPauseOut(): void { const b = $('ovPause').querySelector<HTMLElement>('[data-act="restart"]'); if (b) b.textContent = game.well ? TXT.ui.town : TXT.ui.restart; }
/** The pause menu's column 这一趟的残光 (BACKLOG 152, docs/ART.md 界面·残光一排): one row per boon taken this run (mark, name, effect); hidden with none. */
function syncPauseBoons(): void {
  const on = game.well ? boonsOn() : [], list = $('pBoonList');
  $('pBoons').hidden = !on.length; $('pBoonsT').textContent = TXT.well.boonTitle; list.textContent = '';
  for (const id of on) {
    const row = document.createElement('div'); row.className = 'pbRow'; row.dataset.boon = id;
    const name = document.createElement('b'); name.textContent = W.D.well.boons[id]?.name ?? '';
    const fx = document.createElement('span'); fx.textContent = boonLines(id).join('');
    row.append(boonMark(id), name, fx); list.append(row);
  }
}
function resume(): void { if (game.mode === 'pause') { game.mode = 'play'; hideOv(); } }
export function toTitle(): void { settleChoice(); endDojo(); endTrain(); endYard(); const said = game.talk.length > 0; hushAll(); if (foldTime() || said) writeSave(); game.mode = 'title'; game.backdrop = 'demo'; game.skyEnd = null; document.body.dataset.bg = 'demo'; clearWorld();
  const c = continueSlot() !== null; $('tCont').hidden = !c; $('tCont').classList.toggle('pri', c); $('tNew').classList.toggle('pri', !c); syncSaveNote();
  showOv('ovTitle');
}

/** The title's last line: what is wrong with the storage (BACKLOG 189). Characters of a newer game cannot be played, nor new ones made beside them. */
function syncSaveNote(): void {
  const n = stored.note, newer = n === 'newer', e = $('tNote'); e.hidden = !n; e.textContent = n === 'other' ? TXT.saveOther.join('') : n ? TXT.saveNote[n] : '';
  if (newer) $('tCont').hidden = false; // both there, both greyed
  for (const id of ['tCont', 'tNew']) $<HTMLButtonElement>(id).disabled = newer;
  if (n === 'bad') stored.note = null; // said once
}

/** Another page stored since (BACKLOG 226, docs/STORY.md 两个标签页): said over whatever is on, once, for a while; the title goes on saying it. */
export function installOtherPage(): void {
  onOther.tell = () => {
    const e = $('otherPage'); e.replaceChildren(...TXT.saveOther.map((t) => { const s = document.createElement('span'); s.textContent = t; return s; }));
    e.hidden = false; setTimeout(() => { e.hidden = true; }, OTHER_MS);
  };
}
/** How long it stands (ms). */
const OTHER_MS = 12_000;

/** Page title, title screen and skill names from data/ (index.html only has placeholders). */
export function applyStaticText(): void {
  document.title = TXT.pageTitle; drawLogo(); $('tSub').textContent = TXT.subtitle;
  $('tipHint').textContent = TXT.tip.touch; $('tDojo').textContent = TXT.dojo.title; $('bDojo').textContent = TXT.dojo.title; // the title's only in the test stage, 落星镇's always (BACKLOG 191)
  document.body.classList.toggle('test', testOn()); // shows 转职, the 修炼场 on the title and all of its panel (BACKLOG 79, 191)
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => { e.textContent = TXT.ui[e.dataset.t!] ?? ''; });
  syncSkillNames();
}
/** The game's name, a span a character; the 星 has a falling star for one of its strokes (index.html .fall, docs/ART.md 标题的字). */
function drawLogo(): void {
  $('tLogo').replaceChildren(...[...TXT.title].map((ch) => {
    const s = document.createElement('span'); if (ch !== '星') { s.textContent = ch; return s; }
    const b = document.createElement('b'); s.className = 'fall'; b.textContent = ch; s.append(b); return s;
  }));
}
/** The help page shows full skill names (the touch buttons follow the bar in ui/controls.ts updatePad). */
export function syncSkillNames(): void {
  document.querySelectorAll<HTMLElement>('[data-skill]').forEach((e) => { const sk = skillSpec((e.dataset[save.cls] ?? e.dataset.skill) as SkillKey); if (sk) e.textContent = sk.name; });
}
/** The help page's lines about the class's own moves (BACKLOG 202): index.html has the 剑士's, text.json `byCls` another's. */
const helpWas = new Map<HTMLElement, string>();
function syncHelp(): void {
  const T = TXT.byCls[save.cls];
  document.querySelectorAll<HTMLElement>('[data-own]').forEach((e) => {
    if (!helpWas.has(e)) helpWas.set(e, e.innerHTML);
    const k = e.dataset.own!; if (T) e.textContent = fillWords(k === 'break' ? T.break : ownMoves()![Number(k)]); else e.innerHTML = helpWas.get(e)!;
  });
  document.querySelectorAll<HTMLElement>('[data-t="helpGuard"]').forEach((e) => { e.textContent = T?.guard ?? TXT.ui.helpGuard; });
  syncKeyWords(); syncSkillNames();
}

/** Starts a run in dungeon `dungeon` (default: the current one again); `retry` (再来, 重新开始) keeps the trip counters. */
export function startGame(dungeon = game.dungeon, retry = false): void {
  const diff = game.diff;
  const said = game.talk.length > 0; hushAll(); if (foldTime() || said) writeSave();
  resetRun(retry); ui.padPage = 0; ui.padBack = null; // every run starts on the first page of touch skill keys (BACKLOG 84)
  game.dungeon = clamp(dungeon | 0, 0, W.D.dungeons.length - 1);
  // the difficulty (SPEC M5 2.): a fresh run plays the picked tab when it is open here; 再来 and 重新开始 keep this run's
  game.diff = retry ? diff : startDiff(game.dungeon);
  syncSkillNames();
  hideOv(); nextWave();
}

/** 下井 (BACKLOG 148): a run down 百星井 on way `mode` (tests: `seed`, `start` floor, `short` floors), from the first wave. */
export function startWellRun(mode: WellMode, seed?: number, start = 1, short = false): void {
  foldTime(); startWell(mode, seed, start, short); ui.padPage = 0; ui.padBack = null;
  syncSkillNames(); hideOv(); nextWave();
}

/** 天洞 (BACKLOG 167): the result is written while the run is still there, the ending's words play over the sky (none after a skipped show), then it shows. */
export function showEnding(rank: string): void {
  const r = game.choice; if (!r?.end) return;
  const { end, fresh, skip } = r, shown = (): void => { menu('ovResult', 'sky'); };
  fillResult(rank, fresh); game.skyEnd = end;
  if (skip) shown(); else playStory(endingPages(end).map((p) => p.join('\n')), shown, 'sky', ENDINGS[end].title, !fresh);
}
export function showResultPanel(rank: string): void { fillResult(rank); showOv('ovResult'); }
/** Writes the result panel; `fresh`: an ending this character had not seen, its one button 继续 leads to the credits. */
function fillResult(rank: string, fresh = false): void {
  const st = game.stats;
  $('rRank').textContent = rank; $('rRank').hidden = !rank; // none for a 百星井 run that did not come home (BACKLOG 159)
  $('rTitle').textContent = TXT.resultTitle;
  // 皮普's recap (BACKLOG 36): the first sentence keeps its place under the rank, the rest follow it
  const place = { name: heroName(), dungeon: W.D.dungeons[game.dungeon]?.name ?? '', boss: monName('boss'), diff: diffLabel(), shadow: shadowPlace() }, wr = game.well;
  const [first, ...more] = wr ? wellRecap(runStats(), place, wr) : recapLines(runStats(), place); // 百星井: its own lines (BACKLOG 149)
  $('rLine').textContent = first ?? '';
  const rc = $('rRecap'); rc.textContent = '';
  for (const t of more) { const p = document.createElement('p'); p.textContent = t; rc.append(p); }
  // skills learned at the result (the first-clear EXP, BACKLOG 85): a small line under 这一趟升到了 Lv (panel text, not one of 皮普's sentences)
  const rs = runStats(), ks = rs.learned.filter((l) => l.result).map((l) => skillSpec(l.k)?.name ?? '');
  if (ks.length) {
    const p = document.createElement('p'), lv = fill(TXT.resultLines.lv, { 等级: rs.lv.now }), at = [...rc.children].find((c) => c.textContent === lv);
    p.className = 'learn'; p.id = 'rLearn'; p.textContent = fmt(TXT.skillLearned, { name: ks.join(TXT.resultJoin) });
    if (at) at.after(p); else rc.append(p);
  }
  $('rSign').textContent = TXT.resultSign;
  // 回落星镇 either way; after the first clear of the last dungeon it leads to the gate scene 「请帖」 first (BACKLOG 37)
  const next = $('rNext'); next.dataset.act = fresh ? 'credits' : wr ? 'town' : resultNext(); next.textContent = fresh ? TXT.ui.cont : TXT.btnTown; // 灰烬林 → 训练场 (BACKLOG 49); 黄铜大厅 at Lv 20 → 训练场 → 镇门 (SPEC M3.6 5.)
  const rows = [[TXT.resultTime, fmtTime(st.t)], [TXT.resultCombo, fmt(TXT.resultComboValue, { n: st.maxCombo })], [TXT.resultHurt, String(st.dmgTaken)], [TXT.resultGold, String(st.gold)]];
  const box = $('rStats'); box.textContent = '';
  for (const [a, b] of rows) { const d = document.createElement('div'), s1 = document.createElement('span'), s2 = document.createElement('b'); s1.textContent = a; s2.textContent = b; d.append(s1, s2); box.append(d); }
  renderLoot(runStats().tripLoot); digResult(wr); // 捞星: the bag's picture, or the lost bag (BACKLOG 155)
  const pl = $('rPity'), line = wr ? wellResultPity(wr, () => wellPityLine()) : resultPityLine(); pl.textContent = line; pl.hidden = !line; // SPEC M5.5 1b: 史诗保底 under the loot
}
/** What 结算（终幕） says of 你的影子 just beaten: the skills it took, the lamps it met. */
function shadowPlace(): { copies: string[]; lamps: number; took?: string } | undefined {
  const e = game.choice?.e; return e && { copies: (e.copies ?? []).map((k) => skillSpec(k as SkillKey)?.name ?? ''), lamps: e.tide?.used ?? 0, took: game.choice?.first && save.timeEnd !== null ? timeText(save.timeEnd) : undefined };
}
/**
 * 陨落: 你陨落了。 and the thing forgotten this time (picked when the run ended, the last entry of save.forgot). In 百星井
 * (BACKLOG 149, docs/STORY.md 陨落和被夜雾吞没) only 回落星镇 (the next run is a new well), through the run's result first.
 */
export function showGameOverPanel(): void {
  $('oTitle').textContent = TXT.fallTitle; $('oForgot').textContent = forgotLine(save.forgot[save.forgot.length - 1] ?? 0);
  digOverPanel(); // 捞星 (BACKLOG 155): 袋子留在了井里。; engulfed by the 夜雾: its own title, nothing forgotten
  const again = $('ovOver').querySelector<HTMLElement>('[data-t="again"]')!, home = $('ovOver').querySelector<HTMLElement>('[data-t="town"]')!;
  again.hidden = !!game.well; home.dataset.act = game.well ? 'wellOut' : 'town';
  showOv('ovOver');
}

/** 《招牌》, the ending card after sitting in 鲍尔's seat (BACKLOG 34): its button goes back to before sitting. */
export function showSignPanel(): void { $('sgTitle').textContent = TXT.signTitle; $('sgText').textContent = TXT.signText; $('sgBack').textContent = TXT.signBack; showOv('ovSign'); }
function unsit(): void { if (game.mode !== 'sign') return; beforeSeat(); hideOv(); }

/** Equipment picked up on this whole trip (BACKLOG 54: 再来 keeps it, like 皮普's 带回一件……), best grade first (BACKLOG 227), in pickup order within one, colored by tier. */
function renderLoot(ids: readonly number[]): void {
  $('rLootTitle').textContent = TXT.resultLoot;
  const box = $('rLoot'); box.textContent = '';
  const grade = (id: number): number => W.D.equipment[id]?.tier ?? -1; box.scrollTop = 0;
  for (const id of [...ids].sort((a, b) => grade(b) - grade(a))) {
    const q = W.D.equipment[id]; if (!q) continue;
    const li = document.createElement('li'); li.textContent = fmt(TXT.lootItem, { tier: tierName(q.tier), name: q.name }); li.style.color = TIER_COL[q.tier] ?? '';
    li.className = lootMark(q.tier); // BACKLOG 130 (docs/ART.md 结算的掉落): a 史诗's gold frame and star; 神器 in pink
    box.append(li);
  }
  if (!box.childElementCount) { const li = document.createElement('li'); li.className = 'none'; li.textContent = TXT.resultLootNone; box.append(li); }
}
function openSub(id: string): void { ui.subReturn = ui.curOv || 'ovTitle'; showOv(id); }
function openEditor(): void { openSub('ovEdit'); $<HTMLTextAreaElement>('edText').value = JSON.stringify(W.D, null, 2); $('edErr').textContent = ''; }
function applyData(): void {
  let d: unknown; try { d = JSON.parse($<HTMLTextAreaElement>('edText').value); } catch (err) { $('edErr').textContent = '格式错误：' + (err as Error).message; return; }
  // Any JSON is accepted here (null, arrays, numbers too): checkData explains what is wrong instead of throwing
  const nd = merge(clone(DEFAULT_DATA), d), m = checkData(nd); if (m) { $('edErr').textContent = m; return; }
  W.D = nd as GameData; dataReplaced(); try { localStorage.setItem(DATA_KEY, JSON.stringify(d)); } catch { /* storage blocked */ }
  fixSave(); writeSave(); startGame();
}
function resetData(): void { W.D = clone(DEFAULT_DATA); dataReplaced(); try { localStorage.removeItem(DATA_KEY); } catch { /* storage blocked */ } $<HTMLTextAreaElement>('edText').value = JSON.stringify(W.D, null, 2); $('edErr').textContent = '已恢复默认数据'; }
/** Opens or folds the portrait 菜单 (the system buttons). */
function setMenu(open: boolean): void { $('tools').classList.toggle('open', open); $('bMenu').setAttribute('aria-expanded', String(open)); }
export function setMute(m: boolean): void { Sfx.mute(m); save.mute = m; $('bMute').classList.toggle('off', m); if (ui.curOv === 'ovSettings') syncSound(); }
function toggleFS(): void { try { if (document.fullscreenElement) document.exitFullscreen(); else { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => {}); } } catch { /* not allowed */ } }

/** The title's buttons behind which a hero is drawn: they wait for the classes' pictures (render/kits.ts, BACKLOG 265b), under the words of the page's own start. */
const HERO_ACTS: ReadonlySet<string> = new Set(['cont', 'new', 'dojo', 'apply']); // (应用并重新开始: only with ?dev, from its own panel)
function lightUp(): void {
  if (document.getElementById('loading')) return;
  const e = document.createElement('div'); e.id = 'loading'; e.setAttribute('role', 'status'); e.textContent = TXT.loading; document.body.append(e);
}
/** Runs a `data-act` button action (also used by keyboard shortcuts). */
export function act(a: string): void {
  // the portrait 菜单 folds up again once one of its buttons was used (the sound toggle keeps it open to show the state)
  if (a === 'pause' || a === 'fs' || a === 'tune') setMenu(false);
  if (HERO_ACTS.has(a) && !kitsIn()) { const from = ui.curOv; lightUp(); whenKits(() => { document.getElementById('loading')?.remove(); if (ui.curOv === from) act(a); }); return; }
  if (sceneAct(a) || pickAct(a)) return;
  switch (a) {
    case 'again': if (game.well) act('wellOut'); else startGame(game.dungeon, true); break; // 百星井: no 再来 (docs/STORY.md 陨落和被夜雾吞没); Enter on the 陨落 panel goes the way 回落星镇 does
    // 重新开始 in the gate scene 「请帖」 starts the gate over, not the last dungeon (review 37)
    // 重新开始 in the 镜湖 once awake: nothing to redo there, back to 落星镇 (review 113)
    case 'quitGo': if (quitTo() === 'title') toTitle(); else sceneAct('town'); break; // 捞星's bag left in the well (BACKLOG 155)
    case 'quitStay': if (game.mode === 'pause') showOv('ovPause'); break;
    case 'restart': if (game.well && askBag('town', showOv)) break; if (game.gate) { startGate(); hideOv(); } else if (game.train) { startTrain(game.train.then); hideOv(); } else if (game.yard) { startYard(); hideOv(); } else if (game.lake) { if (lakeOpen()) { startLake(); hideOv(); } else sceneAct('town'); } else if (game.dojo) { resetDojo(); game.mode = 'play'; hideOv(); } else if (game.well) sceneAct('town'); else startGame(game.dungeon, true); break;
    case 'quitGame': window.close(); break; // the Windows build only (BACKLOG 193)
    case 'resume': resume(); break;
    case 'wellOut': if (game.well && game.mode === 'over') { game.mode = 'result'; showResultPanel(rating()); } break; // 百星井's fall: 皮普's lines, then 回落星镇
    case 'unsit': unsit(); break;
    case 'title': if (!askBag('title', showOv)) toTitle(); break;
    case 'help': syncHelp(); openSub('ovHelp'); break;
    case 'settings': openSub('ovSettings'); renderSettings(); break; // BACKLOG 174
    case 'edit': openEditor(); break;
    case 'back': showOv(ui.subReturn); break;
    case 'forge': forge(); break;
    case 'forgeMat': forgeMat(); break;
    case 'matNext': matNext(); break;
    case 'apply': applyData(); break;
    case 'reset': resetData(); break;
    case 'pause': pauseKey(); break;
    case 'mute': setMute(!Sfx.muted); writeSettings(); break;
    case 'fs': toggleFS(); break;
    case 'menu': setMenu(!$('tools').classList.contains('open')); break;
    case 'tune': toggleTune(); break;
    case 'dojo': enterDojo(); break;
  }
}
