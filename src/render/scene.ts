// Draws one frame: backdrop, shadows, depth-sorted actors / items / projectiles, particles, then the HUD on top.
import { isBullet } from '../logic/projectiles';
import { drawChip } from './pistolGear';
import { drawBlinkGhost, drawBolt, drawGraze } from './mage';
import { drawShadeSkills, drawSlip } from './shade'; import { drawRavenGear } from './ravenGear'; import { drawBogs, drawVenomGear } from './venomGear'; import { drawHunterGear, drawSmall } from './hunterGear';
import { drawImprint, drawLeap } from './imprint'; import { gloom, drawBurialDark, drawBurialHero, drawTwin, drawTwinBand, drawTwinFx, twinRow } from './twinShade'; import { drawNest, drawNestFloor } from './nest'; import { decoyRow, drawDecoy, drawDecoyOver, drawKillMarks, drawKills, drawLinks } from './shadeArts'; import { drawCoat, drawSnap } from './venomFx'; import { drawAcid, drawVenomArts } from './venomArts'; import { drawPinned, drawPrey } from './huntFx'; import { ravenShadow } from './ravenOutfit'; import { lookBranch } from '../logic/branch';
import { drawKnife, drawPuzzled, drawSmoke, drawStuck } from './knives';
import { jolt } from './twitch'; import { drawHitSparks } from './hitSparks';
import { knife } from '../logic/knives'; import { drawFires, drawHunterArts } from './hunterArts'; import { drawArrowSpots, drawTraps, drawTrapSkills, reels } from './traps'; import { blinded } from '../logic/back';
import { hiddenIn } from '../logic/smoke';
import { stares } from '../logic/back';
import { drawnIn } from '../logic/arcane';
import { pastCore } from '../logic/past';
import { drawArcaneBursts, drawPit, drawRay, drawSlit, drawStarFall, drawStarMark } from './arcane';
import { drawBall as drawFireball, drawDart, drawScorch } from './element';
import { drawCloud, drawFireRain, drawRainFloor, drawWallRows } from './weather';
import { drawBonds } from './bondFx';
import { drawPastDials, drawPasts, drawStillDust, drawWake, pale, stilled } from './pastFx';
import { drawReactFloor, drawReacts, FIERY, inBlaze } from './reactFx';
import { spotOver, struckWhite } from './bossFigure';
import { washed, whiteOf, WHITE } from './whiteHit';
import { drawGearFloor, drawGearFx } from './elementGear';
import { drawDragTracks } from './summonGear';
import { drawUndoPrints } from './chronoGear';
import { drawPrints, drawSpirit, drawSpiritFloor, spiritRows, spiritSize } from './spirits';
import { drawBeam, drawBullet, drawGrenade, drawGunFx, drawMortar, drawMortarSpot } from './gunner';
import { drawEmbers } from './boonGun';
import { drawFlame, drawKeyLight, drawMachine, drawBeats, drawMachineKeys, drawMites, drawRallyMark, machineRows, sizeOf } from './machines';
import { baseLeft, cam as camNudge } from '../logic/camera';
import { LAMP_ORANGE, TIER_COL, VW, VH, noData } from '../logic/consts';
import { drawWarnings } from './warnings'; import { drawEyed } from './eyed';
import { drawFog } from './hawk';
import { drawKeg, drawMalletLeft } from './buck';
import { drawBars, drawCage } from './harold';
import { drawLampPool, drawWellDark, drawWellGear, drawWellLines } from './well';
import { drawDigFog, drawDigRise } from './digFx';
import { drawWellBG } from './wellBG';
import { drawBlooms } from './boonKnife'; import { drawBoonCard, drawBoonFx, drawDashTrail } from './boons';
import { lastRoom } from '../logic/rooms';
import { drawCaptiveCarts, drawCartProj } from './foreman';
import { drawBall, drawShells } from './baul';
import { drawTable } from './table';
import { drawFallingHands } from './cyrus';
import { drawCrypt } from './crypt';
import { dbg, game, W } from '../logic/state';
import { perClass } from '../logic/heroClass';
import { clamp, fxRnd } from '../logic/util';
import type { Actor, Item, Mon, Part, Proj } from '../logic/types';
import { buf, faultNow, frame, g, px, ell, setTint } from './gfx';
import { cv, cx, followView, view } from './screen';
import { drawDoor, vign } from './background';
import { drawPlace } from './places';
import { drawHero } from './heroSprite';
import { drawTrail } from './swordTrail';
import { drawGearTags, drawRead } from './gearHud';
import { drawDropPillar, drawEpicRings, drawEpicEdges } from './dropShow';
import { drawGuardSlow } from './guard';
import { drawDizzy, drawFlung } from './gift'; import { drawGust, drawOrbit, drawPlant, drawSlabs, drawWhirl } from './might'; import { drawHammers, drawHeldFloor } from './held'; import { drawRays } from './holy'; import { drawHolyFloor, drawHolyLight } from './holyGround'; import { drawPaladinFloor, drawPaladinGear } from './paladinGear'; import { drawJudgeFloor, drawJudgeGear } from './judgeGear'; import { drawDragonFloor, drawDragonGear } from './dragonGear'; import { drawAltarFloor, drawDawn, drawDawnHero } from './altar'; import { drawDoom, drawPassing, drawSinNet, drawSinCut } from './sentence'; import { drawWisps } from './sins'; import { drawBodyIn, drawGoings, warmScales } from './oneBody'; import { drawBigDragon, drawWallFoot } from './bigDragon'; import { drawSinFloor, drawSinLight } from './sinArts'; import { drawPet, drawSpout } from './pet'; import { drawFurrow, drawHoops } from './dragonDrill'; import { drawWingFire, drawWingLight } from './wings'; import { drawLeft, rideOn } from './mount'; import { drawMountFloor, drawMountLight } from './mountLight'; import { under } from '../logic/burrow'; import { drawChains, drawDragon, drawLocks } from './drill';
import { drawBloodTrail, drawCrack, drawDrain, drawLink, drawRageVignette, drawRoar } from './blood';
import { drawCircles, drawPillar, drawTake } from './rune';
import { drawKnight } from './knight';
import { drawRequiem, drawTombSlashes } from './runeGear';
import { drawGash, drawSaintWave, drawStreak } from './saint';
import { DRAW_MON } from './monsterSprites';
import { drawEliteShield, drawRock } from './clockGolem';
import { drawBanner, drawBossArrow, drawHUD, drawNums, hudInfo } from './hud';
import { drawSwapDim, drawSwapPanel } from './swapPanel';
import { drawDebug, drawFrameData } from './debug';
import { drawOutline } from './outline';
import { drawBehind, inFront } from './behind';
import { beginView, crowd, forgetHead, keepBoss, keepHead, noteHead, onHead, overBoss, overHead, showBoss, showHead, showLines } from './clearView';
import { flush, rect } from './batch';
import { drawBack, drawDoors, drawDrift, drawRibbon, drawSmear, drawTurnEdge, playedBack } from './fold';
import { drawing } from './figure';
import { hop, puzzled, rowOf } from './rows';
import { drawShardRim } from './shadeKid';
import { drawHole, drawHoleRipples } from './hole';
import { drawAilOver, drawAilUnder } from './ailments'; import { has, held } from '../logic/afflict';
import { drawCard, drawCore } from './absorb';
import { drawBubble, drawGuideBubble } from './bubble';
import { drawBackdrop, townInfo } from './town';
import { drawGateBG } from './gate';
import { drawYard } from './yard';
import { drawVial, drawVialMark, sootOver } from './wandYard'; import { drawPurseFly } from './knifeYard';
import { drawPickRing, drawTrainBG, drawTrainSign } from './train';
import { gateLook } from '../logic/gate';
import { flyLift } from '../logic/fx';
import { leapDip } from '../logic/hudDodge';
import { drawOrb } from './mobs5';
import { drawChain } from './mobs6';
import { ui } from '../ui/uiState';
import { drawAwakeLight, drawAwakeTitle, drawLakeBG, drawLakeOrb, drawRipples } from './lake';
import { drawAwakeFlash, drawBloodStar } from './bloodStar';
import { drawCommander } from './commander';
import { drawSwordField } from './swordField';
import { drawSuitBox } from './exosuit';
import { drawArcs, drawColossus, drawColossusFist } from './muster';
import { drawGlue, drawRain } from './chamber';
import { drawNet } from './net';
import { drawStag } from './stag';
import { drawBurstRings, drawSelves, drawStillEdge, drawStillness, hung, shiver, stillClock } from './corridor';
import { drawGloom, drawOrbs, drawStorm, drawThrown } from './orbs';
import { drawGunBack, drawGunFire, drawWeakThrough } from './gunFire';
import { drawSaintGear } from './saintGear';
import { drawAsh, drawStomps } from './setTrails';
import { copyTrail, drawInkThrown, inkThrown } from './shadowMoves';
import { drawInkBursts, drawRifts } from './shadowInk';
import { gunHover } from './shadowGuns';
import { drawPaleRims } from './monsterSprites';
import { drawLampLight, drawLampName, drawTideFloor } from './tide';
import { choiceHides, drawChoiceFloor, drawShadowHand, drawStarlight } from './choice';
import { drawShow, showOn, showPicture } from './endingShow';
import { spotOf } from '../logic/choice';
import { hangs } from '../logic/still';
import { drawSetFloor, drawSetForms } from './setForms'; import { drawShieldSetFloor, drawShieldSets } from './shieldSets';
import { drawMageSetFloor, drawMageSets } from './mageSets'; import { drawKnifeSetFloor, drawKnifeSets } from './knifeSets';
import { drawEpicFloor, drawEpicFx } from './epicFx';
import { drawDrinkerRing } from './bloodGear';

/** The hero's star white-gold (docs/ART.md 颜色). */
const STAR_WG = '#ffe9b0';

/** The fallen blink away: not drawn in this frame. */
const blinked = (e: Actor): boolean => e.state === 'dead' && e.kind !== 'boss' && e.st > 0.35 && Math.floor(e.st * 16) % 2 === 0;
/** Where an actor's feet are drawn. */
const feet = (e: Actor, cam: number): [number, number] => [Math.round(e.x - cam), Math.round(e.y - e.z - (e.kind !== 'hero' ? (e.held ?? 0) + flyLift(e) : 0) + leapDip(e) - hop(e))];
/** 虚弱 (BACKLOG 322, docs/ART.md): what it has in hand is heavy; it sinks a little before it gets it up. 恐惧: it stands shaking. */
const weighed = (e: Mon): boolean => e.state === 'wind' && e.st < 0.16 && has(e, 'feeble'), shakes = (e: Actor): number => (e.kind !== 'hero' && has(e, 'fear') && held(e) ? (Math.floor(game.atime * 22) % 2 ? 1 : -1) : 0);
function drawEnt(e: Actor, cam: number): void {
  const at = feet(e, cam), sx = at[0] + shiver(e) + jolt(e) + shakes(e) + (e.kind !== 'hero' && blinded(e) ? reels(e) : 0) /* 致盲 (BACKLOG 285) */, sy = at[1]; // 夺血 lifts the one it holds (BACKLOG 88); 夜蝠 flies (BACKLOG 106)
  const out = e.kind === 'boss' ? 140 : 90; // 你的影子's sword reaches 120 px (BACKLOG 164)
  if (sx < -out || sx > VW + out) return;
  if (blinked(e)) return;
  drawing.now = e; // the pictures from here on are theirs (render/behind.ts)
  const soot = e.kind === 'hero' ? sootOver() : undefined; if (e.kind === 'hero') forgetHead();
  const draw = (x: number, y: number) => { if (e.kind === 'hero') playedBack(e, () => drawHero(e, x, y, (hx, hy) => { noteHead(hx, hy); soot?.(hx, hy); })); /* 逆转 (BACKLOG 261) */ else if (weighed(e)) { g.save(); g.translate(0, y); g.scale(1, 0.93); DRAW_MON[e.kind](e, x, 0); g.restore(); } else DRAW_MON[e.kind](e, x, y); };
  // status outline first, at full strength (a spawning monster fades in, its outline does not)
  if (e.kind === 'boss' && e.bid === 'shadow') { g.save(); g.translate(sx, sy); g.scale(e.face, 1); copyTrail(e); g.restore(); } // under the outline (BACKLOG 183)
  if (e.kind !== 'hero') drawAilUnder(e, sx, sy); else { drawBloodTrail(e, sx, sy); drawDashTrail(e, sx, sy); if (perClass(SWORD_LIGHT)) drawTrail(e, sx, sy, true); }
  const pulled = e.kind === 'hero' ? 0 : drawnIn(e); if (pulled) { g.save(); g.translate(sx, sy); g.scale(1 + 0.22 * pulled, 1 - 0.08 * pulled); g.translate(-sx, -sy); } // 引力井 (BACKLOG 249)
  if (e.kind === 'hero' && pastCore()) { drawWake(e, sx, sy); drawSelves(e, sx, sy); drawRibbon(e, cam); } // 奇术师 (BACKLOG 254, 261)
  if (e.kind !== 'hero') drawSmear(e, sx, sy, draw); // 时差 (BACKLOG 261)
  drawOutline(e, sx, sy, draw);
  const fade = e.kind === 'hero' || e.kind === 'boss' || noData(e.kind) ? 0 : W.D.monsters[e.kind].spawnInv ?? 0;
  g.globalAlpha = e.state === 'spawn' && fade > 0 ? clamp(e.st / fade, 0, 1) : 1; const white = e.kind === 'hero' ? (e.flash > WHITE ? 1 : 0) : whiteOf(e), solid = g.globalAlpha; setTint(white === 1 ? '#ffffff' : null);
  stilled(e, () => (e.kind === 'boss' && white === 1 && !e.dead && !e.ghost ? struckWhite(e, sx, sy, () => draw(sx, sy)) : draw(sx, sy)));
  if (white > 0 && white < 1) washed(solid * white, () => { setTint('#ffffff'); if (e.kind === 'boss' && !e.dead && !e.ghost) struckWhite(e, sx, sy, () => draw(sx, sy)); else draw(sx, sy); }); /* struck again at once (BACKLOG 273) */ if (white > 0 && white < 1 && e.kind === 'boss' && !e.dead && !e.ghost) spotOver(); if (pulled) g.restore();
  setTint(null); g.globalAlpha = 1; if (e.kind === 'hero') keepHead(); else if (e.coat && white === 0) drawCoat(e, sx, sy, () => draw(sx, sy)); /* 淬毒 (BACKLOG 288) */ drawWeakThrough(e, sx, sy);
  if (e.kind !== 'hero') { drawStillDust(e, sx, sy); drawEliteShield(e, sx, sy); drawAilOver(e, sx, sy); drawDizzy(e, sx, sy); if (knife() && !e.dead) { drawStuck(e, sx, sy); drawPinned(e, sx, sy); drawPrey(e, sx, sy); } /* 刺客 (BACKLOG 282, 289) */ } else if (perClass(SWORD_LIGHT)) { drawTrail(e, sx, sy, false); drawGraze(e, sx, sy); } // the swing's light (BACKLOG 238); 擦过去 (BACKLOG 251)
  drawing.now = null; if (e.kind === 'boss' && !e.dead && !e.ghost) keepBoss(e, sx, sy);
}
/** The hero's own things among what flies (the rest is an enemy's). */
const OWN: ReadonlySet<Proj['k']> = new Set(['wave', 'gwave', 'grenade', 'mortar', 'bolt', 'star', 'pit', 'slit', 'ball', 'dart', 'wall', 'rain', 'back', 'knife', 'arrows']);
/** The swing's light (BACKLOG 238) is a sword's. */
const SWORD_LIGHT: Record<string, boolean> = { swordsman: true, gunner: false, mage: true, assassin: true, knight: true };
/** A weapon on the floor by its class, `c` its grade's colour (the 枪手's: BACKLOG 203; 法杖: 248; 匕首: 283; 剑盾: 317); armor lies there as the first. */
const DROPPED: Record<string, (c: string) => void> = {
  swordsman: (c) => { px(-6, -1, 12, 2, '#d9dee8'); px(-8, -2, 3, 4, c); },
  gunner: (c) => { px(-2, -2, 10, 2, '#d9dee8'); px(-4, -3, 4, 5, '#b08d57'); px(-7, -1, 3, 6, c); },
  mage: (c) => { px(-9, -1, 15, 2, '#94693f'); px(-3, -1, 4, 2, c); px(6, -2, 1, 4, '#b08d57'); px(7, -2, 3, 4, '#6f86d6'); px(8, -3, 1, 6, '#6f86d6'); px(8, -2, 1, 2, '#ffd36b'); },
  assassin: (c) => { px(-8, -2, 4, 2, '#8a6340'); px(-4, -3, 1, 4, c); px(-3, -2, 8, 2, '#d9dee8'); px(4, 2, 4, 2, '#8a6340'); px(3, 1, 1, 4, c); px(-5, 2, 8, 2, '#b4bac8'); },
  knight: (c) => { px(-10, -2, 4, 2, '#8a6340'); px(-6, -3, 1, 4, c); px(-5, -2, 16, 2, '#d9dee8'); px(-4, -5, 8, 9, '#626a7e'); px(-5, -4, 10, 7, '#626a7e'); px(-4, -4, 8, 7, '#9aa2b4'); px(-3, -4, 4, 1, '#d9dee8'); px(-1, -1, 2, 2, c); },
};
function drawItem(it: Item, cam: number): void {
  const sx = Math.round(it.x - cam), sy = Math.round(it.y - it.z - (it.z <= 0 ? Math.sin(game.atime * 4 + it.x) * 1 : 0));
  if (it.k === 'gold') { px(sx - 2, sy - 4, 4, 4, '#c98a12'); px(sx - 2, sy - 4, 3, 3, '#ffd23f'); if (Math.floor(game.atime * 3 + it.x) % 5 === 0) px(sx - 1, sy - 5, 1, 1, '#ffffff'); }
  else if (it.k === 'hp' || it.k === 'mp') { px(sx - 1, sy - 9, 2, 2, '#c9c2b0'); px(sx - 3, sy - 7, 6, 6, it.k === 'hp' ? '#e8443a' : '#3a7ae8'); px(sx - 2, sy - 6, 2, 2, '#ffffff'); }
  else { const q = W.D.equipment[it.v] || { tier: 0, cls: '' }, c = TIER_COL[q.tier] || '#ffffff';
    if (q.tier >= 3) { if (it.shown) drawDropPillar(q.tier, Math.round(it.x - cam), Math.round(it.y), it.x); } // 史诗 and 神器: their pillar once landed (BACKLOG 130)
    else { g.globalAlpha = 0.35 + 0.15 * Math.sin(game.atime * 5); px(sx - 2, sy - 40, 4, 40, c); g.globalAlpha = 1; } g.save(); g.translate(sx, sy - 4); g.rotate(-0.8);
    if (q.cls) perClass(DROPPED, q.cls)(c); else DROPPED.swordsman(c);
    g.restore(); }
}
function drawProj(p: Proj, cam: number): void {
  const sx = Math.round(p.x - cam);
  if (p.k === 'wave' && isBullet(p)) drawBullet(p, sx); // the 枪手's (BACKLOG 202)
  else if (p.k === 'bolt') drawBolt(p, cam); // the 魔法师's (BACKLOG 247)
  else if (p.k === 'knife') drawKnife(p, cam); // the 刺客's (BACKLOG 282)
  else if (p.k === 'star') pale(p, () => drawStarFall(p, cam)); // 引星, 空间切割 (BACKLOG 249); the well lies on the floor
  else if (p.k === 'slit') pale(p, () => drawSlit(p, cam));
  else if (p.k === 'ball') drawFireball(p, cam); // 火球, 冰锥 (BACKLOG 250)
  else if (p.k === 'dart') drawDart(p, cam);
  else if (p.k === 'back' && p.shield) drawFlung(p, cam); // 举盾 (BACKLOG 316)
  else if (p.k === 'back') drawBack(p, cam); // 传送门 (BACKLOG 261)
  else if (p.k === 'grenade') drawGrenade(p, sx);
  else if (p.k === 'mortar') drawMortar(p, cam);
  else if (p.k === 'wave' && p.look === 'sinCut') drawSinCut(p, sx); // BACKLOG 336
  else if (p.k === 'wave' && drawSaintWave(p, sx)) { /* 剑圣's waves (BACKLOG 48) */ }
  else if (p.k === 'wave') {
    const b = p.big ?? 1; g.save(); g.translate(sx, Math.round(p.y)); g.scale(p.face * b, b); g.translate(0, Math.round(p.y - p.z) - Math.round(p.y)); g.lineCap = 'round'; // grows from the ground (skill range, BACKLOG 67)
    // 黄铜 5 件's three waves are white-gold (docs/ART.md 套装和史诗的特效, BACKLOG 132); the plain 弧光斩 lamp-orange
    const wg = !!p.burst && !p.merge;
    g.strokeStyle = wg ? 'rgba(255,233,176,.5)' : 'rgba(255,122,42,.5)'; g.lineWidth = 7; g.beginPath(); g.arc(-6, 0, 14, -1.2, 1.2); g.stroke();
    g.strokeStyle = wg ? STAR_WG : '#ffb347'; g.lineWidth = 4; g.beginPath(); g.arc(-6, 0, 14, -1.15, 1.15); g.stroke();
    g.strokeStyle = '#fff3d6'; g.lineWidth = 1.5; g.beginPath(); g.arc(-6, 0, 13, -1.05, 1.05); g.stroke(); g.restore();
  }
  else if (p.k === 'gwave') { const h = (8 + Math.sin(p.t * 40) * 3) * (p.big ?? 1); for (let i = 0; i < 3; i++) px(sx - 4 + i * 3, p.y - h - i * 2, 2, h + i * 2, i === 1 ? '#fff3c4' : '#ff8a3d'); }
  // a 火枪劫匪 bullet: an orange streak at muzzle height, trailing behind it
  else if (p.k === 'shot') { const sy = p.y - 21; px(p.vx > 0 ? sx - 10 : sx, sy, 10, 1, '#ffb347'); px(sx - 1, sy - 1, 2, 2, LAMP_ORANGE); }
  else if ((p.k === 'cart' || p.k === 'orb' || p.k === 'chain') && inkThrown(p)) drawInkThrown(p, cam); // 你的影子's (BACKLOG 165)
  else if (p.k === 'cart') drawCartProj(p, sx);
  else if (p.k === 'orb') drawOrb(p, sx);
  else if (p.k === 'chain') drawChain(p, cam);
  else if (p.k === 'bomb' && p.pool) { /* 夜魇's ink pool: drawn on the floor with the warnings (render/mobs6.ts drawInk) */ }
  else if (p.k === 'bomb' && p.ball) drawBall(p, sx, Math.round(p.y - p.z));
  else if (p.k === 'bomb' && p.keg) drawKeg(p, sx, Math.round(p.y - p.z));
  else if (p.k === 'bomb' && p.rock) drawRock(p, sx, Math.round(p.y - p.z));
  else if (p.k === 'bomb') { const sy = Math.round(p.y - p.z); ell(sx, sy - 3, 4, 4, '#1b1b22'); px(sx - 1, sy - 9, 1, 3, '#8a6a40'); if (Math.floor(p.t * 20) % 2) px(sx - 2, sy - 11, 3, 3, '#ffb347'); }
}
/** Ground markers: attack warnings (bomb blast areas, charge line, ring reach), the boss shock ring, ring effects. */
function drawFloorFx(cam: number): void {
  drawDawn(cam); /* 335 */ drawSinNet(cam); drawDoom(cam); /* 336 */ drawBigDragon(cam); drawGoings(cam); /* 337 */ drawEpicFloor(cam); /* 流星雨's ground flashes (BACKLOG 133), under every warning (305) */ drawStillEdge(cam); drawBurstRings(cam); /* BACKLOG 265 */ drawDrift(cam); /* 时差 (BACKLOG 261): under every warning */ drawImprint(cam); /* 287 */ if (knife()) { drawTwinBand(cam); /* 297 */ drawKillMarks(cam); drawNestFloor(cam); /* 298 */ } /* 294 */ drawSmoke(cam, true); /* 毒雾 (288) */ drawFires(cam); /* 296 */ drawHolyFloor(cam); /* 330 */ drawPaladinFloor(cam); drawJudgeFloor(cam); drawDragonFloor(cam); /* 338–340 */ drawAltarFloor(cam); /* 335 */ drawSinFloor(cam); /* 331 */ if (knife()) drawSmall(cam); /* 302 */ drawTraps(cam); for (const p of W.projs) if (p.k === 'arrows') drawArrowSpots(p, cam); /* BACKLOG 285: under them too */ drawEyed(cam); /* 312 */ drawWarnings(cam); drawVialMark(cam); drawFog(cam);
  for (const p of W.projs) {
    // fire red with a lamp-orange line, or the move's own colour with a night-ink edge (哈罗德's cold cyan 共鸣环)
    if (p.k === 'ring' && !p.A.timed) { g.globalAlpha = 0.9; g.strokeStyle = hangs(p) ? '#9b86d0' : p.A.col ?? '#ff5a2a'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x - cam, p.y, p.r, p.r / (p.A.yScale ?? 1), 0, 0, Math.PI * 2); g.stroke(); if (p.A.col) { g.strokeStyle = '#0b0d18'; g.lineWidth = 1; for (const d of [-2, 2]) { const r = Math.max(1, p.r + d); g.beginPath(); g.ellipse(p.x - cam, p.y, r, r / (p.A.yScale ?? 1), 0, 0, Math.PI * 2); g.stroke(); } } else { g.strokeStyle = LAMP_ORANGE; g.lineWidth = 1; g.stroke(); } g.globalAlpha = 1; }
  }
  drawTideFloor(cam); drawInkBursts(cam); // 夜潮 (BACKLOG 166); 灵阵师's circles as 你的影子 does them (BACKLOG 183)
  drawChoiceFloor(cam); // 天洞's last blow (BACKLOG 166b)
  drawCircles(cam); // 灵阵师's circles (BACKLOG 47)
  drawPickRing(cam); // picking a master (BACKLOG 49b)
  for (const p of W.parts) if (p.t === 'crack') drawCrack(p, cam);
  drawHeldFloor(cam); // 审判之锤's spot, the far half of 横扫 (BACKLOG 318)
  // 巡夜者 5 件's stomp rings (BACKLOG 131), 灰烬 5 件's ash (183)
  drawStomps(cam); drawAsh(cam, false);
  drawMageSetFloor(cam); if (knife()) drawKnifeSetFloor(cam); drawShieldSetFloor(cam); drawSetFloor(cam); // 晨曦 5 件's closing ring, 黄铜 5 件's bursts (BACKLOG 132)
  drawDrinkerRing(cam); // 饮血者's ring of blood (BACKLOG 135)
  for (const p of W.projs) if (p.k === 'mortar') drawMortarSpot(p, cam); else if (p.k === 'star') drawStarMark(p, cam); else if (p.k === 'pit') drawPit(p, cam); else if (p.k === 'ball') drawScorch(p, cam); else if (p.k === 'rain') drawRainFloor(p, cam);
  drawPrints(cam); // a 冰狼's (BACKLOG 250)
  drawReactFloor(cam); drawGearFloor(cam); /* BACKLOG 266 */ // 元素师 (BACKLOG 252)
  for (const p of W.parts) if (p.t === 'ringfx') { g.globalAlpha = clamp(p.life / p.max, 0, 1); g.strokeStyle = p.col; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x - cam, p.y, p.r, p.r * 0.32, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
}
/** Bits that go out where the hero's head is (BACKLOG 249b), as sparks do; how far down the picture is shaken. */
const CRUMBS: ReadonlySet<Part['t']> = new Set(['shell', 'ember', 'chip', 'key']); let shakeY = 0;
/** Parts this far off the picture (px) are not drawn: none is wider. */
const OUT: Partial<Record<Part['t'], number>> = { ember: 9, smoke: 40, dust: 40, shell: 12 };
function drawPart(p: Part, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), sx = p.x - cam, sy = p.y - p.z;
  if ((p.t === 'spark' || p.t === 'smoke') && !FIERY.has(p.col) && inBlaze(sx, sy, cam)) return; // (BACKLOG 272)
  if (p.t === 'spark') { const s = Math.max(1, Math.round(p.size * k + 0.5)); if (onHead(sx, sy + shakeY)) return; if (sx > -9 && sx < VW + 9) rect(p.col, Math.round(sx), Math.round(sy), s, s); return; } // gathered (render/batch.ts), laid down before whatever comes over them
  if (CRUMBS.has(p.t) && onHead(sx, sy + shakeY)) return; if (OUT[p.t] && (sx < -OUT[p.t]! || sx > VW + OUT[p.t]!)) return; flush(g);
  if (p.t === 'key') drawKeyLight(sx, sy, k);
  else if (p.t === 'ember') { g.globalAlpha = k; g.fillStyle = p.col; g.fillRect(Math.round(sx), Math.round(sy), p.size, p.size); g.globalAlpha = 1; }
  else if (p.t === 'smoke' || p.t === 'dust') { const q = new Path2D(); q.ellipse(sx, sy, Math.max(0.5, p.size), Math.max(0.5, p.size * 0.7), 0, 0, Math.PI * 2); g.globalAlpha = k * 0.6; g.fillStyle = p.col; g.fill(q); g.globalAlpha = 1; }
  else if (p.t === 'chip') drawChip(p, sx, sy); // 赌徒 3 件 (BACKLOG 223)
  else if (p.t === 'muzzle' || p.t === 'shell') drawGunFx(p, sx, sy);
  else if (p.t === 'streak') drawStreak(p, cam);
  else if (p.t === 'beam') drawBeam(p, cam);
  else if (p.t === 'gash') drawGash(p, cam);
  else if (p.t === 'arc') {
    g.save(); g.translate(Math.round(sx), Math.round(sy)); g.scale(p.face, 1); const r = p.r * (1 + (1 - k) * 0.15), ccw = p.a1 < p.a0; g.lineCap = 'round';
    g.globalAlpha = 0.35 * k; g.strokeStyle = p.col; g.lineWidth = p.w + 3; g.beginPath(); g.arc(0, 0, r, p.a0, p.a1, ccw); g.stroke();
    g.globalAlpha = 0.9 * k; g.lineWidth = p.w; g.stroke();
    g.globalAlpha = k; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r - 1, p.a0, p.a1, ccw); g.stroke(); g.restore(); g.globalAlpha = 1;
  }
}
function shadow(o: { x: number; y: number; z: number; w?: number }, cam: number): void { if (o === W.hero && under(W.hero) !== null) return; /* 钻地 (BACKLOG 325) */ if ((o as { prop?: { who: string } }).prop?.who === 'corva') return; /* hers is elsewhere (BACKLOG 290) */ if (o === W.hero && lookBranch() === 'raven') ravenShadow(W.hero, Math.round(o.x - cam), Math.round(o.y)); /* BACKLOG 287 */ const w = (o === W.hero && rideOn(W.hero) ? 48 /* (hers, BACKLOG 333) */ : o.w || 8) * 0.7 * (1 - Math.min(0.5, o.z / 240)); g.globalAlpha = 0.32; ell(o.x - cam, o.y, w, Math.max(1.5, w * 0.3), '#000'); g.globalAlpha = 1; if (o === W.hero) drawShardRim(o.x - cam, o.y, w); }

/** The 落星镇 picture or the night sky behind the menus (BACKLOG 27); the guide bubble over 玛格 or 皮普 in town. */
function renderBackdrop(): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const at = drawBackdrop();
  g.drawImage(vign, 0, 0);
  drawWellDark(); // the 井口's cage sinking (BACKLOG 148)
  // a narrow (portrait) view shows the whole picture scaled down to its width, so everyone in town is on screen
  view.x0 = 0;
  const k = Math.min(1, view.w / VW), top = Math.round(view.top * cv.width / view.w), worldH = cv.height - top;
  const dh = Math.round(worldH * k), dy = top + Math.round((worldH - dh) / 2);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false;
  cx.fillStyle = '#0b0d18'; cx.fillRect(0, 0, cv.width, dy);
  if (game.backdrop === 'demo') { // the title's: a narrow view crops it from the right, the hero in the middle (docs/ART.md 标题画面), the sky going on into the strip above
    view.x0 = VW - view.w; if (top) cx.drawImage(buf, view.x0, 0, view.w, 2, 0, 0, cv.width, top);
    cx.drawImage(buf, view.x0, 0, view.w, VH, 0, top, cv.width, worldH); return;
  }
  cx.fillStyle = '#2c2838'; cx.fillRect(0, dy + dh, cv.width, cv.height - dy - dh);
  cx.drawImage(buf, 0, 0, VW, VH, 0, dy, cv.width, dh);
  if (k < 1 && game.backdrop === 'sky') { // no hard edge under the words of an ending (BACKLOG 183b): the picture runs out into the dark below
    const e = dy + dh, q = cx.createLinearGradient(0, e - dh * 0.3, 0, e); q.addColorStop(0, 'rgba(11,13,24,0)'); q.addColorStop(1, '#0b0d18'); cx.fillStyle = q; cx.fillRect(0, e - dh * 0.3, cv.width, dh * 0.3);
    cx.fillStyle = '#0b0d18'; cx.fillRect(0, e - 1, cv.width, cv.height - e + 1);
  }
  if (townInfo.cur) townInfo.cur.fit = true;
  drawBubble(0);
  // only over the 落星镇 panel itself (not the opening lines, nor the bigger panels that cover the picture)
  const oy = (dy - top) / (cv.width / view.w);
  if (at && townInfo.cur && ui.curOv === 'ovTown') drawGuideBubble(townInfo.cur.talk ?? townInfo.cur.guide, { x: at.x * k, y: oy + at.y * k });
}

/** 灵阵师's summons, over the crowd; 亡骑统领沃伦's swings, the 魂爆's flash and 全军冲锋 with him (BACKLOG 115). */
function summons(cam: number): void { drawKnight(cam); drawRequiem(cam); drawCommander(cam); }

export function render(): void {
  frame.n++; drawing.now = null; faultNow();
  if (game.mode === 'title') { renderBackdrop(); return; }
  townInfo.cur = null; warmScales();
  const hero = W.hero, sh = game.shake, cam = Math.round(game.camX + (sh ? fxRnd(-sh, sh) : 0)), oy = sh ? Math.round(fxRnd(-sh, sh) * 0.5) : 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0b0810'; g.fillRect(0, 0, VW, VH);
  g.setTransform(1, 0, 0, 1, 0, oy); shakeY = oy; beginView(cam);
  const clock = game.atime; game.atime = stillClock(); // 终焉时刻 (BACKLOG 265): what moves in the background stands still too
  if (game.gate) drawGateBG(cam); // 镇门「请帖」 (BACKLOG 37): outside the town, no dungeon wall and no door
  else if (game.dojo) drawYard(cam); // 修炼场 (BACKLOG 41): a sand yard, no door
  else if (game.train || game.yard) drawTrainBG(cam); // 训练场 (BACKLOG 49): the same yard with the guild's door
  else if (game.lake) drawLakeBG(cam); // 镜湖 (BACKLOG 113)
  else {
    const back = (): void => { drawPlace(cam); drawHole(cam); drawCrypt(cam); drawCage(cam); drawCaptiveCarts(cam); drawTable(cam); };
    if (game.well) drawWellBG(cam, back); else back(); // 百星井 (BACKLOG 150): the shaft's wall behind the dungeon's middle ground
    if (!(game.well && lastRoom())) drawDoor(cam); drawWellGear(cam); // 百星井's last room: the 井灯 and 井口 instead of a door (BACKLOG 148)
  }
  drawDigRise(cam); drawLampPool(cam); game.atime = clock; // 捞星's 夜雾 rising (BACKLOG 155), under every warning and outline (158)
  drawBurialDark(); /* 影葬 (BACKLOG 297) */ drawGloom(); /* 元素天灾 (BACKLOG 262): under every warning */ drawStillness(cam); /* 终焉时刻 (BACKLOG 265) */ drawNet(cam); drawAcid(cam); /* 酸水 (BACKLOG 295) */ if (knife()) { drawBogs(cam); drawBlooms(cam); } /* 毒沼 (301), 借影 (303) */ drawFloorFx(cam); drawMalletLeft(cam); drawEpicRings(cam); drawRipples(cam); drawHoleRipples(cam); drawRoar(cam); drawTake(cam); // 暴走's roar (BACKLOG 90), 降灵's take (BACKLOG 91)
  const all: (Actor | Item)[] = W.ents.slice(); if (hero) all.push(hero); for (const it of W.items) all.push(it);
  for (const o of all) if (!('prop' in o && o.prop && (o.state === 'kept' || o.prop.kind === 'letter' && o.z > 0 || o.prop.kind === 'staff' || o.prop.kind === 'plank' || o.prop.kind === 'wall' || o.prop.kind === 'bottle')) && !('bid' in o && o.bid === 'shadow') && !('kind' in o && choiceHides(o))) shadow(o, cam); // 你的影子 has none (docs/ART.md) // the 摘星杖 lies flat on the floor: no shadow (BACKLOG 119) // the letter: no shadow up on the pole, none once kept
  for (const p of W.projs) if (p.k === 'bomb' || p.k === 'orb' || p.k === 'grenade') shadow({ x: p.x, y: p.y, z: p.z, w: 8 }, cam); // the orb's shadow shows the row it flies along (BACKLOG 108)
  for (const q of machineRows()) if (!q.joined) shadow({ x: q.x, y: q.y, z: q.z, w: q.M.kind === 'guard' ? 26 : q.M.kind === 'bee' ? 7 : 12 }, cam);
  drawSlip(cam); /* 影步 (BACKLOG 284) */ drawSpiritFloor(cam); drawDragTracks(cam); /* BACKLOG 267 */ drawUndoPrints(cam); /* BACKLOG 268 */
  const pale = W.ents.flatMap((e) => (e.kind === 'boss' && e.echo && !e.dead ? [e.echo.g] : [])); // 慢半拍's pale shadow (BACKLOG 165), behind the boss where they stand together
  const list: (Actor | Item | Proj)[] = (pale as (Actor | Item | Proj)[]).concat(all as (Actor | Item | Proj)[]).concat(W.projs.filter((p) => p.k !== 'ring')).sort((a, b) => rowOf(a) - rowOf(b));
  drawColossus(cam); // 总装巨像 (BACKLOG 219): behind everybody
  drawRifts(cam); // 你的影子's 裂空波 (BACKLOG 183): behind everyone, the hero stays in sight
  if (game.choice) summons(cam); // while 你的影子 kneels: behind it, its hand and the light (BACKLOG 183)
  drawLampLight(cam); // 举灯的人 (BACKLOG 166)
  drawStarlight(cam); const hand = game.choice && !choiceHides(game.choice.e) ? spotOf(game.choice, 'hand').y : Infinity; let laid = hand === Infinity; // 天洞's three spots (BACKLOG 166b)
  drawGunBack(cam); drawAwakeFlash(cam); // opening a 觉醒技 (BACKLOG 114): the four-pointed star flashes behind the hero
  const bigs = showOn() || !hero || dbg.noHero || blinked(hero) ? [] : inFront(list, hero), last = bigs.at(-1); // the hero behind somebody big shows through (BACKLOG 185); not in an ending
  drawPasts(cam); // 旧我 (BACKLOG 254): behind everybody, the hero's head and the enemies in sight
  drawMites(cam, false); // 蜂后's (BACKLOG 222)
  const calm = game.choice?.phase === 'lit'; // the three spots to strike and its face show through what is left of the hero's own (BACKLOG 272)
  const mech = [...machineRows(), ...spiritRows()].sort((a, b) => a.y - b.y), back = crowd(mech, (q) => ('act' in q ? spiritSize(q) : sizeOf(q)), W.ents, (q) => 'act' in q && q.M.kind === 'golem'); let mi = 0, row = -Infinity; const machines = (y: number): void => { while (mi < mech.length && mech[mi].y <= y) { const q = mech[mi++]; if ('act' in q) { g.globalAlpha = calm ? 0.35 : 1; drawSpirit(q, cam, back.get(q)); g.globalAlpha = 1; } else drawMachine(q, cam, back.get(q)); } drawEmbers(cam, row, y); drawWallRows(cam, row, y); drawDoors(cam, row, y); row = y; }; // BACKLOG 205: each in its row
  let arc = true; // 总动员's arcs (BACKLOG 219): under the hero
  let before = true; /* the hero is not drawn yet */ const covers = (o: Actor | Item | Proj): void => { if (o === hero) before = false; else if ('isProj' in o ? OWN.has(o.k) || o.k === 'rewind' || (o.k === 'bomb' && o.pool) : 'kind' in o && blinked(o)) return; /* the hero's own, on the floor, or not drawn */ else if (!before && !(bigs as unknown[]).includes(o)) overHead(o, hero!); /* (the big ones after drawBehind) */ if (!('kind' in o && o.kind === 'boss')) overBoss(o); };
  let shade = knife() ? decoyRow() : null, twin = knife() ? twinRow() : null; const paper = (y: number): void => { if (shade !== null && y >= shade) { shade = null; drawDecoy(cam); } if (twin !== null && y >= twin) { twin = null; drawTwin(cam); } }; // 影分身 (BACKLOG 294), 影缚's (297): each in its row
  for (const o of list) { machines(o.y); paper(o.y); if (o === hero) { drawFurrow(cam); drawHoops(cam); drawWingFire(cam); drawLeft(cam); drawMountFloor(cam); drawSlabs(cam); drawOrbit(cam, false); drawPlant(cam, false); drawWhirl(cam, false); drawPet(cam, false); drawArcs(cam); arc = false; drawOrbs(cam, false); drawStag(cam, false); } if (!laid && o.y >= hand) { laid = true; drawShadowHand(cam); } if ('isItem' in o) drawItem(o, cam); else if ('isProj' in o) hung(o, () => drawProj(o, cam)); else if (!choiceHides(o) && !(dbg.noHero && o === hero)) drawEnt(o, cam); if (o === hero) { drawOrbs(cam, true); drawStag(cam, true); } covers(o); if (o === last) { drawBehind(hero!, ...feet(hero!, cam), bigs); for (const b of bigs) overHead(b, hero!); overBoss(hero!); } }
  machines(Infinity); paper(Infinity); if (knife()) drawDecoyOver(cam); drawMites(cam, true); if (arc) drawArcs(cam); drawColossusFist(cam); drawGlue(cam); drawRain(cam); /* 双弹舱 (BACKLOG 220) */ drawFlame(cam); drawGunFire(cam); /* BACKLOG 227 */ drawMachineKeys(cam); drawBeats(cam); drawRallyMark(cam); if (!laid) drawShadowHand(cam);
  drawLampLight(cam, true);
  gunHover(cam); // 你的影子's 滞空射击 (BACKLOG 225)
  drawHitSparks(cam); /* BACKLOG 306 */ drawPastDials(); drawPaleRims(cam); // 慢半拍 (BACKLOG 165)
  drawLakeOrb(cam); drawAwakeLight(cam); // 镜湖 (BACKLOG 113): 奥娜's light, the awakening's column of light
  if (!game.choice) summons(cam); drawAsh(cam, true); drawTombSlashes(cam); // 亡骑召唤's knight (BACKLOG 95): see-through, over the crowd; 镇魂's small ghosts, 剑冢's ghost slashes (BACKLOG 136)
  drawBonds(cam); drawFireRain(cam); g.globalAlpha = calm ? 0.3 : 1; drawCloud(cam); g.globalAlpha = 1; /* BACKLOG 259 */ drawStorm(cam); drawThrown(cam); /* BACKLOG 262 */ drawReacts(cam); drawGearFx(cam); /* BACKLOG 266 */ drawRay(cam); drawArcaneBursts(cam); drawBlinkGhost(cam); drawShadeSkills(cam); /* BACKLOG 284 */ drawLeap(cam); /* 287 */ if (knife()) { drawLinks(cam); drawKills(cam); drawTwinFx(cam); drawRavenGear(cam); /* 300 */ drawBurialHero(cam); /* over the shadows of the waves: he is to be found */ } /* 294, 297 */ if (knife()) { drawSnap(cam); /* 288 */ drawNest(cam); /* 298, its drops over the splinters (305b) */ } drawVenomArts(cam); /* 295 */ if (knife()) drawVenomGear(cam); /* 301 */ drawTrapSkills(cam); /* 285 */ drawHunterArts(cam); /* 296 */ if (knife()) drawHunterGear(cam); /* 302 */ if (game.yard?.wand) drawVial(cam); if (game.yard?.knife) drawPurseFly(cam); drawDrain(cam); // 夺血 (BACKLOG 88): the blood-red hand, the threads, the arm's glow
  drawLink(cam); // 鲜血链接 (BACKLOG 94): the blood line, its motes, the snap
  drawBloodStar(cam); // 血星 (BACKLOG 114): the star, 血光, 血星坠
  drawSuitBox(cam); drawHammers(cam); /* 318 */ drawRays(cam); /* 321 */ drawHolyLight(cam); /* 330 */ drawPaladinGear(cam); /* 338 */ drawJudgeGear(cam); /* 339 */ drawDawnHero(cam); /* 335 */ drawSinLight(cam); /* 331 */ drawWisps(cam); /* 322 */ drawPassing(cam); /* 336 */ drawBodyIn(cam); drawWallFoot(cam); /* 337 */ drawLocks(cam); drawChains(cam); drawDragon(cam); /* 319 */ drawSpout(cam); drawWingLight(cam); drawMountLight(cam); drawOrbit(cam, true); drawPlant(cam, true); drawWhirl(cam, true); drawGust(cam); drawPet(cam, true); drawDragonGear(cam); /* 340 */ /* 324 */ // 天降重装's box (BACKLOG 217)
  drawSwordField(cam); // 剑域 (BACKLOG 116): the ring, flying swords, 万剑齐发
  drawSaintGear(cam); // 剑术院 5 件's afterimage (BACKLOG 137)
  drawSmoke(cam); if (knife()) for (const e of W.ents) if (!e.dead && puzzled(e)) drawPuzzled(e, ...feet(e, cam), stares(e)); // over the smoke
  drawMageSets(cam); if (knife()) drawKnifeSets(cam); drawShieldSets(cam); drawSetForms(cam); // 晨曦 5 件's pillar, 黄铜 5 件's cog shards (BACKLOG 132)
  drawEpicFx(cam); // 流星雨's swords, 回旋's blades (BACKLOG 133)
  drawBoonFx(cam); // 残光 (BACKLOG 152)
  const hole = (p: Part): boolean => p.t === 'gash' && !!(p.hole || p.bell || p.cross); // 冷枪's, 哑钟's and 袖里刀's over the light of the blow (BACKLOG 212, 257, 292)
  const soft = (p: Part): boolean => p.t === 'dust' || p.t === 'smoke' || p.t === 'ember'; for (const p of W.parts) if (soft(p) && !hole(p)) drawPart(p, cam); // under the sparks: between them each would lay down all that was gathered (BACKLOG 275)
  for (const p of W.parts) if (soft(p)) continue; else if (p.t === 'pillar') { flush(g); drawPillar(p, cam); } else if (p.t !== 'ringfx' && p.t !== 'crack' && !hole(p)) drawPart(p, cam); flush(g);
  for (const p of W.parts) if (hole(p)) drawPart(p, cam);
  if (!game.choice && !showOn() && !dbg.noClear) { showBoss(); showLines(cam, [...all, ...W.projs.filter((p) => p.k === 'bomb' ? !p.pool : p.k === 'shot' || p.k === 'orb' || p.k === 'cart')]); if (hero && !dbg.noHero && !gloom() /* nor out of the dark of 影葬 (BACKLOG 297) */ && !hiddenIn() /* the smoke is there to hide him (BACKLOG 282) */) showHead(hero); } // 画面让路 (BACKLOG 249b)
  drawBars(cam); drawShells(cam); drawFallingHands(cam); // 时针 (BACKLOG 109)
  drawCore(cam);
  drawTurnEdge(); // 逆转 (BACKLOG 261)
  drawDigFog(cam); // 捞星: being engulfed by the 夜雾 (BACKLOG 155)
  if (game.showBoxes) drawDebug(cam);
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawShow(cam); // an ending (BACKLOG 166b)
  g.drawImage(vign, 0, 0);
  if (game.flashT > 0) { g.fillStyle = 'rgba(255,236,214,' + Math.min(0.75, game.flashT * 1.5) + ')'; g.fillRect(0, 0, VW, VH); }
  // a narrow (portrait) view crops the buffer around the hero; the HUD strip above the world stays dark
  const look = gateLook(); // the gate scene: a speaking townsperson stays in a narrow (portrait) view too (playtest 37)
  followView(showPicture() ? null : look !== null ? look - cam : hero ? baseLeft() + camNudge.shift + view.w / 2 - cam : null); // the view the nudge aims at (logic/camera.ts): a boss's signature wind-up, 玛格 let go (SPEC M5 1d, M5.5 1c)
  drawGuardSlow(view.x0, view.w); // 完美格挡 (BACKLOG 112): the edges darken while the game is slowed
  drawRageVignette(view.x0, view.w); // 血怒 (BACKLOG 46): the rim of what is on screen, also in a cropped portrait view
  const top = Math.round(view.top * cv.width / view.w);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false;
  if (top > 0) { cx.fillStyle = '#0b0810'; cx.fillRect(0, 0, cv.width, top); }
  cx.drawImage(buf, view.x0, 0, view.w, VH, 0, top, cv.width, cv.height - top);
  drawSwapDim(); // 换剑 (BACKLOG 92): time is slow while its panel is open
  if (showOn()) { hudInfo.states = []; hudInfo.keyRects = {}; if (!showPicture()) drawBubble(cam); return; } // an ending: only the picture and the hero's line
  drawHUD();
  drawBoonCard(cam); drawWellLines(cam); // 残光's card (BACKLOG 152) first: the 井口's line keeps off it (161b)
  if (game.showBoxes) drawFrameData();
  drawGearTags(); drawRead(); drawNums(); if (game.train) drawTrainSign(cam); drawLampName(cam); drawBubble(cam); drawSwapPanel(cam); /* over somebody's words: it is open for a moment only (BACKLOG 326) */ drawBanner(); drawAwakeTitle(); drawCard(); if (game.mode === 'play' && !(game.well && game.well.engulf > 0)) drawEpicEdges(cam); drawBossArrow(); // the 训练场 board's words (BACKLOG 89)
}
