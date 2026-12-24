// 枪手's looks so far (BACKLOG 202, docs/ART.md M8): the revolver in hand, how the body holds it, the bullets, the 弹巢 on the
// HUD. What the body wears is render/gunnerOutfit.ts (BACKLOG 206).
import { game } from '../logic/state';
import { lookBranch } from '../logic/branch';
import { magNow } from '../logic/gunner';
import { clamp } from '../logic/util';
import { ammoCol, heroAmmo } from '../logic/ammo';
import type { GrenadeProj, GunFx, Hero, WaveProj } from '../logic/types';
import type { Pose } from './heroPose';
import { g, px } from './gfx';
import { drawEpicGun, epicGunHeld } from './epicGuns';
import { cx, S } from './screen';

const STONE = '#8a8a9c', STONE_DK = '#565668', STONE_LT = '#b4b4c4', BRASS = '#b08d57', WOOD = '#6b4a2f', WOOD_LT = '#94693f', WOOD_DK = '#4a3020', STAR = '#fff6d8', GOLD = '#ffd36b', FIRE = '#ff8a2a';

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
  if (h?.state === 'guard' && lookBranch() === 'cannon') { // 重炮手: the cannon's barrel itself across the front
    g.save(); acrossGun(); px(-14, -4, 26, 8, STONE_DK); px(-14, -4, 26, 2, STONE_LT); px(-14, -2, 26, 3, STONE); px(-6, -5, 3, 10, BRASS); px(4, -5, 3, 10, BRASS); px(12, -6, 4, 12, STONE_DK); px(12, -6, 4, 2, STONE); px(15, -3, 1, 6, '#10142a'); g.restore(); return;
  }
  if (h?.state === 'guard' && lookBranch() === 'pistol') { // 双枪客: the two crossed in front
    for (const a of [0.75, -0.75]) { g.save(); g.translate(11, 0); g.rotate(a); g.translate(-15, 0); revolver(false); g.restore(); } return;
  }
  if (h?.state === 'guard') { g.save(); acrossGun(); g.translate(-13, 0); revolver(false); g.restore(); return; }
  revolver(load);
}
/** 双枪客's other revolver, in the far hand (`p.far`); not while that hand is at something else. */
export function farGun(p: Pose, x: number, by: number): void {
  if (p.noGun) return; const [u, v] = p.far!; g.save(); g.translate(x + u, v + by); g.rotate(p.farTurn ?? 0); g.translate(-9, -2); revolver(false); g.restore();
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
export function gunPose(h: Hero, p: Pose, walk: () => void): void { onePose(h, p, walk); if (lookBranch() === 'pistol') duoPose(h, p); }
/** 双枪客 (BACKLOG 209) over it: the far hand has a gun too, low and ready, or up beside the other as they fire by turns. */
function duoPose(h: Hero, p: Pose): void {
  const k = h.state === 'move' ? h.mkey : null, s = h.move?.shots, t = h.mt;
  if (h.state === 'guard') { p.noGun = true; return; }
  if (['down', 'dead', 'getup', 'air', 'hurt'].includes(h.state) || p.ball || p.kneel) return;
  if (h.state === 'idle') { p.crouch += 1; p.legA = 5; p.legB = -5; p.far = [11, -18]; p.farTurn = 0.35; return; }
  if (k && ['grenade', 'kick', 'reload', 'windup', 'turret', 'bigShot', 'flamer'].includes(k)) { p.noGun = true; return; }
  if (k && (k === 'atk1' || k === 'atk2' || (k === 'atk3' && s))) {
    const at = s![1]?.t ?? 0, b = t >= at + 0.034 ? clamp(1 - (t - at - 0.034) / 0.12, 0, 1) : 0; p.far = [14 - Math.round(3 * b), -25 - Math.round(3 * b)]; p.farTurn = -0.4 * b; return;
  }
  if (k === 'fanfire') { const odd = Math.floor((t - 0.12) / 0.07) % 2; p.arm = odd ? -0.25 : 0.05; p.far = [14, odd ? -25 : -28]; p.farTurn = odd ? 0 : -0.3; return; }
  if (k === 'hover') { const odd = Math.floor(t / 0.098) % 2; p.far = [12, -22]; p.farTurn = odd ? 0.55 : 0.8; return; }
  if (k === 'spinKick' && t >= 0.22) { p.far = [11, -32]; p.farTurn = -0.85; return; }
  if (k === 'air') { p.far = [12, -22]; p.farTurn = 0.55; return; }
  p.far = [12, -21]; p.farTurn = 0.15;
}
function onePose(h: Hero, p: Pose, walk: () => void): void {
  if (h.state === 'run') p.arm = 0.6;
  if (h.state === 'guard') { p.arm = -0.1; p.far = [9, -21]; }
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
  else if (k === 'vent') { // hunched over it, then both arms flung out to the sides
    const f = d.ring!.t, u = t < f ? t / f : 1, b = t < f ? 0 : clamp(1 - (t - f) / (d.dur - f), 0, 1); p.crouch = t < f ? 5 * u : 3 * b; p.lean = t < f ? 5 * u : -4 * b; p.arm = t < f ? 0.9 : -0.25 * b + 1.1 * (1 - b); p.legA = 8; p.legB = -8; p.far = t < f ? [6, -20] : [-13, -27]; p.flare = b;
  }
  else if (k === 'rally') { // the gun hand pointing straight ahead, two fingers at the lips
    const u = clamp(t / 0.08, 0, 1) * clamp((d.dur - t) / 0.1, 0, 1); p.crouch = 0; p.lean = 3 * u; p.arm = -0.12 + 0.5 * (1 - u); p.legA = 7 * u; p.legB = -5 * u; if (u > 0.4) p.far = [9, -31]; p.flare = 0.3 * u;
  }
  else if (k === 'windup' || k === 'turret') { // down on one knee, it is set on the floor
    const u = clamp(t / 0.12, 0, 1) * clamp((d.dur - t) / 0.12, 0, 1); p.crouch = 8 * u; p.lean = 5 * u; p.legA = 7; p.legB = -7; p.arm = 0.2 + 0.9 * u;
  } else if (k === 'fanfire') { // braced low, the gun jumping shot after shot
    p.crouch = 2; p.lean = 1; p.legA = 6; p.legB = -6; p.far = [10, Math.floor(t * 30) % 2 ? -31 : -27]; p.arm = (d.shots ?? []).reduce((a, s) => (t >= s.t ? kick(s.t, 0.3) : a), 0.05); if (d.move) still(); // 灰烬 5 件 walks as it shoots (BACKLOG 211)
  } else if (k === 'spinKick') { // one leg all the way round, then leaning back and up
    if (t < 0.22) { const u = clamp((t - 0.04) / 0.14, 0, 1); p.crouch = 2; p.lean = -3; p.legA = Math.round(Math.cos(u * Math.PI * 2) * 16); p.liftA = 13; p.legB = 0; p.flare = 0.6; p.arm = 1.5; }
    else { p.crouch = 2; p.lean = -5; p.legA = 5; p.legB = -5; p.arm = d.hits!.slice(1).reduce((a, x) => a + kick(x.t, 0.25), -0.85); }
  } else if (k === 'hover') { p.lean = -4; p.flare = 1.4; p.legA = 5; p.legB = -5; p.liftA = 6; p.liftB = 3; p.arm = 0.75 - 0.25 * Math.abs(Math.sin(t * 31)); }
  else if (k === 'scatter') { p.crouch = 1; p.lean = t > 0.1 ? -3 : 1; p.arm = kick((d.hits ?? d.shots)![0].t, 0.9); p.legA = 6; p.legB = -5; }
}

/** 手雷 (docs/ART.md): a fist of an iron shell turning as it goes, a fuse that spits; it glows in its last moments. */
export function drawGrenade(p: GrenadeProj, sx: number): void {
  if (p.small) { // 巡夜者 5 件's (BACKLOG 211): the size of a thumb, a tail of sparks behind
    const y = Math.round(p.y - p.z), f = p.face, w = Math.floor(p.t * 40) % 2;
    for (let i = 1; i < 6; i++) px(sx - f * i * 4 - 1, y - 4 - ((i + w) % 3), i < 3 ? 2 : 1, i < 3 ? 2 : 1, i % 2 ? FIRE : GOLD);
    px(sx - 2, y - 5, 5, 5, STONE_DK); px(sx - 1, y - 5, 3, 4, w && p.t > p.L.fuse - 0.2 ? FIRE : STONE); px(sx, y - 7, 1, 2, BRASS); px(sx, y - 8 - w, 1, 1, STAR); return;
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
  if (p.t === 'muzzle') {
    ahead(0, -1, r + 2, 3, p.col); ahead(1, -h, h + 1, h * 2 + 1, p.col); ahead(h, -h - 1, 2, 1, p.col); ahead(h, h + 1, 2, 1, p.col);
    ahead(1, -1, h + 1, 3, GOLD); ahead(1, 0, 2, 1, STAR); return;
  }
  if (p.life < 0.12 && Math.floor(p.life * 60) % 2) return;
  const up = p.z > 1 && Math.floor((p.max - p.life) * 16 + p.x * 0.1) % 2 === 0;
  if (up) { px(x - 1, y - 4, 3, 5, WOOD_DK); px(x - 1, y - 3, 2, 4, p.col); px(x - 1, y - 3, 1, 4, GOLD); }
  else { px(x - 2, y - 2, 5, 3, WOOD_DK); px(x - 2, y - 2, 4, 2, p.col); px(x - 2, y - 2, 4, 1, GOLD); }
}

/** A bullet (docs/ART.md): a short star-gold line, 6 px of faint tail; the 重弹 a size bigger. */
export function drawBullet(p: WaveProj, sx: number): void {
  if (p.look === 'shell') { // 加农炮's (BACKLOG 205): a black iron ball with a star-gold core, fire and smoke behind
    const y = Math.round(p.y - p.z), f = p.face, a = g.globalAlpha, w = Math.floor(p.t * 40) % 2;
    for (let i = 0; i < 4; i++) { g.globalAlpha = a * (0.7 - i * 0.15); px(sx - f * (9 + i * 6) - 3, y - 3 + i % 2 + w, 6, 6 - i, i < 1 ? FIRE : i < 2 ? '#c46a2a' : STONE_DK); }
    g.globalAlpha = a; px(sx - 4, y - 6, 8, 12, '#1b1b22'); px(sx - 6, y - 4, 12, 8, '#1b1b22'); px(sx - 4, y - 5, 4, 2, STONE); px(sx - 2, y - 2, 5, 5, GOLD); px(sx - 1, y - 1, 3, 3, STAR); return;
  }
  if (p.look === 'ball') { // 黄铜 5 件's (BACKLOG 211): a ball of brass fire, a gold heart, its tail breaking up behind; 双枪客's kind colours the tail
    const y = Math.round(p.y - p.z), f = p.face, a = g.globalAlpha, w = Math.floor(p.t * 40) % 2, c = ammoCol(p.ammo) ?? FIRE;
    for (let i = 0; i < 4; i++) { g.globalAlpha = a * (0.75 - i * 0.16); px(sx - f * (8 + i * 6) - 3, y - 3 + ((i + w) % 2) * 2, 6 - i, 5 - i, i % 2 ? c : BRASS); }
    g.globalAlpha = a; px(sx - 4, y - 6, 8, 12, BRASS); px(sx - 6, y - 4, 12, 8, BRASS); px(sx - 4, y - 4, 8, 8, FIRE); px(sx - 2, y - 3, 5, 6, GOLD); px(sx - 1, y - 1, 3, 3, STAR); return;
  }
  if (p.ammo && p.ammo !== 'fire' && p.ammo !== 'glue') { // told apart by shape too (playtest 209): 爆裂弹 a fat round ball, 穿甲弹 a long needle, 跳弹 a small disc turning
    const c = ammoCol(p.ammo)!, f = p.face, y = Math.round(p.y - p.z), k = p.look === 'slug' ? 1 : 0, a = g.globalAlpha;
    if (p.ammo === 'burst') { g.globalAlpha = a * 0.4; px(f > 0 ? sx - 11 : sx + 5, y - 1, 6, 2, c); g.globalAlpha = a; px(sx - 3 - k, y - 2, 6 + 2 * k, 4, c); px(sx - 2, y - 3 - k, 4, 6 + 2 * k, c); px(sx - 1, y - 1, 2, 2, STAR); }
    else if (p.ammo === 'pierce') { g.globalAlpha = a * 0.5; px(f > 0 ? sx - 26 : sx + 12, y, 14, 1, c); g.globalAlpha = a; px(f > 0 ? sx - 12 : sx, y, 12, 1 + k, c); }
    else { const t = Math.floor(p.t * 40) % 2; px(sx - 2 - t, y - 3 + t, 4 + 2 * t, 6 - 2 * t, c); px(sx - 1, y - 1, 2, 2, STAR); g.globalAlpha = a * 0.4; for (const d of [6, 10]) px(sx - f * d - 1, y, 2, 1, c); g.globalAlpha = a; }
    return;
  }
  const c = ammoCol(p.ammo) ?? GOLD, big = p.look === 'slug', y = Math.round(p.y - p.z), w = big ? 6 : 4, hi = big ? 3 : 2, f = p.face, a = g.globalAlpha;
  const x = f > 0 ? sx - w : sx;
  g.globalAlpha = a * 0.45; px(f > 0 ? x - 6 : x + w, y, p.ammo ? 10 : 6, 1, c); g.globalAlpha = a;
  px(x, y - 1, w, hi, c); px(f > 0 ? x + w - 2 : x, y - 1, 2, hi, STAR);
}

/** The 弹巢 (docs/ART.md 界面·弹巢): brass dots in a ring round (x, y), one dark for each shot gone, coming back one by one while it loads. 双枪客's two (BACKLOG 209): side by side, in the colour of the kind loaded. */
export function drawMagHud(x: number, y: number): { lit: number; n: number } | null {
  const m = magNow(); if (!m) return null;
  const lit = m.load === null ? m.left : Math.floor(m.load * (m.n + 0.99));
  const col = ammoCol(heroAmmo()), rings = col ? 2 : 1, per = m.n / rings;
  for (let i = 0; i < m.n; i++) {
    const a = -Math.PI / 2 + (Math.floor(i / rings) / per) * Math.PI * 2, u = (x + (i % rings) * 13 + Math.cos(a) * 4 - 1.5) * S, v = (y + Math.sin(a) * 4 - 1.5) * S, on = i >= m.n - lit;
    cx.fillStyle = '#0b0d18'; cx.fillRect(u - 0.4 * S, v - 0.4 * S, 3.8 * S, 3.8 * S);
    cx.fillStyle = on ? col ?? '#c9a24a' : '#6a5f74'; cx.fillRect(u, v, 3 * S, 3 * S);
    if (on) { cx.fillStyle = col ? '#fff6d8' : '#f0d38a'; cx.fillRect(u, v, 1.4 * S, 1.2 * S); }
  }
  return { lit, n: m.n };
}
