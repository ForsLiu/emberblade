// The hero's skills (the 剑士's 19; what is the 枪手's own is shadowGuns.ts, the 魔法师's shadowStaffs.ts, the 刺客's shadowKnives.ts) as 你的影子 does them (BACKLOG 165, SPEC M6 影子放出来的招, docs/ART.md 首领·你的影子): the poses of each
// (the hero's own, held longer), the ink its sword leaves, and what it throws: a slow crescent, a shadow horse, the long
// arm. Every reach is read from bosses.json: what is drawn is what hits.
import { moveOf } from '../logic/shadowCopy';
import { game } from '../logic/state';
import type { CartProj, ChainProj, Mon, OrbProj, Proj } from '../logic/types';
import { clamp } from '../logic/util';
import type { Pose } from './heroSprite';
import { ell, g } from './gfx';
import { gunCopyPose, gunSwing, inkBall, inkSoldier } from './shadowGuns';
import { inkFire, inkIce, inkLizard, staffCopyPose, staffHand, staffSwing, wolfHead } from './shadowStaffs';
import { inkArrow, inkChain, knifeCopyPose, knifeHand, knifeSwing } from './shadowKnives';
import { AFTER, CYAN, CYAN_L, dashTrail, INK, SMOKE, wheelCut, wheelWind } from './shadowInk';

/** Sword arm [raised, struck] (0 straight ahead, π/2 down, π behind, −π/2 up), then lean and crouch [raised, struck]. */
type Row = [number, number, number, number, number, number];
const POSE: Record<string, Row> = {
  rise: [2.3, -1.35, 2, -2, 4, 0], meteor: [-2.3, 1.3, -3, 5, 5, 4], spin: [3.1, 0, -4, 0, 2, 2], arc: [2.7, -0.5, -4, 4, 2, 1],
  cleave: [-1.75, 0.75, -5, 6, 0, 4], drain: [2.5, 2.5, -4, 6, 2, 2], frenzy: [2.5, 2.2, 6, -6, 4, 0], bloodRush: [0.25, 0.1, 5, 8, 4, 3],
  guillotine: [-1.6, 1.5, 0, 3, 6, 5], iceCircle: [-1.5, 1.5, -2, 3, 0, 4], fireCircle: [-2.2, 0.9, -4, 6, 1, 3], plagueCircle: [-0.9, 1.5, 0, 2, 2, 5],
  requiem: [-2, 1.2, -5, 6, -1, 5], deathKnight: [-1.2, -0.1, -2, 4, 2, 1], draw: [2.75, 0.05, 6, 8, 7, 3], slash: [3, 0.05, -4, 5, 3, 2],
  rift: [-2.3, 0.45, -5, 6, 0, 3], flurry: [2.6, 0.2, -3, 4, 2, 2], wheel: [2.2, 1.35, -4, 3, 2, 3],
  // the 枪手's (BACKLOG 225): the long gun's angle
  kick: [0.9, 1.1, -1, -5, 4, 0], scatter: [0.12, -0.45, 3, -5, 3, 1], grenade: [-2.3, 0.9, -5, 6, 1, 3], fanfire: [-0.02, 0, 2, 1, 3, 3], bigShot: [-0.12, -0.5, 4, -7, 5, 3], flamer: [0.2, 0.08, -2, 4, 4, 3],
  vent: [-1.5, 1.45, -3, 3, 0, 6], gatling: [0.15, 0.1, 5, 5, 6, 6], mortar: [-1.1, -1.3, 2, -2, 8, 9], starCannon: [0, -0.35, 5, -7, 7, 5], windup: [0.5, 1.1, 3, 7, 4, 9], turret: [-0.6, 1.2, 0, 6, 2, 8],
  overload: [1.1, -2.2, 7, -5, 7, 0], spinKick: [2.6, 0, -4, -2, 4, 2], hover: [-0.9, 0.7, -2, 2, 8, 4], gunDance: [3.1, 0, -2, 0, 3, 3], twinRun: [0.1, 0, 5, 8, 6, 3], deadeye: [0, -0.7, 5, -6, 10, 7],
  // the 魔法师's (BACKLOG 270): the long staff's angle
  gust: [0.95, -1.1, 4, -5, 5, 0], starcall: [-1.75, 0.7, -4, 6, 0, 4], ray: [0.7, 0.36, 3, -3, 5, 4], fireball: [-2.3, 0.1, -5, 5, 1, 2], icicle: [-1.9, 0.72, -4, 7, 0, 5], strike: [-1.1, -1.5, -2, -3, 3, 0],
  iceWall: [-1.6, 0.78, -2, 6, 0, 4], stormCloud: [-0.7, -1.6, 2, -3, 4, 0], fireRain: [-2.1, 0.5, -6, 6, 0, 3], salamander: [2.8, 2.95, 6, 9, 9, 13], iceWolf: [2.9, 2.9, 9, 11, 12, 6],
  thunderbird: [2.4, 2.3, -4, 3, 0, 3], stoneGolem: [2.4, 2.5, -5, 7, 1, 6], chord: [2.5, 2.7, 5, -5, 4, 1], gravity: [2.5, 2.6, 2, -4, 2, 3], slit: [-2.5, 0.35, -5, 7, 2, 4],
  // the 刺客's (BACKLOG 304): the 匕首's angle, the bow's
  sweep: [2.4, 2.7, 10, -4, 12, 9], knifeFan: [-2.2, 0.6, -5, 6, 0, 3], jabs: [2.9, 0.04, -4, 8, 3, 4], slipBehind: [1.25, 1.2, 5, 4, 10, 6], hookChain: [2.7, 0.02, -5, 6, 2, 3], linkChain: [2.9, 0.4, -4, 7, 4, 8], shadowKill: [-1.6, 1.4, -3, 6, 0, 9],
  fang: [2.8, 0.05, 9, 10, 11, 9], sand: [2.5, 2.7, -3, 6, 3, 2], acid: [2.4, 2.6, -4, 5, 0, 3], numbDart: [2.5, 2.6, -4, 6, 3, 2], rend: [-1.9, 0.3, -5, 8, 2, 3], beartrap: [2.4, 2.6, -4, 6, 1, 6], arrowRain: [-0.95, -1, -4, -5, 1, 2],
  brand: [-0.02, 0, -2, -4, 2, 1], blastTrap: [2.6, 2.7, 6, 7, 8, 11], fullDraw: [-0.02, 0, -4, -7, 5, 2],
};
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Out of breath after 暴走 (its long cooldown, playtest 170): hunched low over the sword, its tip on the floor, heaving. */
export const spent = (e: Mon): boolean => e.mv === 'frenzy' && !e.ghost && (e.state === 'recover' ? e.st > 0.3 : (e.state === 'idle' || e.state === 'walk') && e.cd > 0.4);
export function droop(p: Pose, t: number): void { p.crouch = 7 + Math.round(Math.sin(t * 3.5)); p.arm = 0.48; p.lean = 9; p.legA = 4 + p.legA * 0.4; p.legB = -4 + p.legB * 0.4; }

/** Sets `p` for a copied skill: `k` 0 to 1 through the wind-up, `t` its held clock. For the first tenth of a second the skill's own stroke flashes past (ART 影子学招), then the arm goes up. */
export function copyPose(e: Mon, p: Pose, k: number, t: number): void {
  const R = POSE[e.mv], A = moveOf(e, e.mv); if (!R || !A) return;
  if (spent(e)) { droop(p, t); return; }
  const s = e.state, flash = s === 'wind' && e.st < 0.1 && !e.ghost;
  const up = (u: number): void => { p.arm = mix(0.68, R[0], u); p.lean = R[2] * u; p.crouch = R[4] * u; p.legA = 3; p.legB = -4; };
  const down = (): void => { p.arm = R[1]; p.lean = R[3]; p.crouch = R[5]; p.legA = 5; p.legB = -4; };
  if (s === 'wind') { if (flash) down(); else up(clamp(k * 1.8, 0, 1)); gunCopyPose(e, p, flash); staffCopyPose(e, p, flash); knifeCopyPose(e, p, flash); return; }
  if (s === 'recover') { down(); if (e.mv === 'sweep' && e.st < 0.3) { knifeCopyPose(e, p, true); return; } const u = clamp(e.st / 0.7, 0, 1); p.arm = mix(R[1], 0.68, u); p.lean *= 1 - u; p.crouch *= 1 - u; return; }
  if (s !== 'act') return;
  // the circles: the sword strikes the floor at once; the pale shadow's (慢半拍) stays up until they are about to go off
  if (e.ghost && A.do === 'marks' && !(A.land && e.z > 0) && e.st < (A.delay ?? 0) - 0.1) { up(1); knifeCopyPose(e, p, false); return; }
  if (A.land && e.z > 0) { up(1); p.arm = 3.5; p.legA = 4; /* the sword trails behind the back in the air: held up it left the picture (playtest 183b) */ p.legB = 3; gunCopyPose(e, p, false); return; }
  if (A.do === 'pull' && !A.drag?.reach && e.st <= (A.drag?.time ?? 0)) { p.arm = 2.5; p.lean = -6; p.legA = 5; p.legB = -5; return; } // the roar, chest thrown open
  down();
  if (A.do === 'dash') { const c = t * 16; p.legA = Math.sin(c) * 6; p.legB = -p.legA; p.speed = 2; }
  if (e.mv === 'spin') p.spin = true; else { gunCopyPose(e, p, true); staffCopyPose(e, p, true); knifeCopyPose(e, p, true); }
  if (e.mv === 'flurry') { p.arm = 0.1 + Math.sin(e.st * 38) * 1.1; const c = e.st * 11; p.legA = Math.sin(c) * 5; p.legB = -p.legA; }
}

/** One stroke's ink: an arc of a flat ellipse, thick, with the cold edge outside. Angles from straight ahead (0), up negative. */
function stroke(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number): void {
  const ccw = a1 < a0, arc = (r: number, c: string, lw: number): void => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.ellipse(cx, cy, Math.max(1, rx - r), Math.max(1, ry - r), 0, a0, a1, ccw); g.stroke(); };
  g.lineCap = 'butt'; arc(w / 2, SMOKE, w); arc(w / 2 + 1, INK, Math.max(1, w - 5)); arc(0.75, CYAN, 1.5); arc(2, CYAN_L, 0.5);
}

/** What a copied charge leaves behind it, drawn before the body: while it runs, and thinning just after. */
export function copyTrail(e: Mon): void {
  const A = e.mv && POSE[e.mv] ? moveOf(e, e.mv) : undefined, after = e.state === 'recover' ? 1 - e.st / 0.3 : 0; if (!A || A.do !== 'dash' || (e.state !== 'act' && after <= 0)) return;
  dashTrail(e.mv, (A.speed ?? 0) * (after > 0 ? A.time ?? 0 : e.st), after > 0 ? after : 1);
}
/** The ink of a copied swing, only as far as its box: while it is out, and thinning just after. Drawn at its feet, facing right. */
export function copySwing(e: Mon): void {
  const A = e.mv && POSE[e.mv] ? moveOf(e, e.mv) : undefined; if (A) { staffHand(e, A); wolfHead(e); knifeHand(e, A); } if (!A || !A.box) return;
  if (e.mv === 'wheel' && e.state === 'wind') { wheelWind(clamp(e.st / (e.phase === 2 ? A.rageWind ?? A.wind : A.wind), 0, 1)); return; }
  const act = e.state === 'act', after = e.state === 'recover' ? 1 - e.st / AFTER : 0; if (!act && after <= 0) return;
  const [lo, hi, depth, , top] = A.box, k = act ? clamp(e.st / (A.hitAt ?? 0.05), 0.25, 1) : 1, a0 = e.ghost ? 1 : g.globalAlpha; // the pale shadow's blow is as real as the first: solid
  g.save(); g.globalAlpha = a0 * (act ? 1 : after);
  if (e.mv === 'wheel') wheelCut(k);
  else if (A.do === 'pull') { if (!act && !A.drag?.reach) { stroke((lo + hi) / 2, -top * 0.45, (hi - lo) / 2, top * 0.45, 0, Math.PI * 2, 8); } }
  else if (A.do === 'box' && !gunSwing(e, A, k) && !staffSwing(e, A, k) && !knifeSwing(e, A, k)) {
    if (e.mv === 'rise' || e.mv === 'kick') stroke(0, -top * 0.42, hi, top * 0.55, 1.2, mix(1.2, -1.45, k), 14);
    else if (e.mv === 'cleave') stroke(0, -top * 0.42, hi, top * 0.55, -1.5, mix(-1.5, 0.85, k), 16);
    else if (e.mv === 'flurry') for (let i = 0; i < 3; i++) { const u = (e.st * 5 + i / 3) % 1; g.globalAlpha = a0 * (act ? 1 - u * 0.6 : after); stroke(0, -26 - i * 14, hi, 20 + i * 5, i % 2 ? 0.9 : -0.9, i % 2 ? mix(0.9, -0.9, Math.min(1, u * 2)) : mix(-0.9, 0.9, Math.min(1, u * 2)), 9); }
    else stroke((lo + hi) / 2, -(Math.min(top, 60) * 0.4), (hi - lo) / 2, depth * 0.9, game.atime * 9, game.atime * 9 + Math.PI * 1.7 * k, 9); // 旋刃: all round, front and back
  }
  g.restore();
}

/** Thrown by 你的影子 (its parts are 影剑, 影枪, 影杖, 影弓, 影链, 影手, 影子本体): drawn here in ink. */
export const inkThrown = (p: Proj): boolean => 'A' in p && !!p.A && 'part' in p.A && !!p.A.part?.startsWith('影');
export function drawInkThrown(p: OrbProj | CartProj | ChainProj, cam: number): void {
  const part = p.A.part;
  if (p.k === 'orb') (part === '影枪' ? inkBall : part === '影杖' ? inkFire : inkCrescent)(p, cam); else if (p.k === 'cart') (part === '影枪' ? inkSoldier : part === '影杖' ? inkIce : part === '影手' ? inkLizard : part === '影弓' ? inkArrow : shadowHorse)(p, cam); else (part === '影链' ? inkChain : longArm)(p, cam);
}

/** 弧光斩: a slow crescent of ink, as tall as it reaches along the row. */
function inkCrescent(p: OrbProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, r = p.A.radius ?? 0, a = g.globalAlpha;
  for (let i = 1; i <= 3; i++) { g.globalAlpha = a * (0.35 - i * 0.09); ell(p.x - cam - d * i * 9, p.y - p.z, 5, r - i * 3, SMOKE); }
  g.globalAlpha = a; g.save(); g.translate(p.x - cam, p.y - p.z); g.scale(d, 1);
  g.fillStyle = INK; g.beginPath(); g.moveTo(-r * 0.7, -r); g.quadraticCurveTo(r * 1.5, 0, -r * 0.7, r); g.quadraticCurveTo(r * 0.35, 0, -r * 0.7, -r); g.fill();
  g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 0.7, -r); g.quadraticCurveTo(r * 1.5, 0, -r * 0.7, r); g.stroke();
  g.strokeStyle = CYAN_L; g.lineWidth = 0.75; g.beginPath(); g.moveTo(-r * 0.35, -r * 0.75); g.quadraticCurveTo(r * 1.15, 0, -r * 0.35, r * 0.75); g.stroke();
  g.restore();
}

/** 亡骑召唤: a riderless horse of ink at a gallop, 48 long and 60 high (its box), the mane trailing off as smoke. */
function shadowHorse(p: CartProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, c = p.t * 14, a = g.globalAlpha;
  g.save(); g.translate(p.x - cam, p.y); g.scale(d, 1);
  for (let i = 0; i < 5; i++) { g.globalAlpha = a * (0.4 - i * 0.07); ell(-20 - i * 7, -32 + Math.sin(c + i) * 3, 7 - i, 5 - i * 0.7, SMOKE); }
  g.globalAlpha = a;
  const body = (): void => {
    g.beginPath(); g.moveTo(-23, -36); g.quadraticCurveTo(-8, -44, 8, -38); g.lineTo(15, -56); g.lineTo(18, -60); g.lineTo(20, -55); g.lineTo(26, -44); g.lineTo(22, -41); g.lineTo(18, -45); g.lineTo(14, -26); g.quadraticCurveTo(-4, -18, -20, -26); g.closePath();
  };
  // legs first: two pairs gathered and flung out in turn
  g.lineCap = 'round';
  for (const [x, ph] of [[-17, 0], [-13, 0.7], [9, Math.PI], [13, Math.PI + 0.7]] as const) { const s = Math.sin(c + ph) * 9; g.beginPath(); g.moveTo(x, -26); g.lineTo(x + s * 0.5, -13); g.lineTo(x + s, -2); g.strokeStyle = CYAN; g.lineWidth = 6; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); }
  g.fillStyle = INK; body(); g.fill(); g.strokeStyle = CYAN; g.lineWidth = 1.25; body(); g.stroke();
  for (let i = 0; i < 4; i++) ell(11 - i * 4, -52 + i * 5 + Math.sin(c + i) * 1.5, 5, 3, SMOKE);
  g.fillStyle = CYAN_L; g.fillRect(20, -51, 2, 2);
  g.restore();
}

/** 夺血: the shadow's own arm drawn out along the row, a big open hand at its end; closed once it has the hero. */
function longArm(p: ChainProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, o = p.owner, x0 = o.x + d * 10 - cam, x1 = p.x - cam, y0 = p.y - 70, y1 = p.y - p.z, mx = (x0 + x1) / 2, a = g.globalAlpha;
  const arm = (w: number, c: string): void => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, y1 + 4, x1, y1); g.stroke(); };
  arm(12, CYAN); arm(9.5, INK);
  const shut = p.drag > 0;
  for (let i = -2; i <= 2; i++) { const l = shut ? 7 : 14, ex = x1 + d * l, ey = y1 + i * (shut ? 3 : 5.5); g.strokeStyle = CYAN; g.lineWidth = 5; g.beginPath(); g.moveTo(x1, y1 + i * 2); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
  ell(x1, y1, 8, 7, INK); g.globalAlpha = a;
}
