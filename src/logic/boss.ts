// Data-driven boss AI (BACKLOG 22): each boss's moves live in data/bosses.json. When its cooldown is up it picks, by
// `weight`, one of the moves it can reach (distance, depth, `rage` matching the phase); with none in reach it walks up.
// Each move is carried out by the executor named by its `do`.
import { fmt, TXT } from './text';
import { random } from './rng';
import { G, ROOM } from './consts';
import { game, save, W, sfx } from './state';
import { sayOnce } from './bubbles';
import { addNum, banner, dbgBox, dust, shake } from './fx';
import { boxHit, go, hitTarget, meleeHits } from './combat';
import { bossRing, lobKegs, rollCart } from './projectiles';
import { beamLane, chargeEnd, chargeLane, inEllipse, inLane, ringZone, rollerPath, shotLane, type Ellipse, type Lane } from './zones';
import { executeFall, formStep, startExecute, startForm, throwBossChain } from './victor';
import { followMarks, markZone, marksAct, placeMarks } from './marks';
import { bossOf } from './rooms';
import { approach, cdOf } from './walk';
import { moveTag, recordBossStart } from './stats';
import { pauseDue, pauseStep } from './bossPause';
import { fireOrb } from './mobs5';
import { rewindNow, rewindWorth, spillSand } from './rewind';
import { orbFloor, pluckAct, pluckBox, pluckWind, wellZone } from './pluck';
import { hintOnStart } from './bossHint';
import { isCopy, moveOf } from './shadowCopy';
import { echoStep, firstOver, startEcho } from './echo';
import { bentLeft, tideBegins, tideClock, tideDue, tidePast } from './tide';
import { skillSpec } from './branch';
import { aimOf, turnTo } from './face'; import { clamp } from './util'; import { glance } from './decoy';
import type { BossAttack } from './data';
import type { Mon } from './types';

/** How one kind of move (`do`) runs: `wind` every frame of the wind-up, `act` every frame of the attack after it. */
interface Exec {
  wind(e: Mon, A: BossAttack, windT: number, dt: number): void;
  act?(e: Mon, A: BossAttack, dt: number): void;
}

const rageOn = (e: Mon): boolean => e.phase === 2;
const windOf = (e: Mon, A: BossAttack): number => (rageOn(e) ? A.rageWind ?? A.wind : A.wind);

/** Ends a move: recovery time from the move, then its cooldown (drawn now, used after the recovery). */
function recover(e: Mon, A: BossAttack): void {
  if (e.dead) return; // its own blow killed it through 鲜血链接: it stays fallen
  if (e.echo) firstOver(e, A); // 慢半拍 (BACKLOG 165)
  // a `next` move's recovery is its own state 'chain' (BACKLOG 118): listed in the boss's `armor`, so the hand-over shows its outline
  e.vx = 0; go(e, A.next ? 'chain' : 'recover'); e.rec = rageOn(e) ? A.rageRecover ?? A.recover : A.recover; e.atkCd = cdOf(A); e.nextMv = A.next ?? '';
}

/** Starts move `k`'s wind-up (its direction locked now for the moves aimed straight ahead). */
function startMove(e: Mon, k: string): void {
  const A = moveOf(e, k)!; go(e, 'wind'); e.mv = k; recordBossStart(moveTag(e)); hintOnStart(e); if (A.timed) { tideBegins(e); sfx('tideIn'); } if (['dash', 'beam', 'roller', 'orb', 'chain', 'pull'].includes(A.do)) e.cdir = e.face;
  if (!isCopy(e, k)) return;
  // 你的影子 (BACKLOG 165): the skill's name over its head; in rage the pale shadow that does it again
  addNum(e, skillSpec(k)?.name ?? '', 'copy'); sfx('skill', { copy: true });
  if (rageOn(e) && bossOf(e).echo) startEcho(e, k, A);
}

export const EXEC: Partial<Record<BossAttack['do'], Exec>> = {
  /** A swing with an attack box: stand still through the wind-up, one hit at `hitAt`, the attack lasts `active`; with `hold` the box stays out from `hitAt` to the end and strikes a hero once, whenever they are in it (你的影子's 流光连斩). */
  box: {
    wind(e, _A, w) { e.vx = 0; e.vy = 0; if (e.st > w) go(e, 'act'); },
    act(e, A) {
      if (A.hold && !e.hitDone && e.st > (A.hitAt ?? 0)) {
        dbgBox(e, A.box!, 0.04); if (random() < 0.2) dust(e.x + e.face * A.box![1] * 0.6, e.y, 1);
        if (boxHit(e, A.box!, W.hero!)) { e.hitDone = true; hitTarget(e, W.hero!, A.hit, e.x); }
      } else if (!e.hitDone && e.st > (A.hitAt ?? 0)) {
        e.hitDone = true; meleeHits(e, { box: A.box!, ...A.hit }, false); shake(5); sfx('slam'); dust(e.x + e.face * (A.box![1] * 0.7), e.y, 10);
      }
      if (e.st > (A.active ?? 0)) recover(e, A);
    },
  },
  /** A charge along a line: aim at the hero through the wind-up (the aim line in render/warnings.ts follows `cdir`), then run. */
  dash: {
    wind(e, _A, w) {
      const dx = aimOf(e).x - e.x; e.vx = 0; e.vy = 0;
      if (!e.echo && !e.ghost) { turnTo(e, dx >= 0 ? 1 : -1, 'move'); e.cdir = e.face; } // with a 慢半拍 to come both keep the way it began
      if (e.st > w) { go(e, 'act'); e.cx = chargeEnd(e, _A); sfx('roar'); }
    },
    act(e, A, dt) {
      const h = W.hero!, box = A.box!;
      // last step lands exactly on the stop point, so the charge never runs past its aim line
      const step = e.cdir * (A.speed ?? 0); e.vx = Math.abs(e.cx - e.x) < Math.abs(step * dt) ? (e.cx - e.x) / dt : step;
      e.vy = 0; if (random() < 0.5) dust(e.x - e.cdir * 14, e.y, 1); dbgBox(e, box, 0.04);
      if (!e.hitDone && boxHit(e, box, h)) { e.hitDone = true; hitTarget(e, h, A.hit, e.x); }
      // it stops where the aim line ends (`time` at full speed, or the wall margin); the time check is only a safety net
      // for a charge slowed by knockback
      const wall = e.x <= (A.wall ?? 0) || e.x >= ROOM.w - (A.wall ?? 0), done = e.cdir > 0 ? e.x >= e.cx : e.x <= e.cx;
      if (e.st > (A.time ?? 0) + 0.1 || wall || done) { if (wall) { shake(6); sfx('slam'); } recover(e, A); }
    },
  },
  /** Crouch, then jump so it lands (and the shock ring goes out) `wind` s after the wind-up started. */
  ring: {
    wind(e, A, w) {
      e.vx = 0; e.vy = 0; const air = 2 * (A.vz ?? 0) / G;
      if (!e.jumped && e.st >= w - air) { e.jumped = true; e.vz = A.vz ?? 0; }
      if (e.jumped && e.z <= 0 && e.vz <= 0 && e.st >= w) {
        const p = bossRing(e, A); if (A.timed && e.tide) { e.tide.ring = p; go(e, 'act'); } else recover(e, A);
      }
    },
    /** 夜潮 (BACKLOG 166): it stands there giving it out until it is past the hero; that time counts toward its recovery. */
    act(e, A) { e.vx = 0; e.vy = 0; if (tidePast(e)) { const spent = e.st; recover(e, A); e.rec = Math.max(0, e.rec - spent); } },
  },
  /** Throws: stand still through the wind-up, then the kegs leave the hand (their landing circles show from then on). */
  lob: {
    wind(e, A, w) { e.vx = 0; e.vy = 0; if (e.st > w) { lobKegs(e, A); recover(e, A); } },
  },
  /**
   * A beam along the ground (BACKLOG 30): aimed straight ahead when the wind-up starts (`cdir`), the strip it will cover
   * drawn from then on (render/warnings.ts); then it fires for `active` s and hits a hero inside the strip once.
   */
  beam: {
    wind(e, _A, w) { e.vx = 0; e.vy = 0; if (e.st > w) { go(e, 'act'); shake(4); sfx('slam'); } },
    act(e, A) {
      const h = W.hero!; e.vx = 0; e.vy = 0;
      if (!e.hitDone && !h.dead && inLane(beamLane(e, A), h.x, h.y)) { e.hitDone = true; hitTarget(e, h, A.hit, e.x); }
      if (e.st > (A.active ?? 0)) recover(e, A);
    },
  },
  /**
   * A cart rolled along the ground (大工头's 矿车, BACKLOG 33): aimed straight ahead when the wind-up starts (`cdir`), its
   * strip drawn from then on (render/warnings.ts, and while the cart rolls); then the cart leaves from behind the boss.
   */
  roller: {
    wind(e, A, w) { e.vx = 0; e.vy = 0; if (e.st > w) { rollCart(e, A); recover(e, A); } },
  },
  /** Spots on the ground, placed (and shown) when the wind-up starts; after it they go off one by one (logic/marks.ts). */
  marks: {
    wind(e, A, w) {
      e.vx = 0; e.vy = 0;
      // 处刑斩 (BACKLOG 111): he turns where he stands, the open strip behind him is fixed; one blade fall for the whole floor
      if (!e.hitDone) { e.hitDone = true; if (A.safeBack) { startExecute(e, A); e.mk = [{ x: e.x, y: e.y, at: A.delay ?? 0, done: false }]; } else e.mk = placeMarks(e, A); }
      followMarks(e, A, e.st);
      if (e.st > w) go(e, 'act');
    },
    act(e, A) {
      e.vx = 0; e.vy = 0;
      if (A.land) diveStep(e, A); // 赛琳娜's 俯冲 (BACKLOG 118): she comes down on the spot as it goes off
      if (A.sink) sinkStep(e);
      if (A.safeBack) { const m = e.mk[0]; if (m && !m.done && e.st >= m.at) { m.done = true; executeFall(e, A); } if (!m || m.done) recover(e, A); return; }
      followMarks(e, A, windOf(e, A) + e.st); marksAct(e, A, () => recover(e, A));
    },
  },
  /** A slow magic orb along its row (赛勒斯's 星弹, BACKLOG 109): the hand raised through the wind-up, then the orb flies (logic/mobs5.ts). */
  orb: {
    wind(e, A, w) { e.vx = 0; e.vy = 0; if (e.st > w) { fireOrb(e, A); recover(e, A); } },
  },
  /** 赛勒斯's 倒转 (BACKLOG 109): the hourglass turns through the wind-up; uninterrupted, the HP lost lately comes back (logic/rewind.ts). */
  rewind: {
    wind(e, A, w) { e.vx = 0; e.vy = 0; if (e.st > w) { rewindNow(e, A); recover(e, A); } },
  },
  /** 维克多's 锁链 (BACKLOG 111): the aim band drawn through the wind-up (`cdir`), then the chain flies along it (logic/victor.ts). */
  chain: {
    wind(e, A, w) { e.vx = 0; e.vy = 0; if (e.st > w) { throwBossChain(e, A); recover(e, A); } },
  },
  /** 奥古斯丁's 摘星 (BACKLOG 119): the aim band from the hero to the orb and the blast box through the wind-up; then the drag and the blast (logic/pluck.ts). */
  pull: {
    wind: pluckWind,
    act(e, A, dt) { pluckAct(e, A, dt, () => recover(e, A)); },
  },
};

/**
 * A `land` move after its wind-up: the boss flies from where it stood up to `land` px and down onto the spot (an arc),
 * touching the ground exactly when the spot goes off; out of reach of ground attacks meanwhile (it is up there).
 */
function diveStep(e: Mon, A: BossAttack): void {
  const m = e.mk[0]; if (!m || m.done) return; // (坠星斩: down on the first spot, there while the others go off)
  if (!e.dive) e.dive = [e.x, e.y, e.ghost ? e.st : 0]; // (a 慢半拍 starts part of the way in)
  const [x0, y0, t0] = e.dive, k = Math.min(1, (e.st - t0) / (m.at - t0 || 1));
  e.x = x0 + (m.x - x0) * k; e.y = y0 + (m.y - y0) * k; e.z = k >= 1 ? 0 : (A.land ?? 0) * Math.sin(Math.PI * k); e.vz = 0;
  if (k >= 1) { e.dive = undefined; dust(e.x, e.y, 10); }
}

/** When a `sink` move (影步, BACKLOG 304) is down in the floor and when it starts up again, `st`; undefined until it has begun. A 慢半拍 starts part of the way in: all of it in less time, the same shares. */
function sinkTimes(e: Mon): { t0: number; down: number; up: number; at: number } | undefined {
  const S = bossMove(e)?.sink, m = e.mk[0]; if (!S || !e.dive || !m || m.done || e.state !== 'act') return undefined;
  const t0 = e.dive[2], q = (m.at - t0) / m.at; return { t0, down: t0 + S.down * q, up: m.at - S.up * q, at: m.at };
}
/** A `sink` move after its wind-up: down into the floor where it stands, along under it, up on the spot just as that goes off, turned to the hero. */
function sinkStep(e: Mon): void {
  const m = e.mk[0]; if (!m || m.done) return;
  if (!e.dive) e.dive = [e.x, e.y, e.st];
  const T = sinkTimes(e)!, [x0, y0] = e.dive, k = clamp((e.st - T.down) / (T.up - T.down), 0, 1);
  e.x = x0 + (m.x - x0) * k; e.y = y0 + (m.y - y0) * k;
  if (k >= 1 && !e.ghost) turnTo(e, aimOf(e).x >= e.x ? 1 : -1, 'move');
  if (e.st >= m.at) e.dive = undefined;
}
/** How far a `sink` move has taken it into the floor, 0 to 1 (the drawing). */
export function sunk(e: Mon): number { const T = sinkTimes(e); return T ? clamp(Math.min((e.st - T.t0) / (T.down - T.t0), (T.at - e.st) / (T.at - T.up)), 0, 1) : 0; }

/** The move the boss is doing (wind-up or attack); undefined when none. */
export const bossMove = (e: Mon): BossAttack | undefined => (e.mv ? moveOf(e, e.mv) : undefined);
/** Seconds of the boss's wind-up still to go (Infinity when it is not winding up); the walking bot's 夺血 dodge reads it (BACKLOG 88). */
export const windLeft = (e: Mon): number => { const A = bossMove(e); return e.state === 'wind' && A ? windOf(e, A) - e.st : Infinity; };

/** A `marks` spot still to go off: its ground ellipse and how close it is (0 when the wind-up starts, 1 when it goes off). */
export interface MarkWarning { z: Ellipse; k: number }
/** A `safeBack` move (处刑斩, BACKLOG 111): the floor is hit everywhere but the open strip `safe` [x0, x1]; `k` as for a spot. */
export interface FloorWarning { safe: [number, number]; k: number }
/** 摘星 (BACKLOG 119): the band over the floor from the hero (`from`) to the orb (`to`) while it pulls, and the blast `box`; `k` as for a spot. */
export interface PullWarning { from: { x: number; y: number } | null; to: { x: number; y: number }; box: Lane; k: number; /** How far a well drags from (引力井, BACKLOG 270), while it can. */ reach?: Ellipse }

/** What a boss warns of on the ground. A lane's own `k` (as for a spot) and `t` (s it has fired) when they are not the boss's clock's (慢半拍, logic/echo.ts). */
export type BossWarning = { lane: Lane; fire?: boolean; k?: number; t?: number } | { ring: Ellipse } | { marks: MarkWarning[] } | { floor: FloorWarning } | { pull: PullWarning };

/**
 * The ground warning a boss shows now (render/warnings.ts draws it): a charge's aim line through its wind-up, a beam's
 * strip through its wind-up and while it fires (`fire`), a cart's strip through its wind-up (render/warnings.ts keeps it
 * drawn while the cart rolls), a jump's
 * shock-ring reach through its wind-up, the spots of a `marks` move from the start of the wind-up until each goes off;
 * null when none. Shapes come from logic/zones.ts and logic/marks.ts, the same as the hit checks.
 */
export function bossWarning(e: Mon): BossWarning | null {
  const A = bossMove(e);
  if (!A || e.dead) return null;
  // 处刑斩 (BACKLOG 111): the whole floor but the open strip behind him, from the first frame of the wind-up until the blade falls
  if (A.safeBack && e.safe && (e.state === 'wind' || (e.state === 'act' && e.mk.some((m) => !m.done)))) return { floor: { safe: e.safe, k: e.state === 'wind' ? Math.min(1, e.st / (windOf(e, A) || 1)) : 1 } };
  if (A.do === 'beam' && (e.state === 'wind' || e.state === 'act')) return { lane: beamLane(e, A), fire: e.state === 'act' };
  // 摘星 (BACKLOG 119): the band from the hero to the orb through the wind-up and the drag, the blast box until it goes off
  if (A.do === 'pull' && (e.state === 'wind' || e.state === 'act')) {
    const w = windOf(e, A), h = W.hero, drag = A.drag!.time, since = e.state === 'wind' ? e.st : w + e.st, on = e.state === 'wind' || e.st <= drag, well = wellZone(e, A.drag!);
    return { pull: { ...(well && on ? { reach: well } : {}), from: h && on && (!well || inEllipse(well, h.x, h.y)) ? { x: h.x, y: h.y } : null, to: well ? { x: well.x, y: well.y } : orbFloor(e), box: pluckBox(e, A), k: Math.min(1, since / (w + drag || 1)) } };
  }
  if (A.do === 'marks' && (e.state === 'wind' || e.state === 'act') && e.mk.length) {
    const w = windOf(e, A), since = e.state === 'wind' ? e.st : w + e.st;
    const marks = e.mk.filter((m) => !m.done).map((m) => ({ z: markZone(m, A), k: Math.min(1, since / (w + m.at || 1)) }));
    return marks.length ? { marks } : null;
  }
  if (e.state !== 'wind') return null;
  if (A.do === 'dash') return { lane: chargeLane(e, A) };
  if (A.do === 'chain') return { lane: shotLane(e, A) };
  if (A.do === 'ring') return { ring: ringZone(e.x, e.y, A) };
  if (A.do === 'roller') return { lane: rollerPath(e, A).lane };
  return null;
}

/** The hero is in reach of move A: horizontal distance in [minReach, reach), depth difference under `depth`. */
const inReach = (A: BossAttack, adx: number, ady: number): boolean =>
  (A.reach === undefined || adx < A.reach) && (A.minReach === undefined || adx >= A.minReach) && (A.depth === undefined || ady < A.depth);

/** Picks a move by weight among those that can be used now; null when none is in reach. One random draw only when there is a choice. */
function pickMove(e: Mon): string | null {
  // 修炼场 反复放 (BACKLOG 55): that move every time, in reach or not, in rage or not
  const rep = e.foe?.repeat, busy = !!e.echo; // no other copied skill while the 慢半拍 is up (BACKLOG 165)
  if (rep) { const R = moveOf(e, rep); return R && EXEC[R.do] && !(busy && isCopy(e, rep)) ? rep : null; }
  const h = aimOf(e), adx = Math.abs(h.x - e.x), ady = Math.abs(h.y - e.y), rage = rageOn(e);
  // 倒转 only when there is something to wind back
  const can = [...Object.entries(bossOf(e).attacks), ...(busy ? [] : e.copies ?? []).map((k): [string, BossAttack] => [k, moveOf(e, k)!])].filter(([, A]) => EXEC[A.do] && !A.timed && (!A.rage || rage) && inReach(A, adx, ady) && (A.do !== 'rewind' || rewindWorth(e, A)));
  if (can.length < 2) return can[0]?.[0] ?? null;
  let r = random() * can.reduce((s, [, A]) => s + A.weight, 0);
  for (const [k, A] of can) { r -= A.weight; if (r < 0) return k; }
  return can[can.length - 1][0];
}

export function bossAI(e: Mon, dt: number): void {
  const h = aimOf(e), dx = h.x - e.x, M = bossOf(e), rage = rageOn(e), sp = M.speed * (rage ? M.rageSpeed : 1);
  echoStep(e, dt); if (e.dead) return; // 慢半拍 (BACKLOG 165); 鲜血链接 can send its blow back and kill the boss
  tideClock(e, dt); // 夜潮 (BACKLOG 166)
  if (pauseStep(e)) return; // 雷纳德's outstretched hand (BACKLOG 107): no moves meanwhile
  // rage waits for a pause due at the same HP to be over (SPEC M4 5.: the hand first, then rage)
  if (e.phase === 1 && e.hp < e.maxHp * 0.5 && !pauseDue(e)) { e.phase = 2; banner(fmt(TXT.bannerRage, { name: M.name }), true); sfx('roar'); shake(4); if (M.halfLine && !e.shade && !game.dojo && !save.over) sayOnce(M.halfLine, e); if (startForm(e)) return; } // 维克多 → 夜罚者 (BACKLOG 111)
  switch (e.state) {
    case 'idle': case 'walk': {
      if (e.foe && !e.foe.act) { e.vx = 0; e.vy = 0; e.state = 'idle'; break; } // 修炼场 行动 off (BACKLOG 55): stands and takes hits
      turnTo(e, glance(e) ?? (dx >= 0 ? 1 : -1), 'look'); // (影分身: BACKLOG 294)
      const k = tideDue(e) ?? (e.cd <= 0 ? pickMove(e) : null);
      if (k) { turnTo(e, dx >= 0 ? 1 : -1, 'move'); startMove(e, k); break; } // slow to look round (BACKLOG 281b), it still starts facing the hero
      approach(e, M.gap, sp); if (glance(e) === (dx >= 0 ? -1 : 1)) e.vx = 0; /* looking back over there he does not walk on backwards (playtest 294) */ e.state = (e.vx || e.vy) ? 'walk' : 'idle'; break;
    }
    case 'wind': { const A = bossMove(e); if (!A) { go(e, 'idle'); break; } EXEC[A.do]!.wind(e, A, windOf(e, A), dt); break; }
    case 'act': { const A = bossMove(e), f = A && EXEC[A.do]?.act; if (!A || !f) { go(e, 'idle'); break; } f(e, A, dt); break; }
    case 'recover': case 'chain': {
      e.vx *= 0.8; e.vy = 0; if (e.st <= e.rec) break;
      // 赛琳娜's 突刺 → 翼扫 (BACKLOG 118, `next`): straight into the next move, no cooldown, no reach check
      const nx = e.nextMv; e.nextMv = '';
      if (nx && M.attacks[nx] && !e.foe?.repeat) { turnTo(e, dx >= 0 ? 1 : -1, 'move'); startMove(e, nx); break; }
      go(e, 'idle'); e.cd = e.atkCd * (rage ? M.rageCd : 1); break;
    }
    case 'form': formStep(e); break; // 维克多 changing into 夜罚者 (BACKLOG 111): super armor, no moves
    case 'seated': e.vx = 0; e.vy = 0; e.face = dx >= 0 ? 1 : -1; break; // waits at the table until struck (logic/seat.ts)
    case 'flinch': e.vx *= 0.8; if (e.st > 0.2) go(e, 'idle'); break;
    case 'interrupted':
      e.vx = 0; e.vy = 0; e.nextMv = '';
      if (!e.hitDone && bossMove(e)?.do === 'rewind') { e.hitDone = true; spillSand(e); } // the hourglass jams, its sand spills
      if (e.st > Math.max(M.brkStun, e.bentLeft ?? 0)) { go(e, 'idle'); e.cd = 0.3; } break;
    case 'bent': e.vx = 0; e.vy = 0; if (bentLeft(e) <= 0) { go(e, 'idle'); e.cd = Math.max(e.cd, 0.3); } break; // a lamp in its eyes (BACKLOG 166)
    default: go(e, 'idle');
  }
}

/** Knockback from hits; it never pushes the boss closer than `pushWall` to a wall, so it is not pinned half off-screen. */
export function pushBack(e: Mon, dt: number): void {
  const M = bossOf(e), wall = M.pushWall, nx = e.x + e.kb * dt;
  if ((e.kb < 0 && nx < wall) || (e.kb > 0 && nx > ROOM.w - wall)) e.kb = 0; else e.x = nx;
  e.kb *= M.pushDecay; if (Math.abs(e.kb) < 1) e.kb = 0;
}
