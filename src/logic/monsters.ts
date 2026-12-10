// Monster AI (slime, skeleton, imp; bosses in ./boss), shared monster states and crowd separation.
import { G, LAMP_ORANGE, type MobKind, type MonKind } from './consts';
import { updateProp } from './props';
import { W, sfx } from './state';
import { rnd } from './util';
import { dbgPush, dissolve, dust, shake } from './fx';
import { go, hitTarget, makeMon, meleeHits } from './combat';
import { smashBomb, throwBomb } from './projectiles';
import { bossAI, pushBack } from './boss';
import { updateFallen } from './bossEnd';
import { approach, cdOf } from './walk';
import type { Mon } from './types';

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
  boss: bossAI,
  /** The training post (BACKLOG 24) stands still and never hits back. */
  dummy() {},
  prop() {},
};

export function updateMon(e: Mon, dt: number): void {
  const hero = W.hero;
  e.anim += dt; e.st += dt; if (e.flash > 0) e.flash -= dt; if (e.inv > 0 && e.inv < 90) e.inv -= dt; if (e.cd > 0) e.cd -= dt;
  if (e.kind === 'prop') { updateProp(e, dt); return; }
  if (e.kind === 'boss') { if (e.brkCd > 0) e.brkCd -= dt; pushBack(e, dt); }
  switch (e.state) {
    case 'spawn':
      e.vx = 0; e.vy = 0;
      if (e.kind === 'boss') { if (e.z <= 0 && e.st > 0.2) { go(e, 'idle'); e.cd = 1.2; e.inv = 0; shake(8); sfx('slam'); dust(e.x, e.y, 16); W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 320, life: 0.35, max: 0.35, col: LAMP_ORANGE }); } }
      else if (e.st >= (W.D.monsters[e.kind as MobKind].spawnInv ?? 0)) go(e, 'idle');
      return;
    case 'hurt': e.vx *= 0.85; e.vy = 0; e.stun -= dt; if (e.stun <= 0) { go(e, 'idle'); e.juggle = 0; e.bounced = false; } return;
    case 'air': return;
    case 'down': e.vx *= 0.8; e.vy = 0; if (e.st >= 0.8) { go(e, 'getup'); e.inv = e.kind === 'boss' ? 0 : W.D.monsters[e.kind as MobKind].getupInv ?? 0; } return;
    case 'getup': e.vx = 0; if (e.st >= 0.3) { go(e, 'idle'); e.juggle = 0; e.bounced = false; } return;
    case 'dead':
      if (e.kind === 'boss') { updateFallen(e, dt, (x, y) => makeMon('prop', x, y)); return; }
      e.vx *= 0.9; e.vy = 0; if (e.z <= 0 && e.st > 0.75) { dissolve(e); e.remove = true; } return;
  }
  if (!hero || hero.dead) { e.vx *= 0.8; e.vy = 0; return; }
  const f = AI[e.kind]; if (f) f(e, dt);
}

/** Pushes overlapping grounded monsters apart (the boss does not move); one already taken out this frame (`remove`) pushes no one. */
export function separate(): void {
  const ents = W.ents;
  for (let i = 0; i < ents.length; i++) {
    const a = ents[i]; if (a.dead || a.remove || a.z > 0 || a.kind === 'prop') continue;
    for (let j = i + 1; j < ents.length; j++) {
      const b = ents[j]; if (b.dead || b.remove || b.z > 0 || b.kind === 'prop') continue;
      const dx = b.x - a.x, dy = b.y - a.y, rx = (a.w + b.w) * 0.4;
      if (Math.abs(dx) < rx && Math.abs(dy) < 6) { const p = (rx - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1); if (a.kind !== 'boss' && a.kind !== 'dummy') a.x -= p * 0.5; if (b.kind !== 'boss' && b.kind !== 'dummy') b.x += p * 0.5; }
    }
  }
}
