// Hero state machine: movement, jumping, the attack chain, skills, input buffering and cancels.
import { boonEvade, boonHeavy } from './boonHits';
import { cdRate, chainPress, chainStarted, dashStarted } from './boonMoves';
import { TXT } from './text';
import { random } from './rng';
import { game, W, sfx, hooks } from './state';
import { clamp } from './util';
import { roomX } from './physics';
import { STEP, STRUCK } from './consts';
import { BUF_T, inp } from './input';
import { dust, note } from './fx';
import { meleeHits } from './combat';
import { doSlam } from './projectiles';
import { fireWave } from './blade';
import { recordJump, recordUse, trackStill } from './stats';
import type { MoveSpec, SkillKey } from './data';
import type { Hero } from './types';
import { chainStays } from './choice';
import { heroLocked, knows, skillCast } from './absorb';
import { inBar } from './skillbar';
import { isSkillKey, skillSpec } from './branch';
import { heroMoves, traits } from './heroClass';
import { bloodSlash, bloodTick, healHits, mpCost, payHp } from './blood';
import { starMove, starStore } from './bloodStar';
import { echoBox, echoSlam, echoWave, lordMove } from './commander';
import { fieldMove } from './swordField';
import { bigMove, bigOf, clockRate, heroSpeeds, rangeK, topRate, type Speeds } from './pace';
import { skillCd } from './sets';
import { runeMove } from './rune';
import { walkVx } from './wheel';
import { saintCast, saintTick, weaponMove, type WeaponMove } from './saint';
import { closeSwap, openSwap, panelAgain, swapOpen, swapWish } from './swap';
import { trainCast, trialFree } from './train';
import { backStep, heldPast, lookBack, strikesBack, strikeWay } from './back';
import { heroStats } from './heroStats';
import { inSpan } from './status';
import { backPress, chargeBreaks, chargeStep, drawMove, drawTick, isCharge, startCharge, type DrawMove } from './draw';
import { gearChargeStart, gearMoveStart } from './saintGear';
import { drainMove, drainTick } from './drain';
import { frenzyMove, frenzyTick } from './frenzy';
import { linkMove, linkTick } from './bloodLink';
import { knightMove, knightTick } from './knight';
import { guillotineLand } from './guillotine';
import { multiFx, turnsMove, wheelStep } from './wheel';
import { castable, possessMove, possessTick } from './possess';
import { guardAgain, guardBreaks, guardStep, guardTick, startGuard } from './guard';
import { awakeOpen, awakePress } from './awake';
import { fanWaves } from './setForms';
import { finishOf, afterMove, followPress, setFxOf, setMove, setMoveStep, slamLanded } from './setMoves';
import { epicCast } from './epics';
import { thunderBox } from './thunderFlaw';
import { kidSees } from './shadeKid';
import { countUse } from './shadowCopy';
import { tombCast, tombStep, tombTick } from './runeSets';
import { requiemTick } from './runeEpics';
import { attackMove, twoShot, nextKept, buttStays, evadeLoad, fanMove, gunFx, gunShots, hoverStep, isGunner, magEmpty, reloadStep, startReload, waitsLoad } from './gunner';
import { lobStep } from './grenade';
import { machineMove, machineTick, rallyMove, windNear } from './machines';
import { flameTick } from './heavy';
import { ammoTick } from './ammo';
import { heatFire, heatLocks, heatTick, ventMove } from './heat';
import { goesOn, holdStep } from './gatling';
import { blinkStep, boltsOut, mageFx, plungeStep } from './mage';
import { arcaneMove, rayDoors, rayTick } from './arcane';
import { hoardHolds, sweepStep, type MageMove } from './mageSets';
import { elementMove } from './element';
import { cloudStrikes, cloudTick, weatherMove } from './weather';
import { spiritMove, spiritTick } from './spirits';
import { reactTick } from './reaction';
import { elementGearTick, phaseCast, rodStrikes } from './elementGear';
import { orbStrikes } from './summonGear';
import { bondTick, chordMove, linesNow, mpCap, tradeMove } from './bond';
import { pastHit, pastTick } from './past';
import { portalMove, portalTick } from './portal';
import { turnAgain, turnMove, turnTick } from './turnBack';
import { driftMove, driftOn, driftTick } from './drift';
import { booked, callIn, calls, haltMove, ledgerTick } from './ledger';
import { crystalSpend, mage, slipTick } from './crystal';
import { snapStep, venomTick } from './venom'; import { nestLeft, nestOpen, nestReact, nestTick, tideCall } from './nest'; import { chaseOpen, chaseReact, chaseRoll, chaseTick, lastCall } from './chase'; import { altarOpen, altarPray, altarReact, altarSpec, altarTick, dawnCall } from './altar'; import { doomCall, sentenceBlow, sentenceOpen, sentenceReact, sentenceTick } from './sentence'; import { bodyFree, bodyOpen, bodyReact, bodyStep, bodyTick, wallCall } from './oneBody';
import { huntTick } from './hunt';
import { chainStep, chainTick } from './chain'; import { decoyFollows, decoyStep, decoyTick, killStep } from './decoy';
import { burialCall, twinBlow, twinReact, twinStep } from './twinShade';
import { fangTick } from './ravenGear'; import { venomGearTick } from './venomGear'; import { hunterGearTick, starsStep } from './hunterGear'; import { hookStep, imprintJump, imprintStep, shadeTick, slipStep } from './shade';
import { giftGone, gifted } from './gift';
import { breakHeld, heldMove, heldNow, heldOut, heldStep, heldTick, isHeld, shieldWaits, startHeld } from './held';
import { maulStep } from './maul'; import { holyTick } from './holy'; import { paladinGearTick } from './paladinGear'; import { cleftOpens, judgeGearTick } from './judgeGear'; import { artMove, backStep as rushBackStep, stopsDead, dragonGearTick, reinsFree } from './dragonGear'; import { wardStep, wardTick } from './aegis'; import { groundStep, prayNext, sanctumTick } from './sanctum'; import { sinsTick } from './sins'; import { sinStep } from './sinArts'; import { burstStep, openMove, openPaid } from './night'; import { guardKey } from './forms'; import type { ShapeId } from './data'; import { faceBefore, shapesTick, takeShape, wayShape } from './shapes'; import { petStep } from './pet'; import { burrowStep } from './burrow'; import { cutMade, flies, jumpAgain, nextCut, shieldAloft, winged, wingHit, wingsTick, wingStep } from './wings'; import { dismount, mounted, mountStep, mountTick, offFor, rideK } from './mount'; import { mightStep, planted, shoveStep, startPlant } from './might'; import { mergedFrom } from './numMerge';
import { dragonTick, haulOut, haulTick, reachOf, rushStep } from './haul';
import { kegStarts, ramFx, ramStays, ramStep, shieldFx, shieldman } from './shieldman';
import { diveStep, jabFx, knife, knifeFx, knifeKey, knifeTick, knivesOut, pullOut } from './knives';
import { smokeOut, smokeTick } from './smoke';
import { acidStep, acidTick, rendLoose, rendStep } from './venomArts';
import { deepOut, fireStep, fireTick } from './hunterArts';
import { plantStep, roundStep } from './knifeSets';
import { arrowsStep, trapStep } from './traps';
import { barrageMove } from './barrage';
import { shellAgain } from './cannonGear';
import { danceSwaps } from './pistolGear';
import { overloadMove } from './overload';
import { bothWays, twinTick } from './twin';
import { armBusy, armFire, armPresses, isArm, suitEvade, suitMove, suitNow, suitReact, suitTick } from './exosuit';
import { musterReact, musterTick } from './muster';
import { colossusMove, colossusTick } from './colossus';
import { chamberMove, chamberReact, chamberRing, chamberTick, rainMove } from './chamber';
import { cycleReact, cycleTick, stormCall, stormMove } from './orbs';
import { comesBack, resonateReact } from './resonate';
import { stagMove } from './stag';
import { corridorLeft, corridorReact } from './corridor';
import { glassFrees } from './chronoGear';
import { shakeOff, walked } from './eyed';
import { stillMove, stillNow, stillTick } from './still';

/** `follow`: a move a set added after the skill's own (BACKLOG 131): not another use of the skill. */
export function startMove(e: Hero, d: MoveSpec | undefined, key: string, follow = false): void {
  if (!d) return; if (e === W.hero) lookBack(e); const way = e === W.hero && key !== 'roll' && key !== 'back' ? strikeWay(e) : 0; // (刺客: back at whom he has gone past, BACKLOG 282; skills too, 284)
  if (e === W.hero) d = bigMove(turnsMove(weaponMove(key, setMove(key, d))), rangeK(key)); // the sets' changes to the skill's own move (BACKLOG 131) // 剑圣 (BACKLOG 92): the weapon in hand changes the attack chain; 轮斩's turns (BACKLOG 96); skill range (BACKLOG 67)
  if (e === W.hero && key !== 'back' && !d.lob && inp.ax) e.face = way || (inp.ax > 0 ? 1 : -1); // 前滚翻 turns too: it rolls the way held
  const ft = (d as DrawMove).faceTo; if (e === W.hero && ft) e.face = ft; // 剑术院 5 件's cut back turns round (BACKLOG 137)
  // movement speed makes walking and running faster (docs/GROWTH.md), not the slide a move starts with: the speed carried
  // in from a walk is the plain one (as a jump's), so at +1000 % a skill does not slide past the enemy in front (BACKLOG 100)
  if (e === W.hero && e.z <= 0) { const k = walkK(heroSpeeds()); e.vx /= k; e.vy /= k; }
  e.state = 'move'; e.move = d; e.mkey = key; e.mt = 0; e.hitDone = new Set(); e.multiT = 0; e.slammed = false; e.waved = false; e.cast++; e.once.clear();
  if (e === W.hero && !follow) { recordUse(key); hooks.moveStarted(key); epicCast(key); tombCast(key, e.cast); gearMoveStart(e, key); } // 换剑's next move (BACKLOG 137) // 剑冢 3 件's stacks go into a sword skill (BACKLOG 136) // a cast that 收招s (BACKLOG 133)
  if (e === W.hero && !follow && isSkillKey(key)) { cloudStrikes(e); rodStrikes(e); orbStrikes(e, linesNow); } // 雷云 (BACKLOG 259), 避雷针 (BACKLOG 266), 共鸣宝珠 (BACKLOG 267)
  if (d.hop) e.vz = d.hop; if (d.ram && e === W.hero) kegStarts(e); // 黄铜 5 件 (BACKLOG 327)
}
export function endMove(e: Hero): void { if (e === W.hero) { twoShot(e); lookBack(e); } e.move = null; e.mkey = null; e.st = 0; if (e.z > 0) { e.state = 'jump'; e.airAtk = true; e.jvx = e.vx; e.jvy = 0; } else e.state = 'idle'; }
function startAtk(h: Hero): void { if (h.state === 'run' && !suitNow() && !strikesBack(h)) { /* 天降重装's cannons fire on the run (BACKLOG 217) */ dashStarted(); startMove(h, heroMoves().dash, 'dash'); } else { const k = nextKept(h), m = k && knifeKey(h, k) === k ? attackMove(h, k) : null; if (m) startMove(h, m, k!); else startMove(h, attackMove(h, 'atk1') ?? undefined, 'atk1'); } swish('swing'); }
/** The sound of an attack setting out; the 枪手's come from the gun, as it fires or lands (logic/gunner.ts). */
const swish = (n: 'swing' | 'heavy'): void => { if (traits().swish) sfx(n); };
function doJump(h: Hero): void { const H = W.D.hero; h.state = 'jump'; h.move = null; h.mkey = null; h.vz = H.jump; h.airAtk = false; h.jvx = inp.ax * (inp.run ? H.run : H.walk) * rideK(); h.jvy = inp.ay * H.depthWalk * rideK(); recordJump(); sfx('jump'); shakeOff(h); }
/** 后跳 and 前滚翻 (BACKLOG 75) share one cooldown, so alternating them is not endless invincibility. */
function evade(h: Hero, k: 'back' | 'roll'): void { inp.buf = null; shakeOff(h); h.backCd = heroMoves().back.cd ?? 0; boonEvade(h); startMove(h, suitEvade(heroMoves()[k]), k); if (mounted()) dismount(h); /* (off her back, BACKLOG 333) */ evadeLoad(); chamberRing(h); corridorLeft(h); nestLeft(h); chaseRoll(h, k); } // 星尾 (BACKLOG 152): a star where it set off
/** The key pressed again: 巡夜者 5 件's stomp (BACKLOG 131), 剑术院 5 件's cut back (BACKLOG 137) or 炮匠 2 件's second shell (BACKLOG 221), 逆转 undone (怀表 3 件, BACKLOG 268), else null. */
const again = (h: Hero, k: string): MoveSpec | null => followPress(h, k) ?? backPress(h, k) ?? shellAgain(h, k) ?? turnAgain(h, k);
/** Uses skill `k` if it can be; the 影子孩子 in the room may learn it (BACKLOG 163). */
function trySkill(h: Hero, k: SkillKey): boolean { const ok = useSkill(h, k); if (ok) kidSees(h, k); return ok; }
function useSkill(h: Hero, k: SkillKey): boolean {
  // 快枪 with nothing in the 弹巢 (BACKLOG 204): the press is kept until it is loaded, as 普攻's is
  if (waitsLoad(skillSpec(k)) && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k)) return false;
  // a skill not learned yet, or not on the skill bar (BACKLOG 83), does nothing at all (no 冷却中 note either)
  const sk = skillSpec(k); if (inp.buf === k || !isArm(k)) inp.buf = null; /* an arm's press leaves his own waiting */ if (!sk || !knows(k) || !inBar(k)) return false;
  if (sk.guard && guardKey() === 'none') return false; if (sk.guard && guardKey()) { const m = openMove(h); if (!m) { if (h.z <= 0) note(TXT.noteCooldown); return false; } startMove(h, m, 'nightOpen'); openPaid(h); sfx('openBox'); return true; } // 开匣 (BACKLOG 323)
  if (heatLocks(k)) { sfx('dry'); return false; } // 过热 (BACKLOG 207): the 重火器 are locked, a click on nothing
  if (!castable(k)) return false; // 降灵 with no circle on the ground (BACKLOG 91): nothing at all, no MP, no cooldown
  // 巡夜者 5 件 (BACKLOG 131): pressed again after the landing, a stomp: no mana, the cooldown stays the first one's
  const f = again(h, k); if (f) { offFor(h, k); if (!armFire(h, k, true)) { startMove(h, f, k, true); if (!f.shots && !f.turn && setFxOf(f)?.kind !== 'call') sfx('heavy'); } return true; }
  // 觉醒技 (BACKLOG 113): in its state the press is the 解放, once, whatever the cooldown; after that nothing at all
  const un = awakePress(k, (m) => { startMove(h, rainMove(k, m), k); stormCall(k, h.cast); burialCall(k, h.cast); tideCall(h, k); lastCall(h, k); dawnCall(h, k); doomCall(h, k); wallCall(h, k); sfx(skillSpec(k)?.unleash?.burial ? 'burial' /* the lamp blown out, then not a sound (BACKLOG 297) */ : skillSpec(k)?.unleash?.tide ? 'tide' /* 298 */ : skillSpec(k)?.unleash?.last ? 'lastDraw' /* 299 */ : skillSpec(k)?.unleash?.dawn ? 'dawnUp' /* 335 */ : skillSpec(k)?.unleash?.doom ? 'doomUp' /* 336 */ : skillSpec(k)?.unleash?.wall ? 'dragonUp' /* 337 */ : 'skill'); }); if (un !== null) return un;
  if ((h.cds[k] ?? 0) > 0 || armBusy(k)) { note(TXT.noteCooldown); return false; }
  const free = trialFree(k); // 训练场 (BACKLOG 49): trying a master's skill costs no MP and no HP, the cooldown is cut
  // 血星 (BACKLOG 114): in its state a mana cost is paid in HP (blood.ts mpCost, hpCost)
  const mp = mpCost(k); if (!free && h.mp < mp) { note(TXT.noteNoMp); return false; }
  const wish = sk.panel?.way ? swapWish() : null, to = wish ?? (sk.panel?.way ? wayShape() : null); if (to) { if (h.state === 'move') endMove(h); countUse(k); takeShape(h, to as ShapeId, wish ? h.face : faceBefore(h)); trainCast(k); skillCast(k); return true; } // 换形 with a way held (BACKLOG 324): at once
  offFor(h, k); const paid = free ? 0 : payHp(h, k), back = comesBack(k, sk.mp); if (!free && !sk.panel) h.mp -= mp; // (a panel's, when something is picked)
  countUse(k); // 你的影子 takes the ones used most (BACKLOG 165)
  // 换剑 (BACKLOG 92): the panel opens; the cooldown starts only when a weapon is picked (logic/swap.ts)
  if (sk.panel) { if (!danceSwaps(h)) { if (h.state === 'move') endMove(h); h.state = 'idle'; } /* 荒野 5 件: he dances on (BACKLOG 223) */ openSwap(h); trainCast(k); skillCast(k); return true; }
  // 格挡 (BACKLOG 112): held on the ground; the cooldown starts when it is let go (logic/guard.ts)
  if (sk.guard) { if (h.z > 0 && !shieldAloft(h)) return false; if (h.state === 'move') endMove(h); startGuard(h); trainCast(k); skillCast(k); return true; }
  crystalSpend(k, h.cast + 1); h.cds[k] = glassFrees(k) || reinsFree(k) /* 缰绳 3 件 (BACKLOG 340) */ || sk.imprint /* the jump's, once he is there (BACKLOG 287) */ ? 0 : skillCd(k, sk.cd); /* 倒悬沙漏 (BACKLOG 268) */ bodyReact(k); /* 人龙一体 (BACKLOG 337) */ trainCast(k); // the master tried says why they came (SPEC M3.6 5.)
  if (armFire(h, k)) { skillCast(k); sfx('skill'); return true; } // 天降重装 (BACKLOG 217): one of its arms does it, the hero's own hands stay free
  // 拔刀术 (BACKLOG 87): held, it charges first; logic/draw.ts lets it go as a move
  if (isCharge(k)) { gearChargeStart(); startCharge(h, k); epicCast(k, true); saintCast(h, k); chamberReact(h, k); sfx('skill'); return true; }
  if (sk.plant) { if (h.state === 'move') endMove(h); startGuard(h, false, true); startPlant(h); epicCast(k, true); return true; } // 龙盾格挡 (BACKLOG 334): the shield in the floor
  if (sk.pray && altarSpec()) { startMove(h, { ...sk, held: undefined } as MoveSpec, k); saintCast(h, k); skillCast(k); altarPray(); altarReact(k); return true; } // 祈祷 in 行走圣坛 (BACKLOG 335): pressed, and he has them all
  if (isHeld(k)) { altarReact(k); startHeld(h, k); epicCast(k, true); return true; } // 审判之锤, 复苏 (BACKLOG 318)
  startMove(h, imprintJump(h, sk) ?? artMove(h, k, sk) /* 340 */ ?? fanMove(sk, undefined, !!finishOf(k)), k); saintCast(h, k); skillCast(k); suitReact(h, k); musterReact(h, k); chamberReact(h, k); cycleReact(h, k); phaseCast(h, k); resonateReact(h, k); corridorReact(h, k); twinReact(k); nestReact(k); chaseReact(k); altarReact(k); sentenceReact(k); if (!sk.kill && !sk.fells /* 处刑: not a sound till it is down (BACKLOG 331) */) sfx(sk.burst?.night ? 'avatar' : 'skill'); /* 影杀: not a sound before it (docs/ART.md, BACKLOG 294) */
  if (sk.awaken) { awakeOpen(k); starStore(paid); nestOpen(h); /* 298 */ chaseOpen(h); /* 299 */ altarOpen(h); /* 335 */ sentenceOpen(); /* 336 */ bodyOpen(h); /* 337 */ h.mp = Math.min(h.maxMp, h.mp + back); /* 共鸣核心 (BACKLOG 263) */ } // the state starts with the open move (BACKLOG 113); 血星's price goes into the star (BACKLOG 114)
  return true;
}
/** With wings, off the floor (BACKLOG 332): a cut, one more jump, one of the two 龙技 or the shield; anything else waits. */
function airAct(h: Hero, held = false): boolean {
  const b = inp.buf, fresh = !!b && game.atime - inp.bufT < BUF_T, cut = (fresh && b === 'atk') || (!fresh && held && inp.held.atk) ? nextCut() : null;
  if (cut) { inp.buf = null; h.airAtk = true; startMove(h, cut, 'air'); cutMade(); return true; }
  if (fresh && b === 'jump' && jumpAgain(h)) { inp.buf = null; doJump(h); return true; }
  return fresh && isSkillKey(b!) && flies(b) && trySkill(h, b);
}
/** Acts on a fresh buffered press while free (idle, walking or running). */
function heroAct(h: Hero): boolean {
  if (h.z > 0 && winged()) return airAct(h); // (the shield held up in the air, BACKLOG 332)
  const b = inp.buf; if (!b || game.atime - inp.bufT > BUF_T) { if (b && traits().stale) inp.buf = null; return false; } // a press gone stale lets go: kept (快枪 waiting for a 装弹 a roll had done), it held 普攻 back for good (BACKLOG 213)
  if (b === 'atk') { if (magEmpty()) return false; inp.buf = null; startAtk(h); return true; } // 枪手 (BACKLOG 202): once the 弹巢 is full again
  if (b === 'jump') { inp.buf = null; doJump(h); return true; }
  if (b === 'back' || b === 'roll') { if (h.backCd > 0) return false; evade(h, b); return true; }
  if (isSkillKey(b)) return trySkill(h, b);
  inp.buf = null; return false;
}
/** Skill `k` can start off the floor: 滞空射击 (BACKLOG 204), 闪现 (BACKLOG 247). */
const inAir = (k: string): boolean => !!skillSpec(k)?.hover || !!skillSpec(k)?.blink;
/** Inside a move's cancel window: skills, back-step and jump cancel; attack continues the chain. */
function heroCancel(h: Hero): void {
  const b = inp.buf, fresh = !!b && game.atime - inp.bufT < BUF_T, k = h.mkey; if (h.z > 0 && winged()) { if (b !== k) airAct(h, k === 'atk3' || k === 'air'); return; }
  if (fresh && isSkillKey(b!) && h.z > 0 && traits().grounded && !inAir(b)) return; // 枪手 (BACKLOG 204), 魔法师 (247): off the floor (跃射, 滞空射击; 闪现) only 滞空射击 or 闪现 starts, the rest waits for the ground
  if (fresh && isSkillKey(b!) && b !== k && k !== 'back' && k !== 'roll') { if (trySkill(h, b as SkillKey)) return; }
  if (fresh && b === k && isSkillKey(b!)) { const f = again(h, b); if (f) { inp.buf = null; startMove(h, f, b, true); if (!f.shots && !f.turn && setFxOf(f)?.kind !== 'call') sfx('heavy'); return; } } // the next stomp (BACKLOG 131)
  if (fresh && (b === 'back' || b === 'roll') && (!['back', 'roll', 'meteor', 'spin'].includes(k!) || setFxOf(h.move)) && h.z <= 0 && h.backCd <= 0) { evade(h, b); return; }
  if (fresh && b === 'jump' && h.z <= 0 && ['atk1', 'atk2', 'atk3', 'rise', 'arc', 'kick', 'bash', 'maul', 'swath', 'lightHammer', 'revive', 'pray', 'aegis', 'sanctum', 'lightRush', 'sunder', 'chains', 'burnSin', 'dread', 'verdict', 'avatar', 'nightOpen', 'dragonBreath', 'dragonRush', 'dragonMight', 'scatter', 'grenade', 'fanfire', 'bigShot', 'gatling', 'mortar', 'starCannon', 'windup', 'turret', 'bees', 'ironGuard', 'overload', 'vent', 'rally', 'reload', 'gunDance', 'twinRun', 'deadeye', 'gust', 'blink', 'starcall', 'ray', 'gravity', 'slit', 'fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'salamander', 'iceWolf', 'trade', 'thunderbird', 'stoneGolem', 'chord', 'halt', 'portal', 'turnBack', 'drift', 'sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint', 'linkChain', 'decoy', 'shadowKill', 'detonate', 'acid', 'numbDart', 'rend', 'brand', 'fang', 'sand', 'beartrap', 'arrowRain', 'blastTrap', 'campfire', 'fullDraw'].includes(k!)) { inp.buf = null; doJump(h); return; }
  if (!fresh && isSkillKey(k!) && inp.held.guard && shieldman()) { const was = inp.buf; if (was === 'guard') inp.buf = null; if (guardAgain(h)) return; inp.buf = was; } // 骑士 (BACKLOG 318): pressed too early and kept down, the shield is up as soon as his hands are free
  if (!fresh && inp.held.pray && k !== 'pray' && prayNext(h.move)) { const was = inp.buf; if (knows('pray') && inBar('pray') && (h.cds.pray ?? 0) <= 0 && h.mp >= mpCost('pray') && trySkill(h, 'pray')) return; inp.buf = was; } // 祈祷 pressed in the middle of 圣光护盾, 圣域 or 光之冲锋 and kept down: on his knees as soon as his hands are free (BACKLOG 330)
  // 连冲 (BACKLOG 153): attack pressed again in a 冲刺斩's window, another dash
  if (k === 'dash') { const c = chainPress(h, fresh && b === 'atk'); if (c) { inp.buf = null; startMove(h, c, 'dash', true); chainStarted(h); swish('swing'); return; } }
  const want = (fresh && b === 'atk') || (!fresh && inp.held.atk);
  if (want && h.z <= 0) {
    const nx = knifeKey(h, k === 'atk1' ? 'atk2' : k === 'atk2' ? 'atk3' : null), m = nx && attackMove(h, nx); // (none: the 枪手's 弹巢 is empty)
    if (nx && m) { inp.buf = null; startMove(h, m, nx); swish(nx === 'atk2' ? 'swing' : 'heavy'); }
  }
}
/**
 * One frame of a move. The move's own clock runs at the hero's speed (BACKLOG 67, logic/pace.ts): a fast clock is split
 * into steps of at most one frame of move time, so every hit, multi-hit tick, window and effect still comes, in order.
 * The lunge covers the same ground at any speed; friction applies once per frame (from the move this frame began with).
 */
function runMove(e: Hero, dt: number): void {
  const d = e.move; if (!d) { endMove(e); return; }
  if (e.mkey === 'fang' && d.lunge && e.mt < d.lunge[1] && buttStays(e, d)) e.vx = 0; // 蛇吻 (BACKLOG 285): it stops in front of whom it reaches
  const lu = chainStays(e.mkey) || buttStays(e, d) || ramStays(e) ? undefined : d.lunge, sp = heroSpeeds(e.mkey), n = Math.max(1, Math.ceil(topRate(e.mkey, d, sp) - 1e-9));
  if (n === 1) {
    // the unsplit frame: exactly the prototype's order (move clock, lunge speed or friction, then physics moves the hero)
    e.mt += dt * clockRate(e.mkey, d, e.mt, sp);
    if (lu && e.mt >= lu[0] && e.mt <= lu[1]) e.vx = e.face * lu[2]; else if (e.z <= 0 || d.aloft) e.vx *= 0.75;
    walkIn(e, d); // before the hits, as in the prototype: a 旋刃 turned this frame strikes the new way
    moveStep(e, d, dt * clockRate(e.mkey, d, e.mt, sp));
  } else {
    // split: the floor movement runs on the move's clock too (lunge, then the glide slowing ×0.75 per frame of move time),
    // so the move covers the same ground, only sooner; and a cut or hit later in this frame sees where the hero is by then.
    // In the air without a lunge, the drift stays real time. A move that walks (旋刃) walks by the input, below.
    const own = !d.move && !walking(d); let v = e.vx;
    walkIn(e, d); // the input is the same all frame: turn and walk before the hits
    for (let i = 0; i < n && e.state === 'move' && e.move === d; i++) {
      const step = dt / n, mdt = step * clockRate(e.mkey, d, e.mt, sp);
      e.mt += mdt;
      const lunge = !!lu && !ramStays(e) && e.mt >= lu[0] && e.mt <= lu[1]; if (d.ram && ramStays(e)) v = 0; // (冲锋 stopped in the middle of the frame, BACKLOG 315)
      if (lunge) v = e.face * lu![2]; else if (e.z <= 0 || d.aloft) v *= Math.pow(0.75, mdt / STEP);
      if (own) e.x = roomX(e.x + v * (lunge || e.z <= 0 ? mdt : step));
      moveStep(e, d, mdt); if (stopsDead()) v = 0; // (龙突 turning, or back: BACKLOG 340)
    }
    if (own) { e.vx = v; e.xDone = true; }
  }
}
/** A move that walks (旋刃, 流光连斩: data `move`, logic/wheel.ts walkVx) goes and turns the way held (unless `lockFace`); any other bleeds off its depth speed. */
function walkIn(e: Hero, d: MoveSpec): void {
  if (d.runs) { if (inp.ax) e.face = inp.ax > 0 ? 1 : -1; e.vx = e.face * d.move!; e.vy = inp.ay * d.move! * 0.7; walked(e, inp.ax ? e.vx : 0, e.vy); } // 双枪连射 (BACKLOG 216)
  else if (d.move) { const self = d.backSpeed === 0 && (!inp.ax || inp.ax === heldPast()); e.vx = walkVx(e, d, self ? e.face : inp.ax); /* 乱刺 (BACKLOG 284) presses on by itself, held back it stands */ e.vy = d.hover ? 0 : inp.ay * d.move * 0.7; walked(e, self ? 0 : e.vx, e.vy); if (inp.ax && !d.lockFace) e.face = inp.ax > 0 ? 1 : -1; }
  else if (d.moveY) e.vy = inSpan([d.multi!.from, d.multi!.to], e.mt) ? inp.ay * d.moveY : 0, walked(e, 0, e.vy); // 扫光 (BACKLOG 249)
  else if (walking(d)) { const k = walkK(heroSpeeds()) * (d as WeaponMove).walk! / W.D.hero.walk; e.vx = inp.ax * W.D.hero.walk * k; e.vy = inp.ay * W.D.hero.depthWalk * k; walked(e, e.vx, e.vy); if (inp.ax && (e.mkey === 'reload' || mage())) e.face = inp.ax > 0 ? 1 : -1; } // 双刀 walks as it swings, the way it faces (BACKLOG 92)
  else e.vy *= 0.7;
}
/** 双刀's attack chain (data `moveAtk`) with a direction held: the hero walks instead of gliding on the lunge. */
const walking = (d: MoveSpec): boolean => !!(d as WeaponMove).walk && !!(inp.ax || inp.ay);
/** A drill's blows are one number on each (`one`, BACKLOG 325). */
const oneNum = <T>(e: Hero, d: MoveSpec, f: () => T): T => (d.one ? mergedFrom(`${e.mkey} ${e.cast}`, f) : f());
/** One step of the move clock (`mdt` s of move time, already sped up): windows, hits, multi-hit ticks, effects, cancels, the end. */
function moveStep(e: Hero, d: MoveSpec, mdt: number): void {
  const t = e.mt; if (d.ram) { ramStep(e); ramFx(e, t); if (e.move !== d) return; } // 冲锋 (BACKLOG 315)
  if (inSpan(d.inv, t)) { e.inv = Math.max(e.inv, 0.03); slipTick(e); }
  if (hoardHolds(e, d, t, mdt)) { const b = inp.buf; if ((b === 'back' || b === 'roll') && game.atime - inp.bufT < BUF_T && e.backCd <= 0) evade(e, b); return; } // 巡夜者 5 件 (BACKLOG 256): the star held; 后跳 and 前滚翻 let it go to nothing
  if (rendLoose(e, d) && (inp.buf === 'back' || inp.buf === 'roll') && game.atime - inp.bufT < BUF_T && e.backCd <= 0) { evade(e, inp.buf); return; } // 撕裂 (BACKLOG 308)
  if (stagMove(e, t, mdt)) { if (e.backCd <= 0) evade(e, 'back'); else { inp.buf = null; endMove(e); } return; } // 星灵 (BACKLOG 264): 后跳, off it
  boltsOut(e, d, t); plungeStep(e, d); blinkStep(e, d, t); arcaneMove(e, d, t); elementMove(e, d, t); weatherMove(e, d, t); spiritMove(e, d, t); tradeMove(e, d, t); chordMove(e, d, t); haltMove(e, d, t); portalMove(e, d, t); turnMove(e, d, t); driftMove(e, d, t); // 魔法师 (BACKLOG 247, 249, 250, 261)
  knivesOut(e, d, t); diveStep(e, d, t); smokeOut(e, d, t); slipStep(e, d, t); hookStep(e, d, t); imprintStep(e, d, t); decoyStep(e, d, t); decoyFollows(e, d, t); killStep(e, d, t); /* 294 */ snapStep(e, d, t); acidStep(e, d, t); rendStep(e, d, t); /* 295 */ fireStep(e, d, t); /* 296 */ trapStep(e, d, t); arrowsStep(e, d, t); starsStep(e, d, t); /* 302 */ roundStep(e, d, t); if (knife() && e.move !== d) return; // 刺客 (BACKLOG 282, 284, 285)
  gunShots(e, d, t); reloadStep(e, d); lobStep(e, d, t); machineMove(e, d, t); ventMove(e, d, t); rallyMove(e, d, t); windNear(e); holdStep(e, d, t, mdt); barrageMove(e, d, t); overloadMove(e, d, t); // 枪手 (BACKLOG 202, 204, 205, 207, 208, 214, 215)
  if (d.hang && t >= d.hang[0] && t <= d.hang[1]) e.vz = Math.max(e.vz, -d.hang[2]);
  rushStep(e, d); // 龙突 (BACKLOG 319)
  wheelStep(e, t); // 轮斩 (BACKLOG 96): a turn that begins stacks 连斩心得 before its hit
  if (d.hits && !d.dive) for (let i = 0; i < d.hits.length; i++) { const h = reachOf(e, d, gifted(d.hits[i])); if (!e.hitDone.has(i) && t >= h.t) { e.hitDone.add(i); if (isGunner()) gunFx(e, e.mkey, h); if (mage()) mageFx(e, e.mkey, h); if (knife()) knifeFx(e, e.mkey, h); if (shieldman()) shieldFx(e, e.mkey, h); /* the 剑士's light is his pose's (render/swordTrail.ts, BACKLOG 238) */ bloodSlash(e, e.mkey, h); if (wingHit(e, oneNum(e, d, () => meleeHits(e, h, false, d.haul ? e.once : undefined))) && e.mkey === 'atk3' && e === W.hero && (!d.one || h.heavy)) boonHeavy(e); if (d.haul) haulOut(e, d, e.once); if (shieldman()) { sentenceBlow(e, h); /* 宣判 (BACKLOG 336) */ cleftOpens(e, h); /* 铁律 5 件 (BACKLOG 339) */ } if (h.gift) giftGone(e); if (h.pull) pullOut(e); if (h.drive) deepOut(e); /* BACKLOG 296 */ if (knife() && e === W.hero) thunderBox(e.mkey, e, h.box); if (knife()) twinBlow(e, h); /* 影缚 (BACKLOG 297) */ /* 旱雷 (BACKLOG 292): after the blow, so its mark is for the next */ echoBox(e, e.mkey, h, false); pastHit(e, h); if (e.mkey === 'starCannon') heatFire(e, e.mkey); /* after it struck: the one that fills the heat still has its bonus (BACKLOG 214) */ } } // 追光 (BACKLOG 152): a 重劈 landing
  if (d.chain && e.hitDone.has(0) && !e.hitDone.has(-1)) { e.hitDone.add(-1); chainStep(e); } // 缚链 (BACKLOG 294)
  plantStep(e, d, t); // 巡夜者 5 件 on a 刺客 (BACKLOG 291)
  hoverStep(e, d, t, false); // 滞空射击 (BACKLOG 204): the height first, then what it strikes from there
  sweepStep(e, d, t); // 灰烬 5 件 (BACKLOG 256)
  if (d.multi && !(d as MageMove).sweep && t >= d.multi.from && t <= d.multi.to) { e.multiT -= mdt; if (e.multiT <= 0) { e.multiT = knife() ? e.multiT + d.multi.every : d.multi.every || 0.1; /* (乱刺: ten at any attack speed, BACKLOG 284) */ if (mage()) rayDoors(e, d); if (d.hover) hoverStep(e, d, t, true); else if (shieldman()) dragonTick(e, d); /* BACKLOG 319 */ else if (flameTick(e, d) || twinTick(e, d)) { /* 火焰喷射器 (BACKLOG 205); 枪舞, 双枪连射 (BACKLOG 216) */ } else if (mage()) rayTick(e, d); /* 扫光 (BACKLOG 249) */ else if (knife()) jabFx(e); /* 乱刺 (BACKLOG 284) */ else if (!d.multi.once) multiFx(e, 30 * bigOf(e)); const n0 = e.once.size; if (d.multi.back) bothWays(e, d.multi); else oneNum(e, d, () => meleeHits(e, d.multi!, true, d.multi!.once ? e.once : undefined)); if (knife()) twinBlow(e, d.multi); healHits(e, e.mkey!, e.once.size - n0); echoBox(e, e.mkey, d.multi, true, !!d.multi.once); pastHit(e, d.multi); if (random() < 0.5 && d.multi.status !== 'burn' && (!d.multi.gun || d.hover) && !mage() && !knife()) sfx('swing'); } }
  setMoveStep(e, t); runeMove(e, t); drawMove(e, t); drainMove(e, t); frenzyMove(e, t); possessMove(e, t); linkMove(e, t); knightMove(e, t); starMove(e, t); lordMove(e, t); fieldMove(e, t); suitMove(e); colossusMove(e); chamberMove(e); stormMove(e); stillMove(e, t); // 统领降临's 全军冲锋 (BACKLOG 115); 灵阵师 (BACKLOG 47): circles, 镇魂斩; 降灵 (BACKLOG 91); 拔刀术's cut (BACKLOG 87); 鲜血链接 (BACKLOG 94)
  if (d.wave && !e.waved && t >= d.wave.t) { e.waved = true; fireWave(e, e.mkey ?? '', d.wave); const fw = fanWaves(e.mkey ?? '', d.wave); if (fw) for (const o of fw) echoWave(e, e.mkey, o.w, undefined, o); else echoWave(e, e.mkey, d.wave); } // 黄铜 5 件: his fan too (BACKLOG 132) // 剑气斩 as the weapon makes it, 光剑's 百分比掉血 (BACKLOG 93)
  maulStep(e, d, t); burstStep(e, d, t); petStep(e, d, t); burrowStep(e, d, t); wingStep(e, d, t); mountStep(e, t, mdt); mightStep(e, d, t, mdt); bodyStep(e, d, t); /* 337 */ wardStep(e, d, t); groundStep(e, d, t); sinStep(e, d, t); // 骑士 (BACKLOG 318, 323, 324, 325, 330–332)
  if (d.slam && !e.slammed && t > 0.12 && e.z <= 0) { e.slammed = true; doSlam(e, d.slam); guillotineLand(e, e.mkey); slamLanded(e.mkey); echoSlam(e, e.mkey, d.slam); } // 统领降临's 亡灵版本 (BACKLOG 115) after each hit, wave and slam
  if (e === W.hero) tombStep(e, d, t); // 剑冢 2 件's ghost slash after the last hit (BACKLOG 136)
  if (shieldman()) { rushBackStep(e, d, t); if (e.move !== d) return; } // 红鳞 5 件 (BACKLOG 340)
  if (t >= d.cancel) heroCancel(e); else if (e === W.hero && bodyFree(e, d, t) && (e.z <= 0 || wayShape())) trySkill(e, 'shape'); // 人龙一体 (BACKLOG 337): a 龙技 once out is left for another shape
  if (e.state === 'move' && e.move === d && t >= d.dur && !goesOn(e, d)) { const k = e.mkey!, f = afterMove(e); endMove(e); if (f) startMove(e, f, k, true); } // 灰烬 5 件's finisher (BACKLOG 131)
}
/** Walking and running speed at movement speed `sp.ms` (BACKLOG 67); jumping stays as it is. */
const walkK = (sp: Speeds): number => (1 + sp.ms) * rideK();

export function updateHero(h: Hero, dt: number): void {
  h.anim += dt; if (h.flash > 0) h.flash -= dt; if (h.inv > 0) h.inv -= dt; if (h.backCd > 0) h.backCd -= dt;
  const cds = h.cds as Record<string, number>, cdt = dt * cdRate() * (driftOn()?.cd ?? 1) * (stillNow()?.cd ?? 1); // 碎星 (BACKLOG 153), 时差 (BACKLOG 261), 终焉时刻 (BACKLOG 265): the cooldowns run fast for a while
  for (const k in cds) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - cdt);
  backStep(h); // 绕到背后 (BACKLOG 281b); again after the step (logic/flow.ts)
  h.st += dt; bloodTick(h, dt); saintTick(h, dt); drawTick(h, dt); heldTick(h, dt); holyTick(h, dt); paladinGearTick(h); /* 338 */ judgeGearTick(h); /* 339 */ dragonGearTick(h, dt); /* 340 */ wardTick(h, dt); sanctumTick(dt); sinsTick(h, dt); shapesTick(h, dt); wingsTick(h, dt); mountTick(h, dt); haulTick(dt); drainTick(h, dt); frenzyTick(h, dt); possessTick(h, dt); linkTick(dt); knightTick(h, dt); machineTick(h, dt); spiritTick(h, dt); bondTick(h, dt); portalTick(h, dt); turnTick(h); driftTick(h, dt); pastTick(h); stillTick(h, dt); ledgerTick(h, dt); reactTick(h, dt); elementGearTick(dt); cycleTick(h, dt); cloudTick(h, dt); musterTick(h); colossusTick(h, dt); chamberTick(h, dt); heatTick(h, dt); suitTick(h, dt); ammoTick(dt); knifeTick(dt); venomTick(h, dt); acidTick(h, dt); nestTick(h, dt); venomGearTick(h, dt); /* 301 */ hunterGearTick(h, dt); /* 302 */ huntTick(h, dt); chaseTick(h, dt); /* 299 */ altarTick(h, dt); /* 335 */ sentenceTick(h); /* 336 */ bodyTick(h); /* 337 */ fireTick(h, dt); shadeTick(h, dt); fangTick(h); /* 300 */ decoyTick(h, dt); chainTick(h, dt); twinStep(h, dt); smokeTick(h, dt); trackStill(h, dt); requiemTick(dt); tombTick(dt); guardTick(h);
  if (h.dead) { if (h.z <= 0) h.vx *= 0.85; h.vy = 0; return; }
  h.mp = Math.min(mpCap(h), h.mp + heroStats().mpRegen * dt);
  const H = W.D.hero;
  // the star core is flying in (BACKLOG 24): no input; a jump still comes down
  if (heroLocked()) { h.vx = 0; h.vy = 0; h.jvx = 0; h.jvy = 0; if (h.state !== 'jump' && h.state !== 'air') h.state = 'idle'; return; }
  // the 换剑 panel (BACKLOG 92): the hero stands; any press is dropped, pressing 换剑 again shuts it; hit or knocked down, it shuts
  if (danceSwaps(h)) { // 荒野 5 件 (BACKLOG 223): 换弹 in the middle of 枪舞, which goes on under the panel
    const b = inp.buf, on = swapOpen(); if (on) inp.buf = null; if (b && isSkillKey(b) && skillSpec(b)?.panel && game.atime - inp.bufT < BUF_T) { if (on) panelAgain(); else trySkill(h, b); }
  } else if (swapOpen()) {
    if (h.state === 'move' && h.mkey === 'gunDance' && h.mt >= h.move!.cancel) endMove(h); // the 枪舞 it was opened in has thrown them off: he stands and picks
    if (h.state !== 'idle' && h.state !== 'walk' && h.state !== 'run') closeSwap();
    else { h.vx = 0; h.vy = 0; h.state = 'idle'; const b = inp.buf; inp.buf = null; if (b && isSkillKey(b) && skillSpec(b)?.panel) panelAgain(); return; }
  }
  // 时停 pressed again while a book is open (BACKLOG 254): settled there and then, whatever he is at unless struck
  if (booked() && !STRUCK.includes(h.state) && inp.buf && isSkillKey(inp.buf) && skillSpec(inp.buf)?.halt && game.atime - inp.bufT < BUF_T) { if (calls(inp.bufT)) callIn(h); inp.buf = null; }
  for (const k of armPresses(h)) trySkill(h, k); // 天降重装's arms, whatever the hero is at (BACKLOG 217)
  switch (h.state) {
    case 'idle': case 'walk': case 'run': {
      const k = walkK(heroSpeeds()), sp = (inp.run ? H.run : H.walk) * k;
      h.vx = inp.ax * sp; h.vy = inp.ay * H.depthWalk * k; walked(h, h.vx, h.vy);
      if (inp.ax) h.face = inp.ax > 0 ? 1 : -1;
      h.state = (inp.ax || inp.ay) ? (inp.run && inp.ax ? 'run' : 'walk') : 'idle';
      if (h.state === 'run' && random() < 0.15) dust(h.x - h.face * 6, h.y, 1);
      if (heroAct(h) || guardAgain(h)) break;
      if (magEmpty()) startReload(h); else if (inp.held.atk && !inp.buf) startAtk(h);
      break;
    }
    case 'jump': {
      if (inp.ax) { h.jvx = clamp(h.jvx + inp.ax * 300 * dt, -H.run * rideK(), H.run * rideK()); h.face = inp.ax > 0 ? 1 : -1; }
      h.vx = h.jvx; h.vy = h.jvy * 0.8;
      if (winged()) { airAct(h); break; }
      const b = inp.buf; if (b === 'atk' && !h.airAtk && !mounted() /* (her stamp comes as they land, BACKLOG 333) */ && game.atime - inp.bufT < BUF_T) { inp.buf = null; h.airAtk = true; startMove(h, heroMoves().air, 'air'); swish('swing'); }
      else if (b && isSkillKey(b) && inAir(b) && game.atime - inp.bufT < BUF_T) trySkill(h, b);
      break;
    }
    case 'move': runMove(h, dt); break;
    case 'guard': { // 格挡 held (BACKLOG 112); a 后跳, 前滚翻, 普攻 or skill pressed starts at once and ends it (SPEC M5 1a)
      if (planted() && shoveStep(h, dt)) { guardTick(h); break; } // 龙盾格挡 (BACKLOG 334)
      const b = inp.buf, fresh = !!b && game.atime - inp.bufT <= BUF_T;
      if (fresh && !(planted() && b === 'dragonMight') /* (pressed before it stands: kept till it does) */ && guardBreaks(h, b, isSkillKey(b!)) && heroAct(h) && h.state !== 'guard') { guardTick(h); break; }
      guardStep(h, dt); break;
    }
    case 'charge': { if (heldNow()) { if (shieldWaits() && guardAgain(h)) { breakHeld(h, false); break; } /* pressed while it was cooling and kept down (BACKLOG 321) */ if (heldOut(h)) { breakHeld(h, false); h.state = 'idle'; heroAct(h); break; } const q = heldStep(h, dt); if (q) { const f = h.face; startMove(h, q.move, q.k); if (skillSpec(q.k)?.spout) h.face = f; /* (letting go of 盾焰喷射 does not turn him, BACKLOG 324) */ if (h.move) heldMove(h, h.move); /* there and then: a blow in this very frame takes nothing from it */ } break; } /* BACKLOG 318 */ if (chargeBreaks(h)) { h.state = 'idle'; heroAct(h); break; } const r = chargeStep(h, dt); if (r) { startMove(h, r.move, r.k); chaseReact(r.k); /* 围猎 (BACKLOG 299) */ } break; } // 拔刀术 held (BACKLOG 87)
    case 'hurt': h.vx *= 0.86; h.vy = 0; h.stun -= dt; if (h.stun <= 0) { h.state = 'idle'; h.juggle = 0; } break;
    case 'air': break;
    case 'down': h.vx *= 0.8; h.vy = 0; if (h.st > 0.6) { h.state = 'getup'; h.st = 0; h.inv = H.getupInv; } break;
    case 'getup': h.vx = 0; if (h.st > 0.3) { h.state = 'idle'; h.st = 0; h.juggle = 0; } break;
    default: h.state = 'idle';
  }
}
