// Monster AI (slime, skeleton, imp, boss), shared monster states and crowd separation.
import { fmt, TXT } from './text';
import { random } from './rng';
import { G, LAMP_ORANGE, ROOM, type MonKind } from './consts';
import { W, sfx } from './state';
import { rnd } from './util';
import { banner, dbgBox, dbgPush, dissolve, dust, shake } from './fx';
import { boxHit, go, hitTarget, meleeHits } from './combat';
import { bossRing, smashBomb, throwBomb } from './projectiles';
import { chargeEnd } from './zones';
import { monName } from './rooms';
import type { Mon } from './types';
import type { AttackData } from './data';

/**
 * Walks toward the hero until within `gap` px horizontally, lining up in depth. Closer than `gap` it holds its ground:
 * monsters never back away (docs/PILLARS.md 怪物不逃跑, BACKLOG 18).
 */
function approach(e: Mon, gap: number, sp: number): void {
  const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y;
  e.vx = Math.abs(dx) > gap + 3 ? Math.sign(dx) * sp : 0; e.vy = Math.abs(dy) > 2 ? Math.sign(dy) * sp * 0.6 : 0;
}

const cdOf = (A: AttackData): number => (A.cd ? rnd(A.cd[0], A.cd[1]) : 0);

const AI: Record<MonKind, (e: Mon, dt: number) => void> = {
  slime(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.slime, sp = M.speed, A = M.attacks.bite;
    if (e.state === 'idle') {
      e.face = dx >= 0 ? 1 : -1; e.vx *= 0.8; e.vy *= 0.8;
      if (e.st > 0.3) {
        if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) go(e, 'wind');
        // a hop never carries it past the hero (BACKLOG 18)
        else { go(e, 'hop'); e.vz = 150; e.vx = Math.sign(dx || 1) * Math.min(sp * rnd(0.8, 1.2), Math.abs(dx) / (2 * 150 / G)); e.vy = Math.abs(dy) > 4 ? Math.sign(dy) * sp * 0.5 : 0; }
      }
    }
    else if (e.state === 'hop') { if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.vy = 0; } }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'lunge'); e.vz = A.vz ?? 0; e.vx = e.face * (A.speed ?? 0); } }
    else if (e.state === 'lunge') {
      const half = A.half ?? 0, depth = A.hitDepth ?? 0, top = A.top ?? 0;
      if (!e.hitDone) dbgPush(e.x - half, e.x + half, e.y, depth, e.z, e.z + top, 1, 0.04);
      if (!e.hitDone && Math.abs(h.x - e.x) < half + h.w / 2 && Math.abs(h.y - e.y) < depth && h.z < e.z + top) { e.hitDone = true; hitTarget(e, h, A.hit, e.x); }
      if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.cd = cdOf(A); }
    }
    else go(e, 'idle');
  },
  skeleton(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.skeleton, sp = M.speed, A = M.attacks.slash;
    if (e.state === 'idle' || e.state === 'walk') {
      e.face = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
      else { approach(e, M.gap ?? 0, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'slash'); sfx('swing'); } }
    else if (e.state === 'slash') { if (!e.hitDone && e.st > (A.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: A.box!, ...A.hit }, false); } if (e.st > (A.active ?? 0)) go(e, 'recover'); }
    else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
    else go(e, 'idle');
  },
  imp(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.imp, sp = M.speed;
    const T = M.attacks.throw, S = M.attacks.smash, close = adx < (S.reach ?? 0);
    // it keeps facing the same way through the slam: the blast circle shown from the wind-up start does not move
    if (e.state !== 'smash') e.face = dx >= 0 ? 1 : -1;
    if (e.state === 'idle' || e.state === 'walk') {
      if (e.cd <= 0 && close && Math.abs(dy) < (S.depth ?? 0)) { go(e, 'smash'); e.vx = 0; e.vy = 0; }
      else if (e.cd <= 0 && adx >= (T.minReach ?? 0) && adx < (T.reach ?? 0)) { go(e, 'throw'); e.vx = 0; e.vy = 0; }
      else if (adx > (M.walkFrom ?? 0)) { approach(e, M.gap ?? 0, sp); e.state = 'walk'; }
      else {
        // close in: line up in depth until the slam can reach; farther off the old 16 px tolerance for throwing stays
        const tol = close ? (S.depth ?? 0) - 2 : 16;
        e.vx = 0; e.vy = Math.abs(dy) > tol ? Math.sign(dy) * sp * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle';
      }
    }
    else if (e.state === 'throw') { e.vx = 0; e.vy = 0; if (!e.hitDone && e.st >= T.wind) { e.hitDone = true; throwBomb(e, T); } if (e.st > T.wind + T.recover) { go(e, 'idle'); e.cd = cdOf(T); } }
    else if (e.state === 'smash') { e.vx = 0; e.vy = 0; if (!e.hitDone && e.st >= S.wind) { e.hitDone = true; smashBomb(e, S); } if (e.st > S.wind + S.recover) { go(e, 'idle'); e.cd = cdOf(S); } }
    else go(e, 'idle');
  },
  boss(e, dt) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.boss, rage = e.phase === 2, sp = M.speed * (rage ? M.rageSpeed ?? 1 : 1);
    const { swing, charge, stomp } = M.attacks, wind = (A: AttackData) => (rage ? A.rageWind ?? A.wind : A.wind);
    const recover = (A: AttackData) => { e.vx = 0; go(e, 'recover'); e.rec = rage ? A.rageRecover ?? A.recover : A.recover; e.atkCd = cdOf(A); };
    if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; banner(fmt(TXT.bannerRage, { name: monName('boss') })); sfx('roar'); shake(4); }
    switch (e.state) {
      case 'idle': case 'walk':
        e.armor = false; e.face = dx >= 0 ? 1 : -1;
        if (e.cd <= 0) {
          if (adx < (swing.reach ?? 0) && Math.abs(dy) < (swing.depth ?? 0)) { go(e, 'swingW'); break; }
          if (rage && random() < (stomp.chance ?? 0)) { go(e, 'stompW'); break; }
          if (adx > (charge.minReach ?? 0) && Math.abs(dy) < (charge.depth ?? 0)) { go(e, 'chargeW'); e.cdir = e.face; break; }
        }
        approach(e, M.gap ?? 0, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; break;
      case 'swingW': e.vx = 0; e.vy = 0; e.armor = true; if (e.st > wind(swing)) go(e, 'swing'); break;
      case 'swing': e.armor = true; if (!e.hitDone && e.st > (swing.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: swing.box!, ...swing.hit }, false); shake(5); sfx('slam'); dust(e.x + e.face * 60, e.y, 10); } if (e.st > (swing.active ?? 0)) recover(swing); break;
      // the aim line (render/warnings.ts) follows cdir during the wind-up
      case 'chargeW': e.vx = 0; e.vy = 0; e.armor = true; e.face = dx >= 0 ? 1 : -1; e.cdir = e.face; if (e.st > wind(charge)) { go(e, 'charge'); e.cx = chargeEnd(e, charge); sfx('roar'); } break;
      case 'charge': {
        const box = charge.box!;
        // last step lands exactly on the stop point, so the charge never runs past its aim line
        const step = e.cdir * (charge.speed ?? 0); e.vx = Math.abs(e.cx - e.x) < Math.abs(step * dt) ? (e.cx - e.x) / dt : step;
        e.armor = true; e.vy = 0; if (random() < 0.5) dust(e.x - e.cdir * 14, e.y, 1); dbgBox(e, box, 0.04);
        if (!e.hitDone && boxHit(e, box, h)) { e.hitDone = true; hitTarget(e, h, charge.hit, e.x); }
        // it stops where the aim line ends (`time` at full speed, or the wall margin); the time check is only a safety net
        // for a charge slowed by knockback
        const wall = e.x <= (charge.wall ?? 0) || e.x >= ROOM.w - (charge.wall ?? 0), done = e.cdir > 0 ? e.x >= e.cx : e.x <= e.cx;
        if (e.st > (charge.time ?? 0) + 0.1 || wall || done) { if (wall) { shake(6); sfx('slam'); } recover(charge); } break;
      }
      case 'stompW': {
        // crouch, then jump so it lands (and the ring goes out) `wind` s after the wind-up started
        e.vx = 0; e.vy = 0; e.armor = true; const air = 2 * (stomp.vz ?? 0) / G;
        if (!e.jumped && e.st >= wind(stomp) - air) { e.jumped = true; e.vz = stomp.vz ?? 0; }
        if (e.jumped && e.z <= 0 && e.vz <= 0 && e.st >= wind(stomp)) { bossRing(e, stomp); recover(stomp); } break;
      }
      case 'recover': e.armor = false; e.vx *= 0.8; e.vy = 0; if (e.st > e.rec) { go(e, 'idle'); e.cd = e.atkCd * (rage ? M.rageCd ?? 1 : 1); } break;
      case 'flinch': e.vx *= 0.8; if (e.st > 0.2) go(e, 'idle'); break;
      case 'interrupted': e.armor = false; e.vx = 0; e.vy = 0; if (e.st > (M.brkStun ?? 0)) { go(e, 'idle'); e.cd = 0.3; } break;
      default: go(e, 'idle');
    }
  },
};

/** Knockback from hits; it never pushes the boss closer than `pushWall` to a wall, so it is not pinned half off-screen. */
function pushBack(e: Mon, dt: number): void {
  const M = W.D.monsters.boss, wall = M.pushWall ?? 0, nx = e.x + e.kb * dt;
  if ((e.kb < 0 && nx < wall) || (e.kb > 0 && nx > ROOM.w - wall)) e.kb = 0; else e.x = nx;
  e.kb *= M.pushDecay ?? 0; if (Math.abs(e.kb) < 1) e.kb = 0;
}

export function updateMon(e: Mon, dt: number): void {
  const hero = W.hero;
  e.anim += dt; e.st += dt; if (e.flash > 0) e.flash -= dt; if (e.inv > 0 && e.inv < 90) e.inv -= dt; if (e.cd > 0) e.cd -= dt;
  if (e.kind === 'boss') { if (e.brkCd > 0) e.brkCd -= dt; pushBack(e, dt); }
  switch (e.state) {
    case 'spawn':
      e.vx = 0; e.vy = 0;
      if (e.kind === 'boss') { if (e.z <= 0 && e.st > 0.2) { go(e, 'idle'); e.cd = 1.2; e.inv = 0; shake(8); sfx('slam'); dust(e.x, e.y, 16); W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 320, life: 0.35, max: 0.35, col: LAMP_ORANGE }); } }
      else if (e.st >= 0.6) go(e, 'idle');
      return;
    case 'hurt': e.vx *= 0.85; e.vy = 0; e.stun -= dt; if (e.stun <= 0) { go(e, 'idle'); e.juggle = 0; e.bounced = false; } return;
    case 'air': return;
    case 'down': e.vx *= 0.8; e.vy = 0; if (e.st >= 0.8) { go(e, 'getup'); e.inv = 0.4; } return;
    case 'getup': e.vx = 0; if (e.st >= 0.3) { go(e, 'idle'); e.juggle = 0; e.bounced = false; } return;
    case 'dead': e.vx *= 0.9; e.vy = 0; if (e.z <= 0 && e.st > (e.kind === 'boss' ? 1.8 : 0.75)) { dissolve(e); e.remove = true; } return;
  }
  if (!hero || hero.dead) { e.vx *= 0.8; e.vy = 0; return; }
  const f = AI[e.kind]; if (f) f(e, dt);
}

/** Pushes overlapping grounded monsters apart (the boss does not move). */
export function separate(): void {
  const ents = W.ents;
  for (let i = 0; i < ents.length; i++) {
    const a = ents[i]; if (a.dead || a.z > 0) continue;
    for (let j = i + 1; j < ents.length; j++) {
      const b = ents[j]; if (b.dead || b.z > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rx = (a.w + b.w) * 0.4;
      if (Math.abs(dx) < rx && Math.abs(dy) < 6) { const p = (rx - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1); if (a.kind !== 'boss') a.x -= p * 0.5; if (b.kind !== 'boss') b.x += p * 0.5; }
    }
  }
}
