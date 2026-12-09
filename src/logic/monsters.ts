// Monster AI (slime, skeleton, imp, boss), shared monster states and crowd separation.
import { fmt, TXT } from './text';
import { random } from './rng';
import { G, ROOM, type MonKind } from './consts';
import { W, sfx } from './state';
import { rnd } from './util';
import { banner, dbgBox, dbgPush, dissolve, dust, shake } from './fx';
import { boxHit, go, hitTarget, meleeHits } from './combat';
import { bossRing, smashBomb, throwBomb } from './projectiles';
import { monName } from './rooms';
import type { Mon } from './types';

/**
 * Walks toward the hero until within `gap` px horizontally, lining up in depth. Closer than `gap` it holds its ground:
 * monsters never back away (docs/PILLARS.md 怪物不逃跑, BACKLOG 18).
 */
function approach(e: Mon, gap: number, sp: number): void {
  const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y;
  e.vx = Math.abs(dx) > gap + 3 ? Math.sign(dx) * sp : 0; e.vy = Math.abs(dy) > 2 ? Math.sign(dy) * sp * 0.6 : 0;
}

const AI: Record<MonKind, (e: Mon, dt: number) => void> = {
  slime(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, sp = W.D.monsters.slime.speed;
    if (e.state === 'idle') {
      e.face = dx >= 0 ? 1 : -1; e.vx *= 0.8; e.vy *= 0.8;
      if (e.st > 0.3) {
        if (Math.abs(dx) < 44 && Math.abs(dy) < 12 && e.cd <= 0) go(e, 'wind');
        else { go(e, 'hop'); e.vz = 150; e.vx = Math.sign(dx || 1) * Math.min(sp * rnd(0.8, 1.2), Math.abs(dx) / (2 * 150 / G)); e.vy = Math.abs(dy) > 4 ? Math.sign(dy) * sp * 0.5 : 0; }
      }
    }
    else if (e.state === 'hop') { if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.vy = 0; } }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > 0.4) { go(e, 'lunge'); e.vz = 200; e.vx = e.face * 150; } }
    else if (e.state === 'lunge') {
      if (!e.hitDone) dbgPush(e.x - 12, e.x + 12, e.y, 10, e.z, e.z + 14, 1, 0.04);
      if (!e.hitDone && Math.abs(h.x - e.x) < 12 + h.w / 2 && Math.abs(h.y - e.y) < 10 && h.z < e.z + 14) { e.hitDone = true; hitTarget(e, h, { mult: 1, knock: 90, stun: 0.35 }, e.x); }
      if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.cd = rnd(1.3, 2.2); }
    }
    else go(e, 'idle');
  },
  skeleton(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, sp = W.D.monsters.skeleton.speed;
    if (e.state === 'idle' || e.state === 'walk') {
      e.face = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) < 52 && Math.abs(dy) < 9 && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
      else { approach(e, 38, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > 0.5) { go(e, 'slash'); sfx('swing'); } }
    else if (e.state === 'slash') { if (!e.hitDone && e.st > 0.04) { e.hitDone = true; meleeHits(e, { box: [0, 46, 12, 0, 40], mult: 1, knock: 110, stun: 0.4 }, false); } if (e.st > 0.18) go(e, 'recover'); }
    else if (e.state === 'recover') { if (e.st > 0.55) { go(e, 'idle'); e.cd = rnd(1.3, 2.2); } }
    else go(e, 'idle');
  },
  imp(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.imp, sp = M.speed, S = M.smash;
    const near = S ? S.range : 0, close = !!S && adx < S.range;
    e.face = dx >= 0 ? 1 : -1;
    if (e.state === 'idle' || e.state === 'walk') {
      if (e.cd <= 0 && S && close && Math.abs(dy) < S.depth) { go(e, 'smash'); e.vx = 0; e.vy = 0; }
      else if (e.cd <= 0 && adx >= near && adx < 230) { go(e, 'throw'); e.vx = 0; e.vy = 0; }
      else if (adx > 200) { approach(e, 150, sp); e.state = 'walk'; }
      else {
        // close in: line up in depth until the slam can reach; farther off the old 16 px tolerance for throwing stays
        const tol = close ? S!.depth - 2 : 16;
        e.vx = 0; e.vy = Math.abs(dy) > tol ? Math.sign(dy) * sp * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle';
      }
    }
    else if (e.state === 'throw') { e.vx = 0; e.vy = 0; if (!e.hitDone && e.st > 0.45) { e.hitDone = true; throwBomb(e); } if (e.st > 0.8) { go(e, 'idle'); e.cd = rnd(2.2, 3.2); } }
    else if (e.state === 'smash' && S) { e.vx = 0; e.vy = 0; if (!e.hitDone && e.st >= S.wind) { e.hitDone = true; smashBomb(e, S.dist, S.fuse); } if (e.st > S.wind + S.recover) { go(e, 'idle'); e.cd = rnd(2.2, 3.2); } }
    else go(e, 'idle');
  },
  boss(e) {
    const h = W.hero!, dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.boss, rage = e.phase === 2, sp = M.speed * (rage ? 1.3 : 1);
    if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; banner(fmt(TXT.bannerRage, { name: monName('boss') })); sfx('roar'); shake(4); }
    switch (e.state) {
      case 'idle': case 'walk':
        e.armor = false; e.face = dx >= 0 ? 1 : -1;
        if (e.cd <= 0) {
          if (adx < 80 && Math.abs(dy) < 18) { go(e, 'swingW'); break; }
          if (rage && random() < 0.45) { go(e, 'stompW'); break; }
          if (adx > 140 && Math.abs(dy) < 28) { go(e, 'chargeW'); break; }
        }
        approach(e, 62, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; break;
      case 'swingW': e.vx = 0; e.vy = 0; e.armor = true; if (e.st > (rage ? 0.5 : 0.65)) go(e, 'swing'); break;
      case 'swing': e.armor = true; if (!e.hitDone && e.st > 0.05) { e.hitDone = true; meleeHits(e, { box: [-8, 86, 20, 0, 64], mult: 1, knock: 160, lift: 260, stun: 0.6 }, false); shake(5); sfx('slam'); dust(e.x + e.face * 60, e.y, 10); } if (e.st > 0.28) go(e, 'recover'); break;
      case 'chargeW': e.vx = 0; e.vy = 0; e.armor = true; e.face = dx >= 0 ? 1 : -1; e.cdir = e.face; if (e.st > 0.6) { go(e, 'charge'); sfx('roar'); } break;
      case 'charge': {
        e.armor = true; e.vx = e.cdir * 270; e.vy = 0; if (random() < 0.5) dust(e.x - e.cdir * 14, e.y, 1); dbgBox(e, [0, 34, 18, 0, 60], 0.04);
        if (!e.hitDone && boxHit(e, [0, 34, 18, 0, 60], h)) { e.hitDone = true; hitTarget(e, h, { mult: 0.9, knock: 220, lift: 200, stun: 0.6 }, e.x); }
        const wall = e.x <= 40 || e.x >= ROOM.w - 40; if (e.st > 1.0 || wall) { if (wall) { shake(6); sfx('slam'); } e.vx = 0; go(e, 'recover'); } break;
      }
      case 'stompW': e.vx = 0; e.vy = 0; e.armor = true; if (!e.jumped && e.st > 0.2) { e.jumped = true; e.vz = 330; } if (e.jumped && e.z <= 0 && e.st > 0.35) { bossRing(e); go(e, 'recover'); } break;
      case 'recover': e.armor = false; e.vx *= 0.8; e.vy = 0; if (e.st > (rage ? 0.75 : 1.05)) { go(e, 'idle'); e.cd = rnd(0.6, 1.3) * (rage ? 0.7 : 1); } break;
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
