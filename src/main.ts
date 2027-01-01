// Entry point: loads saved data, wires the logic hooks to the browser, starts the fixed-step loop, exposes the debug hook.
import { hiddenIn } from './logic/smoke';
import { clone, dataIssues, DEFAULT_DATA } from './logic/data';
import { dbg, game, save, hooks } from './logic/state';
import { runFrame } from './logic/frame';
import { STEP } from './logic/consts';
import { stepTown } from './logic/town';
import { Sfx } from './audio';
import { updateTownSound } from './townAudio';
import { updateMusic } from './music';
import { heldNow } from './logic/choice';
import { drawn, res, resize } from './render/screen';
import { countTime } from './logic/playTime';
import { bot } from './logic/bot';
import { resFrame } from './logic/res';
import { prerender } from './render/background';
import { prerenderTown } from './render/townScene';
import { render } from './render/scene';
import { timed } from './render/perf';
import { fetchKits, whenKits } from './render/kits';
import { loadSave, loadStoredData, writeSaveToStorage } from './ui/persist';
import { installOtherPage, setMute, showEnding, showGameOverPanel, showSignPanel, showResultPanel, toTitle } from './ui/overlays';
import { followMove, installTune } from './ui/tune';
import { installControls, updatePad } from './ui/controls';
import { readPad } from './ui/pad';
import { syncPanelEdge } from './ui/panelEdge';
import { installSkillTip, updateSkillTip } from './ui/skillTip';
import { installSkillPage } from './ui/skillPage';
import { showDataError } from './ui/dataError';
import { crash, installErrorLog } from './ui/errors';
import { guardFrame } from './logic/errorLog';
import { cleanCanvases } from './render/gfx';
import { installDebugApi } from './debugApi';
import { installScenes, namePet, toChapterEnd, toChapterEnd2, toGate, toTown } from './ui/scenes';
import { installPick, showPick } from './ui/pick';
import { installTown } from './ui/town';
import { applySettings, installSettings } from './ui/settings';
import { enterDojo, installDojo, updateDojoPanel } from './ui/dojo';
import { fixBranch } from './logic/branch';
import { fixSeed } from './logic/rng';
import { textIssues, TXT } from './logic/text';
import { PEOPLE, STORY, storyIssues } from './logic/story';
import { ENDINGS, endingsIssues } from './logic/endings';
import { ui } from './ui/uiState';
import { CLASSES, classIssues } from './logic/classes';
import { applyStaticText } from './ui/overlays';

function boot(): void {
  // ?dev: the tuning panel, the data editor and their keys, and the test stage whatever its switch says (state.ts testOn, BACKLOG 191)
  const params = new URLSearchParams(location.search);
  document.body.classList.toggle('dev', params.has('dev')); dbg.dev = params.has('dev');
  document.body.classList.toggle('desktop', params.has('desktop')); // the Windows build's window (desktop/main.js, BACKLOG 193): 退出游戏
  const storedIssues = loadStoredData();
  if (storedIssues.length && dbg.dev) showDataError('保存在这个浏览器里的修改数据有错，已改用默认数据（在“修改数据”里点“恢复默认”可以清掉它）：', storedIssues, false);
  installOtherPage(); loadSave(); applySettings();
  hooks.sfx = (n, o) => Sfx.play(n, o);
  hooks.writeSave = writeSaveToStorage;
  hooks.moveStarted = followMove;
  hooks.showResult = showResultPanel;
  hooks.showEnding = showEnding;
  hooks.showGameOver = showGameOverPanel;
  hooks.showSign = showSignPanel;
  hooks.gateDone = toChapterEnd;
  hooks.staffDone = toChapterEnd2;
  hooks.trainDone = (then) => (then === 'gate' ? toGate() : toTown());
  hooks.showPick = showPick; hooks.namePet = namePet;
  hooks.lakeDone = toTown;
  hooks.yardDone = toTown;
  applyStaticText();
  installTune();
  installControls();
  installScenes(); installPick();
  installTown(); installSettings();
  installDojo(); installSkillTip(); installSkillPage();

  // Fixed 1/60 s steps; at most 5 per frame, dropping the backlog after a long stall (logic/frame.ts)
  let last = 0;
  function loop(now: number): void {
    const next = requestAnimationFrame(loop), dt = (now - last) / 1000; last = now; // the next frame first: whatever throws below, there is one (BACKLOG 186)
    guardFrame(() => oneFrame(now, dt), cleanCanvases, () => { cancelAnimationFrame(next); crash(); });
  }
  function oneFrame(now: number, dt: number): number {
    readPad(now); countTime(dt, !document.hidden && !bot.on);
    if (res.auto && resFrame(res, dt, game.mode === 'play', window.devicePixelRatio || 1)) resize();
    const n = runFrame(dt);
    if (ui.curOv === 'ovTown' && stepTown(save, n * STEP)) writeSaveToStorage(); // 落星镇的人记得的事 (BACKLOG 168)
    // a frame without a step has nothing new to show: half of them on a 120 Hz screen (BACKLOG 188); frozen (a dev tool, and tests that look at the picture) every frame is drawn
    if (n > 0 || drawn.stale || game.frozen) { drawn.stale = false; timed(render); }
    updatePad(); updateSkillTip(); syncPanelEdge(); updateTownSound(); updateMusic(); Sfx.hold(heldNow()); Sfx.muffle(game.mode === 'play' && !!hiddenIn()); updateDojoPanel();
    return n;
  }
  function init(): void {
    resize(); prerender(); prerenderTown(); setMute(!!save.mute); toTitle(); document.getElementById('loading')?.remove();
    // ?dev&dojo goes straight into the 修炼场 (&learn=all: every skill known; &branch=blood|rune|saint, BACKLOG 44); without ?dev the parameter does nothing (BACKLOG 41)
    // the debug hook (tests, playtesting) jumps past the title's buttons too, so it is there once the classes' pictures are (render/kits.ts, BACKLOG 265b)
    whenKits(() => { installDebugApi(win); if (params.has('dev') && params.has('dojo')) enterDojo(params.get('learn') === 'all', params.has('branch') ? fixBranch(params.get('branch')) : undefined); });
    fetchKits();
    requestAnimationFrame((t) => { last = t; loop(t); });
  }

  // Debug hook for tests and playtesting; ?seed=123 in the URL fixes the seed of every run
  const win = window as unknown as {
    __game?: unknown;
    claude?: { hot?: { snapshot?: (fn: () => unknown) => void; ready?: (fn: (d: unknown) => void) => void; data?: unknown } };
  };
  const urlSeed = params.get('seed');
  if (urlSeed !== null && /^\d+$/.test(urlSeed)) fixSeed(Number(urlSeed));
  // claude.ai artifact hot reload keeps the save across reloads
  win.claude?.hot?.snapshot?.(() => ({ save: clone(save) }));
  const startFn = (d: unknown): void => { try { const s = (d as { save?: unknown } | null)?.save; if (d && s && typeof s === 'object') Object.assign(save, s); } catch { /* ignore */ } init(); };
  if (win.claude?.hot?.ready) win.claude.hot.ready(startFn); else startFn(win.claude?.hot?.data ?? {});
}

declare const __CHECK_WORDS__: boolean;
installErrorLog();
// Broken bundled data (data/*.json) must not crash the page: list the problems instead of starting the game
// The words and the classes nobody can change in the page: a built one was checked by `npm run check` and leaves their shapes out (vite.config.ts, BACKLOG 222)
const defaultIssues = [...dataIssues(DEFAULT_DATA), ...(__CHECK_WORDS__ ? [...textIssues(TXT), ...storyIssues(STORY, PEOPLE), ...endingsIssues(ENDINGS, STORY.lines), ...classIssues(CLASSES)] : [])];
if (defaultIssues.length) showDataError('游戏自带的数据（data/*.json）有错，没法开始：', defaultIssues, true);
else boot();
