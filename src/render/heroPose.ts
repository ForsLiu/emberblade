// How the hero stands in each state of the state machine (split from heroSprite.ts, BACKLOG 176): numbers only, the drawing
// is render/heroBody.ts. Times, reaches and the sword's angles are the prototype's; only looks were added.
import { game } from '../logic/state';
import { setFxOf } from '../logic/setMoves';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { perClass } from '../logic/heroClass';
import { gunPose } from './gunner';
import { inSuit } from './exosuit';
import type { Key, Reach, Shield } from './swordCards';
import { swordPose } from './swordPose';

export interface Pose { lean: number; bob: number; crouch: number; legA: number; legB: number; arm: number; rot: number; spin: boolean; speed: number; ball?: boolean;
  /** Feet off the floor (px): the near one, the far one. */ liftA?: number; liftB?: number;
  /** The 枪手's coat thrown up this much (0 to 1); where the far hand is, from the chest (BACKLOG 206). */ flare?: number; far?: [number, number]; /** 双枪客 (BACKLOG 209): the gun in that hand turned this much; the hand is at something else, no gun in it. */ farTurn?: number; noGun?: boolean;
  /** 双枪客 (BACKLOG 216): the far gun points behind; turned to face the other way for this frame (枪舞). */ farBack?: boolean; flip?: boolean; /** Turned away from the camera for this frame, his back seen (旋刃, BACKLOG 241). */ back?: boolean;
  /** On one knee, one hand on the floor, the scarf over the shoulder (BACKLOG 176). */ kneel?: boolean;
  /** The 剑士's 动作卡 (BACKLOG 238, swordPose.ts): the key pose now and the swing's reach; nothing stops the point (`off` the floor); shoulders and hips turned, -1 to 1. */ cut?: Key; reach?: Reach; off?: boolean; twist?: number;
  /** The swing's rush of air on the cloth (px/s); the scarf blown forward over the shoulder; bounced this far off the floor; the sword let go, 0 to 1 fallen. */ whip?: number; over?: boolean; hop?: number; /** Drawn this far back from where he stands (px): thrown there by his own bow (BACKLOG 305c). */ slide?: number; drop?: number; /** The head moved this far forward. */ nod?: number; /** So far into the floor, 0 to 1 (影步, BACKLOG 284). */ sink?: number;
  /** 刺客 (BACKLOG 286): `rot` is about this high up; the head looks back; the left 匕首 in the air, 0 to 1; the near one round a finger, radians. */ pivot?: number; look?: boolean; toss?: number; twirl?: number;
  /** 剑圣 (BACKLOG 240): 太刀 is home in its sheath; 光剑's light this much longer than it stands (below 0: dim). */ home?: boolean; ext?: number;
  /** 骑士 (BACKLOG 320): where the shield is; the plates so far (px) off where they lie, just fallen back. */ shield?: Shield; rattle?: number }
/** Sword arm angle [wind-up, follow-through] per move: the 枪手's base (the 剑士's are on 动作卡, BACKLOG 238). */
const SW: Record<string, [number, number]> = { atk1: [-1.7, 0.9], atk2: [1.3, -1.1], atk3: [-2.3, 1.3], dash: [0.05, 0.05], air: [-0.8, 1.9], meteor: [-2.4, 1.4], back: [1.3, 1.3], spin: [0, 0] };

/** Moves with a drawn wind-up before their first blow. */
const WINDS = new Set(['atk1', 'atk2', 'atk3']);
/** Frames in a walking and a running step cycle, and in a breath (docs/ART.md M6 统一重画 5). */
const STEPS = 6, BREATH = 4;
/** Legs at cycle angle `c`, held for one of STEPS frames: how far each foot is ahead (`reach`) and lifted (`lift`) as it swings forward. */
export function stride(p: Pose, c: number, reach: number, lift: number): void {
  const a = (Math.floor(c / (Math.PI * 2) * STEPS) + 0.5) / STEPS * Math.PI * 2;
  p.legA = Math.sin(a) * reach; p.legB = -p.legA; p.liftA = Math.max(0, Math.cos(a)) * lift; p.liftB = Math.max(0, -Math.cos(a)) * lift; p.bob = Math.abs(Math.sin(a)) < 0.6 ? -1 : 0;
}
/** On 天降重装's jets (BACKLOG 217). */
function glide(h: Hero, p: Pose): void { const go = Math.min(1, Math.abs(h.vx) / 160); p.lean = 1 + 3 * go; p.legA = 3 - 5 * go; p.legB = -3 - 5 * go; p.liftA = 2 * go; p.liftB = 4 * go; }
/** On one knee; `up` 0 to 1 rises out of it. */
export function kneelPose(up = 0): Pose {
  const d = 1 - up;
  return { lean: 5 * d, bob: 0, crouch: Math.round(9 * d), legA: 6 * d, legB: -6 * d, arm: 0.95 + 1.6 * d, rot: 0, spin: false, speed: 0, ...(up < 0.45 ? { kneel: true } : {}) };
}
export function heroPose(h: Hero): Pose {
  const t = game.atime, p: Pose = { lean: 0, bob: 0, crouch: 0, legA: 0, legB: 0, arm: 0.95, rot: 0, spin: false, speed: Math.abs(h.vx) / 60 }, s = h.state;
  if (s === 'idle') { const f = Math.floor(t * 3 / (Math.PI * 2) * BREATH) % BREATH; p.bob = f === 1 || f === 2 ? -1 : 0; p.arm = 0.95 + [0, 0.02, 0.05, 0.03][f]; }
  else if (s === 'walk') { stride(p, h.anim * 10, 5, 2); p.arm = 1.0; }
  else if (s === 'run') { stride(p, h.anim * 15, 9, 5); p.lean = 3; p.arm = 2.6; }
  else if (s === 'jump') { p.legA = 4; p.legB = -4; p.liftA = h.vz > 0 ? 5 : 2; p.liftB = h.vz > 0 ? 1 : 3; p.crouch = -1; p.arm = h.vz > 0 ? -0.5 : 0.5; }
  else if (s === 'move' && h.move) {
    const d = h.move, k = h.mkey, tt = h.mt;
    const fin = setFxOf(d)?.kind === 'finish'; // 灰烬 5 件's finisher (BACKLOG 131): one cut, not a turn
    const sw = SW[fin ? 'atk3' : (k as string)] || [0.9, 0.9];
    const ht = d.hits && d.hits[0] ? d.hits[0].t : d.wave ? d.wave.t : 0.1;
    if (k === 'meteor') { p.arm = h.slammed ? sw[1] : sw[0]; p.crouch = h.slammed ? 3 : 0; }
    else { const u = clamp((tt - (ht - 0.05)) / 0.09, 0, 1); p.arm = sw[0] + (sw[1] - sw[0]) * u; }
    p.lean = k === 'dash' ? 5 : k === 'back' ? -4 : (k === 'atk3' && tt > ht) ? 3 : 2;
    if (WINDS.has(k as string) && tt < ht - 0.05 && !fin) { p.lean = -2; p.crouch = 1; p.legA = 3; p.legB = -4; } // the wind-up: weight back, knees bent
    else if (h.z <= 0) { p.legA = 5; p.legB = -4; } // the blow: a step into it
    if (k === 'atk3' && tt > ht && tt < ht + 0.2) p.crouch = 2;
    if (k === 'back') { p.legA = -3; p.legB = 3; }
    if (k === 'air') { p.legA = 4; p.legB = -3; p.liftA = 4; p.liftB = 2; }
    if (k === 'spin' && !fin) p.spin = true;
    // 前滚翻 (BACKLOG 75): tucked into a ball, one full forward turn over the move
    if (k === 'roll') { p.ball = true; p.rot = clamp(tt / d.dur, 0, 1) * Math.PI * 2; p.lean = 4; p.arm = 1.3; }
  }
  // 拔刀术 charging (BACKLOG 87, docs/ART.md): low, the sword hand down at the hilt by the hip
  else if (s === 'charge') { p.crouch = 3; p.lean = 1; p.arm = 2.75; p.legA = 3; p.legB = -3; }
  // 格挡 (BACKLOG 112, docs/ART.md 格挡): the sword held across in front, a little crouched; leaning back as a block slides
  else if (s === 'guard') { p.crouch = 2; p.lean = Math.abs(h.vx) > 5 ? -2 : 0; p.arm = -0.35; p.legA = 3; p.legB = -3; }
  else if (s === 'hurt') { p.lean = -3; p.arm = 1.7; }
  else if (s === 'air') { p.legA = 4; p.legB = -3; p.liftA = 3; p.liftB = 1; p.rot = -0.6 - clamp(-h.vz / 400, -0.6, 0.9); p.arm = 2.2; }
  else if (s === 'down' || s === 'dead') { p.rot = -Math.PI / 2; p.arm = 1.35; p.legA = 2; p.legB = -2; }
  else if (s === 'getup') { p.rot = -0.6; p.crouch = 3; }
  if ((s === 'idle' || s === 'walk' || s === 'run') && inSuit(h)) { // 天降重装 (BACKLOG 217): no steps, he glides, leaning into it, the feet hanging behind
    glide(h, p); p.bob = Math.sin(t * 5) > 0 ? -1 : 0; p.arm = 0.12;
  }
  perClass(POSES)(h, p); return p;
}
/** Above is what the classes share; then each its own: the 剑士's 动作卡 (BACKLOG 238), the 枪手's hands; the 魔法师's staff and the 刺客's 匕首 on cards of their own (BACKLOG 251, 286). */
const POSES: Record<string, (h: Hero, p: Pose) => void> = {
  swordsman: swordPose, gunner: (h, p) => gunPose(h, p, () => { if (inSuit(h)) glide(h, p); else stride(p, h.anim * 10, 5, 2); }), mage: swordPose, assassin: swordPose, knight: swordPose, // (on cards of its own, knifeCards.ts: BACKLOG 286)
};
