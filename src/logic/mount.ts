// 火花 as his mount (BACKLOG 333, SPEC M11 9., docs/CLASS.md 龙骑士): grown to a horse's size, and he is on her back. While he is, nothing staggers him (status.statusOf; what strikes him takes its HP all the same) and all
// his ways are faster; 普攻 is her claw, her tail, her teeth; a jump ends in a stamp. There is no 举盾 and no 前滚翻 up there. 后跳 is off her; so is any skill that is not a 龙技 or 换形, before it starts: she is free again, and it
// costs nothing of 换形. Numbers: `dragon.core.shapes.mount` in data/branches.json, `knight.mount` in data/moves.json, `forms.mount` of the 龙技. The drawing: render/mount.ts.
import { game, sfx, W } from './state';
import { STRUCK } from './consts';
import { inp } from './input';
import { skillSpec } from './branch';
import { giftNow } from './gift';
import { heroShape, setFree, shapeAge, shapeSpec } from './shapes';
import { startMove } from './hero'; import { reinK } from './dragonGear';
import { dust, shake } from './fx';
import { breathRoll, chargeWake, clawFx, stampRing } from './mountFx';
import type { MeleeHit, ShapeCore } from './data';
import type { Hero } from './types';

const spec = (): ShapeCore['mount'] => shapeSpec('mount') as ShapeCore['mount'];
export const mounted = (): boolean => heroShape() === 'mount';
/** How much faster he goes: walking, running, jumping. */
export const rideK = (): number => (mounted() ? spec().speed * reinK() : heroShape() === 'wing' ? reinK() /* 缰绳 2 件 (BACKLOG 340) */ : 1);
/** On her back nothing staggers him (logic/status.ts). */
export const mountArmor = (h: { state: string }): boolean => mounted() && !!spec().armor && !STRUCK.includes(h.state);
/** `ran`: px she has gone (her legs, the drawing). */
interface Rush { cast: number; x0: number; x: number; y: number; at: number; done: number }
/** … `x`, `y`, `face`: where she last stood with him on her; the way of her last charge, where her last fire left her mouth; whether her teeth have what the shield took. */
const S = { ran: 0, x: 0, y: 0, face: 1, tread: 0, rush: null as Rush | null, fire: null as { x: number; y: number; face: number; at: number } | null, gift: false };
export const mountSeen = (): Readonly<typeof S> => S;
export function resetMount(): void { Object.assign(S, { ran: 0, tread: 0, rush: null, fire: null, gift: false }); }
/** Another room: what was seen of her blows stays behind. */
export const mountLeaves = (): void => { S.rush = null; S.fire = null; };

/** px to a round of her gallop. */
const GALLOP = 84;

/** He can do skill `k` up there; for any other he gets off. */
const fromBack = (k: string): boolean => { const s = skillSpec(k); return !!W.D.skills[k]?.forms?.mount || !!s?.panel?.way; };
/** Off her: she is free again. */
export function dismount(h: Hero, quiet = false): void { if (!mounted()) return; setFree(h); if (quiet) return; sfx('shape'); dust(h.x, h.y, 4); }
/** Skill `k` is about to start (logic/hero.ts). */
export function offFor(h: Hero, k: string): void { if (mounted() && !fromBack(k)) dismount(h); }

/** Each step, before the hero's own (logic/hero.ts): thrown off or dead, he is not on her; what cannot be done up there is not kept waiting. */
export function mountTick(h: Hero, dt: number): void {
  if (!mounted()) return; if (h.dead || STRUCK.includes(h.state)) { dismount(h); return; }
  Object.assign(S, { x: h.x, y: h.y, face: h.face }); if (h.z <= 0) S.ran += Math.hypot(h.vx, h.vy) * dt; const n = Math.floor(S.ran / GALLOP); if (n !== S.tread) { S.tread = n; if (h.state === 'run') dust(h.x - h.face * 6, h.y, 2); }
  const age = shapeAge(); if (age.from !== 'mount' && age.t >= 0.17 && age.t - dt < 0.17) { sfx('beast', { step: 2 }); dust(h.x, h.y, 5); } // she has him
  if (inp.buf === 'roll' || (inp.buf && !!skillSpec(inp.buf)?.guard)) inp.buf = null;
}
/** A jump on her back has come down (logic/physics.ts). */
export function mountLands(h: Hero): void { if (!mounted()) return; startMove(h, W.D.moves.knight.mount.air, 'air'); }

/** What a blow of hers looks and sounds like as it lands. False: none of hers. */
export function mountFx(h: Hero, key: string | null, b: MeleeHit): boolean {
  if (!mounted() || !key) return false;
  if (key === 'atk1' || key === 'dash') { clawFx(h, 0); sfx('beast'); } else if (key === 'atk2') { clawFx(h, 1); sfx('beast', { step: 1 }); } else if (key === 'atk3') { clawFx(h, 2); sfx('maw'); }
  else if (key === 'air') { stampRing(h, b.box[1]); shake(2); sfx('beast', { step: 2 }); } else if (key === 'dragonBreath') { breathRoll(h, b.box[1]); S.fire = { x: h.x, y: h.y, face: h.face, at: game.atime }; shake(3); sfx('beastRoar'); sfx('petFire'); } else return false;
  return true;
}
/** A step of 龙骑冲锋. */
export const mountWake = (h: Hero): boolean => { if (!mounted() || h.mkey !== 'dragonRush') return false; chargeWake(h); return true; };
/** Each step of a move of hers (logic/hero.ts): what is heard before the blow, the way of a charge. */
export function mountStep(h: Hero, t: number, dt: number): void {
  if (!mounted()) return; const at = (s: number): boolean => t >= s && t - dt < s, k = h.mkey;
  if (k === 'dragonBreath' && at(0.1)) sfx('petIn'); if (k === 'atk3' && at(0.14)) S.gift = (giftNow()?.v ?? 0) > 0;
  if (k !== 'dragonRush') return; const [t0, t1] = h.move!.lunge!; if (at(0.08)) sfx('beastRoar'); if (t < t0) return; if (S.rush?.cast !== h.cast) S.rush = { cast: h.cast, x0: h.x, x: h.x, y: h.y, at: game.atime, done: Infinity };
  if (t <= t1) S.rush.x = h.x; else if (S.rush.done === Infinity) { S.rush.done = game.atime; S.rush.x = h.x; sfx('rushEnd'); dust(h.x + h.face * 20, h.y, 6); }
}
