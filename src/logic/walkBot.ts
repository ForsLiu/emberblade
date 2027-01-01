// Walking bot (BACKLOG 23): plays with real inputs only (axes, run, jump, back-step, attack, skills), never teleports.
// It keeps its distance from a boss that is not open, reads the ground warnings from logic/zones.ts and walks out of
// them (depth first, then along the room), stays inside a thrower's range and closes in while a throw is wound up from afar, jumps the shock ring, sometimes interrupts a wind-up with a heavy hit, and
// moves in to attack when the boss is recovering, flinching or interrupted. Small monsters are fought the same way.
// All choices draw from the seeded game stream, so a fixed seed replays exactly.
import { heroShape } from './shapes';
import { wardFirst } from './shieldBot';
import { ROOM, inert } from './consts';
import { mpCost } from './blood';
import { captiveWaits, greyStatues, propSpeaking } from './props';
import { game, W } from './state';
import { inp, press, type Action } from './input';
import { random } from './rng';
import { breakable } from './combat';
import { bossMove, bossWarning, windLeft } from './boss';
import { stillNow } from './still';
import { stoodFor, wayOut } from './eyed';
import { beatLeft, echoWarning } from './echo';
import { notices, noticesShot, reactLook, resetReactBot } from './reactBot';
import { bossOf, lastRoom } from './rooms';
import { skillSpec } from './branch';
import { moveOf } from './shadowCopy';
import { blastZone, chargeLane, inEllipse, type Ellipse, type Lane } from './zones';
import { staffOnFloor, staffSpeaking } from './staff';
import type { Hero, Mon } from './types';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { branchPick, drainNear, rangedPick, randomSkills } from './branchBot';
import { stompPick } from './setMoves';
import { chainWay } from './boonMoves';
import { backPick } from './draw';
import { coversRoom, lampsLeft } from './tide';
import { guardBot, guardWaits, resetGuardBot, shieldStand } from './guardBot';
import { giftNow } from './gift';
import { resetShieldWait, shieldWait } from './shieldWait';
import { resetWellBot, wellBotStep } from './wellBot';
import { gunAttack, gunLure, gunPoke, gunRow, resetGunBot } from './gunBot';
import { atBack, drawsNow, knifeAttacks, knifeHeavy, knifePoke, knifeRolls, resetKnifeBot, rollsBy } from './knifeBot';
import { mageAttacks, mageBig, mageHeavy, magePoke, mageSlips, resetMageBot, slipRoom } from './mageBot';

export const walkCfg = {
  /** Chance to try an interrupt (挑天斩, 坠星斩 or the third chain hit) when a breakable wind-up starts with the hero in reach. */
  interrupt: 0.5,
  /** Chance to stay and keep hitting when the boss recovers, instead of backing off to a safe distance. */
  greed: 0.5,
  /** Distance kept from a boss that is not open: a fresh value in [min, max] is drawn every few seconds. */
  keep: [110, 230] as [number, number],
  /** Chance, at each fresh keep distance, to stay inside the shortest throwing range of a boss that throws (it cannot throw that close). */
  inside: 0.5,
  /** How far inside that shortest throwing range it stands (px). */
  insideMargin: 12,
  /** Per-step chances while attacking: jump for an air slash, cast a skill. */
  jumpRate: 0.012, skillRate: 0.02,
  /** 连冲 (BACKLOG 161b): chance, once a dash, to dash back through an enemy left behind (one still ahead: always on at it). */
  dashBack: 0.6,
  /** How far it walks off a boss holding out its hand (雷纳德, BACKLOG 107) when it holds back (px). */
  holdOff: 200,
  /** How far beyond an orb's radius it steps out of the orb's row (赛勒斯's 星弹, BACKLOG 109; px). */
  orbMargin: 6,
  /**
   * Story on, someone still bound on a 刑台 (维克多's 处刑斩 lets 玛格 go, BACKLOG 111): below this share of the boss's HP
   * the bot stops hitting him except to interrupt that wind-up, so the fight does not end before he swings it once.
   */
  spare: 0.3,
  /** A boss whose interrupt stun is at least this long (赛琳娜's 2.0 s, BACKLOG 118: the fight is won in those gaps): every wind-up in reach is tried. */
  breakStun: 1.5,
  /** 被看准 (BACKLOG 312): both bots walk out of the ring once there is this long to go, s. */
  eyedLeft: 0.3,
};

const FREE = ['idle', 'walk', 'run'];
/** Horizontal and depth reach of the hero's ground attacks, with a little margin. */
const REACH = 46, DEPTH = 12;
/** Per-run memory: the wind-up already decided on, greed until the boss acts again, current keep distance and row. */
const mem = { wind: null as Mon | null, windSt: 0, tryBreak: false, greedy: false, lastBossState: '', keep: 160, row: 222, keepT: 0, dash: -1, dashOn: false };
export function resetWalkBot(): void { resetGuardBot(); resetShieldWait(); resetWellBot(); resetReactBot(); resetGunBot(); resetMageBot(); resetKnifeBot(); Object.assign(mem, { wind: null, windSt: 0, tryBreak: false, greedy: false, lastBossState: '', keep: 160, row: 222, keepT: 0, dash: -1, dashOn: false }); }

/** He has stood so long that the boss is about to mark him (BACKLOG 312). */
export const standsLong = (): boolean => stoodFor() >= W.D.hero.eyed.after - walkCfg.eyedLeft;
const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
function steer(dx: number, dy: number, run = false): void {
  inp.ax = Math.abs(dx) > 3 ? sign(dx) : 0; inp.ay = Math.abs(dy) > 2 ? sign(dy) : 0; inp.run = run && inp.ax !== 0;
}
/** Presses `a` while facing `dir` (the hero turns toward the held direction when a move starts). */
function act(a: Action, dir: number): void { inp.ax = dir; press(a); }

type Zone = { e: Ellipse } | { l: Lane };
/** Ground areas about to be hit: boss warnings (and a charge already running), bomb blasts, a rolling cart's strip. */
function zones(boss: Mon | undefined): Zone[] {
  const out: Zone[] = [];
  if (boss) {
    // the 慢半拍's and its own; circles are a warning of their own from when they show (`bot.react`, logic/reactBot.ts)
    const ew = echoWarning(boss), bw = bossWarning(boss), ws = [ew && notices(boss.echo) ? ew : null, bw && notices('marks' in bw ? boss.mk[0] : undefined) ? bw : null].filter((w) => !!w);
    for (const w of ws) if ('lane' in w) out.push({ l: w.lane });
    else if ('ring' in w) { if (!coversRoom(w.ring.rx)) out.push({ e: w.ring }); } // 夜潮 (BACKLOG 166) leaves nowhere to walk to: jumped, or stopped by a lamp
    // 处刑斩 (BACKLOG 111): the floor on both sides of the open strip, full depth (the way out runs along the room into the strip)
    else if ('floor' in w) { const [a, b] = w.floor.safe, y = (ROOM.top + ROOM.bot) / 2, depth = (ROOM.bot - ROOM.top) / 2 + 4; out.push({ l: { x0: -40, x1: a, y, depth } }, { l: { x0: b, x1: ROOM.w + 40, y, depth } }); }
    else if ('pull' in w) out.push(...(w.pull.reach ? [{ e: w.pull.reach }] : []) /* 引力井: out of its rings (BACKLOG 274) */, { l: w.pull.box }); // 摘星 (BACKLOG 119): keep out of the blast box (the drag pulls toward it)
    else for (const m of w.marks) out.push({ e: m.z });
    const A = bossMove(boss);
    if (A?.do === 'dash' && boss.state === 'act' && notices()) out.push({ l: chargeLane(boss, A) });
  }
  for (const p of W.projs) if ((p.k === 'bomb' || p.k === 'cart') && !noticesShot(p)) continue; else if (p.k === 'bomb') out.push({ e: blastZone(p.tx, p.ty, p.A) }); else if (p.k === 'cart') out.push({ l: p.lane });
  return out;
}
const PAD = 8;
const inZone = (z: Zone, x: number, y: number): boolean =>
  'e' in z ? inEllipse({ ...z.e, rx: z.e.rx + PAD, ry: z.e.ry + PAD / 2 }, x, y) : x > z.l.x0 - PAD && x < z.l.x1 + PAD && Math.abs(y - z.l.y) < z.l.depth + PAD / 2;

/** A way out of zone z: to the nearer depth edge when that edge is inside the room, otherwise along the room. */
function escape(z: Zone, h: Hero): [number, number, boolean] {
  let cy: number, half: number, x0: number, x1: number;
  if ('e' in z) {
    const e = z.e, k = 1 - ((h.x - e.x) / (e.rx + PAD)) ** 2;
    cy = e.y; half = (e.ry + PAD / 2) * Math.sqrt(Math.max(0, k)); x0 = e.x - e.rx - PAD; x1 = e.x + e.rx + PAD;
  } else { cy = z.l.y; half = z.l.depth + PAD / 2; x0 = z.l.x0 - PAD; x1 = z.l.x1 + PAD; }
  const up = cy - half - 2, down = cy + half + 2, ups = up >= ROOM.top ? h.y - up : Infinity, downs = down <= ROOM.bot ? down - h.y : Infinity;
  const vy = Math.min(ups, downs), toLeft = x0 >= 20 ? h.x - x0 : Infinity, toRight = x1 <= ROOM.w - 20 ? x1 - h.x : Infinity;
  // depth first, unless running out along the room is clearly quicker (speeds from data/hero.json)
  const H = W.D.hero;
  if (vy < Infinity && vy / H.depthWalk <= Math.min(toLeft, toRight) / H.run + 0.3) return [0, ups <= downs ? -1 : 1, false];
  return [toLeft <= toRight ? -1 : 1, 0, true];
}

/**
 * A boss shock ring is still coming at the hero: jump when it is about to cross them, until then stand ready (starting an
 * attack now would leave no way to jump). Returns true while the ring is coming.
 */
function ringJump(h: Hero): boolean {
  for (const p of W.projs) {
    if (p.k !== 'ring' || p.hitHero || !noticesShot(p)) continue;
    const tide = !!p.owner?.tide; if (tide && lampsLeft(p.owner!) > 0) continue; // 夜潮 (BACKLOG 170): a lamp will stop it
    const d = Math.hypot(h.x - p.x, (h.y - p.y) * (p.A.yScale ?? 1)), gap = d - p.r;
    if (gap > -(p.A.band ?? 0) && d < (p.A.radius ?? 0) + (p.A.band ?? 0)) { 
      if (gap < 28 && FREE.includes(h.state)) { if (tide && h.backCd <= 0) act('roll', sign(p.x - h.x) || h.face); else press('jump'); } // 夜潮: rolled through, toward it
      return true;
    }
  }
  return false;
}

/** Walks up to `t` and attacks: dash slash from far, the chain up close, now and then an air slash or a skill. */
function attack(h: Hero, t: Mon): void {
  const dx = t.x - h.x, dy = t.y - h.y, dir = sign(dx) || h.face, adx = Math.abs(dx);
  if (h.state === 'jump') { inp.ax = dir; if (!h.airAtk && h.vz < 60) press('atk'); return; }
  if (gunAttack(h, t, steer, act) || mageAttacks(h, t, steer, act) || knifeAttacks(h, t, steer, act)) return; // 枪手 (BACKLOG 202): from where a gun reaches; 魔法师 (BACKLOG 247)
  // 连冲 (BACKLOG 161b): attack again in the 冲刺斩's window, on at an enemy ahead, now and then back through one behind
  const cw = chainWay(h);
  if (cw) {
    if (mem.dash !== h.cast) { mem.dash = h.cast; mem.dashOn = cw === h.face || random() < walkCfg.dashBack; }
    if (mem.dashOn) { act('atk', cw); return; }
  }
  // 剑术院 5 件's cut back (BACKLOG 137, 144): pressed `bot.at` s after the cut wherever the target is now; the dash has
  // usually carried the hero past it, and the walk-up below used to return first (M5 playtest: 2 cut backs in 6–7 draws)
  const bp = backPick(h); if (bp) { act(bp as Action, dir); return; }
  // a ranged branch skill on the way in (剑圣, SPEC M3 10.), when already facing the target in its row; not 拔刀术 at a boss:
  // the dash carries the hero past it, out of reach of the next wind-up (BACKLOG 49b: 剑圣 freed 芬恩 and 莉拉 7/20, now 16/20)
  if (FREE.includes(h.state) && h.face === dir && Math.abs(dy) < DEPTH) { const bk = rangedPick(h); if (bk && !(bk === 'draw' && t.kind === 'boss')) { act(bk, dir); return; } }
  // a boss that shoots along its row (赛勒斯's 星弹, BACKLOG 109): walk in off that row, line up only once inside its shortest range
  const off = t.kind === 'boss' ? offRow(t, adx) : 0;
  if (off) { steer(dx, dy + off, adx > 120); return; }
  if (adx > 120) { steer(dx, dy, true); if (Math.abs(dy) < DEPTH && adx < 150) act('atk', dir); return; }
  if (adx > REACH - 10 || Math.abs(dy) > DEPTH - 4) { steer(dx - dir * (REACH - 16), dy); if (adx < REACH && Math.abs(dy) < DEPTH) inp.held.atk = true; return; }
  if (FREE.includes(h.state) && h.face !== dir) inp.ax = dir;
  inp.held.atk = true;
  if (FREE.includes(h.state) && random() < walkCfg.jumpRate) { act('jump', dir); return; }
  const sp = stompPick(h); if (sp) { act(sp as Action, dir); return; } // 巡夜者 5 件's stomps (BACKLOG 131)
  const bk = branchPick(h); if (bk) { act(bk, dir); return; } // a branch skill by its branch's rules (SPEC M3 10.)
  if (random() < walkCfg.skillRate) { const ks = randomSkills(), k = ks[Math.floor(random() * ks.length)] as Action; act(k, dir); }
}

/** A wind-up the bots always try to interrupt: one that lets a captive go (`frees`) or 赛勒斯's 倒转 (BACKLOG 109). */
export const mustBreak = (b: Mon): boolean => { const A = bossMove(b); return !!A?.frees || A?.do === 'rewind'; };

/** 夜潮 being drawn in (BACKLOG 170): the walking bot always tries to interrupt it. */
const tideWind = (b: Mon): boolean => !!bossMove(b)?.timed;

/** A boss stunned long by an interrupt (赛琳娜, BACKLOG 118): the bots try to interrupt each of its wind-ups in reach, then strike through the stun. */
export const breakAll = (b: Mon): boolean => b.kind === 'boss' && bossOf(b).brkStun >= walkCfg.breakStun;

/** A heavy hit now: 挑天斩 or 坠星斩 when ready and on the bar, otherwise keep the chain going to 重劈. */
export function heavy(h: Hero, dir: number): void {
  const sk = W.D.skills, ok = (k: string): boolean => !!sk[k] && knows(k) && inBar(k) && (h.cds[k] ?? 0) <= 0 && h.mp >= mpCost(k);
  if (mageHeavy(h, dir, act) || knifeHeavy(h, dir, act)) return; // 魔法师 (BACKLOG 247)
  if (ok('kick')) act('kick', dir); else if (ok('rise')) act('rise', dir); else if (ok('bash')) act('bash', dir); else if (ok('meteor')) act('meteor', dir); else if (ok('sunder')) act('sunder', dir); else if (ok('maul')) act('maul', dir); else { inp.ax = h.face === dir ? 0 : dir; inp.held.atk = true; }
}

/** Just inside the shortest `minReach` of the boss's throws (it cannot throw at a hero that close); Infinity when it has none. */
function throwInside(b: Mon): number {
  let r = Infinity;
  for (const A of Object.values(W.D.bosses[b.bid]?.attacks ?? {})) if (A.kind === 'projectile' && !A.rage && A.minReach) r = Math.min(r, A.minReach - walkCfg.insideMargin);
  return r;
}

/**
 * 赛勒斯's 星弹 (BACKLOG 109): it flies along the row he stands in. While one is wound up, or flies toward the hero, the
 * bot steps out of that row (up or down, whichever side the hero is already on, if there is room) by the orb's radius
 * and a margin, like a player sidestepping it; true while it does.
 */
function offRow(b: Mon, adx: number): number {
  const O = [...Object.values(W.D.bosses[b.bid]?.attacks ?? {}), ...(b.copies ?? []).map((k) => moveOf(b, k)!)].find((A) => A.do === 'orb'); // (弧光斩 copied too, BACKLOG 170)
  if (!O || adx < (O.minReach ?? 0) - walkCfg.orbMargin) return 0;
  const need = (O.radius ?? 0) + walkCfg.orbMargin + 2, h = W.hero!;
  return (h.y <= b.y && b.y - need > ROOM.top + 1) || b.y + need >= ROOM.bot - 1 ? -need : need;
}

function orbDodge(h: Hero, b: Mon): boolean {
  const A = bossMove(b);
  let row: number | null = null, r = 0;
  if (b.state === 'wind' && A?.do === 'orb' && notices()) { row = b.y; r = A.radius ?? 0; }
  for (const p of W.projs) if (p.k === 'orb' && !p.dead && noticesShot(p) && sign(h.x - p.x) === sign(p.vx)) { row = p.y; r = p.A.radius ?? 0; }
  const need = r + walkCfg.orbMargin;
  if (row === null || Math.abs(h.y - row) >= need) return false;
  const upOk = row - need > ROOM.top + 1, downOk = row + need < ROOM.bot - 1, up = (h.y < row && upOk) || !downOk;
  steer(0, (up ? row - need - 2 : row + need + 2) - h.y);
  return true;
}

function fightBoss(h: Hero, b: Mon, story: boolean): void {
  const dx = b.x - h.x, dy = b.y - h.y, adx = Math.abs(dx), dir = sign(dx) || h.face;
  // a boss waiting seated at its table (鲍尔, BACKLOG 34) only fights once struck: walk up and strike it
  if (b.state === 'seated') { attack(h, b); return; }
  // 雷纳德 holds out his hand (BACKLOG 107): the bot holds back and stands off a little (bot.story false: it strikes on)
  if (b.state === 'pause') {
    if (!story) { attack(h, b); return; }
    // walk off (facing away), so a move still under way cannot reach him; against a wall, past him
    const d = b.x - h.x, dir = -(sign(d) || 1), wall = h.x + dir * 40 < 30 || h.x + dir * 40 > ROOM.w - 30;
    if (Math.abs(d) < walkCfg.holdOff) steer((wall ? -dir : dir) * 100, 0, true);
    return;
  }
  if (orbDodge(h, b)) return; // 星弹 (BACKLOG 109)
  const spare = story && b.hp < b.maxHp * walkCfg.spare && captiveWaits() && Object.values(W.D.bosses[b.bid]?.attacks ?? {}).some((A) => A.frees && A.safeBack);
  const open = ['recover', 'flinch', 'interrupted', 'bent'].includes(b.state) || atBack(h, b) || drawsNow(b); // (刺客, BACKLOG 282)
  if (b.state === 'idle' && mem.lastBossState === 'recover' && adx < REACH + 20) mem.greedy = random() < walkCfg.greed;
  const winds = b.state === 'wind' && notices(); // (`bot.react`: a wind-up not noticed yet is no wind-up)
  if (winds || b.state === 'act') mem.greedy = mem.greedy && b.state === 'wind' && mem.wind === b;
  mem.lastBossState = b.state;
  // bent over by a lamp (BACKLOG 166): a heavy hit always interrupts it
  if (b.state === 'bent' && adx < REACH + 8 && Math.abs(dy) < DEPTH + 4) { heavy(h, dir); return; }
  if (winds) {
    // a wind-up that lets a captive go when interrupted (大工头's 冲压, BACKLOG 33) is always tried, like a player who knows;
    // others by chance (BACKLOG 83: fullrun's extra trips to free 芬恩 and 莉拉 pushed the level over its range)
    // 赛勒斯's 倒转 (BACKLOG 109) is always tried too: left alone it winds back his wounds
    if (mem.wind !== b || b.st < mem.windSt) { mem.wind = b; mem.tryBreak = mustBreak(b) || breakAll(b) || tideWind(b) || (random() < walkCfg.interrupt && !spare); }
    mem.windSt = b.st;
    const inReach = adx < (mageBig(b) ?? REACH + 8) && Math.abs(dy) < DEPTH + 4;
    if (inReach && breakable(b) && mem.tryBreak && !(shieldStand() && guardWaits(b))) { heavy(h, dir); return; }
    // a captive waits on this one: close in to strike it rather than back off
    if (breakable(b) && (mustBreak(b) || tideWind(b))) { attack(h, b); return; }
    // a throw being wound up from afar lands where the hero stands when it leaves the hand: close in meanwhile (BACKLOG 29)
    if (adx >= 100 && bossMove(b)?.kind === 'projectile') { attack(h, b); return; }
    // too close to a wind-up (closer than 100 px, or than a long attack box reaches, BACKLOG 33): back-step away when
    // facing the boss, otherwise run off
    const A = bossMove(b), danger = Math.max(100, A?.do === 'box' && A.box ? A.box[1] + h.w / 2 + 8 : 0);
    if (adx < danger && !slipRoom(b) && !rollsBy(b)) {
      // 夺血 (BACKLOG 88): its catch-to-throw invincibility sits out a close swing about to land (SPEC M3.6 12.)
      if (FREE.includes(h.state) && h.face === dir && A?.do === 'box' && windLeft(b) <= (skillSpec('drain')?.bot?.dodge ?? -1) && drainNear(h)) { act('drain', dir); return; }
      if (FREE.includes(h.state) && guardWaits(b)) return; // 格挡 decided (SPEC M5 1a): stand for it
      if (FREE.includes(h.state) && h.face === dir && h.backCd <= 0) { press('back'); return; }
      const away = h.x - dir * 120 < 30 || h.x - dir * 120 > ROOM.w - 30 ? dir : -dir;
      steer(away * 100, mem.row - h.y, true); return;
    }
  } else mem.wind = null;
  // the 慢半拍 of a close move is still to come where it stood (BACKLOG 170): it waits that out before going in
  const beat = !!b.echo && ['box', 'pull'].includes(b.echo.A.do) && b.state !== 'bent' && notices(b.echo);
  if ((open || mem.greedy || (!winds && b.state !== 'act' && giftNow()?.v) /* 骑士 (BACKLOG 329): what is on the shield goes back before it is cold */) && !spare && !beat) { attack(h, b); return; }
  // keep a safe distance, drawn afresh every few seconds; past the boss when a wall is behind
  mem.keepT -= 1 / 60;
  if (mem.keepT <= 0) {
    mem.keepT = 2 + random() * 2; mem.keep = walkCfg.keep[0] + random() * (walkCfg.keep[1] - walkCfg.keep[0]); mem.row = gunRow(b) ?? ROOM.top + 8 + random() * (ROOM.bot - ROOM.top - 16);
    // a boss that throws from afar is often fought from inside its throwing range (BACKLOG 29)
    const inside = throwInside(b); if (inside < Infinity && random() < walkCfg.inside) mem.keep = Math.min(mem.keep, inside);
  }
  const keep = Math.min(mem.keep, gunLure(b) ?? shieldStand() ?? Infinity); // 枪手 (BACKLOG 213): in reach of the wind-up that frees somebody
  if (gunPoke(h, b, dir, act) || magePoke(h, b, dir, act) || knifePoke(h, b, dir, act)) return; // 枪手 (BACKLOG 202): shoots from there too
  let want = b.x - dir * keep;
  if (want < 30 || want > ROOM.w - 30) want = b.x + dir * keep;
  steer(Math.abs(want - h.x) > 14 ? want - h.x : 0, mem.row - h.y, Math.abs(want - h.x) > 60);
}

/** One step of the walking bot; `story`: knock grey statues lit once a room is clear (bot.story); `react`: a person's reactions to a boss (bot.react). */
export function walkStep(h: Hero, story = true, react = false): void {
  inp.held.atk = false; inp.ax = 0; inp.ay = 0; inp.run = false;
  const foe = W.ents.find((e) => e.kind === 'boss' && !e.dead && e.state !== 'spawn'); reactLook(react, foe); if (heroShape() && foe?.state === 'wind' && notices() && !stillNow() && wardFirst(h)) return; // 龙骑士 (BACKLOG 325)
  const took = stillNow() ? null : shieldWait(h, foe); if (took === 'busy') return; // 骑士 (BACKLOG 329): what comes from afar, on the shield
  if ((h.state === 'guard' || foe?.state !== 'wind' || notices()) && !stillNow() && guardBot(h)) return; // 格挡 a close attack about to land (BACKLOG 112)
  const alive = W.ents.filter((e) => !e.dead && e.state !== 'spawn' && !inert(e.kind));
  if (!alive.length) {
    // 百星井 (BACKLOG 157): the floor's last room cleared — a 残光, the 旧矿灯's chest, then the lamp or the 井口
    if (game.well && game.cleared && lastRoom()) { wellBotStep(game.well, h, { steer, attack, press }); return; }
    const st = story ? greyStatues()[0] : undefined;
    if (st) { attack(h, st); return; }
    // someone just lit is still speaking (the king's two lines, BACKLOG 111): listen before walking on
    if (propSpeaking()) return;
    // 观星台 (BACKLOG 119): once 奥古斯丁 has said his line, walk onto the 摘星杖 he dropped; already standing on it, take
    // a step anyway (BACKLOG 120: standing still on it does not pick it up, and the balance sim waited 900 s there)
    const sf = staffOnFloor(); if (sf || staffSpeaking()) { if (sf && !staffSpeaking()) { steer(sf.x - h.x, sf.y - h.y); if (!inp.ax && !inp.ay) inp.ax = h.face || 1; } return; }
    if (game.doorOpen) steer(ROOM.w - h.x, 222 - h.y, true); return;
  }
  const boss = alive.find((e) => e.kind === 'boss');
  if (stillNow() && boss?.state !== 'pause') { attack(h, boss ?? alive.reduce((a, e) => (Math.abs(e.x - h.x) + Math.abs(e.y - h.y) < Math.abs(a.x - h.x) + Math.abs(a.y - h.y) ? e : a))); return; } // 终焉时刻 (BACKLOG 265): nothing can come
  const slip = mageSlips(h, boss, act) ?? knifeRolls(h, boss, act); if (slip === 'go') return; // 魔法师 (BACKLOG 247): it lets some blows come and goes through them as they land
  if (!slip && !took && ringJump(h)) return;
  // 摘星 (BACKLOG 119): in the air the cage cannot drag the hero in, so jump just as the wind-up ends
  if (boss && bossMove(boss)?.do === 'pull' && notices() && windLeft(boss) < 0.1 && FREE.includes(h.state)) { press('jump'); return; }
  if (boss?.echo?.A.do === 'pull' && notices(boss.echo) && beatLeft(boss) < 0.1 && FREE.includes(h.state)) { press('jump'); return; } // 暴走's 慢半拍 (BACKLOG 170)
  if (!slip && !took) for (const z of zones(boss)) if (inZone(z, h.x, h.y)) { const [ex, ey, run] = escape(z, h); inp.ax = ex; inp.ay = ey; inp.run = run && ex !== 0; return; }
  if (boss && standsLong()) { inp.ay = wayOut(h, ROOM.top, ROOM.bot); return; }
  if (boss) { fightBoss(h, boss, story); return; }
  let t = alive[0];
  for (const e of alive) if (Math.abs(e.x - h.x) + Math.abs(e.y - h.y) < Math.abs(t.x - h.x) + Math.abs(t.y - h.y)) t = e;
  attack(h, t);
}
