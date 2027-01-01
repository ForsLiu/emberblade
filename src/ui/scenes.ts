// Menu scenes around the fights: opening lines, 落星镇, dungeon select, the gate 「请帖」, the chapter ends and the credits (BACKLOG 06, 37, 167).
import { diffEffect, diffSpec, diffTabsShown, dungeonNote, pickDiff } from '../logic/difficulty';
import { pityLine } from '../logic/pity';
import { DIFF_IDS, type DiffId } from '../logic/data';
import { installChange, showChange } from './change';
import { game, W, save, writeSave, type Backdrop } from '../logic/state';
import { hushAll } from '../logic/bubbles';
import { continueSlot, newInSlot, roster, useSlot } from '../logic/roster';
import { installRoster, rosterAct, showRoster } from './roster';
import { clearWorld } from '../logic/title';
import { fill, fmt, TXT } from '../logic/text';
import { $ } from './dom';
import { ui } from './uiState';
import { showOv, startGame, startWellRun, syncSkillNames } from './overlays';
import { showWell, wellButton } from './well';
import { wellShown, wellTest } from '../logic/well';
import { showBook, showForge, showShop, showStash } from './town';
import { closePanel, openPanel, openPanelHere } from './panels';
import { askName, installNaming, nameChosen } from './naming';
import { shown, unlocked } from '../logic/rooms';
import { ch2Shown, chapterDungeons, gateWaits } from '../logic/chapter';
import { heroLv, maxLv, need } from '../logic/level';
import { forgeOpen } from '../logic/props';
import { shopOpen } from '../logic/shop';
import { stashShown } from '../logic/stash';
import { PEOPLE, petName, STORY } from '../logic/story';
import { settleChoice, startGate, startLake, startTrain, startYard } from '../logic/flow';
import { arriveTown, leaveTown } from '../logic/town';
import { endLake, lakeData, lakeOpen, lakeShown } from '../logic/lake';
import { endTrain, needsTraining } from '../logic/train';
import { endYard } from '../logic/gunYard';
import { perClass } from '../logic/heroClass';
import { chapterEndLines } from '../logic/gate';
import { litOf } from '../logic/endings';
import { hideOv } from './overlays';
import { faceOn } from '../render/faces';
import { endDojo } from '../logic/dojo';
import { mainKey } from '../logic/keys';
import { onPad } from '../logic/padKeys';
import { isShut } from '../logic/classes';
import { classChosen, classKey, installClassPick, showClassPick } from './classPick';

/** Lines being shown one per click, and where to go after the last one. */
const story = { lines: [] as string[], i: 0, done: (): void => {}, skip: false, titled: false, at: 0 };
/** An ending's page stays at least this long (ms): the presses still coming from the fight do not turn it (playtest 167). */
const PAGE_MS = 400;

/** Shows a menu panel over backdrop `bg` (the title demo, the 落星镇 picture or the night sky; BACKLOG 27). */
export function menu(id: string, bg: Backdrop = 'demo'): void {
  if (game.mode !== 'title') { game.mode = 'title'; clearWorld(); }
  if (bg !== 'sky') game.skyEnd = null;
  game.backdrop = bg; document.body.dataset.bg = bg; showOv(id);
}

/** `title` stands over the lines (an ending's name); a line may hold several sentences, one under the other; `skip`: the pause key goes straight to `done`. */
export function playStory(lines: string[], done: () => void, bg: Backdrop, title = '', skip = false): void {
  Object.assign(story, { lines, i: 0, done, skip, titled: !!title, at: performance.now() });
  $('sTitle').textContent = title; $('sTitle').hidden = !title;
  $('sLine').textContent = lines[0] ?? ''; refreshStoryHint();
  menu('ovStory', bg);
}
/** What goes on to the next line: a click, or A on the gamepad used last (BACKLOG 183b). */
export function refreshStoryHint(): void { $('sHint').textContent = onPad() ? TXT.pad.story : TXT.storyHint; }
function storyNext(): void {
  if (ui.curOv !== 'ovStory') return;
  if (story.titled && performance.now() - story.at < PAGE_MS) return;
  story.i++; story.at = performance.now();
  if (story.i >= story.lines.length) story.done(); else $('sLine').textContent = story.lines[story.i];
}

/** The pause key over the words of an ending seen before (docs/STORY.md 三个结局). */
export function skipStory(): boolean { if (ui.curOv !== 'ovStory' || !story.skip) return false; story.done(); return true; }

/** 新建角色 on slot `i` (BACKLOG 60): a fresh save there (the mute setting stays), and a name first (BACKLOG 36). */
function startNew(i: number): void {
  newInSlot(i); writeSave();
  askName(TXT.nameTitle, PEOPLE.hero.name, menu, { done: (name) => { save.name = name; writeSave(); showClassPick((id) => menu(id), () => playStory(TXT.intro, () => perClass(FIRST)(), 'town')); }, back: null }); // (empty: 诺瓦, stored as ''; then the class panel, then the opening lines)
}
/** Where a new character goes after the opening lines: the 枪手 to 玛格 in the guild's yard, the 魔法师 to 温蒂 (BACKLOG 248), the 刺客 to 独眼凯 (283), the 骑士 to 戈德温 (317). */
const FIRST: Record<string, () => void> = { swordsman: () => toTown(), gunner: () => toYard(), mage: () => toYard(), assassin: () => toYard(), knight: () => toYard() };
/** 火花's small picture in the equipment panel of 落星镇 pressed (BACKLOG 325): another name for her, and the panel again. */
function renamePet(): void {
  ui.panel = null; const again = (): void => openPanel('equip', 'town');
  askName(TXT.petTitle, petName(), showOv, { done: (name) => { save.pet = name || undefined; writeSave(); again(); }, back: again });
}

/** 罗兰 has given her to him (BACKLOG 326): the first name for her, 火花 if none is thought of; then the yard goes on. */
export function namePet(done: () => void): void {
  const on = (name = ''): void => { if (name) save.pet = name; writeSave(); done(); hideOv(); };
  askName(TXT.petTitle, petName(), showOv, { done: on, back: () => on(), calm: true });
}

/** A character's card, or 继续 (the last one played): that character becomes the live save, then 落星镇. */
function playSlot(i: number | null): void {
  if (i === null) return;
  if (roster.cur !== i) useSlot(i);
  leaveTown(); // the last character's message is not this one's
  toTown();
}

/** 落星镇; arriving here saves the game. */
export function toTown(): void {
  settleChoice(); // 天洞 left before the last blow (BACKLOG 166b)
  endDojo(); // leaving the 修炼场 any way puts the real save back first (BACKLOG 41)
  endTrain(); // and the 训练场 the branch the hero came in with (BACKLOG 49)
  endLake(); endYard(); hushAll();
  save.started = true; arriveTown(save); writeSave();
  $('townName').textContent = TXT.townName;
  // the hero's level and EXP bar (BACKLOG 61): the replay before 发条矿场 is decided here
  $('townLv').textContent = fill(TXT.level.lv, { 等级: heroLv() });
  $('townLv').style.setProperty('--exp', `${(heroLv() >= maxLv() ? 1 : Math.min(1, save.exp / need(heroLv()))) * 100}%`);
  $('townMeta').textContent = fmt(TXT.hudGold, { gold: save.gold });
  // the forge opens once 布鲁诺 is lit (BACKLOG 26)
  // and 蒂莉的糖摊 once 蒂莉 is (BACKLOG 70)
  const open = forgeOpen(), shop = shopOpen();
  $<HTMLButtonElement>('bForgePanel').disabled = !open; $<HTMLButtonElement>('bShop').disabled = !shop;
  $('townNote').textContent = open ? '' : TXT.forgeClosed; $('shopNote').textContent = shop ? '' : TXT.shop.closed;
  $('bStash').hidden = !stashShown(); // 公会仓库 (BACKLOG 226)
  $('bTrain').hidden = !needsTraining(); // 训练场: only before picking a master (BACKLOG 49)
  // 镜湖 (BACKLOG 113): 玛格 back and not awake yet; greyed below Lv 35 with the level it needs
  const lake = $<HTMLButtonElement>('bLake'); lake.hidden = !lakeShown(); lake.disabled = !lakeOpen();
  if (lakeShown() && !lakeOpen()) lake.dataset.lock = isShut(save.cls, 'lake') ? TXT.classLocked : fill(TXT.level.need, { 等级: lakeData().lv }); else delete lake.dataset.lock;
  wellButton(wellShown()); // 百星井 (BACKLOG 148): once the hero has a master
  menu('ovTown', 'town');
}

/** The 难度 tab row (SPEC M5 2., docs/ART.md 界面·难度): shown once the first dungeon is first-cleared; the picked tab is kept in the save. */
function diffTabs(): void {
  const row = $('dgDiff'), tabs = $('dgTabs'); row.hidden = !diffTabsShown(); tabs.textContent = ''; $('dgPity').hidden = $('dgFx').hidden = row.hidden;
  $('dgDiffT').textContent = TXT.select.diff;
  if (row.hidden) return;
  for (const d of DIFF_IDS) {
    const b = document.createElement('button'); b.textContent = diffSpec(d).name; b.dataset.diff = d;
    if (save.diff.cur === d) b.className = 'on';
    tabs.append(b);
  }
  const fx = $('dgFx'); fx.textContent = ''; for (const l of diffEffect(save.diff.cur)) { const s = document.createElement('span'); s.textContent = l; fx.append(s, ' '); }
  const p = $('dgPity'); p.hidden = false; p.textContent = pityLine(save.diff.cur); // docs/STORY.md 难度（选地下城）
}
/** Picks tab `d` and redraws the select screen when it is up (the tab buttons, `__game.diff`). */
export function setDiffTab(d: DiffId): void {
  pickDiff(d); writeSave();
  if (ui.curOv === 'ovSelect') toSelect();
}

function toSelect(): void {
  $('selTitle').textContent = TXT.selectTitle;
  diffTabs();
  const dd = diffTabsShown() ? save.diff.cur : 'normal';
  const list = $('dgList'); list.textContent = '';
  // Locked dungeons are disabled and marked (the mark is CSS ::after, so the button text stays the name);
  // the newest open one is highlighted
  // the highlight is on the newest one the hero can enter: below 发条矿场's level that is 灰烬林 again (BACKLOG 61)
  // on 冒险 and 王者 a dungeon not open on that tab is greyed with 先用普通打通 / 先用冒险打通, before any other note (SPEC M5 2.)
  const can = (i: number): boolean => dungeonNote(i, dd) === null;
  let last = -1; W.D.dungeons.forEach((_, i) => { if (shown(i) && can(i)) last = i; });
  // SPEC M4 2.: two groups under a heading each; the chapter 2 group only after 第一章结尾
  // 终幕《天洞》 is the third, once 观星台 is beaten (SPEC M6 3.)
  const groups = ch2Shown() ? [1, 2] : [1];
  if (save.beat && chapterDungeons(3).some(shown)) groups.push(3);
  for (const c of groups) {
    if (groups.length > 1) { const h = document.createElement('p'); h.className = c === 3 ? 'dgGroup hole' : 'dgGroup'; /* a small 天洞 before it (index.html) */ h.textContent = TXT.select.groups[c - 1] ?? ''; list.append(h); }
    for (const i of chapterDungeons(c)) {
      const d = W.D.dungeons[i], b = document.createElement('button'); b.textContent = d.name; b.dataset.dg = String(i);
      const note = dungeonNote(i, dd); if (note !== null) { b.disabled = true; b.dataset.lock = note; }
      if (i === last) b.className = 'pri'; // a locked 发条矿场 is not highlighted (playtest 49b)
      list.append(b);
    }
  }
  menu('ovSelect', 'town');
}

/** 回落星镇 after the first clear of the last dungeon: not the menu but the gate scene 「请帖」 (BACKLOG 37); also after 拜师 there (SPEC M3.6 5.). */
export function toGate(): void { startGate(); game.backdrop = 'demo'; document.body.dataset.bg = 'demo'; hideOv(); }
/**
 * 训练场 (BACKLOG 49): from 灰烬林's first-clear result, or the 落星镇 button, while no master has been picked; from
 * 黄铜大厅's first-clear result at Lv 20 (`then` 'gate': after 拜师 the door leads to the gate scene, SPEC M3.6 5.).
 */
function toTrain(then: 'town' | 'gate' = 'town'): void { if (!needsTraining()) { toTown(); return; } startTrain(then); game.backdrop = 'demo'; document.body.dataset.bg = 'demo'; hideOv(); }
/** 「玛格教开枪」 (BACKLOG 203): 「温蒂的课」 (248): a new 枪手, a new 魔法师, once, before 落星镇; the character counts as started, so 继续 never comes back here. */
function toYard(): void { save.started = true; startYard(); writeSave(); ui.padPage = 0; ui.padBack = null; syncSkillNames(); game.backdrop = 'demo'; document.body.dataset.bg = 'demo'; hideOv(); }
/** 镜湖 (BACKLOG 113): from the 落星镇 button, at Lv 35 with 玛格 back and not awake yet. */
function toLake(): void { if (!lakeOpen()) { toTown(); return; } startLake(); game.backdrop = 'demo'; document.body.dataset.bg = 'demo'; hideOv(); }
/** The gate scene is over (the save is finished by then): 第一章结尾, one line per click, then 落星镇 (the credits come after 终幕 only, BACKLOG 167). */
export function toChapterEnd(): void { playStory(chapterEndLines(), toTown, 'sky'); }
/** The 摘星杖 is taken (BACKLOG 119; the save is 已通关 by then): 第二章结尾, one line per click, then 落星镇. */
export function toChapterEnd2(): void { playStory(STORY.chapterEnd2, toTown, 'sky'); }

function toCredits(): void {
  $('crTitle').textContent = TXT.creditsTitle;
  const box = $('crList'); box.textContent = '';
  for (const [role, name] of TXT.credits) { const p = document.createElement('p'), b = document.createElement('b'); p.textContent = role + ' '; b.textContent = name; p.append(b); box.append(p); }
  // 举灯的人: this character's people lit, in their order (docs/STORY.md 制作人员名单（M6）)
  const lamps = litOf(), names = $('crNames'); names.textContent = '';
  $('crLampsT').textContent = TXT.creditsLamps; $('crLampsT').hidden = !lamps.length; $('crLast').textContent = TXT.creditsLast;
  for (const id of lamps) { const n = document.createElement('span'); n.append(faceOn(document.createElement('canvas'), id), PEOPLE[id].name); names.append(n); }
  menu('ovCredits', 'sky');
}

/** Scene actions for `data-act` buttons; returns false for actions that are not scene changes. */
export function sceneAct(a: string): boolean {
  switch (a) {
    case 'new': showRoster(); return true;
    case 'nameOk': nameChosen(); return true;
    case 'classOk': classChosen(); return true;
    case 'cont': playSlot(continueSlot()); return true;
    case 'storyNext': storyNext(); return true;
    case 'town': toTown(); return true;
    case 'depart': if (gateWaits()) toGate(); else toSelect(); return true;
    case 'equip': openPanelHere('equip'); return true; // 落星镇 and the pause menu (BACKLOG 82)
    case 'skills': openPanelHere('skills'); return true;
    case 'panelBack': closePanel(toTown); return true;
    case 'book': showBook(); return true;
    case 'forgePanel': if (forgeOpen()) showForge(); return true;
    case 'shopPanel': if (shopOpen()) showShop(); return true;
    case 'stash': showStash(); return true;
    case 'credits': toCredits(); return true; // 继续 on the result of an ending seen for the first time (BACKLOG 167)
    case 'creditsFast': for (const m of $('ovCredits').getAnimations({ subtree: true })) m.playbackRate = 6; return true;
    case 'gate': toGate(); return true;
    case 'train': toTrain(); return true;
    case 'trainGate': toTrain('gate'); return true;
    case 'lake': toLake(); return true;
    case 'well': if (wellShown()) { menu('ovTown', 'town'); showWell((m, d) => startWellRun(m, undefined, d, wellTest.short)); } return true;
    case 'change': showChange(); return true; // BACKLOG 79
    default: return rosterAct(a);
  }
}

/** Enter (and Space / the 普攻 key on the title and story screens) presses the highlighted button of a menu. */
export function menuKey(code: string): boolean {
  if (classKey(code)) return true;
  const id = ui.curOv, confirm = code === 'Enter' || code === 'Space' || code === mainKey('atk');
  if (!id || !confirm || game.mode === 'play' || game.mode === 'pause') return false;
  if (id === 'ovStory') { storyNext(); return true; }
  if (code !== 'Enter' && id !== 'ovTitle') return false;
  const b = document.querySelector<HTMLButtonElement>(`#${id} button.pri`);
  if (!b || b.disabled) return false;
  b.click(); return true;
}

export function installScenes(): void {
  installClassPick();
  installChange(toTown);
  installRoster(playSlot, startNew, (id) => menu(id));
  // Enter in the name box confirms (key handling skips inputs, so typing X or Space there stays typing); it stops here,
  // or the window's key handler would see the same Enter, with the box no longer focused, and skip the first opening line
  installNaming(); $('ovEquip').addEventListener('click', (e) => { if ((e.target as Element).closest('[data-pet]')) renamePet(); });
  $('dgList').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-dg]');
    if (b && unlocked(Number(b.dataset.dg))) startGame(Number(b.dataset.dg));
  });
  $('dgTabs').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-diff]');
    if (b) setDiffTab(b.dataset.diff as DiffId);
  });
}
