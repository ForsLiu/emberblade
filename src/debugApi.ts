// window.__game: debug and test hook (read state, jump around, add gold, auto-fight, seeds, run stats).
import { measureDraw, type Perf } from './render/perf';
import { boonStats, boons, takeBoon } from './logic/boons';
import { relearn, shadowInfo } from './logic/shadowCopy';
import { lampsLeft, setLamps } from './logic/tide';
import { choiceInfo, type LastEnding } from './logic/choice';
import { lampInfo } from './render/tide';
import { diffOpenAll } from './logic/difficulty';
import { setPity, type PitySave } from './logic/pity';
import { wellNow, wellTest } from './logic/well';
import { wellStats } from './logic/wellEnd';
import { WELL_MODES, type WellMode } from './logic/wellGen';
import { startWellRun } from './ui/overlays';
import { epicShowNow, holdEpic, pillarsNow, slowmoNow } from './logic/dropShow';
import { holdStaff } from './logic/staff';
import { epicsNow } from './logic/epics';
import { thunderFlawNow } from './logic/thunderFlaw';
import { setsNow } from './logic/sets';
import { pad } from './ui/controls';
import { cam } from './logic/camera';
import { letterWobble } from './logic/gate';
import { game, W, dbg, save, writeSave } from './logic/state';
import { atkKey } from './logic/heroClass';
import { roster } from './logic/roster';
import { ROSTER_KEY } from './ui/persist';
import { inp } from './logic/input'; import { setCrystal } from './logic/crystal'; import { stuckIn } from './logic/knives'; import { trapsNow } from './logic/traps'; import { firesNow as campfires } from './logic/hunterArts'; import { clouds } from './logic/smoke';
import { hitTarget } from './logic/combat';
import { inert } from './logic/consts';
import { statusOf } from './logic/status';
import { afflict, fxLeft, slowLayers } from './logic/afflict';
import type { Volumes, Ailment, Way } from './logic/data';
import { deal } from './logic/ways';
import { skipToRoom, skipToWave } from './logic/flow';
import { speed } from './logic/frame';
import { rooms, roomWaves } from './logic/rooms';
import { bot, setBot, type BotStyle } from './logic/bot';
import { fixedSeed, fixSeed, getSeed } from './logic/rng';
import { runStats } from './logic/stats';
import { awakeInfo, awakeKey, awakeNow, awakeStats } from './logic/awake';
import { lakeInfo } from './logic/lake';
import { kidInfo } from './logic/shadeKid';
import { gainExp, heroLv, need, setLevel } from './logic/level';
import { levelSkills } from './logic/learn';
import { heroName } from './logic/story';
import { weaponLv } from './logic/gear';
import { backNow, chargeNow } from './logic/draw';
import { guardNow } from './logic/guard'; import { giftNow } from './logic/gift'; import { fallsNow, heldNow } from './logic/held';
import { drainBuff } from './logic/drain';
import { frenzyBuff } from './logic/frenzy';
import { linkNow } from './logic/bloodLink';
import { drinkerNow } from './logic/drinker';
import { machinesOut, rallyMark } from './logic/machines'; import { spiritsOut } from './logic/spirits'; import { heldShare, linesNow, mpCap } from './logic/bond'; import { pastsNow } from './logic/past'; import { stillNow } from './logic/still'; import { portalNow } from './logic/portal'; import { driftNow, driftOn } from './logic/drift'; import { turnTo, undoLeft } from './logic/turnBack'; import { glassNow } from './logic/chronoGear'; import { firesNow, hoardNow } from './logic/mageSets'; import { homingNow, plantedNow } from './logic/knifeSets'; import { ballsNow } from './logic/smoke'; import { booksNow } from './logic/ledger'; import { cloudNow, wallsNow } from './logic/weather'; import { orbsNow, stormNow, thrownNow } from './logic/orbs'; import { resonateSeen } from './logic/resonate'; import { riding, stagSeen } from './logic/stag'; import { cloudsNow, dyeNow, hopsNow, popsNow } from './logic/reaction';
import { heatNow, setHeat } from './logic/heat';
import { flamesNow, loadNow } from './logic/cannonGear'; import { mitesNow } from './logic/clockGear'; import { mistsNow, phaseTurn, pinOf, rodBolts } from './logic/elementGear'; import { crossings, dragged, lampNow, orbBurst } from './logic/summonGear';
import { suitLook } from './logic/exosuit';
import { arcAge, arcs } from './logic/muster';
import { colossusNow } from './logic/colossus';
import { knightsAll } from './logic/knight'; import { holyNow } from './logic/holy'; import { columnsNow, ringsNow, spillsNow } from './logic/paladinGear'; import { burstsNow, echoOn, splitsNow, stampsNow } from './logic/judgeGear'; import { dragonGearNow } from './logic/dragonGear'; import { wardNow } from './logic/aegis'; import { footNow, groundsNow, haloNow, pathsNow } from './logic/sanctum'; import { altarBeats, altarSpec, dawned } from './logic/altar'; import { allSins, doomedNow, handedNow, sentenceSpec } from './logic/sentence'; import { bodyArts, bodySpec, bodySwaps, bodyTimes, dragonNow, goingsNow, setArts } from './logic/oneBody'; import { boxNow, setBox } from './logic/sins'; import { nightNow } from './logic/night'; import { heroShape, setShape } from './logic/shapes'; import { petFires, petNow } from './logic/pet';
import { possessBuff, possessBuffs } from './logic/possess';
import { tombStacks } from './logic/runeSets';
import { requiemNow } from './logic/runeEpics';
import { saintGearNow } from './logic/saintGear';
import { heroStats, type MainStat, type Stats } from './logic/heroStats';
import { startGame, toTitle } from './ui/overlays';
import { sceneAct, setDiffTab, toTown } from './ui/scenes';
import { trainInfo } from './logic/train';
import { yardInfo } from './logic/gunYard';
import { ui } from './ui/uiState';
import { errorsNow } from './ui/errors';
import { hudInfo } from './render/hud'; import { imprintNow } from './logic/shade'; import { chainNow } from './logic/chain'; import { decoyNow } from './logic/decoy'; import { burialNow, twinNow } from './logic/twinShade'; import { layersOn, snapped, sortsOn } from './logic/venom'; import { nestDrops, nestPuffs, nestSpec, nextSnap, tideNow } from './logic/nest'; import { bogsNow, pearlsNow, tailReady } from './logic/venomGear'; import { preyNow } from './logic/hunt'; import { netsNow, smallNow, starsNow } from './logic/hunterGear'; import { chaseNext, chaseSpec, lastShot, lastTraps } from './logic/chase';
import { wellDrawn } from './render/wellBG';
import { epicEdgeInfo } from './render/dropShow';
import { downInfo, lampFarInfo } from './render/well';
import { gearRowInfo } from './render/gearHud';
import { heldSlots } from './logic/pad';
import { gearHudNow, gearTags } from './logic/gearHud';
import { res, view } from './render/screen';
import { buf } from './render/gfx';
import { swapCells } from './render/swapPanel';
import { knownSkills, learnedSkills } from './logic/absorb';
import { barNow, BAR_N, placeNew, tidyBar } from './logic/skillbar';
import { dragInfo } from './ui/skillPage';
import { cardInfo } from './render/absorb';
import { setFlags } from './logic/flags';
import { bubbleInfo } from './render/bubble';
import { townInfo } from './render/town';
import type { Flags, Save } from './logic/state';
import { townSound } from './townAudio';
import { Sfx } from './audio';
import { music } from './music';
import { measure } from './audioMeasure';
import { townLayers } from './logic/townSound';
import { bookView } from './logic/book';
import { clearFoes, setFoes, spawnFoe } from './logic/dojoFoes';
import { addPost, clearAttrs, dojoExport, dojoInfo, resetDojo, selectPost, setGear, setAttrs, setHeroLv, setHeroSw, setLv, setMain, setPost, type DojoHero } from './logic/dojo';
import { dojoBranch, dojoClass, enterDojo, leave as leaveDojo, sync as syncDojo } from './ui/dojo';
import { barName, fixBranch, isSkillKey } from './logic/branch';
import { rageTier } from './logic/blood';
import { circles } from './logic/rune';
import { boonBr } from './logic/boonBranch'; import { boonGn } from './logic/boonGun'; import { homesNow, slipsNow, tremor } from './logic/boonMage'; import { bloomsNow, looseNow, passesNow, sipsNow, tricksNow } from './logic/boonKnife';
import { chainStacks, heroWeapon, setWeapon } from './logic/saint';
import { device } from './logic/padKeys';
import { swapOpen, type PickId } from './logic/swap';
import { heroAmmo, kindsNow, setAmmo } from './logic/ammo';
import { bubblesNow, kindsUsed, rainNow } from './logic/chamber';
import { AMMO, DIFF_IDS, WEAPONS, type AmmoId, type DiffId, type WeaponId } from './logic/data';
import { armTimer, clearDojoStats, dojoStats, type DojoStats } from './logic/dojoStats';
import { startRun, type RunOpts } from './logic/dojoRun';
import { refreshStats } from './ui/dojoStats';
import { tipInfo } from './ui/skillTip';
import { statusesOn } from './logic/statusInfo'; import { eyedBroke, eyedNow } from './logic/eyed';
import { chapterNow } from './logic/chapter';
import { skillInfo } from './logic/skillInfo';
import type { FoeCfg, PostCfg } from './logic/types';
import type { BranchId, Slot } from './logic/data';

export type Scene = 'title' | 'town' | 'play';

/** The monsters state().monsters lists, in the same order (the index `status` takes). */
const live = () => W.ents.filter((e) => !e.dead && !inert(e.kind));

function state() {
  const h = W.hero;
  return {
    // scene: id of the panel on top ('ovTitle', 'ovTown', 'ovSelect', 'ovName', 'ovClass', 'ovStory', 'ovResult', 'ovOver', 'ovCredits'); mode stays 'title' behind menus
    mode: game.mode, scene: ui.curOv, dungeon: game.dungeon, room: game.room, rooms: rooms().length, wave: game.wave, waves: roomWaves().length, cleared: game.cleared, doorOpen: game.doorOpen,
    seed: getSeed(), fixedSeed: fixedSeed(), bot: bot.on, botStyle: bot.style,
    chapter: chapterNow(), beat: save.beat, // SPEC M4 2.
    diff: game.diff, diffOpen: diffOpenAll(), // SPEC M5 2.: this run's difficulty, the highest open on each dungeon
    pity: { ...save.pity }, // SPEC M5 4.: the 史诗保底 count of each difficulty
    well: wellNow(), wellSave: { ...save.well }, // BACKLOG 148: the run down 百星井 (null elsewhere) and the save's record
    gearHud: gearHudNow(), // BACKLOG 141: the HUD's gear row (cell id, pieces counted, counts lit, dimmed, last going off)
    sets: setsNow(), // BACKLOG 128: each set worn, the pieces that count and the count it works at
    slowmo: slowmoNow(), epicShow: epicShowNow(), pillars: pillarsNow(), epics: { ...epicsNow(), ...thunderFlawView(), drinker: drinkerNow(), requiem: requiemNow().all.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y), left: q.left })), saint: { ...saintGearNow(), back: backNow()?.left ?? 0 } }, // BACKLOG 137: 换剑's next move, 白冠's kept mark, 剑术院's cut-back window // BACKLOG 136: 镇魂's small ghosts // BACKLOG 135: 饮血者's heals counted and rings // BACKLOG 134: 雷印 (on whom, s left), bolts, 破绽s // BACKLOG 133: 流星雨's swords, 回旋's blades // BACKLOG 130: the 史诗 slow-down (real s left, factor, how many played); the pillars standing
    hero: h ? { x: h.x, y: h.y, z: h.z, hp: h.hp, maxHp: h.maxHp, mp: h.mp, maxMp: h.maxMp, mpCap: mpCap(h), state: h.state, move: h.mkey, dead: !!h.dead } : null,
    // fx: ailments on it and their seconds left (BACKLOG 45)
    monsters: live().map((e) => ({ kind: e.kind, lv: e.lv, hp: e.hp, state: e.state, x: e.x, y: e.y, face: e.face, form: !!e.form, ...(e.kind === 'beetle' ? { crystal: !e.cracked, daze: e.daze ?? 0 } : {}), status: statusOf(e), fx: { ...fxLeft(e), ...(slowLayers(e) ? { slowN: slowLayers(e) } : {}), ...(e.burns ? { burnN: e.burns } : {}) } })),
    // bag: equipment ids owned (in bag order); lvs: their enhance levels; worn: bag index per slot (-1 empty); wlv: the worn weapon's enhance level; atk / maxHp / crit: stats with gear
    // BACKLOG 61: the hero's level, EXP into it and the EXP this level needs
    lv: heroLv(), exp: save.exp, need: need(heroLv()),
    // BACKLOG 24: skills learned; star core scene running; skill card lines on screen; the training post
    skills: knownSkills(), absorbing: !!game.absorb, card: cardInfo.lines ? [...cardInfo.lines] : null,
    // BACKLOG 83: the 14-slot skill bar in use (skill ids or null) and every skill learned, usable or not
    bar: [...barNow()], known: learnedSkills(), fresh: [...(save.fresh ?? [])], // BACKLOG 85: learned, not cast yet
    dummy: ((d) => (d ? { x: d.x, y: d.y, hp: d.hp, maxHp: d.maxHp } : null))(W.ents.find((e) => e.kind === 'dummy')),
    // BACKLOG 25: story flags; the speech bubble on screen (line key, speaker, text, box in CSS px, font size in CSS px) and how many wait
    flags: JSON.parse(JSON.stringify(save.flags)) as Flags, bubble: bubbleInfo.cur ? { ...bubbleInfo.cur } : null, bubblesQueued: Math.max(0, game.talk.length - 1),
    // BACKLOG 27: what is behind the menus ('demo', 'town', 'sky') and what the town picture shows (people and x, lit count, window tier, guide line)
    backdrop: game.backdrop, town: townInfo.cur ? JSON.parse(JSON.stringify(townInfo.cur)) as NonNullable<typeof townInfo.cur> : null,
    // BACKLOG 35: 落星镇 ambience (layers of the people lit, playing now, notes scheduled so far) and 皮普的本子
    townSound: { layers: townLayers(save.flags), playing: townSound.playing, notes: townSound.notes }, book: bookView(save), forgotLog: [...save.forgotLog],
    audio: { music: music.track, duck: music.duck, notes: music.notes, vol: Sfx.volumes(), muted: Sfx.muted, gain: Sfx.mix?.master.gain.value ?? null, held: Sfx.held?.n ?? null, played: { ...Sfx.played }, now: Sfx.ctx?.currentTime ?? 0 }, // BACKLOG 172: the four volumes, the long note that is on, the sounds played so far, the audio clock
    // BACKLOG 36: the hero's name (the saved one, or 诺瓦)
    name: heroName(),
    input: device.last, // BACKLOG 175: what was used last ('key', 'touch', 'pad')
    // SPEC M5 1d: the joystick's opacity, the camera's nudge (px) and the camera's left edge
    pad: pad.a, camShift: cam.shift, camX: game.camX,
    // BACKLOG 43: the base class picked on 新游戏; BACKLOG 44: the branch (null before changing class)
    cls: save.cls, branch: save.branch, rage: rageTier(), // BACKLOG 46: 血怒 tier 0 / 1 / 2
    weapon: heroWeapon(), ammo: heroAmmo(), swapOpen: swapOpen(), chain: chainStacks(), // BACKLOG 92: 剑圣's weapon in hand (null for others), the 换剑 panel; BACKLOG 48: 连斩心得 stacks
    // BACKLOG 87: 拔刀术 being charged (seconds held, 0–1 filled, slashes in the sheath), null when not charging
    charge: ((c) => (c ? { t: c.t, p: c.p, stored: c.stored } : null))(chargeNow()),
    /** 格挡 (BACKLOG 112): guarding, in the 完美格挡 window, guard stun and slow-down left, seconds since the last 完美格挡 and block. */
    guard: guardNow(W.hero), /* BACKLOG 316 */ gift: giftNow(), /* BACKLOG 321 */ holy: holyNow(), /* BACKLOG 330 */ ward: wardNow(), halo: haloNow(W.hero), grounds: groundsNow().length, /* BACKLOG 338 */ paladinGear: { columns: columnsNow().length, rings: ringsNow().length, spills: spillsNow().length }, /* BACKLOG 339 */ judgeGear: { splits: splitsNow().length, stamps: stampsNow().length, bursts: burstsNow().length, echoes: W.ents.filter((m) => echoOn(m)).length }, /* BACKLOG 340 */ dragonGear: dragonGearNow(), /* BACKLOG 335 */ altar: altarSpec() && { beats: altarBeats(), lit: game.atime - (footNow(W.hero!)?.litAt ?? -Infinity) }, dawned: ((q) => q && { t: game.atime - q.at, n: q.n })(dawned()), /* BACKLOG 336 */ sentence: sentenceSpec() && { sins: allSins(), handed: handedNow().length }, doomed: ((q) => q && { t: game.atime - q.at, n: q.n })(doomedNow()), /* BACKLOG 337 */ body: bodySpec() && { swaps: bodySwaps(), arts: bodyArts(), since: bodyTimes().swap, goings: goingsNow().map((q) => q.id) }, dragon: ((q) => q && { n: q.n, x: q.x })(dragonNow()), paths: pathsNow().length, /* BACKLOG 322 */ box: boxNow(), /* BACKLOG 323 */ night: nightNow(), /* BACKLOG 324 */ shape: heroShape(), pet: ((q) => q && { x: q.x, y: q.y, z: q.z, act: q.act })(petNow()), petFires: petFires().length, /* BACKLOG 318 */ pressed: heldNow(), falls: fallsNow().length,
    /** 觉醒 (BACKLOG 113, SPEC M4 10.): `{ id, left, released, store }` while the state is on, else null; the 镜湖 in progress. */
    awake: awakeInfo(), /* 影缚, 影葬 (BACKLOG 297) */ twin: ((t) => t && { x: t.x, y: t.y, face: t.face, on: t.on })(twinNow()), burial: ((q) => q && { n: q.n, i: q.i, t: q.t })(burialNow()), /* 毒巢, 瘟疫之潮 (BACKLOG 298) */ nest: nestSpec() && { drops: nestDrops().length, u: (nestDrops()[0]?.t ?? 0) / (nestDrops()[0]?.fly ?? 1), puffs: nestPuffs().length }, tide: ((q) => q && { i: q.i, t: q.t, u: (q.waves.at(-1)?.t ?? 0) / q.R.cross })(tideNow()), nextSnap: nextSnap(), bogs: bogsNow().length, pearls: pearlsNow().length, stung: tailReady(), /* 猎人's own gear (BACKLOG 302) */ small: smallNow().length, stars: starsNow().length, nets: netsNow().length, kicked: trapsNow().filter((q) => q.slide).length, snapped: ((q) => q && { done: q.done === null ? null : game.atime - q.done, more: q.more })(snapped()), /* 围猎, 终猎 (BACKLOG 299) */ chase: chaseSpec() && { flying: trapsNow().filter((q) => q.leap).map((q) => q.leap!.t / q.leap!.fly), next: !!chaseNext(), traps: lastTraps() }, lastShot: ((q) => q && { t: game.atime - q.at, n: q.n })(lastShot()), suit: suitLook() /* 天降重装 (BACKLOG 217) */, arcs: { n: arcs().length, lit: arcAge() < 1 }, colossus: colossusNow() && { n: colossusNow()!.n, t: colossusNow()!.t, hit: game.atime - (colossusNow()!.hit?.at ?? -Infinity) } /* 总动员 (BACKLOG 219) */, kinds: kindsNow(), used: [...kindsUsed()], glue: bubblesNow().length, rain: rainNow() && { n: rainNow()!.n, i: rainNow()!.i } /* 双弹舱 (BACKLOG 220) */, lake: lakeInfo(), shade: kidInfo(), // BACKLOG 163: the 影子孩子 in the room
    choice: choiceInfo(), endings: [...save.endings], over: save.over, shards: save.flags.shards.length, // BACKLOG 166b: 天洞's three spots; the endings seen
    shadow: shadowInfo(), lampName: lampInfo.name, keyHint: hudInfo.hint, // BACKLOG 166: "{人名}的灯" at the foot of the picture; BACKLOG 165: 你的影子's three copied skills and its 慢半拍 (null when it is not here)
    // BACKLOG 88: buffs on the hero and their seconds left (夺血's strength: `drainStr`), null when off
    buffs: { drainStr: ((b) => (b ? { left: b.left, str: b.str } : null))(drainBuff()), frenzy: ((b) => (b ? { left: b.left, dmg: b.dmg, spd: b.aspd, def: b.def, n: b.n } : null))(frenzyBuff()), // BACKLOG 135: `n` layers (血誓部 3 件)
      possess: ((b) => (b ? { kind: b.kind, left: b.left } : null))(possessBuff()), possessAll: possessBuffs().map((b) => ({ kind: b.kind, left: b.left })), tomb: tombStacks() }, // BACKLOG 91; 136: 守墓人 5 件's buffs at once, 剑冢 3 件's stacks
    // BACKLOG 94: 鲜血链接's tie: the enemy's index in the entity list and seconds left, null when none
    link: ((l) => (l ? { i: W.ents.indexOf(l.e), all: l.all.map((e) => W.ents.indexOf(e)), left: l.left } : null))(linkNow()), // `all`: every one tied (狼牙 3 件, BACKLOG 135)
    // BACKLOG 95: 亡骑召唤's knight (place, seconds left, its target's index in the entity list or -1), [] when none
    // BACKLOG 115: 统领降临's extra knights after it
    summons: knightsAll().map((k) => ({ x: Math.round(k.x), y: Math.round(k.y), left: k.left, target: k.target ? W.ents.indexOf(k.target) : -1 })),
    // BACKLOG 205: 发条师's machines, oldest first: which, where, seconds of spring left, the target's index or -1, seconds since its last shot
    heat: heatNow(), // BACKLOG 207: 重炮手's (null for others)
    cannon: { fire: flamesNow().length, load: loadNow() }, // BACKLOG 221: 焚城's floor, 闷雷's barrel
    chronoGear: { parts: W.projs.filter((p) => 'half' in p && !!p.half).length, undo: undoLeft(), glass: glassNow()?.left ?? 0, loud: pastsNow().filter((q) => q.loud).length }, /* BACKLOG 268 */ summonGear: { big: spiritsOut().filter((q) => q.n > 1).length, met: Math.min(...spiritsOut().map((q) => game.atime - (q.met?.at ?? -Infinity))), dragged: W.ents.filter((m) => dragged(m)).length, crossings: crossings(linesNow()).length, burst: game.atime - orbBurst().at, lamp: W.hero && lampNow(W.hero) }, /* BACKLOG 267 */ elementGear: { mists: mistsNow().map((c) => c.t), shards: W.projs.filter((p) => p.k === 'dart' && p.extra).length, pins: W.ents.filter((m) => pinOf(m)).length, bolts: rodBolts().map((b) => game.atime - b.at), turn: phaseTurn() }, /* BACKLOG 266 */ fold: { portal: ((p) => p && { doors: p.doors.map((q) => ({ x: q.x, y: q.y })), left: p.left })(portalNow()), drift: driftNow()?.left ?? 0, inDrift: !!driftOn(), back: turnTo() }, /* BACKLOG 261 */ still: stillNow()?.left ?? 0, /* BACKLOG 265 */ pasts: pastsNow().map((q) => ({ key: q.key, x: Math.round(q.x), y: Math.round(q.y), left: q.fire - game.atime })), books: booksNow().map((b) => ({ i: W.ents.indexOf(b.m), sum: b.sum, left: b.left, stop: b.stop })), /* BACKLOG 254 */ hoard: hoardNow(), fires: firesNow().map((f) => ({ x: f.x, y: f.y, i: f.i })), /* BACKLOG 256 */ planted: plantedNow().length, homing: homingNow().filter((q) => q.t > 0).length, balls: ballsNow().length, smokes: clouds().length, /* BACKLOG 291 */ stag: { on: !!riding(), horn: stagSeen().horn?.t ?? 0 }, /* BACKLOG 264 */ held: heldShare(), lines: linesNow().map((l) => ({ kind: l.kind, n: l.n, half: l.half, len: l.len, lit: l.lit, slack: l.slack, cut: l.cut })), /* BACKLOG 253 */ weather: { walls: wallsNow().map((p) => ({ x: Math.round(p.x), t: p.t })), cloud: cloudNow()?.left ?? 0, rain: W.projs.filter((p) => p.k === 'rain').length }, /* BACKLOG 259 */ orbs: { n: orbsNow().map((o) => o.mark), out: thrownNow().length, storm: stormNow() && { n: stormNow()!.n, i: stormNow()!.i, t: stormNow()!.t } }, /* BACKLOG 262 */ net: { flare: game.atime - resonateSeen().flare, pull: resonateSeen().pull ? game.atime - resonateSeen().pull!.at : -1 }, /* BACKLOG 263 */ react: { dye: dyeNow()?.mark ?? null, clouds: cloudsNow().length, hops: hopsNow().length, pops: popsNow().map((p) => ({ k: p.k, t: p.t })) }, /* BACKLOG 252 */ mites: mitesNow().length, /* BACKLOG 222: 蜂后's little ones */ machines: machinesOut().map((q) => ({ kind: q.M.kind, x: Math.round(q.x), y: Math.round(q.y), left: q.left, life: q.life, target: q.target ? W.ents.indexOf(q.target) : -1, fired: q.shot ? game.atime - q.shot.at : null, off: q.off, small: !!q.small, gear: !!q.gear, walk: !!q.walk, loose: q.loose, again: q.again?.left ?? null, joined: !!q.joined, arms: !!q.grab })), spirits: spiritsOut().map((q) => ({ kind: q.M.kind, x: Math.round(q.x), y: Math.round(q.y), left: q.left, target: q.target ? W.ents.indexOf(q.target) : -1, act: q.act?.t ?? null, fall: q.fall?.left ?? null })), // BACKLOG 250
    rallyAt: ((k) => (k ? { i: W.ents.indexOf(k.m), left: k.left } : null))(rallyMark()), // BACKLOG 208: whom 齐射 points at
    circles: circles.map((c) => ({ kind: c.kind, x: Math.round(c.x), y: Math.round(c.y), life: c.life })), // BACKLOG 47: 灵阵师's circles, oldest first
    boonGun: { embers: boonGn.embers.length, cogs: boonGn.cogs.length, at: boonGn.cogs[0]?.x ?? null }, /* BACKLOG 224: 余温's floor, 备件's cogs */ boonMage: { hops: hopsNow().filter((q) => q.calm).map((q) => q.t / q.T), homes: homesNow().map((q) => q.t), slips: slipsNow().map((q) => q.t), tremor: tremor(), soon: pastsNow().filter((q) => q.soon).length }, /* BACKLOG 269 */ boonKnife: { passes: passesNow().filter((q) => q.hit).length, blooms: bloomsNow().map((q) => game.atime - q.at), sips: sipsNow().map((q) => game.atime - q.at), tricks: tricksNow().filter((q) => q.hit).map((q) => q.n), loose: looseNow().map((q) => q.t / q.fly) }, // BACKLOG 303
    circlesBack: boonBr.back.map((p) => ({ kind: p.c.kind, left: p.left })), // 回阵 (BACKLOG 154): circles on their way back
    // BACKLOG 37: the gate scene 「请帖」 (progress, the banner pole, the letter, everyone standing there with their facing)
    gate: game.gate ? { ...game.gate, ...gateCast() } : null,
    // BACKLOG 41: the 修炼场 (posts and their settings, hero switches, how often the HP ran out), null outside it
    dojo: dojoInfo(),
    // BACKLOG 49: the 训练场 (the master being tried, the branch in hand, masters and posts), null outside it
    train: trainInfo(), yard: yardInfo(), // BACKLOG 203: 「玛格教开枪」, 248: 「温蒂的课」 (`wand`), 283: 「独眼凯的活儿」 (`knife`), null outside it
    gold: save.gold, bag: save.bag.map((b) => b.id), lvs: save.bag.map((b) => b.lv), worn: { ...save.worn },
    // BACKLOG 70: materials by grade; 回购 newest first (id, enhance level, fails, lock, gold it sold for or material grade × count)
    mats: [...save.mats], buyback: save.buyback.map((b) => ({ id: b.e.id, lv: b.e.lv, fails: b.e.fails, lock: !!b.e.lock, gold: b.gold, mat: b.mat, n: b.n })),
    wlv: weaponLv(), atk: heroStats()[atkKey()], maxHp: heroStats().hp, crit: heroStats().crit, stats: heroStats(), loot: [...game.loot],
  };
}

function gateCast() {
  const p = (k: string) => W.ents.find((e) => e.prop?.kind === k);
  const pole = p('pole'), letter = p('letter');
  return {
    pole: pole ? { x: pole.x, y: pole.y, state: pole.state, hits: pole.prop!.hits } : null,
    letter: letter ? { x: letter.x, y: letter.y, z: letter.z, state: letter.state, wobble: letterWobble() } : null,
    folk: W.ents.filter((e) => e.prop?.kind === 'folk').map((e) => ({ who: e.prop!.who, x: e.x, y: e.y, face: e.face, state: e.state })),
  };
}

export function installDebugApi(win: { __game?: unknown }): void {
  win.__game = {
    // live references (the e2e tests poke at these)
    get game() { return game; }, get heldSlots() { return heldSlots.now; }, get bossArrow() { return hudInfo.bossArrow; }, /** which way the arrows of the 影印 and the 影分身 point (BACKLOG 305) */ get shadeArrows() { return { imprint: hudInfo.imprintAt, decoy: hudInfo.decoyAt }; }, get mag() { return hudInfo.mag; }, /** 水晶 (BACKLOG 247): as drawn; its lights set */ get crystal() { return hudInfo.crystal; }, lights: setCrystal, /** the belt (BACKLOG 282): as drawn; how many stick in the `i`th enemy */ get belt() { return hudInfo.belt; }, /** 影舞者 (BACKLOG 287): the 影印 on the floor, the edge its arrow is at */ get imprint() { return { ...imprintNow(), arrow: hudInfo.imprintAt }; }, /** BACKLOG 294 */ get tied() { return chainNow()?.on.length ?? 0; }, get decoy() { const d = decoyNow(); return d && { x: d.x, y: d.y, left: d.left, lured: d.lured.size }; }, /** 毒牙 (BACKLOG 288): the vials as drawn; the layers and the sorts of 异常 on the `i`th enemy */ get vials() { return hudInfo.vials; }, /** 猎人 (BACKLOG 289): antlers and traps as drawn; which enemy is the 猎物 */ get prey() { return hudInfo.prey && { ...hudInfo.prey, i: preyNow() ? W.ents.indexOf(preyNow()!.m) : -1 }; }, venom: (i: number) => (W.ents[i] ? { layers: layersOn(W.ents[i]), sorts: sortsOn(W.ents[i]) } : null), stuck: (i: number) => (W.ents[i] ? stuckIn(W.ents[i]) : 0), get clouds() { return clouds().map((c) => ({ ...c })); }, get ammoShown() { return hudInfo.ammo; }, get msgLow() { return hudInfo.msgLow; }, get bossBar() { return hudInfo.bossBar; }, get roomLine() { return hudInfo.roomLine && { ...hudInfo.roomLine }; }, get boonCard() { const b = hudInfo.card; return b && { x: view.left + b.x * view.css, y: view.topPx + b.y * view.css, w: b.w * view.css, h: b.h * view.css }; }, get wellLine() { return hudInfo.wellLine.map((w) => ({ ...w })); }, get downLine() { const b = downInfo.box; return b && { x: view.left + b.x * view.css, y: view.topPx + b.y * view.css, w: b.w * view.css, h: b.h * view.css }; }, get lampFar() { return lampFarInfo.text; }, get epicEdges() { return [...epicEdgeInfo.sides]; }, get hudBars() { return hudInfo.bars && { ...hudInfo.bars }; }, get gearRow() { return gearRowInfo.cells.map((c) => ({ ...c })); }, get gearTags() { return gearTags().map((g) => ({ ...g })); }, get bannerBox() { return hudInfo.banner; }, get comboBox() { const b = hudInfo.combo; return b && { x: view.left + b.x * view.css, y: view.topPx + b.y * view.css, w: b.w * view.css, h: b.h * view.css }; }, get wellDrawn() { return { ...wellDrawn }; }, // BACKLOG 150: where the two dungeons meet on screen
    /** BACKLOG 61: the EXP bar's fill as drawn and the skill keys greyed for their level (keyboard HUD). */
    get hudLv() { return { exp: hudInfo.exp, keys: [...hudInfo.lvKeys] }; },
    /** BACKLOG 76: what each desktop skill key shows (MP cost, HP cost, cooldown). */
    get hudKeys() { return JSON.parse(JSON.stringify(hudInfo.keys)); },
    /** BACKLOG 174: the key names as drawn (the hint line, the 14 slots, the 换剑 panel), and the settings kept for the whole machine. */
    get keyWords() { return { hint: hudInfo.hint ? hudInfo.hintText : '', slots: [...hudInfo.slotKeys], pick: { ...hudInfo.pickKeys } }; }, get settings() { return JSON.parse(JSON.stringify(roster.data.settings)); },
    /** BACKLOG 77: the skill info shown now (key, branch, box in CSS px; k null when hidden), each desktop skill key's box, and skillInfo(). */
    /** BACKLOG 312: the ring he is 被看准 in, and one just broken. */ get eyed() { return { now: eyedNow(), broke: eyedBroke() }; }, get tip() { return { st: tipInfo.st, k: tipInfo.k, b: tipInfo.b, pas: tipInfo.pas, box: tipInfo.box && { ...tipInfo.box } }; }, /** BACKLOG 236: where each status is drawn, the ones on now. */ get hudStates() { return JSON.parse(JSON.stringify(hudInfo.states)); }, statusesOn, get keyRects() { return JSON.parse(JSON.stringify(hudInfo.keyRects)); }, skillInfo,
    /** What the canvas shows (logical px): width, HUD strip height, crop column; see render/screen.ts. */
    get view() { return { ...view }; }, get hero() { return W.hero; }, /** 捕兽夹 (BACKLOG 285) */ get traps() { return trapsNow(); }, /** 营火 (BACKLOG 296) */ get campfires() { return campfires(); }, get ents() { return W.ents; }, get projs() { return W.projs; }, get items() { return W.items; }, get nums() { return W.nums; }, get D() { return W.D; }, get dbg() { return dbg; },
    save, inp, hitTarget, startGame,
    /** Plain snapshot of the current state. */
    state,
    /**
     * BACKLOG 83: the skill bar in use; with `b` (14 skill ids or null), sets the save's bar first, or with 'tidy' lays it
     * out again (整理; the 修炼场 changes only its copy), and returns it. Throws on a wrong length or an unknown id.
     */
    /** The skill card's box in page CSS px (BACKLOG 102), null when it is not shown. */
    cardRect: (): { x: number; y: number; w: number; h: number } | null => (cardInfo.rect ? { ...cardInfo.rect } : null),
    /** What the skill bar, the touch keys and the skill page write for skill `k` (BACKLOG 102: `abbr`, else the first two characters). */
    barName: (k: string): string => (isSkillKey(k) ? barName(k) : ''),
    /** The skill being dragged in the skill page now (BACKLOG 84), or null. */
    dragging: (): string | null => dragInfo.k,
    /** Test: puts weapon `id` (great, tachi, dual, light) in 剑圣's hand at once, no panel and no cooldown (BACKLOG 92). */
    swap(id: WeaponId): void { if (!WEAPONS.includes(id)) throw new Error('swap: one of ' + WEAPONS.join(', ')); setWeapon(id); },
    /** Test: 双枪客's kind of bullet at once, no panel and no cooldown (BACKLOG 209). */
    ammo(id: AmmoId): void { if (!AMMO.includes(id)) throw new Error('ammo: one of ' + AMMO.join(', ')); setAmmo(id); },
    /** The 换剑 panel's drawn cells in page CSS px (middle x, y and side; BACKLOG 101), [] when it is shut. */
    swapCells: (): { id: PickId; x: number; y: number; s: number }[] =>
      swapCells(Math.round(game.camX)).map((c) => ({ id: c.id, x: view.left + c.x * view.css, y: view.topPx + c.y * view.css, s: c.s * view.css })),
    bar(b?: (string | null)[] | 'tidy'): (string | null)[] {
      if (b === 'tidy') tidyBar(); // 整理, e.g. after the debug interface changed first clears or the level
      else if (b) { if (b.length !== BAR_N || b.some((k) => k !== null && !isSkillKey(k))) throw new Error('bar: 14 skill ids or null'); save.bar = [...b]; }
      if (b && !game.dojo) writeSave();
      return [...barNow()];
    },
    /** Jumps to a scene: 'title', 'town' (落星镇) or 'play' (a new run in dungeon `dungeon`, default the current one). */
    goto(scene: Scene, dungeon?: number): void {
      if (scene === 'title') toTitle(); else if (scene === 'town') toTown(); else if (scene === 'play') startGame(dungeon); else throw new Error('unknown scene: ' + String(scene));
    },
    /** Tests (SPEC M5 2.): picks the select screen's 难度 tab `id` (kept in the save; redraws the screen when it is up). */
    diff(id: DiffId): DiffId { if (!DIFF_IDS.includes(id)) throw new Error('diff: normal, adventure or king'); setDiffTab(id); return save.diff.cur; },
    /** Tests (SPEC M5 4.): sets the 史诗保底 counts given (`{ king: 3 }`; BACKLOG 149 `well` too), saves, returns them all. */
    pity(p: Partial<PitySave>): PitySave { const out = setPity(p); writeSave(); return out; },
    /**
     * Tests (BACKLOG 148, SPEC M5.5 4.): a run down 百星井 — `mode` 'rogue' (default), 'dig' or 'abyss'; `seed` (default the
     * run's); `start` the first floor (any, for tests); `short` each floor only its third room. Needs a first clear.
     */
    well(o: { mode?: WellMode; seed?: number; start?: number; short?: boolean } = {}): void {
      const m = o.mode ?? 'rogue'; if (!WELL_MODES.includes(m)) throw new Error('well: mode rogue, dig or abyss');
      startWellRun(m, o.seed, o.start ?? 1, !!o.short);
    },
    /** Tests: the panel's real 下井 buttons start `short` runs (each floor only its third room) while on. */
    wellShort(on = true): void { wellTest.short = on; },
    /** Tests (BACKLOG 155): sets 捞星's 夜雾 seconds left on this floor (game time; 0 engulfs on the next step). */
    fog(s: number): void { const r = game.well; if (!r || r.mode !== 'dig') throw new Error('fog: only on a 捞星 run'); if (!r.end && !(r.engulf > 0)) r.fog = Math.max(0, s); },
    /** Tests (BACKLOG 152): takes 残光 `id` at once (in a run down the well; in the 修炼场 it ticks it on). */
    boon(id: string): void { if (!W.D.well.boons[id]) throw new Error(`boon: no 残光 ${id}`); if (game.well) takeBoon(id); else if (game.dojo && !boons.dojo.includes(id)) boons.dojo.push(id); },
    /** Tests (BACKLOG 130): the next 史诗 to land freezes the game on that step (game.frozen; once). */
    holdEpic(): void { holdEpic.on = true; },
    holdRing(k = 0.5): void { holdEpic.ring = k; }, // BACKLOG 142: freeze once a 史诗's landing ring has spread this far
    /** BACKLOG 140: freeze the game the step 奥古斯丁's staff drops (fullrun2 walks onto it with real keys). */
    holdStaff(): void { holdStaff.on = true; },
    /** Debug: steps out into the gate scene 「请帖」 (BACKLOG 37) with the current save. */
    gate(): void { sceneAct('gate'); },
    /** Debug: walks into the 训练场 (BACKLOG 49) with the current save (needs 灰烬林 cleared and no branch, else 落星镇). */
    train(): void { sceneAct('train'); },
    /** Debug: walks into the 镜湖 (BACKLOG 113) with the current save (needs 玛格 back, not awake, Lv 35; else 落星镇). */
    lake(): void { sceneAct('lake'); },
    /** Tests (BACKLOG 113): awake at once, as after the 镜湖: `awakened`, 格挡 and this branch's 觉醒技 on the bar; saved. */
    awaken(): boolean { save.flags.awakened = true; placeNew('guard'); const k = awakeKey(); if (k) placeNew(k); writeSave(); return true; },
    /** Tests (BACKLOG 116): sets the 觉醒 state's store (剑域's swords sent, 血星's blood) and / or seconds left; false with no state on. */
    awakeSet(v: { store?: number; left?: number }): boolean { const a = awakeNow(); if (!a) return false; if (v.store !== undefined) a.store = v.store; if (v.left !== undefined) a.left = v.left; return true; },
    /** Starts wave `n` (0-based) of the current room; past the last wave opens the door. */
    wave(n: number): void { if (game.mode !== 'play') startGame(); skipToWave(n); },
    /** Moves the hero into room `n` (0-based, clamped to the boss room) of the current dungeon and starts its first wave. */
    room(n: number): void { if (game.mode !== 'play') startGame(); skipToRoom(n); },
    /** Sets story flags (`rescued` merges) and saves; returns the flags. */
    flags(p: Partial<Flags> = {}): Flags { const f = setFlags(p); writeSave(); return f; },
    /** 重炮手's heat (BACKLOG 207; the screenshots); returns it. */
    heat(v: number) { setHeat(v); return heatNow(); }, /** 人龙一体 (BACKLOG 337; the tests): as if so many 龙技 had been used in the shape she has. */ bodyArts(n: number) { setArts(n); }, /** 火花 (BACKLOG 324; the tests): turned into `id` there and then. */ shape(id: 'free' | 'ward' | 'drill' | 'wing' | 'mount') { setShape(id); return heroShape(); }, /** 罪匣 (BACKLOG 323; the tests): so much in it; returns what is. */ box(v: number) { setBox(v); return boxNow(); },
    /** Sets the branch (BACKLOG 44: 'blood', 'rune', 'saint' or null) and saves (not in the 修炼场); returns it. */
    branch(b: BranchId | null): BranchId | null { dojoBranch(fixBranch(b)); syncDojo(); writeSave(); return save.branch; },
    /** BACKLOG 201: in the 修炼场, puts class `id` (classes.json, open or not) on the save copy; returns the class now. */
    cls(id?: string): string { if (id !== undefined && game.dojo) dojoClass(id); return save.cls; },
    /** BACKLOG 60: the character slot the live save belongs to (null: none picked). */
    slot: (): number | null => roster.cur,
    /** BACKLOG 60: the live character's save as stored in localStorage (null when not stored). */
    stored(): Save | null { try { const r = JSON.parse(localStorage.getItem(ROSTER_KEY) || 'null'); return roster.cur === null ? null : r?.slots?.[roster.cur] ?? null; } catch { return null; } },
    /** BACKLOG 61: sets the hero's level (EXP 0) and saves (in the 修炼场 only the copy); returns it. */
    // BACKLOG 85: skills the levels passed teach go into empty slots (no skill card, no `fresh`: a debug jump, not a level up)
    level(n: number): number { const lv0 = heroLv(), lv = setLevel(n); for (let L = lv0 + 1; L <= lv; L++) for (const k of levelSkills(L)) placeNew(k); writeSave(); return lv; },
    /** BACKLOG 61: adds EXP (levelling up as usual) and saves; returns the level. */
    exp(n: number): number { gainExp(n, 'kill'); writeSave(); return save.lv; },
    /** BACKLOG 63: puts a piece (by name) in the bag, not worn, and saves; returns its bag index (-1 for an unknown name). */
    give(name: string): number { const id = W.D.equipment.findIndex((e) => e.name === name); if (id < 0) return -1; save.bag.push({ id, lv: 0, fails: 0, new: true, lock: false }); writeSave(); return save.bag.length - 1; },
    addGold(n: number): number { save.gold = Math.max(0, save.gold + Math.round(n)); writeSave(); return save.gold; },
    /** Auto-fight on or off. `guard` (default true) keeps HP at 50% or more; `style` 'walk' plays with real inputs (BACKLOG 23); `story` false walks past grey statues (BACKLOG 26); `shade` shows the 影子孩子 its three skills (BACKLOG 163); `ending` 'star', 'cut' or 'moon': which spot it strikes after 你的影子 (BACKLOG 166b; unset: it stops there). */
    auto(on = true, opts: { guard?: boolean; skillRate?: number; style?: BotStyle; story?: boolean; asks?: boolean[]; shade?: boolean; ending?: LastEnding } = {}): void {
      bot.story = opts.story ?? true; bot.shade = !!opts.shade; bot.asks = opts.asks ?? null; bot.ending = opts.ending ?? null; // `asks`: hold back through 奥古斯丁's question i or not (BACKLOG 119)
      if (opts.guard !== undefined) bot.guard = opts.guard;
      if (opts.skillRate !== undefined) bot.skillRate = opts.skillRate;
      setBot(on, opts.style ?? 'fast');
    },
    /** Tests (BACKLOG 161): `n` (1 to 6) times the fixed steps in each drawn frame while the auto-fighter plays (at all other times 1); returns it. */
    speed,
    /** Tests (BACKLOG 165): sets how often skills were cast (`save.uses`; replaces them all; no argument: only reads), saves (in the 修炼场 only the copy); a 你的影子 standing there takes its three again. */
    uses(u?: Record<string, number>): Record<string, number> {
      if (u) { for (const k of Object.keys(u)) if (!isSkillKey(k)) throw new Error(`uses: no skill ${k}`); save.uses = { ...u }; relearn(); if (!game.dojo) writeSave(); }
      return { ...save.uses };
    },
    /** Tests (BACKLOG 166): the 你的影子 standing there (in the 修炼场 those put down later too) has the first `n` lamps, none spent; no argument: only reads. Returns how many are left. */
    lamps(n?: number): number { if (n !== undefined) setLamps(n); const e = W.ents.find((m) => m.tide && !m.remove); return e ? lampsLeft(e) : game.dojo?.lamps ?? 0; },
    /** Tests (BACKLOG 167): 终幕 over or not (捞星 and 探底 with it), or the first `n` dungeons' 影子碎片 found; saved; no argument: only reads. */
    over(v?: boolean): boolean { if (v !== undefined) { save.over = v; save.well.open = v; writeSave(); } return save.over; },
    shards(n?: number): number { if (n !== undefined) { save.flags.shards = W.D.dungeons.filter((d) => d.shade).slice(0, Math.max(0, n)).map((d) => d.boss); writeSave(); } return save.flags.shards.length; },
    /** BACKLOG 172: sets some of the four volumes (`master`, `music`, `sfx`, `ambient`, 0 to 10; not saved, the settings page does that); returns them. */
    volume: (v: Partial<Volumes> = {}): Volumes => Sfx.setVol(v),
    /** BACKLOG 176: how long drawing takes over the next `seconds` (render/perf.ts): frames, ms a frame on average and at most. */
    perf: (seconds = 5): Promise<Perf> => measureDraw(seconds),
    /** BACKLOG 186: the last errors kept in this browser, the newest at the end (logic/errorLog.ts). */
    errors: errorsNow,
    /** Tests (BACKLOG 186): each of the next `n` frames throws half way through. */
    fault(n = 1): void { dbg.fault = n; },
    /** BACKLOG 188: the canvas pixels per CSS px allowed now, and whether it steps down by itself (`auto` sets that; off in an automated browser). */
    res(auto?: boolean): { cap: number; auto: boolean } { if (auto !== undefined) res.auto = auto; return { cap: res.cap, auto: res.auto }; },
    /** BACKLOG 172: renders a sound or 落星镇's layers off line and measures it (src/audioMeasure.ts). */
    loud: measure,
    /** BACKLOG 197: the picture alone as a PNG data URL, 480×270, no HUD, words or numbers over it (the store's key pictures, scripts/store/). */
    picture: (): string => buf.toDataURL('image/png'),
    /** Fixes the seed for following runs (null: a new seed each run). Returns the current run's seed. */
    seed(n?: number | null): number { if (n !== undefined) fixSeed(n); return getSeed(); },
    /**
     * 修炼场 (BACKLOG 41, dev mode): `enter` (from the scene on screen; `learnAll`), `leave` (back with the save as it was),
     * `post` adds a post (returns its id, -1 at the limit), `set` changes the selected post (`sel` picks another first),
     * the hero switches and the gear on the save copy (equipment ids, -1 empty; `wlv` the weapon's enhance level), `lv` the
     * hero's level (BACKLOG 72), `main` main stats set to a number (改成; null takes one back), `attrs` result stats added
     * on top (另加; BACKLOG 67, e.g. { aspd: 0.5, range: 2 }), `clearAttrs` 清掉改动 first; `reset` 一键复位.
     */
    dojo: {
      enter(opts: { learnAll?: boolean } = {}): void { enterDojo(!!opts.learnAll); },
      leave(): void { leaveDojo(); },
      /** BACKLOG 91: puts a circle of `kind` straight on the ground at the hero's feet (the skill that lays that kind is its source, playtest 95), for 降灵 to take in. */
      circle(kind: 'ice' | 'fire' | 'plague'): void {
        const h = W.hero, C = W.D.circles; if (!h) return;
        circles.push({ kind, x: h.x, y: h.y, rx: C.rx, ry: C.ry, life: C.life, max: C.life, tick: C.tick, src: ({ ice: 'iceCircle', fire: 'fireCircle', plague: 'plagueCircle' } as const)[kind], status: ({ ice: 'slow', fire: 'burn', plague: 'poison' } as const)[kind] });
      },
      post(cfg: Partial<PostCfg> = {}): number { const id = addPost(cfg); syncDojo(); return id; },
      set(p: { sel?: number; post?: Partial<PostCfg>; hero?: Partial<DojoHero>; gear?: Partial<Record<Slot, number>>; wlv?: number; lv?: number; main?: Partial<Record<MainStat, number | null>>; attrs?: Partial<Stats>; clearAttrs?: boolean } = {}): void {
        if (p.sel !== undefined) selectPost(p.sel);
        if (p.lv !== undefined) setHeroLv(p.lv);
        if (p.post) setPost(p.post);
        if (p.hero) setHeroSw(p.hero);
        for (const [slot, id] of Object.entries(p.gear ?? {})) setGear(slot as Slot, id);
        if (p.wlv !== undefined) setLv(p.wlv);
        if (p.clearAttrs) clearAttrs();
        if (p.main) setMain(p.main);
        if (p.attrs) setAttrs(p.attrs);
        syncDojo();
      },
      reset(): void { resetDojo(); syncDojo(); },
      /** BACKLOG 55 放怪: puts down a monster (monsters.json kind) or boss (bosses.json id) in front of the hero; returns its id or -1. `foes` changes 行动 / 反复放 on the ones down, `clearFoes` takes them all away. */
      spawn(kind: string, o: Partial<Omit<FoeCfg, 'kind'>> = {}): number { const id = spawnFoe(kind, o); syncDojo(); return id; },
      foes(o: Partial<Omit<FoeCfg, 'kind'>>): void { setFoes(o); syncDojo(); },
      clearFoes(): void { clearFoes(); syncDojo(); },
      /** BACKLOG 42: the damage stats (as the panel shows them), 清零, 计时打桩 for `sec` s, the 导出 object. */
      stats: dojoStats,
      clear(): void { clearDojoStats(); refreshStats(); },
      timer(sec: number): void { armTimer(sec); refreshStats(); },
      export: dojoExport,
      /** The sequence bot: `seq` of atk / dash / air / back / skill keys / wait:s, round and round for `seconds` of game time against one `post`. Resolves with the stats. */
      run(o: RunOpts): Promise<DojoStats> { return new Promise((res) => startRun(o, (st) => { refreshStats(); res(st); })); },
    },
    /** Puts ailment `kind` (BACKLOG 45) on state().monsters[i] as if the hero's move `src` (default 'debug') cast it, for `secs` s (default: the data time). Returns whether it took. */
    status(i: number, kind: Ailment, secs?: number, src = 'debug'): boolean { const e = live()[i]; return !!e && afflict(e, kind, src, secs); },
    /** BACKLOG 68: `v` by `way` on state().monsters[i] (pct: `v` is the share of its HP; cost: the hero pays `v`), for the four numbers. */
    deal(i: number, way: Way, v: number): boolean { return deal(live()[i], way, v); },
    /** Statistics of the current run. */
    /** Run stats; `awake` (BACKLOG 113): opens, 解放, seconds in the state, reactions by skill. */
    stats: () => ({ ...runStats(), awake: awakeStats(), well: wellStats(), boons: boonStats() }), // BACKLOG 149: 百星井, one row per floor; BACKLOG 152: per 残光 on, times and damage
  };
}

/** 雷鸣 and 破绽 (BACKLOG 134) for state(): the marked enemies (kind, where, s left), each bolt's age (s), the 破绽 count and s since the last. */
function thunderFlawView(): { marks: { kind: string; x: number; y: number; left: number }[]; bolts: number[]; flaws: number; flare: number } {
  const n = thunderFlawNow();
  return { marks: n.marks.map(({ m, left }) => ({ kind: m.kind, x: m.x, y: m.y, left })), bolts: n.bolts.map((b) => b.age), flaws: n.flaws, flare: n.flare };
}
