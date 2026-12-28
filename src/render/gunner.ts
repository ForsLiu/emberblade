// 枪手's looks so far (BACKLOG 202, docs/ART.md M8): the revolver in hand, how the body holds it, the bullets, the 弹巢 on the
// HUD. What the body wears is render/gunnerOutfit.ts (BACKLOG 206).
import { game, W, save } from '../logic/state';
import { lookBranch, skillSpec } from '../logic/branch';
import { magNow } from '../logic/gunner';
import { aceIn } from '../logic/pistolGear';
import { drawHome, drawSix } from './pistolGear';
import { clamp } from '../logic/util';
import { ammoCol, kindsNow } from '../logic/ammo';
import { rainNow } from '../logic/chamber';
import { drawTwist } from './chamber';
import { chargeNow } from '../logic/draw';
import { MOUTH } from '../logic/heavy';
import { bombing, suitNow } from '../logic/exosuit';
import { BARREL } from '../logic/gunner';
import { SPINS } from '../logic/twin';
import { VW } from '../logic/consts';
import { footRing } from './draw';
import type { BeamFx, GrenadeProj, GunFx, Hero, MortarProj, WaveProj } from '../logic/types';
import type { Pose } from './heroPose';
import { ell, g, px } from './gfx';
import { drawLight } from './clearView';
import { drawEpicGun, epicGunHeld } from './epicGuns';
import { cx, S } from './screen';

const STONE = '#8a8a9c', STONE_DK = '#565668', STONE_LT = '#b4b4c4', BRASS = '#b08d57', WOOD = '#6b4a2f', WOOD_LT = '#94693f', WOOD_DK = '#4a3020', STAR = '#fff6d8', GOLD = '#ffd36b', FIRE = '#ff8a2a';

/** The skill being held to charge, if any. */
const aiming = (): string | undefined => chargeNow()?.k;
/** How long the gun takes to turn round in the hand before the 枪托 lands (s). */
const BUTT_TURN = 0.1;
/** The hero swings the 枪托: a third blow with a box and no bullet. */
const butting = (h: Hero | null): boolean => h?.state === 'move' && h.mkey === 'atk3' && !!h.move?.hits;

/** The revolver along +x from the shoulder at the origin (the caller turns it): barrel, 弹巢, grip, 11 px; turned round for the 枪托; the 弹巢 swung out while loading. */
export function drawGun(h: Hero | null): void {
  if (butting(h)) { // held by the barrel, the grip out in front
    const u = h!.mt / BUTT_TURN; if (u < 1) { g.save(); g.translate(9, 0); g.rotate(-Math.PI * u); g.translate(-9, 0); revolver(false); g.restore(); return; } // half a turn in the hand
    if (epicGunHeld()) { g.save(); g.translate(29, 0); g.scale(-1, 1); drawEpicGun(); g.restore(); return; } // a 史诗 (BACKLOG 212): the same gun the other way round, its grip out in front
    px(6, -1, 6, 2, STONE); px(6, -1, 6, 1, STONE_LT); px(12, -3, 5, 5, STONE_DK); px(12, -2, 4, 3, BRASS); px(12, -2, 4, 1, GOLD); px(17, -4, 4, 5, WOOD_LT); px(20, -4, 4, 7, WOOD_LT); px(22, -2, 4, 8, WOOD_LT); px(22, 4, 4, 2, WOOD); px(17, 0, 3, 1, WOOD); px(25, -1, 1, 6, BRASS); return;
  }
  const k = h?.state === 'move' ? h.mkey : null, load = k === 'reload';
  if (k === 'bigShot') { // the folding cannon on the shoulder (BACKLOG 205)
    g.save(); g.translate(4, 0); px(-2, -6, 5, 7, WOOD); px(-2, -6, 5, 2, BRASS); px(3, -9, 17, 10, STONE_DK); px(3, -9, 17, 2, STONE_LT); px(3, -7, 17, 3, STONE); px(8, -10, 3, 12, BRASS); px(20, -11, 5, 14, STONE_DK); px(20, -11, 5, 2, STONE); px(24, -8, 1, 8, '#10142a'); px(5, 1, 3, 5, WOOD_DK); g.restore(); return;
  }
  if (k === 'flamer') { // a brass tank under the arm, a long nozzle
    px(-3, 0, 10, 8, BRASS); px(-3, 0, 10, 2, GOLD); px(1, 0, 2, 8, STONE_DK); px(7, 1, 11, 4, STONE_DK); px(7, 1, 11, 1, STONE_LT); px(18, 0, 4, 6, BRASS); px(21, 1, 1, 4, '#10142a'); px(9, 5, 2, 4, WOOD); return;
  }
  if (k === 'gatling') { gatling(h!); return; }
  if (k === 'mortar') { mortarTube(h!); return; }
  if (k === 'starCannon' || (h?.state === 'charge' && aiming() !== 'deadeye')) { starGun(); return; }
  if (h?.state === 'guard' && lookBranch() === 'cannon') { // 重炮手: the cannon's barrel itself across the front
    g.save(); acrossGun(); px(-14, -4, 26, 8, STONE_DK); px(-14, -4, 26, 2, STONE_LT); px(-14, -2, 26, 3, STONE); px(-6, -5, 3, 10, BRASS); px(4, -5, 3, 10, BRASS); px(12, -6, 4, 12, STONE_DK); px(12, -6, 4, 2, STONE); px(15, -3, 1, 6, '#10142a'); g.restore(); return;
  }
  if (h?.state === 'guard' && lookBranch() === 'pistol') { // 双枪客: the two crossed in front
    for (const a of [0.75, -0.75]) { g.save(); g.translate(11, 0); g.rotate(a); g.translate(-15, 0); revolver(false); g.restore(); } return;
  }
  if (h?.state === 'guard') { g.save(); acrossGun(); g.translate(-13, 0); revolver(false); g.restore(); return; }
  const end = k === 'fanfire' ? h!.move?.shots?.at(-1)?.t : undefined, u = end === undefined ? 0 : clamp((h!.mt - end - 0.06) / 0.17, 0, 1);
  if (u > 0 && u < 1) { g.save(); g.translate(10, 1); g.rotate(-Math.PI * 2 * u); g.translate(-10, -1); revolver(false); g.restore(); return; } // 快枪 done: once round the finger (playtest 206)
  revolver(load);
}
/** 加特林 (BACKLOG 214): six barrels in a bundle at the hip, turning (which three are in the light goes round), a brass drum under it. */
function gatling(h: Hero): void {
  const n = Math.floor(h.mt * 40) % 3, live = h.mt >= (h.move?.hold?.from ?? 0);
  px(0, 0, 8, 9, STONE_DK); px(0, 0, 8, 2, STONE); px(1, 8, 8, 7, BRASS); px(1, 8, 8, 1, GOLD); px(3, 10, 1, 4, WOOD_DK); px(6, 10, 1, 4, WOOD_DK); px(-3, 2, 3, 4, WOOD);
  px(8, 0, 19, 9, '#10142a'); for (let i = 0; i < 3; i++) px(8, 1 + i * 3, 19, 2, (i + n) % 3 === 0 ? STONE_LT : (i + n) % 3 === 1 ? STONE : STONE_DK);
  px(12, 0, 2, 9, BRASS); px(23, 0, 3, 9, BRASS); if (live) for (let i = 0; i < 3; i++) px(26, 1 + i * 3, 2, 2, (i + n) % 3 ? FIRE : GOLD); // the mouths glow
}
/** 迫击炮: a short fat tube stood on the floor in front, aslant to the sky, on two legs; it jumps as it fires. */
function mortarTube(h: Hero): void {
  const f = h.move?.barrage?.t ?? 0, dn = h.mt > f && h.mt < f + 0.1 ? 3 : 0;
  g.save(); g.translate(18, 22 + dn); g.rotate(-1.2); px(-4, -6, 24, 11, '#10142a'); px(-3, -5, 22, 9, STONE_DK); px(-3, -5, 22, 2, STONE_LT); px(-3, -3, 22, 3, STONE); px(3, -6, 3, 11, BRASS); px(16, -7, 5, 13, STONE_DK); px(16, -7, 5, 2, STONE); px(20, -4, 1, 8, '#10142a'); g.restore();
  px(12, 22, 15, 3, STONE_DK); px(12, 22, 15, 1, BRASS); px(25, 13, 2, 10, STONE_DK);
}
/** 星光炮: the thick barrel on the shoulder drawn out to its full length, a star-gold line down it. */
function starGun(): void {
  g.save(); g.translate(2, 0); px(-4, -6, 7, 7, WOOD); px(-4, -6, 7, 2, BRASS); px(3, -9, 21, 11, STONE_DK); px(3, -9, 21, 2, STONE_LT); px(3, -7, 21, 3, STONE); px(4, -3, 19, 1, GOLD); px(8, -10, 3, 13, BRASS); px(16, -10, 3, 13, BRASS); px(24, -11, 6, 15, STONE_DK); px(24, -11, 6, 2, STONE); px(29, -8, 1, 9, STAR); px(5, 2, 3, 5, WOOD_DK); g.restore();
}
/** 双枪客's other revolver, in the far hand (`p.far`); not while that hand is at something else. */
export function farGun(p: Pose, x: number, by: number): void {
  if (p.noGun) return; const [u, v] = p.far!; g.save(); g.translate(x + u, v + by); if (p.farBack) g.scale(-1, 1); g.rotate(p.farTurn ?? 0); g.translate(-9, -2); revolver(false); g.restore();
}
/** From the shoulder's frame into a gun's held across the front, its middle in the hand (格挡). */
export const acrossGun = (): void => { g.translate(11, 0); g.rotate(-0.6); };
/** Frame, 弹巢, barrel and grip, 14 px. */
function revolver(load: boolean): void {
  if (drawEpicGun()) { if (load) { const s = Math.floor(game.atime * 14) % 2; px(11, 3, 4, 3, BRASS); px(12 + s, 4, 1, 1, STONE_DK); } return; } // a 史诗 (BACKLOG 212)
  px(8, 0, 3, 3, WOOD); px(8, 3, 2, 2, WOOD_DK); px(9, -3, 1, 2, BRASS); // grip, hammer
  px(10, -2, 5, 4, STONE_DK); px(15, -2, 7, 2, STONE); px(15, -2, 7, 1, STONE_LT); px(20, -3, 1, 1, STONE_LT); // frame, barrel, sight
  if (load) { const s = Math.floor(game.atime * 14) % 2; px(11, 2, 4, 4, BRASS); px(12 + s, 3, 1, 1, STONE_DK); px(13 - s, 4, 1, 1, STONE_DK); }
  if (lookBranch() === 'clock') { px(20, -4, 4, 2, BRASS); px(20, 0, 4, 2, BRASS); px(20, -4, 2, 6, BRASS); px(20, -4, 4, 1, GOLD); } // 发条师's has the jaws of a wrench at its end
  if (!load) { px(11, -2, 3, 4, BRASS); px(11, -2, 3, 1, GOLD); px(12, 0, 1, 1, STONE_DK); }
}

/** The body holding a gun, over the 剑士's pose `p`; `walk` puts the legs in a walking step. */
export function gunPose(h: Hero, p: Pose, walk: () => void): void { onePose(h, p, walk); if (duoHands()) duoPose(h, p); }
/** A gun in each hand: 双枪客, and whoever tries 杰西's in the 训练场 (the outfit stays their own, BACKLOG 227). */
export const duoHands = (): boolean => save.branch === 'pistol';
/** 双枪客 (BACKLOG 209) over it: the far hand has a gun too, low and ready, or up beside the other as they fire by turns. */
function duoPose(h: Hero, p: Pose): void {
  const k = h.state === 'move' ? h.mkey : null, s = h.move?.shots, t = h.mt;
  if (h.state === 'guard') { p.noGun = true; return; }
  if (k === 'twinChamber') { p.farBack = !rainNow(); return; }
  if (k === 'gunDance' || k === 'twinRun') { p.farBack = true; return; } // one gun either way (BACKLOG 216)
  if (k === 'deadeye' || h.state === 'charge') { p.noGun = true; return; } // both hands to the one gun
  if (['down', 'dead', 'getup', 'air', 'hurt'].includes(h.state) || p.ball || p.kneel) return;
  if (h.state === 'idle') { p.crouch += 1; p.legA = 5; p.legB = -5; p.far = epicGunHeld() ? [13, -22] : [11, -18]; p.farTurn = epicGunHeld() ? -0.12 : 0.35; return; } // a pair of 史诗 held apart, or they tangle (playtest 223)
  if (k && ['grenade', 'kick', 'reload', 'windup', 'turret', 'bees', 'ironGuard', 'overload', 'bigShot', 'flamer', 'gatling', 'mortar', 'starCannon'].includes(k)) { p.noGun = true; return; }
  if (k && (k === 'atk1' || k === 'atk2' || (k === 'atk3' && s))) {
    const at = s![1]?.t ?? 0, b = t >= at + 0.034 ? clamp(1 - (t - at - 0.034) / 0.12, 0, 1) : 0; p.far = [14 - Math.round(3 * b), -25 - Math.round(3 * b)]; p.farTurn = -0.4 * b; return;
  }
  if (k === 'fanfire') { const odd = Math.floor((t - 0.12) / 0.07) % 2; p.arm = odd ? -0.25 : 0.05; p.far = [14, odd ? -25 : -28]; p.farTurn = odd ? 0 : -0.3; return; }
  if (k === 'hover') { const odd = Math.floor(t / 0.098) % 2; p.far = [12, -22]; p.farTurn = odd ? 0.55 : 0.8; return; }
  if (k === 'spinKick' && t >= 0.22) { p.far = [11, -32]; p.farTurn = -0.85; return; }
  if (k === 'air') { p.far = [12, -22]; p.farTurn = 0.55; return; }
  p.far = epicGunHeld() ? [13, -23] : [12, -21]; p.farTurn = epicGunHeld() ? -0.12 : 0.15;
}
/** 致命一枪: down low on a long stance, both hands to the gun, the eye along the barrel. */
function aimPose(p: Pose, sway: number): void { p.crouch = 8; p.lean = 3; p.arm = -0.02 + sway; p.far = [15, -24]; p.legA = 11; p.legB = -10; }
function onePose(h: Hero, p: Pose, walk: () => void): void {
  if (h.state === 'run' && !suitNow()) p.arm = 0.6;
  if (h.state === 'guard') { p.arm = -0.1; p.far = [9, -21]; }
  if (h.state === 'charge' && aiming() === 'deadeye') { const c = chargeNow()!, b = c.full ? 0 : Math.sin(h.st * 9) * 0.02 * (1 - c.p); aimPose(p, b); return; } // 致命一枪 (BACKLOG 216): the gun settles as it is aimed
  if (h.state === 'charge') { const c = Math.sin(h.st * 50) * 0.012; p.crouch = 4; p.lean = 2; p.arm = -0.03 + c; p.far = [14, -23]; p.legA = 9; p.legB = -9; return; } // 星光炮 (BACKLOG 214): braced on a wide stance, trembling
  if (h.state !== 'move' || !h.move) return;
  const k = h.mkey, t = h.mt, d = h.move;
  /** The arm thrown up by a shot at `at` s, by `up`, down again in a tenth of a second: level while its two frames of fire are there. */
  const kick = (at: number, up: number): number => (t >= at + 0.034 ? -up * clamp(1 - (t - at - 0.034) / 0.12, 0, 1) : 0);
  const still = (): void => { if (Math.abs(h.vx) + Math.abs(h.vy) > 12) walk(); else { p.legA = 4; p.legB = -4; p.liftA = 0; p.liftB = 0; } };
  if (k === 'atk1' || k === 'atk2' || (k === 'atk3' && d.shots)) { p.crouch = 0; p.lean = 1; p.arm = kick(d.shots![0].t, k === 'atk3' ? 0.75 : 0.35); still(); }
  else if (k === 'atk3') { // the 枪托: drawn back by the cheek, then straight out, a long step into it
    const u = clamp((t - 0.09) / 0.06, 0, 1), b = clamp((t - 0.3) / 0.2, 0, 1); p.crouch = 1 + u - b; p.lean = -3 + 10 * u - 5 * b; p.arm = -0.7 + 0.72 * u + 0.4 * b; p.legA = 3 + 7 * u - 4 * b; p.legB = -4 - 3 * u + 3 * b;
  }
  else if (k === 'reload') { p.crouch = 0; p.lean = 0; p.arm = 0.35; p.far = [12, t > d.dur - 0.1 ? -20 : -15]; still(); }
  else if (k === 'dash') { const up = t >= 0.22; p.arm = up ? -0.15 + kick(d.shots![0].t, 0.35) : 0.1; p.crouch = up ? 3 : 9; p.lean = up ? 0 : -7; p.legA = up ? 5 : 13; p.legB = up ? -4 : 6; p.liftA = up ? 0 : 4; }
  else if (k === 'air') { p.lean = -2; p.flare = 0.7; p.arm = 0.55 + d.hits!.reduce((a, x) => a + kick(x.t, 0.25), 0); }
  else if (k === 'kick') {
    const u = t < 0.06 ? t / 0.06 : t < 0.2 ? 1 : clamp(1 - (t - 0.2) / 0.16, 0, 1);
    p.crouch = 0; p.lean = -5 * u; p.legA = 4 + 11 * u; p.liftA = 31 * u; p.legB = -3; p.arm = 1.5; if (u > 0.3) p.far = [Math.round(p.lean * 0.5) + 6, -38]; // a hand on the hat
  } else if (k === 'grenade') { // wound up behind, thrown over
    const u = clamp((t - 0.06) / 0.08, 0, 1); p.crouch = u < 1 ? 1 : 0; p.lean = -3 + 7 * u; p.arm = -2.3 + 3.1 * u; p.legA = 6; p.legB = -6;
  } else if (k === 'bigShot') { // shouldered on a wide stance, thrown back by the shot
    const f = d.shots![0].t, u = t < f ? clamp(t / 0.12, 0, 1) : 1, b = kick(f, 1); p.crouch = 3 * u; p.lean = 2 * u + 8 * b; p.legA = 8 * u; p.legB = -8 * u; p.arm = -0.05 + 0.3 * b; p.far = [14, -23]; p.flare = b * 0.5;
  } else if (k === 'flamer') { p.crouch = 2; p.lean = -1; p.far = [11, -20]; p.arm = 0.03 * Math.sin(t * 40); still(); }
  else if (k === 'gatling') { // at the hip, leaning into it, step by step
    const on = t >= (d.hold?.from ?? 0), j = on ? Math.floor(t * 28) % 2 : 0; p.crouch = 3; p.lean = 4 - j; p.arm = 0.12 + 0.03 * j; p.far = [13, -17]; still(); if (Math.abs(h.vx) + Math.abs(h.vy) <= 12) { p.legA = 8; p.legB = -7; }
  } else if (k === 'mortar') { // down over the tube, a hand to the ear as it goes
    const f = d.barrage?.t ?? 0, u = clamp(t / 0.16, 0, 1) * clamp((d.dur - t) / 0.14, 0, 1); p.crouch = 7 * u; p.lean = (t < f ? 5 : -2) * u; p.arm = 0.15; p.legA = 7; p.legB = -8; if (t >= f) p.far = [4, -31];
  } else if (k === 'starCannon') { // thrown back by it
    const b = clamp(1 - (t - 0.06) / 0.4, 0, 1) * (t >= 0.06 ? 1 : 0); p.crouch = 4; p.lean = 2 - 8 * b; p.arm = -0.03 - 0.12 * b; p.legA = 9; p.legB = -9; p.far = [14, -23]; p.flare = b;
  }
  else if (k === 'vent') { // hunched over it, then both arms flung out to the sides
    const f = d.ring!.t, u = t < f ? t / f : 1, b = t < f ? 0 : clamp(1 - (t - f) / (d.dur - f), 0, 1); p.crouch = t < f ? 5 * u : 3 * b; p.lean = t < f ? 5 * u : -4 * b; p.arm = t < f ? 0.9 : -0.25 * b + 1.1 * (1 - b); p.legA = 8; p.legB = -8; p.far = t < f ? [6, -20] : [-13, -27]; p.flare = b;
  }
  else if (k === 'exosuit' && bombing(h)) { // 地毯轰炸 (BACKLOG 218): the arm flung out ahead, leaning after it, shaken by every bomb
    const u = clamp(t / 0.12, 0, 1) * clamp((d.dur - t) / 0.15, 0, 1), j = Math.floor(t / 0.045) % 2; p.crouch = 3 * u + j * u; p.lean = 4 * u; p.arm = 0.12 - 0.14 * u; p.legA = 9 * u; p.legB = -8 * u; p.far = [13, -23]; p.flare = 0.5 * u;
  }
  else if (k === 'exosuit') { // arms up to the sky, then down on a wide stance as it lands on him
    const on = !!suitNow(), u = clamp(t / 0.12, 0, 1), b = on ? clamp(1 - (t - 0.3) / 0.3, 0, 1) : 0; p.crouch = 6 * b; p.lean = on ? 0 : -3 * u; p.arm = on ? 0.12 : 0.9 - 2.4 * u; p.far = on ? [9, -20] : [4, -40]; p.legA = 6 + 3 * b; p.legB = -6 - 3 * b; p.flare = on ? b : 0.4 * u;
  }
  else if (k === 'muster') { // 总动员 (BACKLOG 219): bent under the pack as it bursts, then both arms flung up; 总装巨像: a hand up to it, then the arm thrown out ahead
    const n = !!d.armor, f = n ? 0.5 : 0.16, u = clamp(t / f, 0, 1), b = t < f ? 0 : clamp((d.dur - t) / 0.16, 0, 1); p.crouch = t < f ? 5 * u : 1 + b; p.lean = t < f ? (n ? -3 : 6) * u : (n ? 5 : -4) * b; p.arm = t < f ? (n ? -1.4 * u : 0.8 * u) : n ? -0.05 : -1.3 * b; p.far = t < f ? [8, -20] : n ? [-10, -26] : [Math.round(-3 - 4 * b), Math.round(-24 - 14 * b)]; p.legA = 8; p.legB = -8; p.flare = b;
  }
  else if (k === 'twinChamber') { // 双弹舱 (BACKLOG 220): both arms flung out, the guns turning once round, and shut; 弹雨: heels over head, both guns straight down, then on one knee
    const q = rainNow();
    if (!q) { const u = clamp(t / 0.1, 0, 1) * clamp((d.dur - t) / 0.12, 0, 1), s = clamp((t - 0.08) / 0.34, 0, 1); p.crouch = 2 * u; p.legA = 7 * u; p.legB = -7 * u; p.arm = 0.35 * (1 - u) + (s < 1 ? -Math.PI * 2 * s : 0); p.far = [-13, -26]; p.farTurn = s < 1 ? Math.PI * 2 * s : 0; p.flare = u; }
    else if (t < q.end + q.R.fall * 0.5) { const u = clamp(t / q.R.from, 0, 1), j = Math.floor(t * 30) % 2; p.rot = Math.PI * u; p.crouch = 0; p.lean = 0; p.legA = 6; p.legB = -3; p.liftA = 9; p.liftB = 2; p.arm = u < 1 ? 0.3 : -1.35 - 0.12 * j; p.far = u < 1 ? [10, -22] : [5, -40 - j]; p.farTurn = -1.5; p.flare = 0.9; }
    else { p.crouch = 9; p.lean = 4; p.legA = 11; p.legB = -9; p.arm = 0.5; p.far = [-10, -16]; p.farTurn = -0.6; p.flare = 0.6 * clamp(1 - (t - q.end - q.R.fall) / 0.12, 0, 1); }
  }
  else if (k === 'rally') { // the gun hand pointing straight ahead, two fingers at the lips
    const u = clamp(t / 0.08, 0, 1) * clamp((d.dur - t) / 0.1, 0, 1); p.crouch = 0; p.lean = 3 * u; p.arm = -0.12 + 0.5 * (1 - u); p.legA = 7 * u; p.legB = -5 * u; if (u > 0.4) p.far = [9, -31]; p.flare = 0.3 * u;
  }
  else if (k === 'bees') { // off the open hand, up it goes
    const u = clamp(t / 0.12, 0, 1) * clamp((d.dur - t) / 0.12, 0, 1); p.lean = -2 * u; p.legA = 5; p.legB = -5; p.arm = 0.5; p.far = [Math.round(6 + 4 * u), Math.round(-20 - 14 * u)]; p.flare = 0.4 * u;
  } else if (k === 'ironGuard') { // both hands to the key: a heave, and it stands
    const u = clamp(t / 0.2, 0, 1) * clamp((d.dur - t) / 0.16, 0, 1); p.crouch = 6 * u; p.lean = 6 * u; p.legA = 8; p.legB = -8; p.arm = 0.5 * u; p.far = [12, -18];
  } else if (k === 'overload') { // hunched over the switch, then arms flung wide
    const f = d.overload!.t, u = t < f ? t / f : 1, b = t < f ? 0 : clamp(1 - (t - f) / (d.dur - f), 0, 1); p.crouch = t < f ? 5 * u : 2 * b; p.lean = t < f ? 5 * u : -3 * b; p.arm = t < f ? 0.7 : -0.5 * b + 0.5 * (1 - b); p.legA = 7; p.legB = -7; p.far = t < f ? [8, -20] : [Math.round(4 - 14 * b), Math.round(-22 - 8 * b)]; p.flare = b;
  }
  else if (k === 'windup' || k === 'turret') { // down on one knee, it is set on the floor
    const u = clamp(t / 0.12, 0, 1) * clamp((d.dur - t) / 0.12, 0, 1); p.crouch = 8 * u; p.lean = 5 * u; p.legA = 7; p.legB = -7; p.arm = 0.2 + 0.9 * u;
  } else if (k === 'fanfire') { // braced low, the gun jumping shot after shot
    p.crouch = 2; p.lean = 1; p.legA = 6; p.legB = -6; p.far = [10, Math.floor(t * 30) % 2 ? -31 : -27]; p.arm = (d.shots ?? []).reduce((a, s) => (t >= s.t ? kick(s.t, 0.3) : a), 0.05); if (d.move) still(); // 灰烬 5 件 walks as it shoots (BACKLOG 211)
  } else if (k === 'gunDance') { // both arms out level, round and round, the cape a ring about him; at the end the guns are knocked out to the sides
    const end = d.hits![0].t, on = t < end, u = (t * SPINS) % 1; p.flip = on && u >= 0.5; p.crouch = on ? 3 : 1; p.lean = on ? Math.round(2 * Math.sin(u * Math.PI * 2)) : -2; p.arm = on ? 0.04 : kick(end, 0.35); p.far = [-15, on ? -25 : -25 - Math.round(4 * clamp(1 - (t - end) / 0.1, 0, 1))];
    p.legA = Math.round(7 * Math.cos(u * Math.PI * 2)); p.legB = -p.legA; p.liftA = on && u < 0.5 ? 4 : 0; p.liftB = on && u >= 0.5 ? 4 : 0; p.flare = 1.4;
  } else if (k === 'twinRun') { // side on, running, a gun straight ahead and one straight behind
    walk(); p.legA = Math.round(p.legA * 1.8); p.legB = Math.round(p.legB * 1.8); p.crouch = 3; p.lean = 4; p.arm = 0.02 - 0.14 * (Math.floor(t / 0.083) % 2); p.far = [-15, -25 - (Math.floor(t / 0.083) % 2)]; p.flare = 0.6;
  } else if (k === 'deadeye') { const b = kick(d.shots![0].t, 1); aimPose(p, -0.8 * b); p.lean = 3 - 7 * b; p.flare = b; }
  else if (k === 'spinKick') { // one leg all the way round, then leaning back and up
    if (t < 0.22) { const u = clamp((t - 0.04) / 0.14, 0, 1); p.crouch = 2; p.lean = -3; p.legA = Math.round(Math.cos(u * Math.PI * 2) * 16); p.liftA = 13; p.legB = 0; p.flare = 0.6; p.arm = 1.5; }
    else { p.crouch = 2; p.lean = -5; p.legA = 5; p.legB = -5; p.arm = d.hits!.slice(1).reduce((a, x) => a + kick(x.t, 0.25), -0.85); }
  } else if (k === 'hover') { p.lean = -4; p.flare = save.branch === 'pistol' ? 3 : 1.4; p.legA = 5; p.legB = -5; p.liftA = 6; p.liftB = 3; p.arm = 0.75 - 0.25 * Math.abs(Math.sin(t * 31)); }
  else if (k === 'scatter') { p.crouch = 1; p.lean = t > 0.1 ? -3 : 1; p.arm = kick((d.hits ?? d.shots)![0].t, 0.9); p.legA = 6; p.legB = -5; }
}

/** 手雷 (docs/ART.md): a fist of an iron shell turning as it goes, a fuse that spits; it glows in its last moments. */
export function drawGrenade(p: GrenadeProj, sx: number): void {
  if (p.small) { // 巡夜者 5 件's (BACKLOG 211): the size of a thumb, a tail of sparks behind
    const y = Math.round(p.y - p.z), f = p.face, w = Math.floor(p.t * 40) % 2;
    for (let i = 1; i < 6; i++) px(sx - f * i * 4 - 1, y - 4 - ((i + w) % 3), i < 3 ? 2 : 1, i < 3 ? 2 : 1, i % 2 ? FIRE : GOLD);
    px(sx - 3, y - 8, 7, 8, '#10142a'); px(sx - 4, y - 7, 9, 6, '#10142a'); px(sx - 3, y - 7, 7, 6, STONE_DK); px(sx - 2, y - 7, 4, 5, w && p.t > p.L.fuse - 0.2 ? FIRE : STONE); px(sx - 3, y - 4, 7, 1, BRASS); px(sx - 1, y - 6, 2, 1, STONE_LT); px(sx, y - 10, 1, 2, BRASS); px(sx - 1, y - 12 - w, 3, 2, GOLD); px(sx, y - 12 - w, 1, 1, STAR); return;
  }
  const y = Math.round(p.y - p.z), hot = p.t > p.L.fuse - 0.3 && Math.floor(p.t * 24) % 2 === 0, turn = Math.floor((p.x - p.x0) / 7) & 3;
  px(sx - 3, y - 7, 6, 7, STONE_DK); px(sx - 4, y - 6, 8, 5, STONE_DK); px(sx - 3, y - 6, 6, 5, hot ? FIRE : STONE); px(sx - 2, y - 6, 2, 1, STONE_LT);
  px(turn & 1 ? sx - 4 : sx - 1, turn & 1 ? y - 4 : y - 7, turn & 1 ? 8 : 2, turn & 1 ? 1 : 7, STONE_DK); // the seams of the shell
  const [fx, fy] = [[1, -9], [4, -5], [-1, -9], [-5, -5]][turn]; px(sx + fx, y + fy, 2, 2, BRASS);
  const s = Math.floor(p.t * 30) % 3; px(sx + fx + (s - 1), y + fy - 2, 2, 2, s ? GOLD : FIRE); px(sx + fx, y + fy - 3 - s, 1, 1, STAR);
}

/** The fire at a muzzle (枪口的火): a flower of lamp orange opening ahead, star gold in its heart. A spent shell: brass, a dark mouth, turning, lying flat once down. */
export function drawGunFx(p: GunFx, x: number, y: number): void {
  x = Math.round(x); y = Math.round(y); const f = p.face, r = p.size, h = Math.round(r / 2);
  /** `w` px ahead from `d` ahead. */
  const ahead = (d: number, v: number, w: number, t: number, c: string): void => px(f > 0 ? x + d : x - d - w, y + v, w, t, c);
  if (p.t === 'muzzle' && r > 12) { // a big one: a round flower of eight tongues, not a cross (playtest 223)
    const X = x + f * Math.round(r * 0.55); for (let i = 0; i < 8; i++) { const q = (i * Math.PI) / 4, l = (i % 2 ? 0.62 : 0.8) * r + (i === 0 ? r * 0.35 : 0), c = Math.cos(q) * f, s = Math.sin(q); for (let j = 3; j < l; j += 2) { const w = Math.max(1, Math.round((1 - j / l) * r * 0.32)); px(X + c * j - w / 2, y + s * j - w / 2, w, w, p.col); } }
    for (const [q, k] of [[0.42, p.col], [0.28, GOLD], [0.13, STAR]] as const) { const R = Math.max(1, Math.round(r * q)); for (let v = -R; v < R; v++) { const w = Math.round(Math.sqrt(R * R - (v + 0.5) ** 2)); if (w) px(X - w, y + v, w * 2, 1, k); } } return;
  }
  if (p.t === 'muzzle') {
    ahead(0, -1, r + 2, 3, p.col); ahead(1, -h, h + 1, h * 2 + 1, p.col); ahead(h, -h - 1, 2, 1, p.col); ahead(h, h + 1, 2, 1, p.col);
    ahead(1, -1, h + 1, 3, GOLD); ahead(1, 0, 2, 1, STAR); return;
  }
  if (p.life < 0.12 && Math.floor(p.life * 60) % 2) return;
  const up = p.z > 1 && Math.floor((p.max - p.life) * 16 + p.x * 0.1) % 2 === 0;
  // a thin tube, a wider rim at its foot, a dark open mouth: no gold bar (playtest 206)
  if (up) { px(x - 1, y - 5, 2, 5, p.col); px(x - 1, y - 4, 1, 3, GOLD); px(x - 1, y - 6, 2, 1, '#10142a'); px(x - 2, y - 1, 4, 1, WOOD); }
  else { px(x - 2, y - 2, 5, 2, p.col); px(x - 1, y - 2, 3, 1, GOLD); px(x + 3, y - 2, 1, 2, '#10142a'); px(x - 3, y - 3, 1, 4, WOOD); }
}

/** 迫击炮's shell (BACKLOG 214): off out of the top of the picture, then down on its spot. */
export function drawMortar(p: MortarProj, cam: number): void {
  if (p.at) { // the shoulder gun's (BACKLOG 218): over in a low arc, a tail of fire behind
    for (let i = 4; i >= 0; i--) { const u = clamp((p.t - i * 0.022) / p.T, 0, 1), x = Math.round(p.x0 + (p.x - p.x0) * u - cam), y = Math.round(p.y0 + (p.y - p.y0) * u - (p.z0 ?? 40) * (1 - u) - 14 * u - Math.sin(u * Math.PI) * 16), r = i ? 4 - (i >> 1) : 4; px(x - r, y - r, r * 2, r * 2, i > 2 ? STONE_DK : i ? FIRE : '#1b1b22'); if (!i) { px(x - 3, y - 3, 3, 2, STONE); px(x - 1, y - 1, 3, 3, GOLD); } }
    return;
  }
  if (p.skip) { // 炮匠 3 件's (BACKLOG 221): off the floor once more in a low arc, turning, fire behind
    for (let i = 7; i >= 0; i--) { const u = clamp((p.t - i * 0.03) / p.T, 0, 1), x = Math.round(p.x0 + (p.x - p.x0) * u - cam), y = Math.round(p.y - 5 - Math.sin(u * Math.PI) * 34), r = i ? 5 - (i >> 1) : 6; px(x - r, y - r, r * 2, r * 2, i > 2 ? STONE_DK : i ? FIRE : '#1b1b22'); if (!i) { px(x - 4 + (Math.floor(p.t * 30) % 2) * 4, y - 4, 3, 2, STONE); px(x - 2, y - 2, 4, 4, GOLD); } }
    return;
  }
  const UP = 0.3, DOWN = 0.22, H = 250, left = p.T - p.t, shell = (x: number, y: number, tail: number): void => {
    const w = Math.floor(p.t * 40) % 2; for (let i = 1; i < 5; i++) px(x - 2 + (i + w) % 2, y + tail * i * 6 - 2, 4 - (i >> 1), 6, i < 2 ? GOLD : i < 4 ? FIRE : STONE_DK);
    px(x - 4, y - 5, 8, 10, '#1b1b22'); px(x - 3, y - 6, 6, 12, '#1b1b22'); px(x - 2, y - 4, 2, 4, STONE); px(x - 1, y - 1, 3, 3, GOLD);
  };
  if (p.drop) { // 地毯轰炸 (BACKLOG 218): straight down out of the top of the picture; the last twice the size, starlight in it
    if (left >= DOWN) return; const x = Math.round(p.x - cam), y = Math.round(p.y - 6 - H * (left / DOWN)); if (p.drop === 'small') { shell(x, y, -1); return; }
    g.save(); g.translate(x, y - 6); g.scale(2, 2); shell(0, 0, -1); px(-2, -2, 4, 5, STAR); g.restore(); return;
  }
  const u = (p.t - p.i * 0.04) / UP; if (u > 0 && u < 1) shell(Math.round(p.x0 - cam + p.face * (10 + (p.i * 26 - 34) * Math.min(1, u * 5))), Math.round(p.y0 - 30 - (H - Math.abs(p.i - 2) * 12) * u), 1); // fanned out from the mouth on: a step later each, they would go up in a line (playtest 227)
  if (left < DOWN) shell(Math.round(p.x - cam), Math.round(p.y - 6 - H * (left / DOWN)), -1);
}
/** Where it comes down, on the floor: a faint ring of lamp orange the size of its blast, a second one closing on it. The hero's own: thin, no fill, not an enemy's warning. */
export function drawMortarSpot(p: MortarProj, cam: number): void {
  if (p.at || p.skip || (p.drop && p.T - p.t > 0.3)) return; // (of 地毯轰炸's only the next few)
  const r = p.B.r * p.big, k = clamp((p.T - p.t) / (p.drop ? 0.3 : p.T), 0, 1), a = g.globalAlpha; g.strokeStyle = '#ffb347'; g.lineWidth = 1;
  const lay = p.drop ? 0.45 : 1, x = Math.round(p.x - cam), y = Math.round(p.y); // the carpet's many, fainter under a boss's red (playtest 218)
  g.globalAlpha = a * 0.22 * lay; g.beginPath(); g.ellipse(x, y, r, r * p.B.yScale, 0, 0, Math.PI * 2); g.stroke();
  if (!p.drop) { g.globalAlpha = a * 0.85; px(x - 6, y, 4, 1, '#ffb347'); px(x + 3, y, 4, 1, '#ffb347'); px(x, y - 4, 1, 3, '#ffb347'); px(x, y + 2, 1, 3, '#ffb347'); } // a cross at the middle of each: the rings overlap, these can be counted
  g.globalAlpha = a * 0.6 * (1 - k) * lay; g.beginPath(); g.ellipse(p.x - cam, p.y, r * k, r * p.B.yScale * k, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = a;
}
/** 星光炮 charging, in the hero's own space: a ball of star gold growing at the mouth, motes drawn into it, the ring at the feet closing as 拔刀术's does. */
export function drawStarCharge(by: number): void {
  const c = chargeNow(); if (!c) return;
  const x = MOUTH.x, y = -MOUTH.z + by, r = c.flash ? 11 : 2 + Math.round(c.p * 6), a = g.globalAlpha, op = g.globalCompositeOperation;
  for (let i = 0; i < 6; i++) { const u = 1 - ((game.atime * 1.8 + i / 6) % 1), q = i * 2.4 + 1; g.globalAlpha = a * (1 - u) * 0.9; px(x + Math.cos(q) * u * 24, y + Math.sin(q) * u * 18, 2, 2, i % 2 ? GOLD : STAR); }
  /** A round ball, row by row. */
  const ball = (q: number, col: string): void => { for (let v = -q; v < q; v++) { const w = Math.round(Math.sqrt(q * q - (v + 0.5) ** 2)); if (w) px(x - w, y + v, w * 2, 1, col); } };
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * (0.12 + 0.12 * c.p); ball(r + 4, GOLD); ball(r + 1, GOLD); g.globalCompositeOperation = op;
  g.globalAlpha = a; ball(Math.max(2, Math.round(r * 0.7)), GOLD); ball(Math.max(1, Math.round(r * 0.4)), STAR);
  footRing(c.p, c.flash, a); g.globalAlpha = a;
}
/** How far the line goes from `x0` ahead of him: to the first one it will stop at (穿甲弹 goes on through), or as far as the bullet does. */
function aimFar(x0: number): number {
  const h = W.hero!, s = skillSpec('deadeye')?.release?.shot, all = (s?.range ?? 210) + 16 - x0; if (!s || kindsNow().includes('pierce')) return all;
  return W.ents.reduce((n, e) => { const d = (e.x - h.x) * h.face - e.w / 2 - x0; return !e.dead && e.state !== 'spawn' && Math.abs(e.y - h.y) <= (s.depth ?? 12) && d > 0 && d < n ? d : n; }, all);
}
/** 致命一枪 aimed (BACKLOG 216), in the hero's own space: a thin star-white line either side of where it goes, closing on it; full, one line and a point of light at its end. */
export function drawAim(by: number): void {
  const c = chargeNow(); if (!c) return;
  const x = BARREL.level[0] + 2, y = 1 - BARREL.level[1] + by, L = aimFar(x), a = g.globalAlpha, off = Math.round((1 - c.p) * 26 * L / 210);
  g.globalAlpha = a * (c.full ? 0.9 : 0.35 + 0.35 * c.p);
  if (off < 1) { px(x, y, L, 1, STAR); const r = c.flash ? 5 : 2; px(x + L - r, y, r * 2 + 1, 1, '#ffffff'); px(x + L, y - r, 1, r * 2 + 1, '#ffffff'); if (c.flash) { px(x + L - 2, y - 2, 5, 5, STAR); px(x, y - 1, L, 3, STAR); } }
  else for (let i = 0, n = Math.round(L / 7); i < n; i++) { const d = Math.round((i / n) * L), v = Math.round((i / n) * off); px(x + d, y - v, 4, 1, STAR); px(x + d, y + v, 4, 1, STAR); }
  g.globalAlpha = a; footRing(c.p, c.flash, a); g.globalAlpha = a;
}
/** 星光炮's light: across the picture, widest at once, thinning out; a strip of it along the floor as deep as it strikes. */
export const drawBeam = (p: BeamFx, cam: number): void => drawLight(p.max - p.life, () => beam(p, cam)); // the boss in it seen through (BACKLOG 249b)
function beam(p: BeamFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), x = Math.round(p.x - cam) - p.face * 6, y = Math.round(p.y - p.z), a = g.globalAlpha, to = p.face > 0 ? VW : 0, x0 = Math.min(x, to), w = Math.abs(to - x); if (p.face > 0 ? x >= VW : x <= 0) return;
  const band = (h: number, col: string, q: number): void => { h = Math.max(1, Math.round(h * Math.min(1, k * 1.6))); g.globalAlpha = a * q * Math.min(1, k * 2); px(x0, y - (h >> 1), w, h, col); };
  for (const [q, l] of [[0.5, 0.1], [0.34, 0.1], [0.18, 0.12]]) { g.globalAlpha = a * l * k; px(x0, Math.round(p.y - p.w * q / 2), w, Math.round(p.w * q), GOLD); }
  // no hard edge: thinner and thinner outward, its rim ragged and running; a round flare where it leaves the barrel
  band(p.h + 14, GOLD, 0.1); band(p.h + 9, GOLD, 0.14); band(p.h + 4, GOLD, 0.22); band(p.h, GOLD, 0.45); band(p.h * 0.82, GOLD, 0.6); band(p.h * 0.62, p.col, 0.95); band(p.h * 0.28, '#ffffff', 1);
  const H = p.h * Math.min(1, k * 1.6) / 2, run = game.atime * 900, L = Math.min(1, k * 2); for (let i = 0; i < 26; i++) { const u = (i * 97 + run * p.face + 9e4) % w, s = i % 2 ? 1 : -1; g.globalAlpha = a * L * 0.55; px(x0 + u, y + s * H - (s > 0 ? 0 : 2 + i % 3), Math.min(14 + (i * 7) % 18, w - u), 2 + i % 3, i % 3 ? GOLD : p.col); }
  for (let i = 0; i < 22; i++) { const u = (i * 61 + run * 0.5 * p.face + 9e4) % w, v = y + (i % 2 ? 1 : -1) * (H + 5 + ((i * 29) % 13) + (1 - k) * 12), c = i % 3 ? GOLD : STAR; g.globalAlpha = a * Math.min(1, k * 2.4); px(x0 + u, v, 2, 2, c); if (i % 4 === 0) { px(x0 + u - 2, v, 6, 1, c); px(x0 + u, v - 2, 1, 6, c); } } // stardust
  for (const [r, q, c] of [[H + 9, 0.3, GOLD], [H + 4, 0.7, GOLD], [H * 0.7, 1, '#ffffff']] as const) { g.globalAlpha = a * q * L; ell(x + p.face * 4, y, r * 0.6, r, c); } g.globalAlpha = a;
}
/** A bullet (docs/ART.md): a short star-gold line, 6 px of faint tail; the 重弹 a size bigger. */
export function drawBullet(p: WaveProj, sx: number): void {
  if (p.look === 'six') { drawSix(p, sx); return; } if (p.look === 'home') { drawHome(p, sx); return; } // 六响, 回头客 (BACKLOG 223)
  if (p.boon) { const y = Math.round(p.y - p.z); px(p.face > 0 ? sx - 7 : sx, y, 7, 1, '#c8455a'); px(sx - 1, y, 2, 1, STAR); return; } // 满膛's small one (BACKLOG 224)
  const kind = p.ammo?.[0]; if (kind && p.ammo!.length > 1 && p.look !== 'ball') { drawTwist(p, sx, Math.round(p.y - p.z)); return; } // two kinds in one (双弹舱, BACKLOG 220)
  if (p.look === 'shell') { // 加农炮's (BACKLOG 205): a black iron ball with a star-gold core, fire and smoke behind
    const y = Math.round(p.y - p.z), f = p.face, a = g.globalAlpha, w = Math.floor(p.t * 40) % 2;
    for (let i = 0; i < 4; i++) { g.globalAlpha = a * (0.7 - i * 0.15); px(sx - f * (9 + i * 6) - 3, y - 3 + i % 2 + w, 6, 6 - i, i < 1 ? FIRE : i < 2 ? '#c46a2a' : STONE_DK); }
    g.globalAlpha = a; px(sx - 4, y - 6, 8, 12, '#1b1b22'); px(sx - 6, y - 4, 12, 8, '#1b1b22'); px(sx - 4, y - 5, 4, 2, STONE); px(sx - 2, y - 2, 5, 5, GOLD); px(sx - 1, y - 1, 3, 3, STAR); return;
  }
  if (p.look === 'snipe') { // 致命一枪's (BACKLOG 216): the bright head of its line (logic/twin.ts leaves the rest)
    const c = ammoCol(kind) ?? GOLD, y = Math.round(p.y - p.z), w = p.full ? 16 : 10; px(p.face > 0 ? sx - w : sx, y - 1, w, p.full ? 3 : 2, c); px(p.face > 0 ? sx - 6 : sx, y - 1, 6, p.full ? 3 : 2, '#ffffff'); return;
  }
  if (p.look === 'tracer') { // 加特林's (BACKLOG 214): a bundle of thin star-gold lines, never two the same height
    const f = p.face, y = Math.round(p.y - p.z), at = (d: number, w: number): number => (f > 0 ? sx - d - w : sx + d), hot = p.h.status === 'burn', C = hot ? FIRE : GOLD; // 攻城营 3 件 (BACKLOG 221): lamp orange, a lick of fire at its tail
    if (hot) px(at(12, 7), y - 1 + (Math.floor(p.t * 60) % 2), 7, 2, '#c46a2a');
    if (p.fat) { px(at(0, 20), y - 1, 20, 2, STAR); px(at(6, 24), y - 3, 24, 1, C); px(at(10, 24), y + 2, 24, 1, C); px(at(20, 20), y - 1, 20, 2, C); px(at(40, 8), y - 1, 8, 2, FIRE); return; } // off 天降重装's arm (BACKLOG 218)
    px(at(0, 16), y, 16, 2, STAR); px(at(16, 27), y, 27, 1, C); px(at(4, 22), y - 2, 22, 1, C); px(at(12, 20), y + 3, 20, 1, C); px(at(30, 10), y - 1, 10, 1, FIRE); return; // as long as the gap to the next: one line that does not break (playtest 214)
  }
  if (p.look === 'ball') { // 黄铜 5 件's (BACKLOG 211): a ball of brass fire, a gold heart, its tail breaking up behind; 双枪客's kind colours the tail
    const y = Math.round(p.y - p.z), f = p.face, a = g.globalAlpha, w = Math.floor(p.t * 40) % 2, c = ammoCol(kind) ?? FIRE;
    sx -= f * Math.round(p.vy ? (p.vy > 0 ? 14 : 7) : 0); // the outer two a little behind the middle one, never one over another like lamps on a post (playtest 211)
    for (let i = 0; i < 6; i++) { g.globalAlpha = a * (0.85 - i * 0.13); const r = 7 - i; px(sx - f * (5 + i * 5) - (r >> 1), y - (r >> 1) + ((i + w) % 2) * 2 - 1, r, r, i % 2 ? c === FIRE ? '#7a5a22' : c : BRASS); }
    g.globalAlpha = a; for (const [q, k] of [[7, '#7a5a22'], [6, BRASS], [3, GOLD]] as const) /* brass, as the card has it: lamp orange was any other fire (BACKLOG 275) */ for (let v = -q; v < q; v++) { const u = Math.round(Math.sqrt(q * q - (v + 0.5) ** 2)); px(sx - u, y + v, u * 2, 1, k); }
    px(sx - 2 + f, y - 2, 4, 4, GOLD); px(sx - 1 + f, y - 1, 2, 2, STAR); return;
  }
  if (kind && kind !== 'fire' && kind !== 'glue') { // told apart by shape too (playtest 209): 爆裂弹 a fat round ball, 穿甲弹 a long needle, 跳弹 a small disc turning
    const c = ammoCol(kind)!, f = p.face, y = Math.round(p.y - p.z), k = p.look === 'slug' ? 1 : 0, a = g.globalAlpha;
    if (kind === 'burst') { g.globalAlpha = a * 0.4; px(f > 0 ? sx - 11 : sx + 5, y - 1, 6, 2, c); g.globalAlpha = a; px(sx - 3 - k, y - 2, 6 + 2 * k, 4, c); px(sx - 2, y - 3 - k, 4, 6 + 2 * k, c); px(sx - 1, y - 1, 2, 2, STAR); }
    else if (kind === 'pierce') { g.globalAlpha = a * 0.5; px(f > 0 ? sx - 26 : sx + 12, y, 14, 1, c); g.globalAlpha = a; px(f > 0 ? sx - 12 : sx, y, 12, 1 + k, c); }
    else { const t = Math.floor(p.t * 40) % 2; px(sx - 2 - t, y - 3 + t, 4 + 2 * t, 6 - 2 * t, c); px(sx - 1, y - 1, 2, 2, STAR); g.globalAlpha = a * 0.4; for (const d of [6, 10]) px(sx - f * d - 1, y, 2, 1, c); g.globalAlpha = a; }
    return;
  }
  const c = ammoCol(kind) ?? GOLD, big = p.look === 'slug', y = Math.round(p.y - p.z), w = big ? 6 : 4, hi = big ? 3 : 2, f = p.face, a = g.globalAlpha;
  const x = f > 0 ? sx - w : sx;
  g.globalAlpha = a * 0.45; px(f > 0 ? x - 6 : x + w, y, kind ? 10 : 6, 1, c); g.globalAlpha = a;
  px(x, y - 1, w, hi, c); px(f > 0 ? x + w - 2 : x, y - 1, 2, hi, STAR);
  if (kind === 'fire') for (let i = 0; i < 4; i++) { const h = 1 + ((Math.floor(p.t * 40) + i * 3) % 4) - (i > 2 ? 1 : 0); px(f > 0 ? x - i * 3 : x + w + i * 3 - 2, y - 1 - h, 2, h, i % 2 ? c : '#ffc858'); } // little flames licking up behind, 爆裂弹 has none
}

/** The 弹巢 (docs/ART.md 界面·弹巢): brass dots in a ring round (x, y), one dark for each shot gone, coming back one by one while it loads. 双枪客's two (BACKLOG 209): side by side, in the colour of the kind loaded, in 双弹舱 one of each (BACKLOG 220). */
export function drawMagHud(x: number, y: number): { lit: number; n: number } | null {
  const m = magNow(); if (!m) return null;
  const lit = m.load === null ? m.left : Math.floor(m.load * (m.n + 0.99));
  const ace = aceIn() && m.load === null; // 赌徒 2 件 (BACKLOG 223): the first of them star gold, a glint going round it
  const cols = kindsNow().map((a) => ammoCol(a)!), rings = cols.length ? 2 : 1, per = m.n / rings;
  for (let i = 0; i < m.n; i++) {
    const a = -Math.PI / 2 + (Math.floor(i / rings) / per) * Math.PI * 2, u = (x + (i % rings) * 13 + Math.cos(a) * 4 - 1.5) * S, v = (y + Math.sin(a) * 4 - 1.5) * S, on = i >= m.n - lit;
    cx.fillStyle = '#0b0d18'; cx.fillRect(u - 0.4 * S, v - 0.4 * S, 3.8 * S, 3.8 * S);
    const col = cols[i % rings] ?? cols[0]; cx.fillStyle = on ? col ?? '#c9a24a' : '#6a5f74'; cx.fillRect(u, v, 3 * S, 3 * S);
    if (ace && i === m.n - lit) { const t = 0.5 + 0.5 * Math.sin(game.atime * 9); cx.fillStyle = '#ffd36b'; cx.fillRect(u - 0.8 * S, v - 0.8 * S, 4.6 * S, 4.6 * S); cx.fillStyle = '#fff6d8'; cx.fillRect(u + (0.9 - t * 0.6) * S, v + (0.9 - t * 0.6) * S, (1.2 + t * 1.2) * S, (1.2 + t * 1.2) * S); continue; }
    if (on) { cx.fillStyle = col ? '#fff6d8' : '#f0d38a'; cx.fillRect(u, v, 1.4 * S, 1.2 * S); }
  }
  return { lit, n: m.n };
}
