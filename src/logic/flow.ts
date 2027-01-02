// Run flow: rooms and waves, room clear and the door to the next room, result and game over, the per-step update, and the fixed-step tick.
import { mpCap } from './bond';
import { foldTime } from './playTime'; import { inOneStep } from './stepMemo';
import { resetThunderFlaw } from './thunderFlaw';
import { cam, camStep, followAim, lookAtEnter, lookingFree, resetCam } from './camera';
import { swapReal, swapScale } from './swap';
import { guardReal, guardScale } from './guard';
import { resetBlood } from './blood';
import { resetRune, runeTick } from './rune';
import { resetSaint } from './saint';
import { moveK } from './afflict'; import { roused } from './hunt';
import { pickForgotten } from './fall';
import { fmt, TXT } from './text';
import { DOOR_STOP, MON_KINDS, ROOM, VW, inert, noData, type MonKind } from './consts';
import type { Mon } from './types';
import { game, W, dbg, save, sfx, writeSave, hooks } from './state';
import { rnd, clamp } from './util';
import { inp, readAxes } from './input';
import { banner, updateNums, updateParts } from './fx';
import { makeHero, makeMon, START_X } from './combat';
import { resetGunner } from './gunner';
import { machinesFollow } from './machines';
import { spiritsFollow } from './spirits';
import { resetPast } from './past';
import { resetPortal } from './portal';
import { resetTurn, turnLeaves } from './turnBack';
import { resetDrift } from './drift';
import { firesOut } from './mageSets';
import { blinkLeaves } from './mage'; import { heldLeaves } from './held'; import { resetSanctum } from './sanctum'; import { resetAltar } from './altar'; import { paladinGearLeaves } from './paladinGear'; import { resetJudgeGear } from './judgeGear'; import { dragonGearLeaves } from './dragonGear'; import { resetSentence } from './sentence'; import { resetBody } from './oneBody'; import { resetSinArts } from './sinArts'; import { resetHaul } from './haul'; import { petLeaves } from './pet'; import { burrowLeaves } from './burrow'; import { wingsLeave } from './wings'; import { mountLeaves } from './mount'; import { mightLeaves } from './might'; import { knivesLeave } from './knives'; import { trapTick } from './traps';
import { halted, resetLedger } from './ledger';
import { resetStill } from './still';
import { reactLeaves } from './reaction'; import { elementGearLeaves } from './elementGear'; import { summonGearLeaves } from './summonGear';
import { orbsLeave } from './orbs';
import { resonateLeaves, resonateTick } from './resonate';
import { colossusFollow } from './colossus';
import { pickup, updateItems } from './loot';
import { dungeon, lastRoom, markCleared, monName, roomWaves, rooms } from './rooms';
import { firstClear } from './level';
import { resetShieldSets } from './shieldSets';
import { endMove, updateHero } from './hero';
import { stagLeaves } from './stag';
import { separate, updateMon } from './monsters'; import { backStep } from './back'; import { ramStep } from './shieldman';
import { phys } from './physics';
import { getSeed, seedRun } from './rng';
import { recordComboEnd, resetStats, trackLock } from './stats';
import { botStep } from './bot';
import { updateProjs } from './projectiles';
import { eyedStep } from './eyed'; import { heroLocked, trialScale, updateAbsorb } from './absorb';
import { trialPost } from './learn';
import { hushAll, say, sayMore, sayOnce, speakerOf, updateBubbles } from './bubbles';
import { spawnProps } from './props';
import { kidLeft, spawnKid } from './shadeKid';
import { leaveTown } from './town';
import { lookAt, startScaffoldLook } from './victor';
import { afterScene, yielding } from './bossEnd';
import { markBeat, staffDone } from './staff';
import { passWait } from './bossPause';
import { seatBoss } from './seat';
import { bot, setBot } from './bot';
import { gateData, gateLook, setupGate, updateGate } from './gate';
import { endDojo, setupDojo, updateDojo } from './dojo';
import { dojoClock } from './dojoStats';
import { runStep, stopRun } from './dojoRun';
import { endTrain, setupTrain, trainData, updateTrain } from './train';
import { setupYard, updateYard, yardData } from './gunYard'; import { setupWand, updateWand, wandData } from './wandYard'; import { knifeData, setupKnifeYard, updateKnifeYard } from './knifeYard'; import { setupShieldYard, shieldData, updateShieldYard } from './shieldYard';
import { perClass } from './heroClass';
import { endLake, lakeBot, lakeData, setupLake, updateLake } from './lake';
import { awakeTick, resetAwake } from './awake';
import { starTick } from './bloodStar';
import { lordTick } from './commander';
import { fieldTick } from './swordField';
import { saintGearTick } from './saintGear';
import { setTick } from './setMoves';
import { cannonGearTick, outFlames } from './cannonGear';
import { epicTick, resetEpics } from './epics';
import { markDiffWon } from './difficulty';
import { endPity } from './pity';
import { dropShowReal, dropShowScale, resetDropShow } from './dropShow';
import { resetGearHud } from './gearHud';
import { floorBanner, floorCleared, inLight, lastRoomStep, newWell, toFloor, wellRoom } from './well';
import { bossWords } from './hudDodge';
import { wellEnded } from './wellEnd';
import { clearBoonTally, offerBoons } from './boons';
import { placeChest } from './abyss';
import { boonTick, resetBoonFx } from './boonHits';
import { boonMoveTick, resetBoonMoves } from './boonMoves';
import { engulfTime, fogSound, fogStep } from './dig';
import { boonBranchTick, resetBoonBranch } from './boonBranch';
import { boonGunTick, resetBoonGun } from './boonGun'; import { boonMageTick, resetBoonMage } from './boonMage'; import { boonKnifeTick, resetBoonKnife } from './boonKnife';
import type { WellMode } from './wellGen';

export function nextWave(): void {
  const waves = roomWaves();
  if (!waves.length && game.cleared) return; // a room with no waves is open from the start (BACKLOG 111)
  if (game.wave === -1) spawnProps((x, y) => makeMon('prop', x, y));
  game.wave++;
  if (game.wave >= waves.length) { roomClear(); return; }
  const wave = waves[game.wave], boss = wave.some((s) => s[0] === 'boss');
  // 百星井 (BACKLOG 148): a floor's first room says the floor (第 {层数} 层), not 第 1 间
  const floor = game.well && game.room === 0 && game.wave === 0 ? floorBanner(game.well.d) : null;
  banner(boss ? fmt(TXT.bannerBoss, { name: monName('boss') }) : floor ?? (game.wave === 0 ? fmt(TXT.bannerRoom, { room: game.room + 1 }) : fmt(TXT.bannerWave, { wave: game.wave + 1 })), boss);
  if (!game.well && game.room === 0 && game.wave === 0 && dungeon().line && !save.over) sayOnce(dungeon().line!, W.hero!); // 天洞's hole.in (BACKLOG 162)
  for (const [type, n] of wave) for (let i = 0; i < n; i++) spawnMon(type);
}
function spawnMon(type: string): void {
  const hero = W.hero!, kind = type as MonKind;
  if (!MON_KINDS.includes(kind) || noData(kind) || (kind !== 'boss' && !W.D.monsters[kind])) return;
  if (kind === 'boss') { const dir = hero.x < ROOM.w / 2 ? 1 : -1; const e = makeMon('boss', clamp(hero.x + dir * 170, 90, ROOM.w - 100), clamp(hero.y, ROOM.top + 10, ROOM.bot - 10)); e.z = 240; e.face = -dir; seatBoss(e); W.ents.push(e); game.boss = e; lookAtEnter(e); sfx('roar'); bossEnters(e); return; }
  const lo = Math.max(40, game.camX + 30), hi = Math.min(ROOM.w - 70, game.camX + VW - 30); let x = rnd(lo, hi), tries = 0; while (Math.abs(x - hero.x) < 100 && tries++ < 20) x = rnd(lo, hi);
  const e = makeMon(kind, x, rnd(ROOM.top + 4, ROOM.bot - 4)); W.ents.push(e);
  for (let i = 0; i < 10; i++) W.parts.push({ t: 'smoke', x: x + rnd(-8, 8), y: e.y, z: rnd(0, 18), vx: rnd(-25, 25), vz: rnd(10, 40), life: 0.7, max: 0.7, size: rnd(3, 7), col: '#3a2450' });
}
/** The boss arrives: on a first clear its entrance line(s) (bosses.json `enter`) are said once, in order, each over its speaker (莉拉 in her cart, BACKLOG 33; 雷纳德 and the hero's reply, BACKLOG 107; 奥古斯丁's by the invitation, BACKLOG 119). */
function bossEnters(e: Mon): void {
  const en = W.D.bosses[e.bid]?.enter, ag = W.D.bosses[e.bid]?.again, met = !!ag && save.flags.seen.includes(ag.after);
  if (ag && met && (!ag.for.includes(save.cls) || save.flags.seen.includes(ag.line))) { const s = speakerOf(ag.after, e); if (s) say(ag.after, s); } // still bound: how to free her, every time (BACKLOG 231)
  else if (ag && met) { const s = speakerOf(ag.line, e); if (s) sayOnce(ag.line, s); } // 莉拉 to a 枪手 or a 魔法师 who stood too far off last time (BACKLOG 216, 255)
  // 你的影子 (BACKLOG 164) speaks until 终幕 is over
  if (!en || e.shade || (W.D.bosses[e.bid].end === 'choice' ? save.over : game.dungeon < save.cleared)) return;
  // 奥古斯丁 (BACKLOG 119): by the invitation cut or kept at the gate
  const ks = typeof en === 'string' ? [en] : Array.isArray(en) ? en : en[save.flags.invitation === 'cut' ? 'cut' : 'kept'];
  for (const k of ks) { const s = speakerOf(k, e); if (s) sayOnce(k, s); sayMore(k, e); }
}
/** Debug: removes the current monsters and starts wave `n` (0-based); past the last wave clears the room. */
export function skipToWave(n: number): void {
  W.ents = []; W.projs = []; game.boss = null; game.focus = null; game.choice = null;
  Object.assign(game, { wave: Math.max(-1, Math.floor(n) - 1), waveDelay: 0, cleared: false, doorOpen: false });
  nextWave();
}
function roomClear(): void {
  // 百星井's last room (BACKLOG 148): no door; the 井灯 lights and the 井口's cage comes down instead (logic/well.ts)
  const wellEnd = !!game.well && lastRoom();
  game.cleared = true; game.doorOpen = !wellEnd; banner(TXT.bannerClear); sfx('clear');
  if (wellEnd) { floorCleared(game.well!); offerBoons(game.well!, (x, y) => makeMon('prop', x, y)); placeChest(game.well!, (x, y) => makeMon('prop', x, y)); } // 探底 every 5th floor: the 旧矿灯 (BACKLOG 156) // 巡井 floors 1–4: three 残光 (BACKLOG 152)
  trialPost((x, y) => makeMon('dummy', x, y)); // a skill learned and not cast yet: a training post by the door (BACKLOG 85)
  spawnKid((x, y) => makeMon('prop', x, y)); // the 影子孩子 of this dungeon's room (BACKLOG 163)
  if (lastRoom()) writeSave();
}
/** Loot still on the floor when the hero leaves a room is picked up, so nothing is lost at the door. */
function collectLeftovers(): void { for (const it of W.items) if (!it.got) pickup(it); W.items = []; }
/** Leaving 天洞 with 你的影子 beaten and no ending struck (the pause menu, SPEC M6 8.): what it dropped is kept (its EXP and 保底 already are). */
export function settleChoice(): void { if (game.choice && W.hero && game.mode !== 'title') { collectLeftovers(); writeSave(); } }
/**
 * Moves the hero into room `n` (0-based) of the current dungeon: the hero keeps HP, MP and cooldowns, and starts at
 * the left edge; the first wave comes after the usual short pause.
 */
export function enterRoom(n: number): void {
  collectLeftovers(); kidLeft(); resetGunner(); // the 弹巢 is full in every new room (BACKLOG 202)
  W.ents = []; W.projs = []; W.parts = []; resetRune(); resetDropShow(); resetEpics(); outFlames(); resetThunderFlaw(); resetBoonFx(); resetBoonMoves(true); resetBoonBranch(true); resetBoonGun(true); resetBoonMage(true); resetBoonKnife(); resetShieldSets();
  game.room = clamp(Math.floor(n), 0, rooms().length - 1);
  if (game.well) game.dungeon = wellRoom().dg; // 百星井: the dungeon this room was taken from (its look, its boss)
  Object.assign(game, { wave: -1, waveDelay: 0, cleared: false, doorOpen: false, focus: null, boss: null, choice: null, camX: 0 }); resetCam();
  const h = W.hero!;
  Object.assign(h, { x: START_X, vx: 0, vy: 0, face: 1 });
  game.roomStart = { hp: h.hp, mp: h.mp }; machinesFollow(h); reactLeaves(); elementGearLeaves(); summonGearLeaves(); orbsLeave(); resonateLeaves(); if (stagLeaves(h)) endMove(h); /* 星灵 (BACKLOG 264) */ spiritsFollow(h); resetPast(); resetPortal(); turnLeaves(h); resetDrift(); resetLedger(); resetStill(); firesOut(); blinkLeaves(); heldLeaves(h); resetSanctum(); resetAltar(); paladinGearLeaves(); resetJudgeGear(); dragonGearLeaves(); resetSentence(); resetBody(false); resetSinArts(); petLeaves(h); burrowLeaves(h); wingsLeave(); mountLeaves(); mightLeaves(); resetHaul(); knivesLeave(); colossusFollow(h); // the 炮台 come along (BACKLOG 205)
  spawnProps((x, y) => makeMon('prop', x, y)); // the room's story props are there from the first frame
  // a room with no waves (审判庭地牢's 礼拜堂, BACKLOG 111): its door is open from the start, with no banner (not even the last
  // room's 清场 one still up), sound or post (no hint of any kind)
  if (!roomWaves().length) Object.assign(game, { wave: 0, cleared: true, doorOpen: true, banner: null });
  startScaffoldLook(); // 玛格 bound on the 刑台: the camera looks over at her first (BACKLOG 111)
}
/**
 * 回到落座之前 (BACKLOG 34, the button on 《招牌》): the boss room starts over, the hero at its entrance with the HP and MP
 * they came in with, the boss seated again (it arrives after the usual short pause); `sat_down` stays saved.
 */
export function beforeSeat(): void {
  const h = W.hero!, s = game.roomStart;
  enterRoom(game.room);
  game.roomStart = s; // still the values of first entering the room, however often the hero sits (review 34)
  Object.assign(h, { state: 'idle', st: 0, z: 0, vz: 0, jvx: 0, jvy: 0, move: null, mkey: null, stun: 0, inv: 0, ...(s ?? {}) });
  h.hitDone.clear(); resetTurn(); // (the fight before it did not happen: nothing to go back to)
  Object.assign(game, { mode: 'play', talk: [], absorb: null, slow: 0, freeze: 0, combo: 0, comboT: 0 });
  inp.buf = null;
}
/** Debug: jumps to room `n` and starts its first wave at once. */
export function skipToRoom(n: number): void { enterRoom(n); nextWave(); }
/**
 * The result's letter: time, HP lost and the longest combo. 百星井 (BACKLOG 159, 170) goes by the seconds and the HP lost a
 * floor alone, the worse of the two (well.json `rank`), and only a run that came home by the lamp has one ('' otherwise: a
 * fall, the 夜雾, still down there).
 */
export function rating(): string {
  const w = game.well; if (w && w.end !== 'home') return '';
  const s = game.stats, n = w ? w.d - w.start + 1 : 1, lost = s.dmgTaken / (W.hero ? W.hero.maxHp : 1) / n;
  if (w) {
    const at = (line: number[], x: number): number => { const i = line.findIndex((m) => x <= m); return i < 0 ? line.length : i; }, R = W.D.well.rank.byCls[save.cls] ?? W.D.well.rank;
    return ['SSS', 'SS', 'S', 'A', 'B', 'C'][Math.max(at(R.time, s.t / n), at(R.hurt, lost))];
  }
  const sc = 100 - Math.max(0, s.t - 70) * 0.5 - lost * 40 + Math.min(25, s.maxCombo * 0.6);
  return sc >= 95 ? 'SSS' : sc >= 85 ? 'SS' : sc >= 75 ? 'S' : sc >= 60 ? 'A' : sc >= 45 ? 'B' : 'C';
}

/**
 * Resets the world for a new run. The caller updates the UI and then calls nextWave(). `keepTrip` (再来, 重新开始):
 * the trip counters since leaving 落星镇 (falls, things forgotten, people lit, …) carry on (BACKLOG 36).
 */
export function resetRun(keepTrip = false): void {
  settleChoice();
  leaveTown(); endDojo(); stopRun(); endTrain(); endLake(); resetAwake(); // any new run leaves the 修炼场 and puts the save back (BACKLOG 41)
  W.ents = []; W.projs = []; W.parts = []; W.items = []; W.nums = [];
  resetStats(seedRun(), keepTrip);
  W.hero = makeHero(); resetBlood(); resetRune(); resetSaint(); resetBoonFx(); resetBoonMoves(); resetBoonBranch(); resetBoonGun(); resetBoonMage(); resetBoonKnife(); // each dungeon starts with 巨剑 (BACKLOG 92); a new hero's moves count from 0 (残光's one light per 重劈)
  // time and lastNote restart too: the note throttle (冷却中 / 魔力不足) decides whether a note pops up, and the note's
  // jitter draws from the game stream, so a leftover clock from menus or the last run would change the replay.
  // atime as well: the input buffer window compares against it, and float rounding at a large atime moves the window.
  Object.assign(game, { mode: 'play', time: 0, atime: 0, lastNote: -1, freeze: 0, slow: 0, shake: 0, flashT: 0, camX: 0, room: 0, wave: -1, waveDelay: 0, cleared: false, doorOpen: false, overT: 0, combo: 0, comboT: 0, comboPop: 0, focus: null, boss: null, banner: null, msgs: [], stats: { t: 0, dmgTaken: 0, maxCombo: 0, gold: 0, low: 1 }, loot: [], absorb: null, card: null, learned: null, trialSlow: null, talk: [], roomStart: null, gate: null, train: null, lake: null, yard: null, first: false, diff: 'normal', staff: null, choice: null, well: null });
  inp.buf = null; for (const k in inp.held) inp.held[k] = false; resetCam(); resetGearHud();
}
/**
 * 镇门「请帖」 (BACKLOG 37): a fresh room outside 落星镇's gate with the cast and no monsters (the room counts as clear, so
 * no wave comes and the clock stops; the door stays shut). The auto-fight bot stops: the choice is the player's.
 */
export function startGate(): void {
  resetRun(); setBot(false);
  const h = W.hero!;
  h.x = gateData().start;
  game.cleared = true;
  setupGate((x, y) => makeMon('prop', x, y));
  game.camX = clamp(h.x - VW * 0.45 + 24, 0, ROOM.w - VW);
}
/** 训练场 (BACKLOG 49): a fresh room with the three masters and their posts and no monsters (counts as clear: no wave, no clock; walking into the door on the right goes back to 落星镇). The auto-fight bot stops: trying and picking are the player's. */
export function startTrain(then: 'town' | 'gate' = 'town'): void {
  resetRun(); setBot(false);
  const h = W.hero!;
  h.x = trainData().start;
  game.cleared = true;
  setupTrain((kind, x, y) => makeMon(kind, x, y), then);
  game.camX = clamp(h.x - VW * 0.45 + 24, 0, ROOM.w - VW);
}
/** 重新开始 in the gate scene or the 训练场: from its beginning; a one-time line that had not come up yet has not been said (BACKLOG 326). False: in neither. */
export function sceneAgain(): boolean { const on = !!game.gate || !!game.train; if (on) hushAll(); if (game.gate) startGate(); else if (game.train) startTrain(game.train.then); return on; }
/** The opening's lesson of each class that has one: where the hero starts, who is there. */
const YARDS: Record<string, { start: () => readonly number[]; set: () => void }> = {
  gunner: { start: () => yardData().start, set: () => setupYard((kind, x, y) => makeMon(kind, x, y)) },
  mage: { start: () => wandData().start, set: () => setupWand((kind, x, y) => makeMon(kind, x, y)) },
  assassin: { start: () => knifeData().start, set: () => setupKnifeYard((kind, x, y) => makeMon(kind, x, y)) },
  knight: { start: () => shieldData().start, set: () => setupShieldYard((kind, x, y) => makeMon(kind, x, y)) },
};
/** 「玛格教开枪」 (BACKLOG 203), 「温蒂的课」 (248), 「独眼凯的活儿」 (283), 「戈德温的盾」 (317): a fresh room with 玛格 and the bottles, 温蒂 and the bubbles, 独眼凯 and the 草人, no monsters (counts as clear: no wave, no clock); the door on the right goes to 落星镇. */
export function startYard(): void {
  resetRun(); setBot(false);
  const h = W.hero!, Y = perClass(YARDS); [h.x, h.y] = Y.start();
  game.cleared = true;
  Y.set();
  game.camX = clamp(h.x - VW * 0.45 + 24, 0, ROOM.w - VW);
}
/**
 * 镜湖 (BACKLOG 113): a fresh room with 奥娜 and no monsters (counts as clear: no wave, no clock; the way out on the right
 * opens once awake). The auto-fight bot keeps running with its own 镜湖 rules (logic/lake.ts lakeBot).
 */
export function startLake(): void {
  resetRun();
  const h = W.hero!;
  h.x = lakeData().start;
  game.cleared = true;
  setupLake((kind, x, y) => makeMon(kind, x, y));
  game.camX = clamp(h.x - VW * 0.45 + 24, 0, ROOM.w - VW);
}
/**
 * 修炼场 (BACKLOG 41, dev mode): a fresh room with one training post and no waves, door or clock, on a copy of the save
 * (logic/dojo.ts); `from` is where 离开 goes back to; `learnAll` starts with 学会全部技能 on.
 */
export function startDojo(from: 'title' | 'town', learnAll = false): void {
  endDojo(); // entering again from inside starts from the real save
  const backup = JSON.stringify(save);
  resetRun(); setBot(false);
  clearBoonTally(); // 残光's counts start over in the 修炼场 (BACKLOG 152)
  setupDojo(from, backup, makeMon, learnAll);
}
/**
 * 百星井 (BACKLOG 148): a run down the well on way `mode`, from floor `start` (tests: any; `short` keeps each floor's third
 * room only). The world is reset, the run's seed is the well's unless one is given; the caller hides the menus and
 * calls nextWave(). Throws when no dungeon has been first-cleared (nothing to build a floor from).
 */
export function startWell(mode: WellMode, seed?: number, start = 1, short = false): void {
  resetRun();
  game.well = newWell(mode, seed ?? getSeed(), Math.max(1, Math.floor(start)), short);
  toFloor(game.well, game.well.d);
  enterRoom(0); writeSave(); // each floor entered saves (BACKLOG 149): the run counted, the bag, EXP, gold, 保底, the deepest floor
}
/** The cage reached the next floor: the floor built and entered, the hero keeps HP, MP and cooldowns; its banner at once. */
function nextFloor(): void {
  const r = game.well!;
  toFloor(r, r.d + 1); enterRoom(0); banner(floorBanner(r.d)); writeSave();
}
/** Stood in the lit 井灯's light: home through the result panel with the well's lines (BACKLOG 149; nothing is first-cleared here). */
function wellHome(): void {
  if (game.mode !== 'play') return;
  collectLeftovers(); wellEnded(game.well!, 'home'); game.mode = 'result'; foldTime(); writeSave();
  game.msgs.length = 0;
  hooks.showResult(rating()); sfx('clear');
}
/** The dungeon counts as cleared: first-clear EXP, once (BACKLOG 61), the next one, 王者 after 冒险 (SPEC M5 2.). One still being built (`soon`) is never first-cleared (BACKLOG 162). */
function countClear(): void {
  game.first = game.dungeon >= save.cleared && !dungeon().soon;
  if (game.first) firstClear();
  markCleared(); markDiffWon();
}
function showResult(): void {
  if (game.mode !== 'play') return; game.mode = 'result';
  const r = rating(), order = ['C', 'B', 'A', 'S', 'SS', 'SSS'];
  if (!save.best || order.indexOf(r) > order.indexOf(save.best)) save.best = r;
  if (!game.choice) { countClear(); endPity(); foldTime(); writeSave(); } else if (foldTime()) writeSave(); // (天洞's were counted at the last blow and as the shadow knelt)
  // the pickup lines of the leftovers picked up just now would sit under the result panel (Q62): its loot list names them
  game.msgs.length = 0;
  if (game.choice?.end) { hooks.showEnding(r); return; } // the ending's words first, then the result (BACKLOG 167)
  hooks.showResult(r); sfx('clear');
}
/**
 * 观星台 (BACKLOG 119): the 摘星杖 taken and the hero's line said: the dungeon counts as cleared (first-clear EXP, the loot
 * on the floor picked up, no result screen), the save is 已通关, and the chapter end plays (hooks.staffDone).
 */
function endChapter2(): void {
  collectLeftovers();
  countClear(); endPity(); markBeat();
  hooks.staffDone();
}
/** 陨落: a thing forgotten, saved; in 百星井 the run is over (BACKLOG 149: what was picked up stays in the bag). */
function gameOver(): void { if (game.mode !== 'play') return; game.mode = 'over'; hushAll(); pickForgotten(); if (game.well) wellEnded(game.well, 'fall'); foldTime(); writeSave(); hooks.showGameOver(); }

/** One step of the 夜雾, heard (BACKLOG 172); true when it reaches 0. */
function fogRuns(r: NonNullable<typeof game.well>, dt: number, inLamp: boolean): boolean { const a = r.fog, end = !!fogStep(r, dt, inLamp), s = fogSound(a, r.fog); if (s) sfx(s); return end; }
/** 捞星: the 夜雾 reached 0 — the run ends (not a fall: nothing forgotten, no fall counted), the bag is lost, the show starts. */
function engulfStart(r: NonNullable<typeof game.well>): void {
  wellEnded(r, 'fog'); foldTime(); writeSave(); sfx('engulf');
  const h = W.hero!; Object.assign(h, { state: 'hurt', move: null, mkey: null, vx: 0, vy: 0, vz: 0, stun: 0 });
  W.projs = []; W.nums = []; game.msgs.length = 0; game.banner = null; inp.buf = null;
}
/** The show: the fog over the screen and the rope pulling the hero up out of it, then dropped at the 井口's lamp; then the panel. */
function engulfStep(r: NonNullable<typeof game.well>, dt: number): void {
  trackLock(true, dt);
  r.engulf = Math.max(0, r.engulf - dt);
  const F = W.D.well.dig.fog, at = engulfTime() - r.engulf, h = W.hero!;
  // the rope takes hold half-way through the fog closing in, then pulls the hero up and out of the screen
  h.z = at < F.engulf ? Math.max(0, (at - F.engulf * 0.5) / (F.engulf * 0.5)) ** 2 * 320 : 0;
  if (r.engulf > 1e-6) return;
  r.engulf = 0; game.mode = 'over'; writeSave(); hooks.showGameOver();
}

export function update(dt: number): void {
  const hero = W.hero!;
  // the 井口's cage sinking (BACKLOG 148): the screen dark, nothing moves, the hero cannot act (≤ 0.6 s, counted in maxLock)
  if (game.well && game.well.sink > 0) { trackLock(true, dt); game.well.sink -= dt; if (game.well.sink <= 0) nextFloor(); return; }
  // 捞星's 夜雾 (BACKLOG 155): the countdown in game time; at 0 the engulfing show (≤ 2 s, nothing moves, counted in maxLock)
  if (game.well && game.well.engulf > 0) { engulfStep(game.well, dt); return; }
  if (game.well && hero && !hero.dead && fogRuns(game.well, dt, lastRoom() && inLight(hero.x, hero.y, hero.z))) { engulfStart(game.well); return; }
  if (!game.cleared) game.stats.t += dt;
  if (hero && hero.maxHp > 0) game.stats.low = Math.min(game.stats.low, Math.max(0, hero.hp) / hero.maxHp); // BACKLOG 146: 最低血线
  if (game.comboT > 0) { game.comboT -= dt; if (game.comboT <= 0) { recordComboEnd(game.combo); game.combo = 0; } }
  if (game.comboPop > 0) game.comboPop = Math.max(0, game.comboPop - dt * 5);
  if (game.flashT > 0) game.flashT -= dt;
  if (game.freeSkills && hero) { hero.mp = mpCap(hero); const cds = hero.cds as Record<string, number>; for (const k in cds) cds[k] = 0; }
  if (dbg.boxes.length) { for (const b of dbg.boxes) b.life -= dt; dbg.boxes = dbg.boxes.filter((b) => b.life > 0); }
  if (game.dojo) { dojoClock(dt); runStep(dt); } else if (game.lake) { if (bot.on && hero && !hero.dead) lakeBot(hero); } else if (!game.gate && !game.train && !game.yard) botStep(); // the 修炼场 has its own clock and sequence bot (BACKLOG 42)
  updateHero(hero, dt); backStep(hero); runeTick(dt); awakeTick(dt); resonateTick(hero); /* at once: no step with the MP all held (BACKLOG 263) */ starTick(dt); lordTick(dt); fieldTick(dt); saintGearTick(dt); setTick(dt); cannonGearTick(dt); epicTick(dt); boonTick(dt); boonMoveTick(dt); boonBranchTick(dt); boonGunTick(dt); boonMageTick(dt); boonKnifeTick(dt); // 剑域's swords (BACKLOG 116); 血星's 血光 and rings (BACKLOG 114); 统领降临 follows, echoes, charges (BACKLOG 115)
  for (const e of W.ents) updateMon(e, dt);
  separate();
  for (const e of W.ents) if (e.kind !== 'prop' && e.end !== 'leave' && e.end !== 'flee' && !halted(e)) phys(e, dt, e.state === 'walk' || e.state === 'idle' ? moveK(e) * roused(e) : moveK(e)); // props and a lit or yielding boss leaving move on their own (logic/props.ts, logic/bossEnd.ts)
  phys(hero, dt);
  if (!game.doorOpen) hero.x = Math.min(hero.x, DOOR_STOP); if (hero.move?.ram) ramStep(hero); /* 冲锋 (BACKLOG 315): after everybody has gone where they go */ eyedStep(hero, dt); trapTick(dt); // 捕兽夹 (BACKLOG 285): everybody has gone where they go
  updateGate(dt); updateDojo(); updateTrain(dt); updateYard((kind, x, y) => makeMon(kind, x, y)); updateWand(dt); updateKnifeYard(dt); updateShieldYard(dt); updateLake(dt, (kind, x, y) => makeMon(kind, x, y));
  updateProjs(dt); updateItems(dt); updateParts(dt); updateNums(dt);
  W.ents = W.ents.filter((e) => !e.remove); W.projs = W.projs.filter((p) => !p.dead); W.items = W.items.filter((i) => !i.got);
  if (game.focus && game.focus.remove) game.focus = null;
  updateAbsorb(dt, (x, y) => makeMon('dummy', x, y)); trackLock(heroLocked(), dt); updateBubbles(dt);
  camStep(dt); // a boss's signature wind-up, 玛格 let go (SPEC M5 1d): the camera moves over
  // the nudge is measured from the view as it follows the hero within the room's ends; looking at 玛格 let go the view is
  // drawn right where the nudge is, no easing on top (SPEC M5.5 1c, Q145)
  const look = gateLook() ?? lookAt(dt), target = clamp(look !== null ? look - VW * 0.3 : clamp(followAim(hero), 0, ROOM.w - VW) + cam.shift, 0, ROOM.w - VW);
  game.camX = look === null && lookingFree() ? target : game.camX + (target - game.camX) * Math.min(1, dt * 5);
  if (!game.cleared && !hero.dead && !W.ents.some((e) => !e.dead && !inert(e.kind)) && !afterScene()) { game.waveDelay += dt; if (game.waveDelay > 1.1) { game.waveDelay = 0; nextWave(); } }
  if (staffDone()) endChapter2();
  // 天洞 (BACKLOG 167): cleared, with its EXP and what lies on the floor, from the last blow on, so leaving during the show loses nothing
  const end = game.choice; if (end?.end && !end.counted) { end.counted = true; collectLeftovers(); countClear(); game.msgs.length = 0; writeSave(); }
  if (end?.phase === 'done') showResult();
  if (game.well && game.cleared && lastRoom()) { const w = lastRoomStep(game.well, hero, dt); if (w === 'home') wellHome(); else if (w === 'sink') { trackLock(true, 0); sfx('cage'); } }
  if (game.doorOpen && hero.x > ROOM.w - 62 && !hero.dead && !game.absorb && !passWait() && !(lastRoom() && yielding())) { if (lastRoom()) { collectLeftovers(); showResult(); } else enterRoom(game.room + 1); }
  if (hero.dead) { game.overT -= dt; if (game.overT <= 0) gameOver(); }
  if (game.god && !hero.dead) hero.hp = hero.maxHp;
  if (!bossWords()) for (const m of game.msgs) m.t += dt; game.msgs = game.msgs.filter((m) => m.t < 3.2);
  if (game.banner) { game.banner.t += dt; if (game.banner.t > 2.2) game.banner = null; }
}

/** Advances the game by one fixed step of real time `dt` (slow-mo, freeze, frame stepping and hit-stop applied here). */
export const tick = (dt: number): void => inOneStep(() => step(dt));
function step(dt: number): void {
  game.time += dt; readAxes();
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 22);
  if (game.mode === 'title') { game.atime += dt; return; }
  if (game.mode !== 'play') return;
  if (game.frozen) { if (!(game.stepN > 0)) return; game.stepN--; }
  swapReal(dt); guardReal(dt); if (game.card) game.card.rt = (game.card.rt ?? 0) + dt; // the skill card fades in on real time (SPEC M5 1d); the 换剑 panel shuts on real time (BACKLOG 92); 完美格挡's slow-down runs out (BACKLOG 112)
  dropShowReal(dt); // a 史诗's slow-down runs out on real time (SPEC M5 5.)
  const ts = (game.slowmo ? 0.25 : 1) * swapScale() * guardScale(); // and both slow the game while on
  if (game.freeze > 0) { game.freeze -= dt * ts; updateNums(dt * ts); return; }
  let w = dt * ts * trialScale(), k = dropShowScale(); if (game.slow > 0) { game.slow -= dt; k = Math.min(k, 0.35); } w *= k; // a boss down and a 史诗 landing: the slower one, not both
  game.atime += w; // animation and input buffering follow game time: they stop for slow-mo, freeze and hit-stop
  update(w);
}
