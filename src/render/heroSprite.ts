// The hero sprite: an original pixel swordsman drawn in code, posed from the state machine (render/heroPose.ts). Redrawn for M6
// (BACKLOG 176, docs/ART.md M6 统一重画): the body, outfit and weapon are one figure with an ink line, three shades and a rim
// light (render/figure.ts); light, soul fires and anything see-through are drawn round it, with no ink line.
import { seatOf } from './stag';
import { game, save, W } from '../logic/state';
import { perClass } from '../logic/heroClass';
import { bloodFlare, rageTier } from '../logic/blood';
import { frenzyBuff } from '../logic/frenzy';
import { possessBuffs } from '../logic/possess';
import { tombWrap } from './runeGear';
import type { CircleKind } from '../logic/rune';
import { heroWeapon } from '../logic/saint';
import { wheelWeapon } from '../logic/wheel';
import { lookBranch } from '../logic/branch';
import { lightBlade, offSword, ponytail, saintCoat, saintSword, sheathedHeld, sheathLight, wornBack, wornHip } from './saint';
import type { Hero } from '../logic/types';
import type { WeaponId } from '../logic/data';
import { g, px, shadesNow, tinted } from './gfx';
import { drawCharge } from './draw';
import { drawBowCharge } from './hunterArts';
import { drawGuard } from './guard';
import { drawEpicBlade } from './epicBlade';
import { epicHeld } from '../logic/sets';
import { crystalNow } from '../logic/crystal';
import { BOSS_FRAME, figure, follow } from './figure';
import type { Pix } from './pix';
import { heroPose, type Pose } from './heroPose';
import { inkRifle } from './shadowGuns';
import { inkStaff } from './shadowStaffs';
import { inkKnife, inkOff } from './shadowKnives';
import { duoHands, drawGun, drawAim, drawStarCharge, farGun } from './gunner';
import { bandolier, coatFlow, farHand, gunBall, gunCoat, GUN_DRESS, gunHead, reachArm, shoulderFlap } from './gunnerOutfit';
import { breastplate, CANNON_DRESS, heatPlate, cannonBall, cannonHead, rack, shoulderPlate, tassets } from './cannonOutfit';
import { apron, clockBall, clockHead, CLOCK_DRESS, pack } from './clockOutfit';
import { inSuit, LIFT, suitBack, suitFront, suitGatling, suitGuns, suitJets } from './exosuit';
import { musterNow } from '../logic/muster';
import { beltRounds, cape, capeFront, pistolBall, PISTOL_DRESS, spurs } from './pistolOutfit';
import { backHead, EYE, farArm, head, IRON, LAMP_EDGE, lantern, LEATHER, legs, mark, MARK, markAt, markOver, pauldron, scarfKnot, scarfTail, SCARF, skirt, SKIN, TIP, torso } from './heroBody';
import { armRunes, backCoat, ball, BLOOD, chain, cloak, DRESS, GHOST, longCoat, runeArm, sleeve, wisps, type Look } from './heroOutfit';

/** 天降重装 (BACKLOG 217): its cannons are in his hands but where he uses something of his own (a skill's, the 格挡). */
const suitHands = (h: Hero): boolean => h.state !== 'charge' && h.state !== 'guard' && (h.state !== 'move' || !h.mkey || h.mkey.startsWith('atk') || h.mkey === 'exosuit' || h.mkey === 'dash' || h.mkey === 'air');
import { bladeBlood } from './swordMarks';
import { dropAt, epicBow, epicEnds, epicKnife, sleeveBlade } from './epicKnives';
import { beltLeft, sheathed, dagger, KNIFE_DRESS, knifeBall, knifeHead, leathers, shoulderCap, tossed } from './knifeOutfit';
import { drawBreath, fangBlade, rag, TOXIN, VENOM_DRESS, venomBall, venomFront } from './venomOutfit';
import { greatBow, greatLen } from './chase';
import { BOW, drawn, flung, furRing, HUNT_DRESS, hunterBack, hunterBall, hunterFront, hunterMark, longBow } from './hunterOutfit';
import { armChain, RAVEN_DRESS, ravenBall, ravenFront, ravenTails, smokeScarf } from './ravenOutfit';
import { KNIFE } from './knifeCards';
import { giftNow } from '../logic/gift';
import { drawHeldHand, drawStuckSword } from './held';
import { roundShield, shieldFlat, sideSword } from './shieldKit'; import { shieldKegs } from './shieldSets'; import { epicBack, epicFlat, epicShield, epicSword } from './epicShields';
import { IVORY, PALADIN_DRESS, paladinBall, tabard, towerFlat, towerShield } from './holyOutfit'; import { drawCandles } from './holy'; import { heldNow } from '../logic/held';
import { BLACK_IRON, brokenFlat, brokenShield, chainAcross, chainTail, judgeBall, JUDGE_DRESS, reliquary } from './judgeOutfit';
import { nightOn } from '../logic/night'; import { bodyBusy } from '../logic/oneBody'; import { bodyGlow } from './oneBody'; import { dragonFlips } from './bigDragon'; import { heroShape, shapeAge } from '../logic/shapes'; import { under } from '../logic/burrow'; import { drillBack, drillBlade, drillLight, drillOn, drillStuck, mound } from './dragonDrill'; import { reinsOf, rideBack, rideHer, rideOn, rideSeat, rideSolid } from './mount'; import { wingBall, wingHead, wingOn, wingsBack } from './wings'; import { BRONZE, dragonBall, DRAGON_DRESS, kiteFlat, kiteShield, reins, scaledShield, scales, spearBack } from './dragonOutfit';
import { NIGHT_BIG, NIGHT_DRESS, NIGHT_IRON, nightBall, nightBlade, nightBox, nightCrack, nightFlat, nightHelm, nightPanel, nightWings } from './nightOutfit';
import { cuirass, END, gauntlet, gorget, greaves, knightBall, KNIGHT_DRESS, scabbard, shieldArm, shoulder, wearPlates } from './shieldOutfit';
import { verdictBlade } from './sinArts';
import { bones, emptyArm, emptyHand, heldAt, inHand, leftHeld, swordArm, swordLen } from './swordArm';
import { drawBlinking, drawShield, drawStaff, HEAD, staffLight } from './mage';
import { ballHem, GLOVES, grains, HEM, highCollar, palmFire } from './elementOutfit';
import { ballCord, BOND_DRESS, MOSS, cordCol, cordHand, forkRing, LEAF_HEM, SHORT } from './summonOutfit';
import { drawTraded, noteCord } from './bondFx';
import { shoulderLight } from './summonGear';
import { ballGlass, CHRONO_DRESS, CLOAK, hourglass, TICKS } from './chronoOutfit';
import { hood, mageBall, MAGE_DRESS, robe, robeArm, robeCloth, robeFront, ROBE } from './mageOutfit';
export { kneelPose, type Pose } from './heroPose';
/** Off his feet: the crystal's arc, which stands in front of him, does not lie down with him (BACKLOG 272). */
const LAID: ReadonlySet<Hero['state']> = new Set<Hero['state']>(['air', 'down', 'dead', 'getup']);

/** The edge of a 魔法师 lit by the full crystal (BACKLOG 251). */
const GLOW = '#b08d57';
type Blade = 'jagged' | 'rune' | 'saint' | null;
/** A 刺客 at rest: the air his scarf's tails feel, slowly more and less, or they hang behind his arm unseen (BACKLOG 313b). */
const airy = (t: number): number => 62 + 12 * Math.sin(t * 1.3);
/** How many notches show on each edge of the old greatsword: twelve in all (docs/ART.md 剑士). */
const NOTCH = 6;
/** 剑圣's weapon in hand: the one given, 轮斩's for the turn, else the one chosen. */
const held = (hand?: WeaponId | null): WeaponId => hand ?? (W.hero && wheelWeapon(W.hero)) ?? heroWeapon() ?? 'great';
/** What each class has in hand. */
const ARMS: Record<string, 'sword' | 'gun' | 'staff' | 'knives' | 'shield'> = { swordsman: 'sword', gunner: 'gun', mage: 'staff', assassin: 'knives', knight: 'shield' };
/** 你的影子's long gun this time (HeroLook `rifle`). */
let rifle = 0;
/** The weapon in hand along +x from the shoulder at the origin (the caller turns it): 11 to 39 px out. */
/** How far the string of a 猎人's bow is drawn this time (BACKLOG 289). */
let bowPull = 0, bowTied = false, /** 终猎's (BACKLOG 299) */ bowBig = 0;
/** The 匕首 as his branch has it, a 史诗's in its place (BACKLOG 292; `far`: the other hand's): a 猎人's on the ends of the bow, a 毒牙's with the drop on the point. */
const tooth = (far = false): void => { const b = lookBranch(); if (b === 'hunter') { if (bowBig) { greatBow(bowBig, bowPull); return; } longBow(bowPull, bowTied, epicEnds(), epicBow()); return; } const own = epicKnife(); if (own) { own(far); if (b === 'venom') { const at = dropAt(); if (at) { px(at[0], at[1], 2, 2, TOXIN); px(at[0] + 1, at[1] + 2, 1, 1, TOXIN); } } } else if (b === 'venom') fangBlade(); else dagger(); };
const offTooth = (): void => (rifle >= 10 && rifle <= 12 ? inkOff() : tooth(true));
function weapon(look: Blade, epic: string | null, swing: boolean, hand: WeaponId | null, h: Hero | null, back = false): void {
  if (rifle) { if (rifle >= 9) inkKnife(rifle); else if (rifle > 4) inkStaff(rifle); else inkRifle(rifle); return; }
  const arms = perClass(ARMS); if (arms === 'shield') { if (h && h === W.hero && nightOn()) nightBlade(); else if (h && h === W.hero && drillOn()) drillBlade(h); else ((h && h === W.hero && heroShape() !== 'ward' && heroShape() !== 'mount' && epicSword()) || sideSword)(); return; } if (arms === 'knives') { g.save(); g.translate(9, 0); tooth(); g.restore(); return; } if (arms === 'staff') { if (lookBranch() === 'summon' && !epicHeld()) forkRing(HEAD); /* a 史诗 has a head of its own (BACKLOG 267) */ drawStaff(); return; }
  if (arms === 'gun') { if (h && inSuit(h) && suitHands(h)) suitGuns(h); else drawGun(h); return; }
  if (look === 'saint') { saintSword(held(hand), game.atime, epic, swing, back); return; } // whichever of the four weapons (BACKLOG 92; 轮斩 96: the turn's)
  if (epic && drawEpicBlade(epic, game.atime, swing)) return; // the worn 史诗 (BACKLOG 130)
  px(5, -1, 4, 2, LEATHER[1]); px(9, -4, 2, 8, LAMP_EDGE); px(9, -4, 1, 6, MARK);
  if (look === 'jagged') {
    // 血刃's jagged greatsword (docs/ART.md M3 落地): a row of teeth on the back, a blood-red groove along the blade
    px(11, -2, 26, 4, IRON[1]); px(11, -2, 26, 1, IRON[0]); for (let i = 0; i < 6; i++) { px(13 + i * 4, -4, 1, 2, IRON[0]); px(14 + i * 4, -3, 1, 1, IRON[1]); }
    px(12, 0, 23, 1, BLOOD); px(11, 1, 26, 1, IRON[2]); px(37, -1, 2, 2, IRON[0]);
  } else if (look === 'rune') {
    // 灵阵师's rune-grooved longsword: a ghost-blue groove down the blade, cut into runes
    px(11, -2, 26, 4, IRON[1]); px(11, -2, 26, 1, IRON[0]); px(11, 1, 26, 1, IRON[2]); px(37, -1, 2, 2, IRON[0]);
    px(13, 0, 21, 1, GHOST); for (let i = 0; i < 5; i++) px(14 + i * 4, -1, 1, 1, GHOST);
  } else {
    px(11, -2, 26, 4, IRON[1]); px(11, -2, 26, 1, IRON[0]); px(11, 1, 26, 1, SCARF[0]); px(37, -1, 2, 2, IRON[0]);
    for (let i = 0; i < NOTCH; i++) { px(13 + i * 4, -2, 1, 1, IRON[2]); px(15 + i * 4, 1, 1, 1, IRON[2]); }
  }
}
/**
 * 降灵 on the blade (BACKLOG 91, docs/ART.md 降灵; no outline): 炎 small lamp-orange flames licking up along it; 冰 a thin
 * ghost-blue white frost along the edge. Drawn in the sword's own frame. 瘟 has nothing on the blade (bubbles round the hero).
 */
function oneAura(aura: CircleKind): void {
  if (aura === 'fire') {
    const t = game.atime;
    for (let i = 0; i < 6; i++) { const f = Math.round(Math.abs(Math.sin(t * 13 + i * 1.7)) * 3); px(13 + i * 4, -4 - f, 2, 2 + f, i % 2 ? '#ff8a2a' : '#ffb347'); }
  } else if (aura === 'ice') { const a = g.globalAlpha; g.globalAlpha = a * 0.75; px(11, -3, 26, 1, '#dfeaff'); for (let i = 0; i < 5; i++) px(14 + i * 5, -4, 1, 1, '#dfeaff'); g.globalAlpha = a; }
}
/** How a likeness is drawn from this sprite (你的影子, BACKLOG 164; the endings' pictures): its own pose, one weapon in hand for 剑圣, no soul fires or chain. */
export interface HeroLook {
  pose: Pose; hand: WeaponId;
  /** 你的影子 of a 枪手 (BACKLOG 225): its long gun in hand; -1 held by the barrel; 2 to 4 the 重炮手's big ones (shadowGuns.ts inkRifle); 5 and 6 a 魔法师's long staff (BACKLOG 270, shadowStaffs.ts inkStaff); from 9 on a 刺客's 匕首, chain and bow (BACKLOG 304, shadowKnives.ts inkKnife). */ rifle?: number;
  /** With the scarf after all (the hero in an ending's picture, BACKLOG 166b); 你的影子's is smoke, drawn apart. */ scarf?: true;
  /** The mark gone out: a plain scar (《斩影》). */ scar?: boolean;
  /** Whose likeness, painted once a frame for each: never the hero (`h` itself has its own picture in the frame), only one drawn many times over. */ of?: object;
}
/** `bare`: only the body, scarf and weapon, no lights, soul fires or afterimages (render/behind.ts, BACKLOG 185). `over` draws last, in the sprite's own frame (it leans, rolls and turns with it), told where the head and the chest are (the 影子孩子's eyes and dots, BACKLOG 163). */
export function drawHero(h: Hero, sx: number, sy: number, over?: (hx: number, hy: number, cx: number, cy: number) => void, as?: HeroLook, bare = false): void {
  // the outfit follows the branch the hero looks like (in the 训练场 still their own); the sword in hand and 血怒's
  // red eyes follow the branch being tried, so a master's passives show while trying them (review 49)
  if (!as && h === W.hero && (drawBlinking(h, sx, sy) || drawTraded(h, sx, sy))) return; // 闪现 (BACKLOG 247)
  rifle = as?.rifle ?? 0;
  const ride = !as && rideOn(h) /* BACKLOG 333 */, p0 = as?.pose ?? heroPose(h), p = !as && dragonFlips(h) ? { ...p0, flip: true } : p0 /* BACKLOG 337 */, t = game.atime, by = Math.round(p.bob + p.crouch), L = p.lean, hero = h === W.hero, gun = perClass(ARMS) === 'gun', knives = perClass(ARMS) === 'knives', wand = perClass(ARMS) === 'staff', plate = perClass(ARMS) === 'shield', lb = lookBranch(), holy = plate && lb === 'paladin', drake = plate && lb === 'dragon', drill = plate && hero && !as && drillOn(), fly = plate && hero && !as && wingOn() /* BACKLOG 332 */, ward = plate && hero && !as && heroShape() === 'ward' && shapeAge().t >= 0.13 && !bodyBusy(h) /* (till then she is fire on her way, BACKLOG 324) */, night = plate && hero && !as && nightOn() /* BACKLOG 323; what 维克多 and 罗兰 lend shows on him too, whatever he wears (326) */, judge = plate && lb === 'judge' || night, iron = gun && lb === 'cannon', kit = gun && lb === 'clock', duo = gun && lb === 'pistol', adept = wand && lb === 'element', bond = wand && lb === 'summon', chrono = wand && lb === 'chrono', hem = adept ? HEM : bond ? LEAF_HEM : chrono ? TICKS : undefined, cut0 = bond ? SHORT : 0, raven = knives && lb === 'raven', venom = knives && lb === 'venom', hunt = knives && lb === 'hunter', look: Look = lb === 'raven' || lb === 'hunter' || lb === 'venom' || lb === 'element' || lb === 'summon' || lb === 'chrono' || lb === 'cannon' || lb === 'clock' || lb === 'pistol' || lb === 'paladin' || lb === 'judge' || lb === 'dragon' ? null : lb;
  const blade: Blade = save.branch === 'blood' ? 'jagged' : save.branch === 'rune' ? 'rune' : save.branch === 'saint' ? 'saint' : null;
  const red = Math.max(save.branch === 'blood' ? rageTier(h) : 0, hero && frenzyBuff() ? 1 : 0); // 暴走 (BACKLOG 90): red the whole time, like 血怒's first tier
  const auras = hero ? possessBuffs().map((b) => b.kind) : [], epic = hero ? epicHeld() : null, swing = h.state === 'move';
  const d = iron ? CANNON_DRESS : kit ? CLOCK_DRESS : duo ? PISTOL_DRESS : gun ? GUN_DRESS : chrono ? CHRONO_DRESS : bond ? BOND_DRESS : wand ? MAGE_DRESS : raven ? RAVEN_DRESS : venom ? VENOM_DRESS : hunt ? HUNT_DRESS : knives ? KNIFE_DRESS : holy ? PALADIN_DRESS : drake ? DRAGON_DRESS : night ? NIGHT_DRESS : judge ? JUDGE_DRESS : plate ? KNIGHT_DRESS : DRESS[look ?? 'none'], x = L * 0.5, hx = Math.round(-3 + L + (p.nod ?? 0)), hy = -37 + by, tw = p.twist ?? 0, armX = Math.round(2 + L * 0.6 + tw * 3), armY = -26 + by;
  const cut = heldAt(p, swordLen(blade === 'saint' ? held(as?.hand) : null)), lit = red || bloodFlare() ? TIP : SCARF[0]; // the sword on its 动作卡 (BACKLOG 238), or null: only the arm turned
  const off = knives ? (cut && (hunt ? !!p.cut?.bare && !p.cut.left?.bare /* one bow, in either hand (BACKLOG 289) */ : !p.cut?.left?.bare || p.toss) ? leftHeld(p, hunt ? BOW : KNIFE) : null) : blade === 'saint' && cut && held(as?.hand) === 'dual' ? leftHeld(p) : null; // 双刀's 短剑, swung by the other hand (BACKLOG 240)
  if (iron) heatPlate(hero && !as); if (plate) wearPlates(holy ? IVORY : drake ? BRONZE : night ? NIGHT_IRON : judge ? BLACK_IRON : null); // (BACKLOG 321)
  const pull = follow(as ? as.of ?? as : h, as ? p.speed * 60 : h.vx * h.face, as ? 0 : h.vz), lag = p.whip ? { x: Math.abs(pull.x) + p.whip, y: pull.y } : pull, breeze = Math.sin(t * 2.2) * 0.8, sway = Math.max(-3, Math.min(6, lag.x / 34)) + breeze;
  const flow = coatFlow(lag.x, lag.y, p);
  /** Into the sprite's own frame: facing, and the turn of a roll or a fall. */
  const turn = (): void => {
    g.scale(p.flip ? -h.face : h.face, 1); if (night) g.scale(NIGHT_BIG, NIGHT_BIG);
    if (p.ball) { g.translate(0, -11); g.rotate(p.rot); } else if (p.rot) { const mid = p.pivot ?? 6; g.translate(0, -mid); g.rotate(p.rot); g.translate(0, mid); }
  };
  const arm = (a: number, f: () => void): void => { if (cut) { inHand(cut, f); return; } g.save(); g.translate(armX, armY); g.rotate(a); f(); g.restore(); };
  const lying = !as && (h.state === 'down' || h.state === 'dead');
  const own = as ? as.of ?? as : h; // whose picture this is
  const sw = p.spin ? t * 22 : p.arm; // the sword arm's angle
  const suited = !as && iron && inSuit(h), up = suited && !lying && !p.ball ? Math.max(0, LIFT - h.z) : 0; // 天降重装 (BACKLOG 217): off the floor on its jets

  const buried = hero && !as && under(h) !== null; // 钻地 (BACKLOG 325)
  g.save(); const back = ride ? rideBack(h, sx) + (h.mkey === 'dragonBreath' && h.mt > 0.3 && h.mt < 0.5 ? 4 : 0) : 0; g.translate(sx - h.face * (Math.round(p.slide ?? 0) + back), sy - up - (p.hop ?? 0) - (as ? 0 : seatOf(h) + (rideSeat(h) || 0) /* (none till the class's pictures are in) */)); if (p.sink) { g.beginPath(); g.rect(-70, -90, 140, 92); g.clip(); g.translate(0, p.sink * 48); } // 影步 (BACKLOG 284)
  g.save(); turn();
  if (suited && !bare && !p.ball && !lying) suitJets(h, x, by);
  if (look === 'rune' && !as && !bare && !p.ball) wisps(t, by, true);
  if (p.spin && !bare && !(as && tinted())) { const a = g.globalAlpha; g.globalAlpha = a * 0.35; for (const back of [0.9, 0.45]) arm(sw - back, () => { weapon(blade, epic, swing, null, h); if (blade === 'saint' && held() === 'light') lightBlade(t, epic); }); g.globalAlpha = a; }
  const glow = (): void => { if (blade === 'saint' && held(as?.hand) === 'light') arm(sw, () => lightBlade(t, epic, p.ext)); if (!bare) arm(sw, () => { for (const k of auras) oneAura(k); if (hero) tombWrap(); if (hero && perClass(ARMS) === 'staff') { staffLight(); if (adept) grains(HEAD); } if (cut && !as) bladeBlood(h); if (judge && !as && !tinted()) verdictBlade(h); /* BACKLOG 331 */ if (drill && !p.cut?.bare && !tinted()) drillLight(h); }); }; // 守墓人 5 件 (BACKLOG 136): several at once; 剑冢 3 件: its soul-fire rings
  const free = (p.drop ?? 0) > 0 || !!p.home; // fallen for good, the sword lies by the hand; 太刀 home in its sheath
  if (cut?.behind && !p.ball && !buried) glow();
  if (plate && hero && !as && !bare && !p.ball && !lying && !tinted() /* no part of his outline */) drawCandles(hx, hy); // behind his head (BACKLOG 321)
  g.restore();

  // 骑士 (BACKLOG 320): the shield where his card has it, or beside the empty hand of a likeness; his sword stuck in the floor while his hands are at something else; the plates falling back
  const shield = p.shield ?? { x: Math.round(x) + (p.kneel ? 12 : 10), y: (p.kneel ? -19 : -16) + by, wide: 0.9, tilt: 0 }, jolt = p.rattle ?? 0, stuck = !(hero && !as && heldNow()?.walks) /* 祈祷 on his feet (BACKLOG 330) */ && (h.state === 'charge' || (swing && (h.mkey === 'lightHammer' || h.mkey === 'revive' || h.mkey === 'pray')));
  const solid = g.globalAlpha; if (ride) g.globalAlpha = solid * rideSolid(h); // (BACKLOG 333)
  figure(own, (pix: Pix) => {
    if (buried) { mound(h); return; } // 钻地 (BACKLOG 325)
    const shielded = (): void => { if (!plate) return; pix.cloth = false; if (night) { if (p.shield && !shield.back) (shield.flat ? nightFlat(shield.x, shield.y) : nightPanel(shield.x, shield.y + Math.round(p.bob), shield.wide, shield.tilt)); return; } const y = shield.y + Math.round(p.bob); const lamp = hero && !as ? giftNow() : null, own = hero && !as && !ward && !drill && !ride ? epicShield() : null; if (own) { if (shield.flat) epicFlat(shield.x, y); else own(shield.x, y, shield.wide, lamp, shield.tilt); } /* BACKLOG 328 */ else if (shield.flat) (holy ? towerFlat : ward ? kiteFlat : judge ? brokenFlat : shieldFlat)(shield.x, y); else if (holy) towerShield(shield.x, y, shield.wide, lamp, shield.tilt, hero && !as ? undefined : 0); else if (judge) brokenShield(shield.x, y, shield.wide, lamp, shield.tilt); else if (ward) kiteShield(shield.x, y, shield.wide, lamp, shield.tilt); else if (drake || drill) scaledShield(shield.x, y, shield.wide, lamp, shield.tilt, drill || fly || ride); else roundShield(shield.x, y, shield.wide, lamp, shield.tilt); if (hero && !as && !shield.back && !shield.flat) shieldKegs(h, shield.x, y, shield.wide, shield.tilt); /* 黄铜 5 件 (BACKLOG 327) */ };
    robeCloth(chrono ? CLOAK : bond ? MOSS : undefined);
    const swap = (p.cut?.swap ?? 0) > 0.5, soft = (on: boolean): void => { pix.cloth = on; }; // 换 (BACKLOG 251): the staff in the other hand
    if (p.ball) {
      const epicFace = plate && !night && !ward && !drill && hero && !as ? epicShield() : null, inBall = epicFace ? (): void => { g.save(); g.translate(5, holy ? 16 : 4); g.scale(0.95, holy ? 0.8 : 0.95); epicFace(0, 0, 1, giftNow(), 0); g.restore(); } : undefined; // a 史诗's shield in the place of his (BACKLOG 328)
      g.save(); g.scale(h.face, 1); if (!as || as.scarf) scarfTail(-5, -15, Math.max(lag.x, 90), 0, t); g.restore();
      turn(); if (iron) cannonBall(EYE); else if (kit) clockBall(EYE); else if (duo) pistolBall(EYE); else if (gun) gunBall(EYE); else if (wand) mageBall(EYE, () => { g.save(); g.translate(-3, 7); g.rotate(-0.75); g.translate(-9, 0); if (bond && !epicHeld()) forkRing(HEAD); drawStaff(); g.restore(); }, adept ? ballHem : bond ? ballCord : undefined, chrono ? ballGlass : undefined); else if (raven) ravenBall(tooth); else if (venom) venomBall(tooth); else if (hunt) hunterBall(epicEnds(), epicBow()); else if (knives) knifeBall(tooth); else if (holy) paladinBall(hero && !as ? giftNow() : null, inBall); else if (drake) { dragonBall(hero && !as ? giftNow() : null, ward, inBall, fly); if (fly) wingBall(); } else if (night) nightBall(); else if (judge) judgeBall(hero && !as ? giftNow() : null, inBall); else if (plate) knightBall(hero && !as ? giftNow() : null, inBall); else ball(look, red > 0); return;
    }
    if (free && !p.home) { const q = p.drop!; g.save(); g.scale(h.face, 1); if (knives) g.translate(8, -9 + 8 * q * q); else g.translate(-26, -8 + 9 * q * q); g.rotate(0.5 * q * (1 - q)); weapon(blade, epic, false, null, h); g.restore(); }
    turn(); if (ride) { pix.cloth = false; rideHer(h, sx, false); pix.cloth = true; }
    const inTheHand = (): void => { if (p.cut?.bare) return; if (p.twirl) { g.translate(9, 0); g.rotate(p.twirl); g.translate(-9, 0); } weapon(blade, epic, swing, off ? 'tachi' : as?.hand ?? null, as ? null : h, !p.spin && Math.cos(sw) < -0.5); }, left = off && knives ? (): void => { if (p.toss) tossed(off, p.toss, offTooth); else inHand(off, () => { g.translate(9, 0); offTooth(); }); if (!hunt && !p.toss) sleeveBlade(off.hand, bones(Math.round(x) - 5, -26 + by, ...off.hand, 4, 4, null), true); } : null, inFront = !!off && (!!p.toss || off.hand[0] > x + 6), slung = hunt && !free && !!cut && !!p.cut?.bare && !left; if (hunt) bowBig = as ? 0 : greatLen(h); if (hunt) bowTied = !as && h.mkey === 'brand'; if (hunt) bowPull = !as && cut && !p.cut?.bare ? drawn(h, cut.hand, emptyHand(p, Math.round(x), by, cut)) : 0; // the 刺客's other one: behind the chest, but where it is held out ahead (BACKLOG 286)
    if (cut?.behind && !free) { pix.cloth = false; inHand(cut, inTheHand); pix.cloth = true; } // swung into the picture: behind it all
    if (!left && off?.behind) { pix.cloth = false; inHand(off, () => offSword(epic)); pix.cloth = true; }
    if (hunt) { hunterBack(x, by, sway, hero && !as); if (slung) { pix.cloth = false; g.save(); g.translate(Math.round(x) - 6, -22 + by); g.rotate(-1.2); longBow(0, false, epicEnds(), epicBow()); g.restore(); pix.cloth = true; } }
    if (night) { pix.cloth = false; nightWings(h, x, by); nightBox(x, by); pix.cloth = true; } else if (judge) { pix.cloth = false; reliquary(x, by, sway, hero && !as); pix.cloth = true; if (!lying) chainTail(x, by, sway, !!p.kneel); } else if (fly && !p.back) { pix.cloth = false; wingsBack(h, p, x, by, hx, hy); pix.cloth = true; } else if (drake && !fly) { pix.cloth = false; spearBack(x, by); if (hero && !as && (ward || drill || ride)) epicBack(x, by); pix.cloth = true; } // (BACKLOG 322, 324)
    if (raven) ravenTails(x, by, sway); if (!iron && !kit && !duo && (!as || as.scarf) && !(hunt && Math.abs(lag.x) < 60 && !lying) /* tucked into the cloak */) (raven ? smokeScarf : scarfTail)(hx - 1, hy + 9, knives && !p.over ? Math.max(lag.x, airy(t)) : lag.x, lag.y, t, lying, p.over, plate && !night ? END : undefined);
    if (plate) { if (shield.back) shielded(); if (p.cut?.bare) { if (night) { /* his blade is no thing to sheathe: it hangs down his back */ g.save(); g.translate(Math.round(x) - 8, -50 + by); g.rotate(Math.PI / 2 + 0.06); nightBlade(); g.restore(); } else if (drill) { if (stuck) drillStuck(); else drillBack(x, by); } else if (stuck) drawStuckSword(); else scabbard(x, by); } if (drill && !lying) scabbard(x, by); /* (his own is home) */ shoulder(Math.round(x) + 3 - 3 * tw, by - jolt, true); pix.cloth = true; }
    if (chrono && !lying && h.mkey !== 'turnBack' /* in front of him, render/staffMarks.ts */) { pix.cloth = false; hourglass(hx, hy, sway); pix.cloth = true; } // (BACKLOG 254)
    if (look === 'blood') cloak(x, by, sway, t);
    if (look === 'saint') { saintCoat(x, by, sway, true); if (!lying) wornBack(Math.round(x), by, as?.hand); ponytail(hx, hy, lag.x, lag.y, t, lying); }
    if (suited) { suitBack(x, by, h); scarfTail(hx - 1, hy + 9, lag.x, lag.y, t, lying); }
    else if (iron) { rack(x, by, sway, h.state === 'guard' || h.state === 'charge' || (h.state === 'move' && (h.mkey === 'bigShot' || h.mkey === 'starCannon')), h.state === 'move' && h.mkey === 'gatling'); if (!as || as.scarf) scarfTail(hx - 1, hy + 9, lag.x, lag.y, t, lying); } // the scarf over the iron on the back
    else if (kit) { pack(x, by, sway, t, hero && !as && !!musterNow()); if (!as || as.scarf) scarfTail(hx - 1, hy + 9, lag.x, lag.y, t, lying); }
    else if (duo) { if (!as || as.scarf) scarfTail(hx - 1, hy + 9, lag.x, lag.y, t, lying); cape(x, by, sway, flow); } // the short cape over the long scarf, or it is hardly seen
    else if (gun) gunCoat(x, by, sway, flow, true, !!p.kneel); else if (look === 'rune') longCoat(x, by, sway, true, !!p.kneel); else if (wand) robe(x, by, p, sway, lag.y, true, hem, cut0); else if (look !== 'saint' && !knives && !plate) skirt(x, by, d, sway, true);
    if (cut && wand) { const [u, v] = swap ? cut.hand : emptyHand(p, Math.round(x), by, cut); robeArm(Math.round(x) - 1 - 3 * tw, -26 + by, u, v, true, soft, adept ? GLOVES[swap ? 'near' : 'far'] : undefined, bond ? cordCol() : undefined); } else if (cut) emptyArm(p, Math.round(x), by, d, cut, look === 'rune', look === 'blood' ? lit : null);
    else if (look === 'rune' && !p.kneel) runeArm(x, by, sway); else if (gun && p.far) { reachArm(p, Math.round(x), by, d.sleeve); if (duoHands()) farGun(p, Math.round(x), by); } else { farArm(p, Math.round(x), by, d); if (knives && !p.kneel && !hunt && rifle !== 9) { pix.cloth = false; g.save(); g.translate(Math.round(x) - 7, -16 + by); g.rotate(rifle ? 2.5 : 1.8); offTooth(); g.restore(); pix.cloth = true; } }
    if (left && !inFront) { pix.cloth = false; left(); pix.cloth = true; }
    if (plate && cut) shieldArm(Math.round(x) - 1 - 3 * tw, -26 + by, emptyHand(p, Math.round(x), by, cut), night ? NIGHT_IRON : drake ? BRONZE : undefined); if (plate && cut && (shield.back || night)) gauntlet(emptyHand(p, Math.round(x), by, cut)); if ((ward || drill) && cut) reins(emptyHand(p, Math.round(x), by, cut), sway);
    if (!ride) { legs(p, by, d.legs, false); if (plate) greaves(p, by, false, jolt); } /* (behind her) */ legs(p, by, d.legs, true); if (plate) greaves(p, by, true, jolt); if (duo) spurs(p);
    torso(x, by, d, sway, !!p.kneel, as?.scar, !gun && !wand && !knives && !plate, tw * 2); if (plate) { cuirass(x, by, tw * 2, sway, !!p.kneel, !!as?.scar, jolt); if (holy) tabard(x, by, tw * 2, sway, !!p.kneel); if (drake) scales(x, by, tw * 2, !!p.kneel); if (night) nightCrack(...markAt(!!p.kneel, Math.round(x) + Math.round(tw * 2), by)); else if (judge) chainAcross(x, by, tw * 2); if ((p.liftA ?? 0) > 8) { legs(p, by, d.legs, true); greaves(p, by, true, jolt); } }
    if (iron) { breastplate(x, by); const [mx, my] = markAt(!!p.kneel, x, by); if (!as?.scar) mark(mx, my); tassets(x, by, sway, !!p.kneel); lantern(Math.round(x) - 5, by, sway); if ((p.liftA ?? 0) > 8) legs(p, by, d.legs, true); }
    else if (kit) { apron(x, by, sway, !!p.kneel); const [mx, my] = markAt(!!p.kneel, x, by); if (!as?.scar) mark(mx, my); lantern(Math.round(x) - 6, by, sway); if ((p.liftA ?? 0) > 8) legs(p, by, d.legs, true); }
    else if (duo) { capeFront(x, by); const [mx, my] = markAt(!!p.kneel, x, by); if (!as?.scar) mark(mx, my); lantern(Math.round(x) - 6, by, sway); if ((p.liftA ?? 0) > 8) legs(p, by, d.legs, true); }
    else if (gun) { bandolier(x, by); const [mx, my] = markAt(!!p.kneel, x, by); if (!as?.scar) mark(mx, my); gunCoat(x, by, sway, flow, false, !!p.kneel); lantern(Math.round(x) - 5, by, sway); if ((p.liftA ?? 0) > 8) legs(p, by, d.legs, true); } // a kick comes out from under the coat
    else if (wand) { robeFront(x, by, tw * 2); robe(x, by, p, sway, lag.y, false, hem, cut0); lantern(Math.round(x) - 3, by, sway); if (adept) highCollar(hx, hy, ROBE, IRON[0]); /* the hood let down inside it */ else hood(hx, hy, sway, lag.y); } else if (look === 'rune') longCoat(x, by, sway, false, !!p.kneel); else if (look === 'saint') { saintCoat(x, by, sway, false); if (!lying) wornHip(Math.round(x), by, p.home ? 'great' : as?.hand); } else if (knives) { if (hunt) hunterFront(x, by, sway); else { leathers(x, by, sway, beltLeft(hero && !as)); if (cut) sheathed(x, by, !!p.cut?.bare, !!p.cut?.left?.bare && !p.toss); } if (raven) ravenFront(x, by); if (venom) venomFront(x, by, hero && !as); if ((p.liftA ?? 0) > 8) legs(p, by, d.legs, true); } else if (!p.kneel && !plate) skirt(x, by, d, sway, false);
    if (p.back) { backCoat(x, by, look, raven ? RAVEN_DRESS : venom ? VENOM_DRESS : hunt ? HUNT_DRESS : knives ? KNIFE_DRESS : holy ? PALADIN_DRESS : judge ? JUDGE_DRESS : drake ? DRAGON_DRESS : plate ? KNIGHT_DRESS : undefined); if (judge && !night) reliquary(x, by, sway, hero && !as, true); if (look === 'blood') cloak(x + 4, by, sway, t); }
    pix.cloth = false;
    if (night) nightHelm(hx, hy, !!p.back); else if (p.back) backHead(hx, hy); else if (iron) cannonHead(hx, hy, EYE); else if (kit) clockHead(hx, hy, EYE); else if (duo) head(hx, hy, EYE); else if (gun) gunHead(hx, hy, EYE); else if (knives) knifeHead(hx, hy, EYE, p.look); else head(hx, hy, red ? BLOOD : EYE);
    if (p.back && look === 'saint') ponytail(hx + 3, hy, lag.x, lag.y, t, lying); if (plate) gorget(hx, hy); else scarfKnot(hx, hy, !!p.kneel); if (gun && p.far && p.far[1] < -30) farHand(p, Math.round(x), by); // up at the hat
    if (suited) suitGatling(x, by, h);
    if (left) { if (inFront && !p.toss) left(); } else if (off && !off.behind) inHand(off, () => offSword(epic));
    if (cut) { if (!cut.behind && !free) inHand(cut, inTheHand); pix.cloth = true; if (wand) { const [u, v] = swap ? emptyHand(p, Math.round(x), by, null) : cut.hand; robeArm(armX, armY, u, v, false, soft, adept ? GLOVES[swap ? 'far' : 'near'] : undefined); } else swordArm(cut, armX, armY, d, look === 'blood' ? lit : null, (on) => { pix.cloth = on; }); pix.cloth = false; if (knives && !hunt && !p.cut?.bare) sleeveBlade(cut.hand, bones(armX, armY, ...cut.hand, 4, 4, null), false); if (raven) armChain(armX, armY, cut.hand, sway); }
    else arm(sw, () => {
      inTheHand();
      pix.cloth = true; sleeve(d, look === 'blood'); pix.cloth = false; px(7, -2, 3, 4, SKIN[0]); px(7, 1, 3, 1, SKIN[1]);
      if (look === 'blood') armRunes(lit);
    });
    if (plate) { if (cut) gauntlet(cut.hand); shoulder(armX - 1, by - jolt, false); } if (!shield.back) shielded();
    if (iron) { shoulderPlate(armX - 2, by); scarfKnot(hx, hy, !!p.kneel); if (suited) suitFront(x, by, h); } else if (gun && !duo) shoulderFlap(armX - 2, by); else if (knives) { if (hunt) furRing(hx, hy, flung(h)); else shoulderCap(armX - 2, by); scarfKnot(hx, hy, !!p.kneel); if (hunt && !p.back && !as?.scar) hunterMark(...markAt(!!p.kneel, Math.round(x) + Math.round(tw * 2), by)); if (venom) rag(hx, hy); if (left && p.toss) left(); } else if (!duo && !wand && !plate && look !== 'saint') pauldron(armX - 3, by + 2); // clear of the chin (BACKLOG 241)
    if (fly) { if (p.back) wingsBack(h, p, x, by, hx, hy); wingHead(h, p, hx, hy); } // (BACKLOG 332)
    if (ride) { const q = emptyHand(p, Math.round(x), by, cut); reinsOf(h, q[0], q[1], sx, !!giftNow()?.v); gauntlet(q); rideHer(h, sx, true); } // (BACKLOG 333)
    // on his feet, whatever arm or pauldron is before the chest (BACKLOG 313b: the three things that make him the hero are never covered)
    if (!gun && !hunt && !p.back && !as && (h.state === 'idle' || h.state === 'walk' || h.state === 'run')) markOver(...markAt(!!p.kneel, Math.round(x) + Math.round(tw * 2), by), d.coat[2]); if (night && !p.back) nightCrack(...markAt(!!p.kneel, Math.round(x) + Math.round(tw * 2), by)); // (over the arm)
  }, undefined, night || ride ? BOSS_FRAME : undefined, hero && !as && wand && crystalNow()?.full ? GLOW : undefined); if (ride) g.globalAlpha = solid;
  if (buried) { g.restore(); return; } // no light of his either

  g.save(); turn();
  if (bare) { if (!p.ball && !cut?.behind && !free) glow(); g.restore(); g.restore(); return; } // 光剑's blade is all light
  if (!p.ball) {
    const a = g.globalAlpha;
    // the mark's light through the cloth: none on a silhouette or on the shadow
    if (look !== 'saint' && !p.back && !as?.scar && !tinted() && !shadesNow()) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * (0.1 + 0.05 * Math.sin(t * 3)); const [mx, my] = markAt(!!p.kneel, x + tw * 2, by); px(mx - 3, my - 3, 7, 7, MARK); px(mx - 2, my - 4, 5, 9, MARK); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; }
    if (drake && hero && !as && !p.back && !tinted()) bodyGlow(h, ...markAt(!!p.kneel, Math.round(x) + Math.round(tw * 2), by), hx, hy); // 人龙一体 (BACKLOG 337)
    // 血怒: the eyes glow blood red (docs/ART.md), brighter in the deeper tier
    if (red && !p.back) { g.globalAlpha = a * (red > 1 ? 0.6 : 0.35); px(hx + 3, hy + 3, 1, 2, BLOOD); px(hx + 5, hy + 3, 1, 2, BLOOD); px(hx + 6, hy + 3, 1, 2, BLOOD); g.globalAlpha = a; }
    if (auras.includes('ice')) { g.globalAlpha = a * 0.6; px(cut ? cut.hand[0] - 3 : 2 + L * 0.6, cut ? cut.hand[1] - 3 : -27 + by, 5, cut ? 6 : 8, '#dfeaff'); g.globalAlpha = a; } // 降灵 (BACKLOG 91): 冰 frosts the sword arm over
    if (look === 'rune' && !as && !p.kneel) { if (cut) { const [ux, uy] = emptyHand(p, Math.round(x), by, cut); chain(ux + 10 + sway * 0.4, uy + 16, sway, t); } else chain(x, by, sway, t); }
    if (duo && !p.kneel) beltRounds(x, by); if (venom && hero && !as && h.state === 'idle') drawBreath(hx, hy);
    if (adept && hero && !as && cut && h.state === 'idle') { const [u, v] = emptyHand(p, Math.round(x), by, cut); palmFire(u, v); } // 元素师 at rest (BACKLOG 252)
    if (bond && cut) { const [u, v] = (p.cut?.swap ?? 0) > 0.5 ? cut.hand : emptyHand(p, Math.round(x), by, cut); cordHand(u, v); if (hero && !as) noteCord(u, v); } // the lines begin there (BACKLOG 253)
    if (bond && hero && !as) shoulderLight(h, Math.round(armX) - 14, Math.round(armY) - 4); // 引路灯 (BACKLOG 267)
    if (look === 'saint') sheathLight(Math.round(x), by);
    if (!cut?.behind && !free) glow();
    if (look === 'rune' && !as) wisps(t, by, false);
  }
  if (plate && hero && !as) drawHeldHand();
  if (h.state === 'charge') { if (plate) { /* his sword in the floor is part of him (BACKLOG 320) */ } else if (duo) drawAim(by); else if (gun) drawStarCharge(by); else if (save.cls === 'assassin') drawBowCharge(by, cut ? [cut.hand[0], cut.hand[1]] : null); /* BACKLOG 296 */ else drawCharge(L, by, cut, p.home ? sheathedHeld : undefined); }
  if (hero && !as && !p.ball && !LAID.has(h.state)) drawShield(); // 水晶 full (BACKLOG 247)
  if (hero && !as) drawGuard(armX, armY, p.arm, perClass(ARMS), cut ? (f) => inHand(cut, f) : undefined); // 格挡 (BACKLOG 112)
  if (p.ball) over?.(0, -8, -3, 0); else over?.(hx, hy, x, -24 + by);
  g.restore();
  if (look === 'rune' && !as && p.ball) { g.save(); g.scale(h.face, 1); g.translate(0, 9); wisps(t, 0, false); g.restore(); } // rolling, the soul fires keep up with the ball
  g.restore();
}
