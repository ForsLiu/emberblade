// 火花 his wings (BACKLOG 332, SPEC M11 9., docs/CLASS.md 龙骑士): the third of 普攻 throws whoever it strikes up and him after them; in the air 普攻 is three cuts of their own, and as long as they strike he hangs where he is;
// one more jump; 举盾's key holds him up, the shield before him. 俯冲 (龙息) comes aslant down from as high as he is, 空中冲刺 (龙突) goes level through everybody and gives him his three cuts again. Any other skill waits for
// the floor. How long he stays up is counted from one landing to the next. Numbers: `dragon.core.shapes.wing.air` in data/branches.json, `knight.wing` in data/moves.json, `forms.wing` of the two 龙技. The drawing: render/wings.ts.
import { game, sfx, W } from './state';
import { G, STEP } from './consts';
import { boonLand } from './boonHits';
import { blast } from './blast';
import { meleeHits } from './combat';
import { dust, shake } from './fx';
import { heroMoves } from './heroClass';
import { bigBox } from './pace';
import { roomX } from './physics';
import { heroShape, shapeSpec } from './shapes';
import { skillSpec } from './branch';
import { diveFx, flapFx, landRing, wakeFx } from './wingFx';
import type { MoveSpec, ShapeCore } from './data';
import type { Hero } from './types';

/** Since he left the floor: cuts made, s hung by them, s held up by the shield, whether he has jumped again; `hang`: s of it still to come. `cast`: the 俯冲 under way, how far along, from how high. */
/** What is left to be seen of them for a moment (the drawing): where, which way, when; `z`, `x0`: from how high, from where. */
export interface WingMark { kind: 'dive' | 'dash' | 'land'; x: number; y: number; z: number; x0: number; face: number; at: number; r: number }
let marks: WingMark[] = []; const SEEN = { dive: 0.5, dash: 0.45, land: 0.8 };
const mark = (h: Hero, kind: WingMark['kind'], r = 0): void => { marks.push({ kind, x: h.x, y: h.y, z: h.z, x0: h.x, face: h.face, at: game.atime, r }); };
export const wingMarks = (): readonly WingMark[] => marks;
/** The one this move of his is making: as far as he has come. */
const going = (h: Hero, kind: WingMark['kind']): void => { const m = marks.at(-1); if (m?.kind !== kind) return; m.x = h.x; m.at = game.atime; if (kind === 'dash') m.z = h.z; };
/** When he last beat them for a jump, came down, and how long a stop in the air has still to go (the drawing). */
const T = { jump: -Infinity, land: -Infinity, up: false };
export const wingTimes = (h: Hero): { jump: number; land: number; stop: number } => ({ jump: game.atime - T.jump, land: game.atime - T.land, stop: h.state === 'guard' ? spec().guard - A.up : A.hang });
const A = { n: 0, hung: 0, up: 0, again: false, hang: 0, cast: -1, u: 0, z0: 0 };
export function resetWings(): void { Object.assign(A, { n: 0, hung: 0, up: 0, again: false, hang: 0, cast: -1, u: 0, z0: 0 }); Object.assign(T, { jump: -Infinity, land: -Infinity, up: false }); marks = []; }
/** Another room: what was seen of them stays behind. */
export const wingsLeave = (): void => { marks = []; };
export const winged = (): boolean => heroShape() === 'wing';
const spec = (): ShapeCore['wing']['air'] => (shapeSpec('wing') as ShapeCore['wing']).air;
/** What he has done in the air so far (the drawing, the tests, the bots). */
export const aloft = (h: Hero): { cuts: number; hung: number; up: number; again: boolean; hangs: boolean } | null => (winged() && h.z > 0 ? { cuts: A.n, hung: A.hung, up: A.up, again: A.again, hangs: A.hang > 0 } : null);

/** The next of the three cuts; null: none left till he lands or goes by 空中冲刺. */
export function nextCut(): MoveSpec | null { const M = heroMoves() as unknown as Record<string, MoveSpec>; return [M.air, M.air2, M.air3][A.n] ?? null; }
export function cutMade(): void { A.n++; A.hang = 0; if (A.n > 1) sfx('wing', { step: A.n - 1 }); else sfx('wing'); }
/** Which of the three `d` is, as its card is called. */
export const cutCard = (d: MoveSpec): 'air' | 'air2' | 'air3' => { const K = W.D.moves.knight.wing; return d.dur === K.air2.dur ? 'air2' : d.dur === K.air3.dur ? 'air3' : 'air'; };
/** A second jump, one till he lands. */
export function jumpAgain(h: Hero): boolean { if (!winged() || h.z <= 0 || A.again) return false; A.again = true; A.hang = 0; T.jump = game.atime; flapFx(h, 1); sfx('wing'); return true; }
/** 举盾 off the floor: there is some of its time left. */
export const shieldAloft = (h: Hero): boolean => winged() && h.z > 0 && A.up < spec().guard - 1e-9;
/** Skill `k` can start off the floor as he is now. */
export const flies = (k: string): boolean => winged() && (!!skillSpec(k)?.aloft || (!!skillSpec(k)?.guard && A.up < spec().guard - 1e-9));

/** A blow with a box has gone out, `got`: it struck somebody. A cut in the air that did keeps him there. */
export function wingHit(h: Hero, got: boolean): boolean {
  if (got && h.mkey === 'air' && h.z > 0 && winged()) { const K = spec(); A.hang = Math.min(K.hang, K.most - A.hung); h.vx = 0; h.jvx = 0; }
  return got;
}
/** Neither up nor down in this step (gravity is taken off in logic/physics.ts). */
const float = (h: Hero, dt: number): void => { h.vz = G * dt; };

/** Each step, before the hero's own (logic/hero.ts). */
export function wingsTick(h: Hero, dt: number): void {
  if (marks.length) marks = marks.filter((m) => game.atime - m.at < SEEN[m.kind]);
  if (!winged()) return; if (h.z > 0) T.up = true; else if (T.up) { T.up = false; T.land = game.atime; } if (h.z <= 0) { if (h.vz <= 0) { A.n = 0; A.hung = 0; A.up = 0; A.again = false; A.hang = 0; } return; }
  if (h.state === 'guard') { A.up += dt; if (A.up < spec().guard - 1e-9) float(h, dt); else { h.state = 'jump'; h.st = 0; h.jvx = 0; h.jvy = 0; } return; } // (logic/guard.ts guardTick: the cooldown starts)
  if (A.hang <= 0) return; if (h.state !== 'move' && h.state !== 'jump') { A.hang = 0; return; } // (struck out of it)
  const d = Math.min(dt, A.hang); A.hang -= d; A.hung += d; float(h, dt);
}

/** Each step of a move of his, `t` s in. */
export function wingStep(h: Hero, d: MoveSpec, t: number): void {
  const L = d.leap, K = d.glide, S = d.swoop;
  if (L && t >= L.t && !h.slammed) { h.slammed = true; h.vx = 0; h.vz = Math.max(h.vz, L.vz); h.z = Math.max(h.z, 0.01); flapFx(h, 1); sfx('wing'); W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 6, vr: 120, life: 0.2, max: 0.2, col: '#ffc266' }); }
  if (K) { // 空中冲刺: up a little if he was on the floor, and level
    if (A.cast !== h.cast) { Object.assign(A, { cast: h.cast, z0: h.z, n: 0, hang: 0 }); flapFx(h, -1); h.z = Math.max(h.z, 0.01); mark(h, 'dash'); sfx('wing', { step: 3 }); }
    if (t <= K.to) { h.z = Math.max(A.z0, K.high * Math.min(1, t / K.up), 0.01); float(h, STEP); going(h, 'dash'); }
  }
  if (!S || h.slammed) return; const big = (d as { big?: number }).big ?? 1;
  if (A.cast !== h.cast) { Object.assign(A, { cast: h.cast, u: 0, z0: h.z, hang: 0 }); if (h.z > 0) h.mt = t = Math.max(t, S.from - S.quick); flapFx(h, 1); }
  if (t < S.from) { if (A.z0 <= 0) { const q = t / S.from; h.z = Math.max(0.01, S.high * q * (2 - q)); } float(h, STEP); return; }
  if (A.u === 0) { A.z0 = h.z; mark(h, 'dive'); sfx('swoop'); } const u = Math.min(1, (t - S.from) / (S.to - S.from)); h.x = roomX(h.x + h.face * S.dist * (u - A.u)); A.u = u; h.vx = 0; h.vy = 0; h.z = A.z0 * (1 - u); float(h, STEP); diveFx(h); going(h, 'dive');
  meleeHits(h, { ...S.body, box: bigBox(S.body.box, big) }, true, h.once); if (u < 1) return;
  h.slammed = true; h.z = 0; h.vz = 0; boonLand(h); blast(h, S.blast, { big, src: h.mkey!, cast: h.cast }); landRing(h, S.blast.r * big); mark(h, 'land', S.blast.r * big); dust(h.x, h.y, 10); shake(4); sfx('petFire'); sfx('slam');
}
/** The wind of 空中冲刺 behind him, each time it strikes. */
export const wingWake = (h: Hero): boolean => { if (!h.move?.glide) return false; wakeFx(h); return true; };
