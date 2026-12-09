// Monster AI (slime, skeleton, imp, boss), shared monster states and crowd separation.
import { fmt, TXT } from './text';
import { random } from './rng';
import { G, ROOM, type MonKind } from './consts';
import { W, sfx } from './state';
import { rnd } from './util';
import { banner, dbgBox, dissolve, dust, shake } from './fx';
import { boxHit, go, hitTarget, meleeHits } from './combat';
import { bossRing, smashBomb, throwBomb } from './projectiles';
import { monName } from './rooms';
import { chargeEnd } from './warnings';
import type { Attack } from './data';
import type { Mon } from './types';

/**
 * Walks toward the hero until within `gap` px horizontally, lining up in depth. Closer than `gap` it holds its ground:
 * monsters never back away (docs/PILLARS.md 怪物不逃跑, BACKLOG 18).
 */
function approach(e: Mon, gap: number, sp: number): void {
  const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y;
  e.vx = Math.abs(dx) > gap + 3 ? Math.sign(dx) * sp : 0; e.vy = Math.abs(dy) > 2 ? Math.sign(dy) * sp * 0.6 : 0;
}

/** Wind-up and recover times of an attack, faster in boss phase 2 (never below docs/PILLARS.md 下限表; data test checks). */
const windOf = (e: Mon, a: Attack): number => (e.phase === 2 ? a.windRage ?? a.wind : a.wind);
const recoverOf = (e: Mon, a: Attack): number => (e.phase === 2 ? a.recoverRage ?? a.recover : a.recover);
/** Enters the shared recover state, remembering how long this attack's recovery is. */
function recover(e: Mon, a: Attack): void { go(e, 'recover'); e.rec = recoverOf(e, a); }
const cdOf = (a: Attack): number => (a.cd ? rnd(a.cd[0], a.cd[1]) : 0);

const AI: Record<MonKind, (e: Mon, dt: number) => void> = {
  slime(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, sp = W.D.monsters.slime.speed, A = W.D.monsters.slime.attacks.bite;
    if (e.state === 'idle') {
      e.face = dx >= 0 ? 1 : -1; e.vx *= 0.8; e.vy *= 0.8;
      if (e.st > 0.3) {
        if (Math.abs(dx) < A.range && Math.abs(dy) < A.depth && e.cd <= 0) go(e, 'wind');
        else { go(e, 'hop'); e.vz = 150; e.vx = Math.sign(dx || 1) * Math.min(sp * rnd(0.8, 1.2), Math.abs(dx) / (2 * 150 / G)); e.vy = Math.abs(dy) > 4 ? Math.sign(dy) * sp * 0.5 : 0; }
      }
    }
    else if (e.state === 'hop') { if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.vy = 0; } }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'lunge'); e.vz = A.jump; e.vx = e.face * A.speed; } }
    else if (e.state === 'lunge') {
      if (!e.hitDone) dbgBox(e, A.box, 0.04);
      if (!e.hitDone && boxHit(e, A.box, h)) { e.hitDone = true; hitTarget(e, h, A.hit ?? {}, e.x); }
      if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.cd = cdOf(A); }
    }
    else go(e, 'idle');
  },
  skeleton(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, sp = W.D.monsters.skeleton.speed, A = W.D.monsters.skeleton.attacks.slash;
    if (e.state === 'idle' || e.state === 'walk') {
      e.face = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) < A.range && Math.abs(dy) < A.depth && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
      else { approach(e, 38, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'slash'); sfx('swing'); } }
    else if (e.state === 'slash') { if (!e.hitDone && e.st > A.active) { e.hitDone = true; meleeHits(e, { box: A.box, ...A.hit }, false); } if (e.st > A.dur) go(e, 'recover'); }
    else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
    else go(e, 'idle');
  },
  imp(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.imp, sp = M.speed, S = M.attacks.smash, T = M.attacks.throw;
    const close = adx < S.range;
    if (e.state !== 'smash') e.face = dx >= 0 ? 1 : -1; // the slam spot is marked from the wind-up on, so it stays put
    if (e.state === 'idle' || e.state === 'walk') {
      if (e.cd <= 0 && close && Math.abs(dy) < S.depth) { go(e, 'smash'); e.vx = 0; e.vy = 0; }
      else if (e.cd <= 0 && !close && adx < T.range) { go(e, 'throw'); e.vx = 0; e.vy = 0; }
      else if (adx > 200) { approach(e, 150, sp); e.state = 'walk'; }
      else {
        // close in: line up in depth until the slam can reach; farther off the old 16 px tolerance for throwing stays
        const tol = close ? S.depth - 2 : 16;
        e.vx = 0; e.vy = Math.abs(dy) > tol ? Math.sign(dy) * sp * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle';
      }
    }
    else if (e.state === 'throw') { e.vx = 0; e.vy = 0; if (!e.hitDone && e.st >= T.wind) { e.hitDone = true; throwBomb(e); } if (e.st > T.wind + T.recover) { go(e, 'idle'); e.cd = cdOf(T); } }
    else if (e.state === 'smash') { e.vx = 0; e.vy = 0; if (!e.hitDone && e.st >= S.wind) { e.hitDone = true; smashBomb(e); } if (e.st > S.wind + S.recover) { go(e, 'idle'); e.cd = cdOf(S); } }
    else go(e, 'idle');
  },
  boss(e, dt) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.boss, A = M.attacks, rage = e.phase === 2, sp = M.speed * (rage ? 1.3 : 1);
    if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; banner(fmt(TXT.bannerRage, { name: monName('boss') })); sfx('roar'); shake(4); }
    switch (e.state) {
      case 'idle': case 'walk':
        e.armor = false; e.face = dx >= 0 ? 1 : -1;
        if (e.cd <= 0) {
          if (adx < A.swing.range && Math.abs(dy) < A.swing.depth) { go(e, 'swingW'); break; }
          if (rage && random() < A.stomp.chance) { go(e, 'stompW'); break; }
          if (adx > A.charge.range && Math.abs(dy) < A.charge.depth) { go(e, 'chargeW'); e.cdir = e.face; break; }
        }
        approach(e, 62, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; break;
      case 'swingW': e.vx = 0; e.vy = 0; e.armor = true; if (e.st >= windOf(e, A.swing)) go(e, 'swing'); break;
      case 'swing': e.armor = true; if (!e.hitDone && e.st > A.swing.active) { e.hitDone = true; meleeHits(e, { box: A.swing.box, ...A.swing.hit }, false); shake(5); sfx('slam'); dust(e.x + e.face * 60, e.y, 10); } if (e.st > A.swing.dur) recover(e, A.swing); break;
      // the aim line (warnings.ts) follows the hero during the wind-up and freezes when the charge starts
      case 'chargeW': e.vx = 0; e.vy = 0; e.armor = true; e.face = dx >= 0 ? 1 : -1; e.cdir = e.face; if (e.st >= windOf(e, A.charge)) { go(e, 'charge'); e.cend = chargeEnd(e); sfx('roar'); } break;
      case 'charge': {
        const C = A.charge, left = (e.cend - e.x) * e.cdir;
        e.armor = true; e.vy = 0; e.vx = e.cdir * Math.max(0, Math.min(C.speed, left / dt)); if (random() < 0.5) dust(e.x - e.cdir * 14, e.y, 1); dbgBox(e, C.box, 0.04);
        if (!e.hitDone && boxHit(e, C.box, h)) { e.hitDone = true; hitTarget(e, h, C.hit ?? {}, e.x); }
        if (left <= 0.5 || e.st > C.dur + 0.5) { const wall = e.x <= C.wall + 1 || e.x >= ROOM.w - C.wall - 1; if (wall) { shake(6); sfx('slam'); } e.vx = 0; recover(e, C); } break;
      }
      case 'stompW': {
        const P = A.stomp, w = windOf(e, P);
        e.vx = 0; e.vy = 0; e.armor = true; if (!e.jumped && e.st >= w - 2 * P.jump / G) { e.jumped = true; e.vz = P.jump; }
        if (e.jumped && e.z <= 0 && e.vz <= 0 && e.st >= w) { bossRing(e); recover(e, P); } break;
      }
      case 'recover': e.armor = false; e.vx *= 0.8; e.vy = 0; if (e.st > e.rec) { go(e, 'idle'); e.cd = rnd(0.6, 1.3) * (rage ? 0.7 : 1); } break;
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
      if (e.kind === 'boss') { if (e.z <= 0 && e.st > 0.2) { go(e, 'idle'); e.cd = 1.2; e.inv = 0; shake(8); sfx('slam'); dust(e.x, e.y, 16); W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 320, life: 0.35, max: 0.35, col: '#ffd27a' }); } }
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
