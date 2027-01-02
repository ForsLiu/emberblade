// 格挡 (BACKLOG 112, SPEC M4 8., docs/CLASS.md 格挡怎么用): every class has it. Held, the hero holds the sword across
// and cannot walk, only turn. The first moments (the skill's `inv`, white outline from status.statusOf) are the 完美格挡
// window: a hit that lands then (it misses, the hero is invincible) is a 完美格挡: no damage, "格挡！", a short slow-down
// of the whole game, and the guard ends at once so the next move can start. After the window, a hit from in front (the
// attacker on the side the hero faces) takes only `take` of the damage, `push` × the knockback and a short guard stun, no
// launch, no knockdown; a hit from behind lands as usual. Not 霸体 and not 无敌 after the window: no outline (PILLARS 状态提示).
// The cooldown starts when it is let go, or when a 完美格挡 or a hit ends it. Numbers in data/skills.json `guard`.
import { game, W, sfx } from './state';
import { inp } from './input';
import { addNum, burst, shake } from './fx';
import { TXT } from './text';
import { skillSpec } from './branch';
import { skillCd } from './sets';
import { guardInv, moveSpan } from './status';
import { recordGuard, recordUse } from './stats';
import { dojoRow } from './dojoStats';
import { awakeNow } from './awake';
import { boonPerfect } from './boonMoves';
import { knows, lakeTaught } from './absorb';
import { inBar } from './skillbar';
import { walked } from './eyed';
import { heroSpeeds } from './pace';
import { resetGift } from './gift'; import { guardKey } from './forms'; import { shapePerfect } from './shapes'; import { winged } from './wings'; import { spouting } from './held'; import { planted, plantOver } from './might'; import { sanctumGlow } from './sanctum'; import { altarOwe } from './altar'; import { bodyGuard } from './oneBody'; import { bellRings } from './paladinGear'; import { scalesGuard } from './dragonGear';
import type { BranchId, HitSpec } from './data';
import type { Hero } from './types';

/** The hero's star white-gold (docs/ART.md 格挡). */
const STAR = '#fff6d8', GOLD = '#e8c872';

/**
 * `on`: guarding (the hero's state is 'guard'); `stun`: guard stun left (game s); `slow`: real seconds of the 完美格挡
 * slow-down left; `perfectAt` / `blockAt`: game time of the last 完美格挡 and the last held block (the drawing).
 */
const G = { on: false, stun: 0, slow: 0, perfectAt: -Infinity, blockAt: -Infinity, flash: 0, /** the way he faced in the last 完美, till the next: up again, he faces it still (BACKLOG 317) */ keep: 0 };
/** 完美格挡 (docs/ART.md 格挡, M5): the whole screen flashes star white for this long (real s: 2 frames); the shards twice as many and as far. */
const FLASH = 2 / 60, SHARDS = 2;

/** The whole screen flashes star white for `t` real s (完美格挡; a 史诗 landing calls it too, SPEC M5.5 1b). */
export function screenFlash(t = FLASH): void { G.flash = Math.max(G.flash, t); }

/** A new run, room, branch or 一键复位: not guarding, no slow-down. */
export function resetGuard(): void { Object.assign(G, { on: false, stun: 0, slow: 0, perfectAt: -Infinity, blockAt: -Infinity, flash: 0, keep: 0 }); resetGift(); }

/** The guard numbers (data/skills.json `guard.guard`), or undefined with no such skill. */
const spec = (): NonNullable<NonNullable<ReturnType<typeof skillSpec>>['guard']> | undefined => skillSpec('guard')?.guard;
/** Skill `k` is held to guard (格挡). */
export const isGuard = (k: string): boolean => !!skillSpec(k)?.guard;


/** trySkill let 格挡 go: the hero stops and holds the sword across (the cooldown waits for the release). */
export function startGuard(h: Hero, again = false, /** 龙盾格挡 (BACKLOG 334): another skill, counted there */ plant = false): void {
  h.state = 'guard'; h.st = again ? (moveSpan(W.D.skills.guard.inv, Infinity)?.[1] ?? 0) + 1e-3 : 0; h.move = null; h.mkey = null; h.vx = 0; h.vy = 0; if (inp.ax) h.face = inp.ax > 0 ? 1 : -1;
  G.on = true; G.stun = 0; G.keep = 0; if (!again && !plant) { recordUse('guard'); dojoRow('guard'); } sfx(spec()?.gift ? 'shieldUp' : 'skill');
}

/** 骑士 (BACKLOG 317): the key still down, his hands free and the cooldown over, the shield goes up again by itself, past its 完美 moments: those are a fresh press's. */
export function guardAgain(h: Hero): boolean {
  if (!inp.held.guard) { G.keep = 0; return false; }
  if (guardKey() || inp.held.atk || inp.buf || !spec()?.again || (h.cds.guard ?? 0) > 0 || h.z > 0 || !knows('guard') || !inBar('guard')) return false;
  const to = inp.run ? 0 : G.keep; startGuard(h, true); if (to) h.face = to; return true;
}

/** On his feet again; held up by wings (BACKLOG 332): he falls. Anybody else guarding a little off the floor is as he was. */
const aloft = (h: Hero): boolean => h.z > 0 && winged();
function rest(h: Hero): void { const up = aloft(h); h.state = up ? 'jump' : 'idle'; h.st = 0; if (up) { h.jvx = 0; h.jvy = 0; } }
/** The guard is over (let go, a 完美格挡, or a hit from behind changed the state): the cooldown starts now. */
function finish(h: Hero): void {
  G.on = false; G.stun = 0; if (plantOver()) return; // (龙盾格挡: its own cooldown, BACKLOG 334)
  const sk = skillSpec('guard'); if (sk) h.cds.guard = skillCd('guard', sk.cd);
}

/**
 * SPEC M5 1a: guarding (not in a guard stun), is the buffered press `b` one of `breakBy` (后跳 / 前滚翻, 普攻, a skill other
 * than 格挡 itself)? Then logic/hero.ts tries that move from the guard; if it starts, `guardTick` ends the guard at once.
 */
export function guardBreaks(h: Hero, b: string | null, isSkill: boolean): boolean {
  const g = spec(); if (!g || !b || !G.on || h.state !== 'guard' || G.stun > 0) return false;
  const way = b === 'back' || b === 'roll' || b === 'atk' ? b : isSkill && !isGuard(b) ? 'skill' : null;
  return !!way && g.breakBy.includes(way);
}

/** Each hero frame, before the state machine: a guard ended by anything but its own step (a hit from behind) still starts the cooldown. */
export function guardTick(h: Hero): void { if (G.on && h.state !== 'guard') finish(h); }

/** One frame of guarding: no walking (a 骑士 goes at `move` of his walk, BACKLOG 316), turn with the arrows (he backs away behind his shield, a double tap turns him: 317); slide back through a guard stun; let go (after the stun) ends it. */
export function guardStep(h: Hero, dt: number): void {
  h.vy = 0; if (inp.ax && !planted() && (inp.run || !spec()?.faces)) h.face = inp.ax > 0 ? 1 : -1;
  if (G.stun > 0) { G.stun = Math.max(0, G.stun - dt); h.vx *= 0.86; return; }
  if (planted()) { h.vx = 0; return; } const mv = aloft(h) ? 0 /* (held up by his wings, BACKLOG 332) */ : spec()?.move; h.vx = 0; if (mv) { const H = W.D.hero, k = mv * (1 + heroSpeeds().ms); h.vx = inp.ax * H.walk * k; h.vy = inp.ay * H.depthWalk * k; walked(h, h.vx, h.vy); }
  if (!inp.held.guard) { rest(h); finish(h); }
}

/**
 * A hit from an enemy reached the hero while invincible (combat.hitTarget). In the 完美格挡 window it is a 完美格挡: no
 * damage (it missed), "格挡！", the slow-down, the guard ends and the hero is free at once. Returns true when it was one.
 */
export function guardPerfect(h: Hero): boolean {
  const g = spec(); if (!g || !guardInv(h)) return false;
  recordGuard(true); G.perfectAt = game.atime; G.slow = g.slowFrom && !lakeTaught() ? 0 : g.slow.time;
  G.keep = h.face; if (!planted()) { rest(h); h.vx = 0; finish(h); } /* (in the floor it stands on, BACKLOG 334) */ boonPerfect(h); /* 回锋 (BACKLOG 153) */ if (!altarOwe(2, 'guard')) /* 行走圣坛 (BACKLOG 335): two beats, each lights it */ sanctumGlow(h); /* 圣域 (BACKLOG 330) */ bellRings(h); /* 晨钟 (BACKLOG 338) */ shapePerfect(); bodyGuard(h); scalesGuard(h); // 龙骑士 (BACKLOG 324, 337, 340)
  const z = h.z + h.h * 0.6, x = h.x + h.face * 10, k = SHARDS;
  burst(x, h.y, z, 16 * k, STAR, 150 * k, 0.4, 2); burst(x, h.y, z, 8 * k, GOLD, 100 * k, 0.35, 2);
  W.parts.push({ t: 'ringfx', x, y: h.y, z: 0, r: 4 * k, vr: 220 * k, life: 0.3, max: 0.3, col: STAR });
  screenFlash();
  // awake, "格挡！" takes the branch's colour (血红, 幽蓝白, 星光白); the reactions themselves are bigger in their own modules
  const a = awakeNow(), col = a ? W.D.branches[skillSpec(a.key)?.school as BranchId]?.col : undefined;
  addNum(h, TXT.guardPerfect, 'guard', col); shake(3); if (g.gift) sfx('shieldRing'); else { sfx('brk'); sfx('ding'); }
  return true;
}

/** A hit from an enemy at `srcX` is blocked by the held guard: guarding past the window, the attacker in front. */
export function guardBlocks(h: Hero, srcX: number): boolean {
  return ((G.on && h.state === 'guard' && h.st >= 0 /* (below: 龙盾格挡 not down yet, BACKLOG 334) */ && !guardInv(h)) || spouting(h)) && (srcX - h.x) * h.face >= 0; // (盾焰喷射: the shield is up before him, BACKLOG 324)
}
/** The HP a blocked hit takes off: `take` of `dmg` (the one damage formula's number). */
export const guardTake = (dmg: number): number => Math.round(dmg * (spec()?.take ?? 1));

/** A blocked hit landed (`dir`: the way it pushes): guard stun, a short slide back (× `push`), sparks off the blade; no launch. */
export function guardHit(h: Hero, hit: HitSpec, dir: number): void {
  const g = spec(); if (!g) return;
  recordGuard(false); altarOwe(1, 'guard'); /* 行走圣坛 (BACKLOG 335) */ G.blockAt = game.atime; G.stun = g.stun; h.flash = Math.min(h.flash, 0.03); // a short flicker, not the full hit flash (playtest 112)
  if (g.gift) sfx('shieldHold');
  h.vx = dir * (hit.knock || 40) * (h.km || 1) * (planted() ? 0 : g.push); h.vy = 0;
  burst(h.x + h.face * 12, h.y, h.z + h.h * 0.6, 10, GOLD, 140, 0.3, 3); burst(h.x + h.face * 12, h.y, h.z + h.h * 0.6, 4, STAR, 100, 0.25, 2);
}

/** The game runs this fast (1 unless a 完美格挡's slow-down is on; logic/flow.ts). */
export const guardScale = (): number => (G.slow > 0 ? spec()?.slow.scale ?? 1 : 1);
/** 镜湖 (BACKLOG 113): the first 完美格挡 there keeps the slow-down up to `sec` s of real time (until the 觉醒技 is pressed). */
export function holdGuardSlow(sec: number): void { G.slow = Math.max(G.slow, sec); }
/** The 觉醒技 was pressed: the held slow-down ends. */
export function endGuardSlow(): void { G.slow = 0; }
/** Each frame of real time `dt`: the slow-down runs out. */
export function guardReal(dt: number): void { if (G.slow > 0) G.slow = Math.max(0, G.slow - dt); if (G.flash > 0) G.flash = Math.max(0, G.flash - dt); }

/** For state() and the drawing: guarding, in the window, guard stun left, slow-down left, seconds since the last 完美格挡 and block. */
export function guardNow(h: Hero | null): { on: boolean; perfect: boolean; stun: number; slow: number; flash: number; sincePerfect: number; sinceBlock: number } {
  return { on: !!h && G.on && h.state === 'guard', perfect: !!h && guardInv(h), stun: G.stun, slow: G.slow, flash: G.flash, sincePerfect: game.atime - G.perfectAt, sinceBlock: game.atime - G.blockAt };
}
