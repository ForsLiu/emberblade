// 枪手 (BACKLOG 202, SPEC M8 3., docs/CLASS.md 弹巢): the 弹巢 and what empties and fills it, the bullets, and which move the
// next press of 普攻 is. The state machine is logic/hero.ts, which asks here; numbers are `moves.gunner`. Any other class: nothing.
import { W, game, save, sfx } from './state';
import { fxRandom, random } from './rng';
import { rnd } from './util';
import { inp, BUF_T } from './input';
import { arcFx, dust, shake } from './fx';
import { boxHit } from './combat';
import { strikable } from './props';
import { choiceLit, spotOf } from './choice';
import { heroMoves } from './heroClass';
import { mage } from './crystal';
import { mageAttack } from './mage';
import { knife, knifeAttack } from './knives'; import { shieldman } from './shieldman';
import { bigOf, bigWave } from './pace';
import { aimLob, blowAt } from './grenade';
import { MOUTH, shellOut, starOut } from './heavy';
import { branchTally } from './stats';
import { takesPassives } from './branch';
import { ammoCol, kindsNow, takeRound, twinCore } from './ammo';
import type { GameData, MeleeHit, MoveSpec, WaveSpec } from './data';
import type { WeaponMove } from './saint';
import type { BallSpec } from './setForms';
import { danceOut, snipeOut } from './twin';
import { shellShot } from './cannonGear';
import { boonPair } from './boonGun';
import { aceOut, loadAce, sixthNow, sixthOut } from './pistolGear';
import { armStrikes, mouthAt, suitAttack, suitNow } from './exosuit';
import type { Hero, WaveProj } from './types';

/** `left`: shots in the 弹巢; `dry`: the empty click was heard this 装弹; `two`: the last 连射 that came to its end (its cast, when). */
const S = { left: 0, dry: false, two: { cast: -1, t: 0, n: 'atk3' as 'atk2' | 'atk3' } };

/** The 枪手's moves; null for any other class. */
const gun = (): GameData['moves']['gunner'] | null => (save.cls === 'gunner' ? W.D.moves.gunner : null);
export const isGunner = (): boolean => !!gun();
/** Shots a full 弹巢 holds; 双枪客's two hold twelve (BACKLOG 209). */
export const magSize = (): number => { const G = gun(); return G ? twinCore()?.mag ?? G.mag : 0; };
/** 换弹 (BACKLOG 209): full at once, no shell of it drawn here. */
export function fillMag(): void { S.left = magSize(); loadAce(); }

/** A new run, a new room, 一键复位: full. */
export function resetGunner(): void {
  fillMag(); S.dry = false; S.two.cast = -1; volley.cast = -1; hoverFrom.cast = -1; aimLob(null);
  const h = W.hero; if (h?.state === 'move' && h.mkey === 'reload') Object.assign(h, { state: 'idle', st: 0, move: null, mkey: null }); // a 装弹 under way is over
}
/** The 弹巢 (the HUD, the bots, the tests): shots left of how many, and how far the 装弹 under way is (null: none); null for other classes. */
export function magNow(): { left: number; n: number; load: number | null } | null {
  const G = gun(), h = W.hero; if (!G) return null;
  return { left: S.left, n: magSize(), load: h?.state === 'move' && h.mkey === 'reload' ? Math.min(1, h.mt / G.reload.dur) : null };
}
/** In 天降重装 (BACKLOG 217) its cannons need none of it. */
export const magEmpty = (): boolean => !!gun() && S.left <= 0 && !suitNow();

/** 后跳 and 前滚翻 fill it the moment they start. */
export function evadeLoad(): void {
  const G = gun(); if (!G || S.left >= magSize()) return;
  fillMag(); branchTally.rollLoads++; shells(true); sfx('cylinder');
}
/** Empty with the hero's hands free: 装弹 starts by itself, always from its beginning. Not one of the hero's attacks: no cast, no use counted. */
export function startReload(h: Hero): void {
  const G = gun(); if (!G) return;
  h.state = 'move'; h.move = { ...G.reload, walk: G.reload.walk * W.D.hero.walk } as WeaponMove; h.mkey = 'reload'; h.mt = 0; h.hitDone = new Set(); S.dry = false;
  shells(); sfx('cylinder');
}
/** Each step of a 装弹: 普攻 pressed meanwhile clicks on nothing and is kept until it is over; at the end the 弹巢 is full. */
export function reloadStep(h: Hero, d: MoveSpec): void {
  if (h.mkey !== 'reload') return;
  if (inp.buf && (inp.buf === 'atk' || waitsLoad(W.D.skills[inp.buf])) && game.atime - inp.bufT < BUF_T) { inp.bufT = game.atime; if (!S.dry) { S.dry = true; sfx('dry'); } }
  if (h.mt >= d.dur) { fillMag(); branchTally.reloads++; sfx('cylinder'); }
}

/**
 * The move 普攻 makes as `key`: the class's own. For the 枪手 a shot needs a bullet in the 弹巢 (null: none left), and the
 * third is the 枪托, which needs none, with anything to strike in its face the way the hero is about to turn.
 */
export function attackMove(h: Hero, key: 'atk1' | 'atk2' | 'atk3'): MoveSpec | null {
  const G = gun(); if (!G) return mageAttack(key) ?? knifeAttack(h, key) ?? heroMoves()[key];
  if (key === 'atk3') {
    const at = { x: h.x, y: h.y, z: h.z, face: inp.ax ? (inp.ax > 0 ? 1 : -1) : h.face };
    // (你的影子 on its knees is no longer a foe, but the hollow in its chest only gives to a heavy blow, BACKLOG 225)
    if (W.ents.some((m) => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m) && boxHit(at, G.near, m)) || (choiceLit() && boxHit(at, G.near, spotOf(game.choice!, 'hollow')))) { branchTally.butts++; return suitAttack(G.butt, G); }
  }
  if (suitNow()) return suitAttack(G[key], G);
  return S.left > 0 ? ({ ...twinShots(G[key], key), walk: (twinCore()?.moveAtk ?? G.moveAtk) * W.D.hero.walk } as WeaponMove) : null;
}

/** … and a 刺客's second after a 快刺 or 飞刀 (BACKLOG 293: a press every 0.6 s never came to 拧刀). */
export const nextKept = (h: Hero): 'atk2' | 'atk3' | null => (thirdKept(h) ? S.two.n : null);
/** Q198 (BACKLOG 213): two shots, then wait for the boss's weak spot: for `keep` s after 连射, with nothing done since, the next press is the third. */
export function twoShot(h: Hero): void { if (keepFor() && (h.mkey === 'atk2' || (h.mkey === 'atk1' && knife()))) S.two = { cast: h.cast, t: game.atime, n: h.mkey === 'atk1' ? 'atk2' : 'atk3' }; }
export const thirdKept = (h: Hero): boolean => S.two.cast === h.cast && game.atime - S.two.t < keepFor();
/** How long the third is kept: the 枪手's, the 魔法师's (BACKLOG 247), the 刺客's (282); none for the 剑士. */
const keepFor = (): number => gun()?.keep ?? mage()?.keep ?? knife()?.keep ?? shieldman()?.keep ?? 0;
/** 快枪 pressed with the 弹巢 empty waits for the 装弹: its key shows it is kept. */
export const keptForLoad = (k: string): boolean => inp.buf === k && magNow()?.load != null && waitsLoad(W.D.skills[k]);

/** 双枪 (BACKLOG 209): one bullet from each gun a press, the second `gap` s after the first; anyone else's as it is. */
function twinShots(d: MoveSpec, key: 'atk1' | 'atk2' | 'atk3'): MoveSpec {
  const C = twinCore(), s = d.shots?.[0]; if (!C || !s) return d;
  return { ...d, shots: [0, 1].map((i) => ({ ...s, t: s.t + i * C.gap, mult: C.mult[key], stop: C.stop })) };
}

/** The 枪托 and 上踢 (BACKLOG 213), the 刺客's 快刺 and 拧刀 (282) stay where they are with something already within its `stopNear` px: the step in would carry the hero past it. */
export const buttStays = (e: Hero, d: MoveSpec): boolean => (((e.mkey === 'atk3' || e.mkey === 'kick') && !!gun()) || !!knife() || save.cls === 'knight' /* 直劈, 盾砸 (BACKLOG 320) */) && d.stopNear !== undefined && W.ents.some((m) => !m.dead && m.state !== 'spawn' && strikable(m) && boxHit(e, [0, d.stopNear!, (d.hits?.[0] ?? d.multi)!.box[2], 0, (d.hits?.[0] ?? d.multi)!.box[4]], m)); // (乱刺 with no last stab of its own: BACKLOG 291)

/** 快枪 (BACKLOG 204) as it is cast now: one shot for each left in the 弹巢 (双枪客's lighter, twice as many); `ring`: the last of them goes out as 灰烬 5 件's ring. Any other skill as it is. */
export function fanMove<T extends MoveSpec>(d: T, left = S.left, ring = false): T {
  const F = d.fan; if (!F) return d;
  const shot = twinCore() ? { ...F.shot, mult: twinCore()!.fan } : F.shot, n = Math.max(1, left), at = (i: number): number => F.t + F.every * i;
  // 灰烬 5 件 (BACKLOG 211): the last one is the ring (logic/setMoves.ts afterMove), when its turn comes; nothing cancels it before
  if (ring) return { ...d, dur: at(n - 1), cancel: Infinity, shots: Array.from({ length: n - 1 }, (_, i) => ({ ...shot, t: at(i) })) };
  return { ...d, dur: at(n) + F.after, cancel: at(n - 1) + F.cancel, shots: Array.from({ length: n }, (_, i) => ({ ...shot, t: at(i) })) };
}
/** Skill `k` pressed with the 弹巢 empty while it shoots from it (快枪): like 普攻 it waits for the 装弹. */
export const waitsLoad = (d: MoveSpec | undefined): boolean => !!d?.fan && magEmpty();

/** The bullets of the move under way whose time has come. */
export function gunShots(e: Hero, d: MoveSpec, t: number): void {
  d.shots?.forEach((s, i) => {
    const id = -1 - i; if (t < s.t || e.hitDone.has(id)) return; // (hits count up from 0)
    e.hitDone.add(id); if (d.ammo) S.left = Math.max(0, S.left - d.ammo);
    shoot(e, d.ammo && aceOut() ? { ...s, crit: true } : s); // 赌徒 2 件 (BACKLOG 223)
    if (d.fan) W.parts.push({ ...SHELL, face: e.face, x: e.x + e.face * 8, y: e.y, z: e.z + 28, vx: -e.face * rnd(60, 130), vz: rnd(40, 90) }); // flying back over the shoulder
    if (d.fan && i === d.shots!.length - 1 && d.cancel < Infinity) { fillMag(); shells(); sfx('cylinder'); } // 快枪 fills it again
  });
}
/** The ring that ends 快枪 with 灰烬 5 件 has gone out: the 弹巢 is full again, as after its last shot. */
export function ringLoad(e: Hero): void { fillMag(); shells(); flash(e, 9); sfx('gunHeavy'); sfx('cylinder'); }
/** Height of the muzzle and how far in front of the hero it is, px. */
export const MUZZLE = { x: 20, z: 25 };
/** The balls of one 散弹 (黄铜 5 件): what the first of them took from 换弹, the others have too. */
const volley = { cast: -1, k: 1 };
/** One bullet: a wave as any other of the hero's (logic/projectiles.ts moves it and strikes), only its look is its own. */
function shoot(e: Hero, s0: WaveSpec): void {
  if (s0.boom) s0 = shellShot(e, s0);
  const shell = !!s0.boom, slug = e.mkey === 'atk3', ball = (s0 as BallSpec).burst ? s0 as BallSpec : null, out = shell ? MOUTH.x - 4 : 16, R = shell ? null : takeRound(e.mkey), s1 = bigWave(s0, bigOf(e));
  if (R && ball) { if (volley.cast === e.cast) R.k = volley.k; else Object.assign(volley, { cast: e.cast, k: R.k }); } // the first after 换弹: all three balls (BACKLOG 229)
  const s = R ? { ...s1, mult: (s1.mult ?? 1) * R.k, ...(R.ammo.includes('pierce') ? { pierce: true } : {}) } : s1;
  if (R) boonPair(e); // 满膛 (BACKLOG 224)
  if (R && sixthNow()) { const own = !ball && e.mkey !== 'deadeye'; sixthOut(e, own ? R.k : 1, own && !!s0.crit); if (own) return; } // 六响 (BACKLOG 223): the big one in its place; a ball or 致命一枪 goes too
  W.projs.push({ isProj: true, k: 'wave', x: e.x + e.face * out, y: e.y, z: shell ? MOUTH.z : MUZZLE.z, vx: e.face * s.speed, face: e.face, life: (s.range + 16 - out) / s.speed, h: s, hit: new Set(), t: 0, src: e.mkey ?? 'other', cast: e.cast, big: bigOf(e), ...(ball ? { vy: ball.vy, burst: ball.burst, ...(ball.close ? { close: { ...ball.close, at: e.x } } : {}), ...(ball.vy ? { extra: true as const } : {}) } : {}), look: ball ? 'ball' : shell ? 'shell' : slug ? 'slug' : 'bullet', from: e.x, ...(R ? { ammo: R.ammo } : {}) });
  if (e.mkey === 'deadeye') { snipeOut(e, W.projs[W.projs.length - 1] as WaveProj, !!s0.crit); return; } // BACKLOG 216
  if (shell) { shellOut(e); return; }
  if (ball) { if (!ball.vy) { blaze(e); dust(e.x, e.y, 5); shake(3); sfx('gunHeavy'); } return; }
  flash(e, slug ? 7 : 5); sfx(slug ? 'gunHeavy' : 'gun');
}

/** 加特林's muzzle (BACKLOG 214), held at the hip. */
export const SPIN = { x: 34, z: 20 };
/** The `n`th shot of 加特林: no bullet of the 弹巢, no kind of 双枪客's; a line of light, a steady fire at the barrels, the brass pouring out behind. */
export function spinShot(e: Hero, s0: WaveSpec, n: number): void {
  const big = bigOf(e), s = bigWave(s0, big), at = mouthAt(SPIN), z = at.z + (n % 3) - 1;
  W.projs.push({ isProj: true, k: 'wave', x: e.x + e.face * (SPIN.x - 8), y: e.y, z, vx: e.face * s.speed, face: e.face, life: (s.range + 24 - SPIN.x) / s.speed, h: s, hit: new Set(), t: 0, src: e.mkey ?? 'other', cast: e.cast, big, look: 'tracer', from: e.x, ...(armStrikes() ? { fat: true as const } : {}) });
  W.parts.push({ t: 'muzzle', x: e.x + e.face * at.x, y: e.y, z: e.z + at.z, face: e.face, vx: 0, vz: 0, life: 0.075, max: 0.075, size: (n % 2 ? 9 : 6) + (armStrikes() ? 5 : 0), col: FIRE });
  W.parts.push({ ...SHELL, life: 0.5, max: 0.5, face: e.face, x: e.x + e.face * (at.x - 28), y: e.y, z: e.z + at.z - 2, vx: -e.face * rnd(50, 90), vz: rnd(20, 60) });
  sfx('gatling');
}

const FIRE = '#ff8a2a', GOLD = '#ffd36b', IVORY = '#efe3c8', SMOKE = '#5a5a68', BRASS = '#b08d57';
/** The end of the barrel as the hero is drawn (render/gunner.ts gunPose), px in front and up: a level shot, 跃射, 回旋踢射's upward shots, 滞空射击. */
export const BARREL = { level: [24, 26], air: [20, 14], up: [14, 40], hover: [18, 14] } as const;
/** The colour of the bullets the move under way fires (双枪客's kind, BACKLOG 209; of two, now one, now the other, BACKLOG 220); null: the plain star gold. */
export const tint = (): string | null => { const l = takesPassives(W.hero?.mkey) ? kindsNow() : []; return ammoCol(l[l.length > 1 && fxRandom() < 0.5 ? 1 : 0]); };
/** The fire at the muzzle (docs/ART.md 枪口的火): `r` px, two frames, a gold point in it, a thread of smoke. */
export function flash(e: Hero, r: number, [dx, dz]: readonly [number, number] = BARREL.level): void {
  const x = e.x + e.face * dx, z = e.z + dz;
  W.parts.push({ t: 'muzzle', x, y: e.y, z, face: e.face, vx: 0, vz: 0, life: 0.034, max: 0.034, size: r, col: tint() ?? FIRE });
  W.parts.push({ t: 'smoke', x: x + e.face * 3, y: e.y, z: z + 2, vx: e.face * rnd(4, 12), vz: rnd(8, 16), life: 0.35, max: 0.35, size: 2, col: SMOKE });
}
/** 散弹's fire (BACKLOG 242): one great flower at the muzzle, a gold one just past it, two tongues out either side. */
function blaze(e: Hero): void {
  flash(e, 20); const f = W.parts[W.parts.length - 2]; f.life = f.max = 0.06; W.parts.push({ ...f, x: f.x + e.face * 8, size: 14, col: GOLD } as typeof f);
  for (const [vx, vz] of [[360, 250], [440, 130], [440, -130], [360, -250]]) W.parts.push({ t: 'spark', x: f.x + e.face * 6, y: e.y, z: f.z, vx: e.face * vx, vz, life: 0.09, max: 0.09, size: 3, col: tint() ?? FIRE, g: 0 });
}
/** A spent shell: down to the floor, a hop, and gone. */
export const SHELL = { t: 'shell', life: 0.75, max: 0.75, size: 4, col: BRASS, g: 420 } as const;
/** Six brass shells fall out of the open 弹巢, clear of the body in front; `flung` out behind by a roll or a 后跳. */
function shells(flung = false): void {
  const h = W.hero; if (!h) return;
  for (let i = 0; i < magSize(); i++) W.parts.push({ ...SHELL, face: h.face, x: h.x + h.face * (flung ? -6 : 17) + rnd(-3, 3), y: h.y, z: h.z + 18, vx: h.face * (flung ? -rnd(50, 130) : rnd(2, 40)), vz: rnd(10, 70) });
}
/** What a 枪手's own blow looks and sounds like as it lands its box (in place of a sword's trail, docs/ART.md 枪手的技能特效). */
export function gunFx(e: Hero, key: string | null, h: MeleeHit): void {
  const x = e.x + e.face * 6;
  if (h.gun) blowAt(e, h.box); // it may set off a 手雷 (BACKLOG 204)
  if (key === 'atk3') { // driven straight out, no swing: a ring of ivory splinters off its end
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; W.parts.push({ t: 'spark', x: e.x + e.face * 33 + Math.cos(a) * 5, y: e.y, z: e.z + 25 + Math.sin(a) * 5, vx: Math.cos(a) * 120 + e.face * 50, vz: Math.sin(a) * 120, life: 0.2, max: 0.2, size: i % 3 ? 2 : 3, col: IVORY }); }
    sfx('butt');
  }
  else if (key === 'kick') arcFx(x, e.y, e.z + 20, e.face, 28, 1.1, -1.3, IVORY, 0.16, 3);
  else if (key === 'spinKick') {
    if (!h.gun) { for (const [r, col] of [[30, IVORY], [36, IVORY]] as const) W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: e.z + 16, r, vr: 24, life: 0.16, max: 0.16, col }); dust(e.x, e.y, 5); }
    else { // leaning back, up at what was kicked into the air
      for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: e.x + e.face * (14 + i * 6), y: e.y, z: e.z + 32 + i * 6, vx: e.face * 440, vz: 440, life: 0.13, max: 0.13, size: 2, col: i ? tint() ?? GOLD : '#fff6d8', g: 0 });
      flash(e, 5, BARREL.up); sfx('gun');
    }
  }
  else if (key === 'starCannon') starOut(e, h);
  else if (key === 'gunDance') danceOut(e, h);
  else if (key === 'dash') dust(e.x + e.face * 8, e.y, 5);
  else if (key === 'air') { // down and ahead: three short lines in a row
    for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: e.x + e.face * (18 + i * 5), y: e.y, z: e.z + 18 - i * 3, vx: e.face * 560, vz: -330, life: 0.13, max: 0.13, size: 2, col: i ? tint() ?? GOLD : '#fff6d8', g: 0 });
    flash(e, 5, BARREL.air); sfx('gun');
  } else if (key === 'scatter') {
    for (let i = 0; i < 9; i++) W.parts.push({ t: 'spark', x: e.x + e.face * 22, y: e.y + rnd(-4, 4), z: e.z + MUZZLE.z, vx: e.face * rnd(380, 620), vy: (i - 4) * 28, vz: (random() - 0.5) * 130, life: 0.16, max: 0.16, size: 2, col: i % 3 ? tint() ?? GOLD : '#fff6d8', g: 0 });
    blaze(e); dust(e.x, e.y, 5); sfx('gunHeavy');
  }
}

/**
 * 滞空射击 (BACKLOG 204): each step of a move with `hover`: up (or down, from a high jump) to its height and held there; past
 * `to` it falls. Its bursts are shown as they go (`shot`: one struck this step).
 */
export function hoverStep(e: Hero, d: MoveSpec, t: number, shot: boolean): void {
  const H = d.hover; if (!H) return;
  if (t <= H.to) { const u = Math.min(1, t / H.rise); if (hoverFrom.cast !== e.cast) Object.assign(hoverFrom, { cast: e.cast, z: e.z }); e.z = Math.max(1, hoverFrom.z + (H.z - hoverFrom.z) * (1 - (1 - u) ** 2)); e.vz = 0; }
  if (!shot || !d.multi) return;
  blowAt(e, d.multi.box);
  for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: e.x + e.face * (16 + i * 9), y: e.y + rnd(-5, 5), z: e.z + 18 - i * 7, vx: e.face * rnd(380, 520), vz: -rnd(330, 460), life: 0.16, max: 0.16, size: 3, col: i ? tint() ?? GOLD : '#fff6d8', g: 0 });
  flash(e, 6, BARREL.hover); sfx('gun');
  W.parts.push({ ...SHELL, face: e.face, x: e.x, y: e.y, z: e.z + 18, vx: -e.face * rnd(20, 60), vz: rnd(20, 70) });
}
/** How high the hover under way began. */
const hoverFrom = { cast: -1, z: 0 };
