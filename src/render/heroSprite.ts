// The hero sprite: an original pixel swordsman drawn in code, posed from the state machine.
import { game, save, W } from '../logic/state';
import { bloodFlare, rageTier } from '../logic/blood';
import { frenzyBuff } from '../logic/frenzy';
import { possessBuffs } from '../logic/possess';
import { tombWrap } from './runeGear';
import type { CircleKind } from '../logic/rune';
import { heroWeapon } from '../logic/saint';
import { wheelTurnT, wheelWeapon } from '../logic/wheel';
import { lookBranch } from '../logic/branch';
import { saintBack, saintCoat, saintSword } from './saint';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import type { WeaponId } from '../logic/data';
import { g, px } from './gfx';
import { drawCharge } from './draw';
import { drawGuard } from './guard';
import { drawEpicBlade } from './epicBlade';
import { epicHeld } from '../logic/sets';
import { setFxOf } from '../logic/setMoves';

export interface Pose { lean: number; bob: number; crouch: number; legA: number; legB: number; arm: number; rot: number; spin: boolean; speed: number; ball?: boolean }
/** Sword arm angle [wind-up, follow-through] per move (剑圣's 拔刀术 a level thrust through the dash, 裂空波 a high wind-up brought down as the wave goes, BACKLOG 48). */
// 夺血 (BACKLOG 88): no swing, the sword held back while the left hand reaches out (drawn in render/blood.ts)
const SW: Record<string, [number, number]> = { frenzy: [0.6, 0.6], bloodLink: [0.6, 0.6], guillotine: [-2.4, 1.4], drain: [1.3, 1.3], cleave: [-2.6, 1.3], iceCircle: [-2.6, 1.3], bloodRush: [0.2, 0.2], requiem: [0.2, 0.2], draw: [0.05, 0.05], rift: [-2.5, 1.0], wheel: [-2.4, 1.3], atk1: [-1.7, 0.9], atk2: [1.3, -1.1], atk3: [-2.3, 1.3], dash: [0.05, 0.05], air: [-0.8, 1.9], rise: [1.6, -1.95], arc: [1.1, -0.7], meteor: [-2.4, 1.4], back: [1.3, 1.3], spin: [0, 0] };

function heroPose(h: Hero): Pose {
  const t = game.atime, p: Pose = { lean: 0, bob: 0, crouch: 0, legA: 0, legB: 0, arm: 0.95, rot: 0, spin: false, speed: Math.abs(h.vx) / 60 }, s = h.state;
  if (s === 'idle') { p.bob = Math.sin(t * 3) > 0.3 ? -1 : 0; p.arm = 0.95 + Math.sin(t * 3) * 0.04; }
  else if (s === 'walk') { const c = h.anim * 10; p.legA = Math.sin(c) * 4; p.legB = -p.legA; p.bob = Math.abs(Math.sin(c)) > 0.7 ? -1 : 0; p.arm = 1.0; }
  else if (s === 'run') { const c = h.anim * 15; p.legA = Math.sin(c) * 6; p.legB = -p.legA; p.lean = 3; p.bob = Math.abs(Math.sin(c)) > 0.7 ? -1 : 0; p.arm = 2.6; }
  else if (s === 'jump') { p.legA = 3; p.legB = -2; p.crouch = -1; p.arm = h.vz > 0 ? -0.5 : 0.5; }
  else if (s === 'move' && h.move) {
    const d = h.move, k = h.mkey, tt = h.mt;
    const fin = setFxOf(d)?.kind === 'finish'; // 灰烬 5 件's finisher (BACKLOG 131): one cut, not a turn
    const sw = SW[fin ? 'atk3' : (k as string)] || [0.9, 0.9];
    const ht = (k ? wheelTurnT(h) : null) ?? (d.hits && d.hits[0] ? d.hits[0].t : d.wave ? d.wave.t : 0.1); // 轮斩: each turn swings anew (BACKLOG 96)
    if (k === 'meteor') { p.arm = h.slammed ? sw[1] : sw[0]; p.crouch = h.slammed ? 3 : 0; }
    else { const u = clamp((tt - (ht - 0.05)) / 0.09, 0, 1); p.arm = sw[0] + (sw[1] - sw[0]) * u; }
    p.lean = k === 'dash' || k === 'draw' ? 5 : k === 'back' ? -4 : k === 'frenzy' ? -3 : (k === 'atk3' && tt > ht) ? 3 : 2;
    if (k === 'atk3' && tt > ht && tt < ht + 0.2) p.crouch = 2;
    if (k === 'back') { p.legA = -3; p.legB = 3; }
    if (k === 'air') { p.legA = 3; p.legB = -2; }
    if (k === 'spin' && !fin) p.spin = true;
    if (k === 'flurry') p.arm = 0.9 + Math.sin(tt * 45) * 1.5; // 流光连斩: the sword flashing back and forth (BACKLOG 96)
    // 前滚翻 (BACKLOG 75): tucked into a ball, one full forward turn over the move
    if (k === 'roll') { p.ball = true; p.rot = clamp(tt / d.dur, 0, 1) * Math.PI * 2; p.lean = 4; p.legA = 4; p.legB = 4; p.arm = 1.3; }
  }
  // 拔刀术 charging (BACKLOG 87, docs/ART.md): low, the sword hand down at the hilt by the hip
  else if (s === 'charge') { p.crouch = 3; p.lean = 1; p.arm = 2.75; p.legA = 3; p.legB = -3; }
  // 格挡 (BACKLOG 112, docs/ART.md 格挡): the sword held across in front, a little crouched; leaning back as a block slides
  else if (s === 'guard') { p.crouch = 2; p.lean = Math.abs(h.vx) > 5 ? -2 : 0; p.arm = -0.35; p.legA = 3; p.legB = -3; }
  else if (s === 'hurt') { p.lean = -3; p.arm = 1.7; }
  else if (s === 'air') { p.rot = -0.6 - clamp(-h.vz / 400, -0.6, 0.9); p.arm = 2.2; }
  else if (s === 'down' || s === 'dead') { p.rot = -Math.PI / 2; p.arm = 0.2; }
  else if (s === 'getup') { p.rot = -0.6; p.crouch = 3; }
  return p;
}
function leg(x: number, by: number, stride: number, c: string): void { px(x, -13 + by * 0.5, 4, 7, c); px(x + stride * 0.35, -7, 4, 6, c); px(x + stride * 0.35 - 1, -2, 6, 2, '#5a3a2a'); }
type Blade = 'jagged' | 'rune' | 'saint' | null;
function sword(x: number, y: number, a: number, look: Blade = null, aura: CircleKind[] = [], epic: string | null = null, swing = false, wrap = false, hand: WeaponId | null = null): void {
  g.save(); g.translate(x, y); g.rotate(a);
  if (look === 'saint') { saintSword(hand ?? (W.hero && wheelWeapon(W.hero)) ?? heroWeapon() ?? 'great', game.atime, epic, swing); // 轮斩 (BACKLOG 96): the turn's weapon
    bladeAura(aura, wrap); g.restore(); return; } // 剑圣: whichever of the four weapons is in hand (BACKLOG 92)
  if (epic && drawEpicBlade(epic, game.atime, swing)) { bladeAura(aura, wrap); g.restore(); return; } // the worn 史诗 (BACKLOG 130)
  px(0, -1.5, 8, 3, '#2e2440'); px(7, -2, 3, 4, '#f0c09a'); px(9, -4, 2, 8, '#e0b04a');
  if (look === 'jagged') {
    // 血刃's jagged greatsword (docs/ART.md M3 落地): a row of teeth on the back, a blood-red groove along the blade
    px(11, -2, 26, 4, '#b9bcc6'); for (let i = 0; i < 6; i++) px(13 + i * 4, -4, 2, 2, '#b9bcc6');
    px(12, 0, 23, 1, BLOOD); px(11, 1, 26, 1, '#7d808c'); px(37, -1, 2, 2, '#b9bcc6');
  } else if (look === 'rune') {
    // 灵阵师's rune-grooved longsword: a ghost-blue groove down the blade
    px(11, -2, 26, 4, '#c9ced8'); px(11, -2, 26, 1, '#e6e9f0'); px(13, 0, 21, 1, GHOST); px(11, 1, 26, 1, '#7d808c'); px(37, -1, 2, 2, '#e6e9f0');
  } else { px(11, -2, 26, 4, '#d9dee8'); px(11, -2, 26, 1, '#ffffff'); px(11, 1, 26, 1, '#ff8a3d'); px(37, -1, 2, 2, '#ffffff'); }
  bladeAura(aura, wrap);
  g.restore();
}
/**
 * 降灵 on the blade (BACKLOG 91, docs/ART.md 降灵; no outline): 炎 small lamp-orange flames licking up along it; 冰 a thin
 * ghost-blue white frost along the edge. Drawn in the sword's own frame. 瘟 has nothing on the blade (bubbles round the hero).
 */
function bladeAura(auras: CircleKind[], wrap: boolean): void {
  for (const aura of auras) oneAura(aura); // 守墓人 5 件 (BACKLOG 136): several at once, drawn over each other
  if (wrap) tombWrap(); // 剑冢 3 件: its soul-fire rings (none when no stack waits)
}
function oneAura(aura: CircleKind): void {
  if (aura === 'fire') {
    const t = game.atime;
    for (let i = 0; i < 6; i++) { const f = Math.round(Math.abs(Math.sin(t * 13 + i * 1.7)) * 3); px(13 + i * 4, -4 - f, 2, 2 + f, i % 2 ? '#ff8a2a' : '#ffb347'); }
  } else if (aura === 'ice') { const a = g.globalAlpha; g.globalAlpha = a * 0.75; px(11, -3, 26, 1, '#dfeaff'); for (let i = 0; i < 5; i++) px(14 + i * 5, -4, 1, 1, '#dfeaff'); g.globalAlpha = a; }
}
const BLOOD = '#b3202a', WINE = '#6e1a2a', INDIGO = '#232a4a', GHOST = '#bcd7ff', STONE = '#4a4a5a', STONE_DK = '#3a3a48';
/** 灵阵师's long grey coat, back half: a flap behind the far leg down to the calf, swaying a little. */
function coatBack(L: number, by: number, t: number, speed: number): void {
  const sw = Math.round(Math.sin(t * 3) * 0.6 + speed * 0.5);
  px(-8 - sw + L * 0.3, -17 + by, 5, 12, STONE_DK); px(-8 - sw + L * 0.3, -6 + by, 5, 1, INDIGO);
}
/** 灵阵师's coat, front: open panels over the body and thighs (the chest mark stays visible between them), hem at the calf. */
function coatFront(L: number, by: number): void {
  px(-5 + L * 0.5, -28 + by, 5, 22, STONE); px(3 + L * 0.5, -28 + by, 3, 22, STONE);
  px(-5 + L * 0.5, -7 + by, 5, 1, INDIGO); px(3 + L * 0.5, -7 + by, 3, 1, INDIGO); px(-5 + L * 0.5, -28 + by, 1, 22, STONE_DK);
}
/** 灵阵师's left arm: a column of ghost-blue rune dots and a see-through chain hanging from the wrist, swaying. */
function runeArm(L: number, by: number, t: number): void {
  for (const yy of [-25, -22, -19]) px(-7 + L * 0.5, yy + by, 2, 1, GHOST);
  const a = g.globalAlpha; g.globalAlpha = a * 0.8;
  for (let i = 0; i < 4; i++) px(-8 + L * 0.5 + Math.round(Math.sin(t * 2.5 + i * 0.7) * (i * 0.4)), -16 + i * 3 + by, 2, 2, i % 2 ? STONE : GHOST);
  g.globalAlpha = a;
}
/** Two or three small ghost-blue wisps circling the hero (behind when `back`, in front otherwise). */
function wisps(t: number, by: number, back: boolean): void {
  const a = g.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const ang = t * 1.8 + (i * Math.PI * 2) / 3, front = Math.sin(ang) > 0; if (front === back) continue;
    const wx = Math.round(Math.cos(ang) * 13) - 1, wy = Math.round(-22 + Math.sin(ang * 2 + i) * 4) + by;
    g.globalAlpha = a * (front ? 0.55 : 0.35); px(wx - 1, wy - 1, 5, 5, GHOST); g.globalAlpha = a * (front ? 1 : 0.7); px(wx, wy, 3, 3, GHOST);
  }
  g.globalAlpha = a;
}
/** 血刃's torn cloak behind the shoulders: deep indigo lined with wine red, a jagged hem that sways. */
function cloak(L: number, by: number, t: number, speed: number): void {
  const sw = Math.round(Math.sin(t * 4) + speed * 0.6);
  px(-9 + L * 0.3, -28 + by, 6, 13, INDIGO); px(-9 + L * 0.3, -28 + by, 1, 13, WINE);
  for (let i = 0; i < 3; i++) px(-10 - sw + i * 2 + L * 0.3, -15 + by, 2, 2 + ((i + 1) % 2) * 2, i === 1 ? WINE : INDIGO);
}
/** How 你的影子 (BACKLOG 164) is drawn from this sprite: its own pose, no scarf (its smoke is drawn apart), one weapon in hand for 剑圣. */
export interface HeroLook { pose: Pose; hand: WeaponId; /** with the scarf after all (the hero in an ending's picture, BACKLOG 166b) */ scarf?: true }
/** `over` draws last, in the sprite's own frame (it leans, rolls and turns with it), told where the head and the chest are (the 影子孩子's eyes and dots, BACKLOG 163). */
export function drawHero(h: Hero, sx: number, sy: number, over?: (hx: number, hy: number, cx: number, cy: number) => void, as?: HeroLook): void {
  // the outfit follows the branch the hero looks like (in the 训练场 still their own); the sword in hand and 血怒's
  // red eyes follow the branch being tried, so a master's passives show while trying them (review 49)
  const p = as?.pose ?? heroPose(h), t = game.atime, by = Math.round(p.bob + p.crouch), L = p.lean, look = lookBranch(), blood = look === 'blood', rune = look === 'rune', saint = look === 'saint', rage = save.branch === 'blood' ? rageTier(h) : 0;
  const blade: Blade = save.branch === 'blood' ? 'jagged' : save.branch === 'rune' ? 'rune' : save.branch === 'saint' ? 'saint' : null;
  g.save(); g.translate(sx, sy); g.scale(h.face, 1);
  if (p.ball) { g.translate(0, -15); g.rotate(p.rot); g.scale(0.72, 0.72); g.translate(0, 19); }
  else if (p.rot) { g.translate(0, -6); g.rotate(p.rot); g.translate(0, 6); }
  if (!as || as.scarf) for (let i = 0; i < 7; i++) { const xx = -3 - i * 2.6 - p.speed * i * 0.4 + L * 0.4, yy = -29 + by + Math.sin(t * 10 - i * 0.9) * (0.6 + i * 0.4) + i * 0.7; px(xx, yy, 3, 2, i < 3 ? '#ff7a2a' : i < 5 ? '#e8551f' : '#b83c18'); }
  if (blood) cloak(L, by, t, p.speed);
  if (rune) { if (!as) wisps(t, by, true); coatBack(L, by, t, p.speed); }
  if (saint) saintBack(L, by, t, p.speed, -3 + L, -37 + by, as?.hand);
  leg(-3 + p.legB * 0.4, by, p.legB, '#16121f');
  px(-6 + L * 0.5, -26 + by, 3, 9, '#251c33');
  px(-7 + L * 0.3, -17 + by, 5, 9, '#271d36');
  px(-5 + L * 0.5, -28 + by, 10, 15, '#2e2440'); px(-5 + L * 0.5, -28 + by, 10, 2, '#463a5e'); px(1 + L * 0.5, -27 + by, 2, 13, '#ffb347');
  px(-5 + L * 0.5, -15 + by, 10, 2, '#6b3f2a'); px(L * 0.5, -15 + by, 2, 2, '#ffd27a');
  leg(1 + p.legA * 0.4, by, p.legA, '#1d1828');
  if (rune) { coatFront(L, by); runeArm(L, by, t); }
  if (saint) saintCoat(L, by);
  const hx = -3 + L, hy = -37 + by;
  // 暴走 (BACKLOG 90, docs/ART.md): the eyes are red the whole time, like 血怒's first tier
  const red = Math.max(rage, h === W.hero && frenzyBuff() ? 1 : 0);
  px(hx, hy, 8, 8, '#f0c09a'); px(hx, hy + 6, 8, 2, '#d39a74'); px(hx + 5, hy + 3, 1, 2, red ? BLOOD : '#20141a');
  // 血怒: the eyes glow blood red (docs/ART.md); the far eye shows as a second dot, brighter in the deeper tier
  if (red) { px(hx + 7, hy + 3, 1, 2, BLOOD); g.globalAlpha = red > 1 ? 0.6 : 0.35; px(hx + 4, hy + 3, 1, 2, BLOOD); px(hx + 8, hy + 3, 1, 2, BLOOD); g.globalAlpha = 1; }
  px(hx - 1, hy - 2, 9, 3, '#e9e3da'); px(hx - 2, hy, 3, 5, '#e9e3da'); px(hx + 5, hy - 3, 3, 2, '#e9e3da'); px(hx + 1, hy - 4, 3, 2, '#e9e3da'); px(hx - 3, hy + 1, 2, 4, '#b9b0a6');
  px(hx - 1, hy + 8, 9, 3, '#ff6a2a');
  px(1 + L * 0.6, -29 + by, 6, 4, '#8a8f9c'); px(1 + L * 0.6, -29 + by, 6, 1, '#c9ced8');
  // 血刃: a blood-red bandage down the right (sword) arm with two or three glowing rune dots
  if (blood) { px(2 + L * 0.6, -25 + by, 4, 6, BLOOD); px(2 + L * 0.6, -23 + by, 4, 1, WINE); const lit = rage || bloodFlare() ? '#fff6d8' : '#e8551f'; px(2 + L * 0.6, -24 + by, 2, 1, lit); px(4 + L * 0.6, -21 + by, 2, 1, lit); }
  // 降灵 (BACKLOG 91): 冰 frosts the sword arm over; the blade's flames or frost are drawn with the sword
  const aura = h === W.hero ? possessBuffs().map((b) => b.kind) : [], hero = h === W.hero;
  if (aura.includes('ice')) { const a = g.globalAlpha; g.globalAlpha = a * 0.6; px(2 + L * 0.6, -27 + by, 5, 8, '#dfeaff'); g.globalAlpha = a; }
  const ep = h === W.hero ? epicHeld() : null, sw = h.state === 'move'; // the worn 史诗 in hand (BACKLOG 130, docs/ART.md 拿在手里)
  if (p.spin) { const a = t * 22; g.globalAlpha *= 0.35; sword(3 + L * 0.6, -26 + by, a - 0.9, blade, [], ep, sw); sword(3 + L * 0.6, -26 + by, a - 0.45, blade, [], ep, sw); g.globalAlpha = Math.min(1, g.globalAlpha / 0.35); sword(3 + L * 0.6, -26 + by, a, blade, aura, ep, sw, hero); }
  else sword(3 + L * 0.6, -26 + by, p.arm, blade, aura, ep, sw, hero, as?.hand);
  if (rune && !as) wisps(t, by, false);
  if (h.state === 'charge') drawCharge(L, by);
  if (h === W.hero) drawGuard(3 + L * 0.6, -26 + by, p.arm); // 格挡 (BACKLOG 112)
  over?.(hx, hy, L * 0.5, -24 + by);
  g.restore();
}
