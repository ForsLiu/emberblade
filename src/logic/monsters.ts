// Monster AI (slime, skeleton, imp; bandits and wolves in ./bandits, 失控发条兵 and 星骸魔像 in ./clockGolem, 夜蝠, 石像鬼 and 晨曦卫兵 in ./mobs4, 星塔傀儡 and 时之残影 in ./mobs5, 审判官 and 夜魇 in ./mobs6, 晶甲虫 in ./beetle, bosses in ./boss), shared monster states and crowd separation.
import { DOWN_TIME, G, LAMP_ORANGE, type MobKind, type MonKind } from './consts';
import { updateProp } from './props';
import { W, sfx } from './state';
import { rnd } from './util';
import { dissolve, dust, shake } from './fx';
import { go, makeMon } from './combat';
import { bandit, gunner, isLiving, lungeHit, swingStates, updateYield, wolf } from './bandits';
import { clock, golem, scatterGears } from './clockGolem';
import { bat, gargoyle, guard } from './mobs4';
import { construct, echo } from './mobs5';
import { inquisitor, wraith } from './mobs6';
import { beetle, dazed, dizzy } from './beetle';
import { inkPuddle, inkshade } from './mobs7';
import { smashBomb, throwBomb } from './projectiles';
import { bossAI, pushBack } from './boss';
import { trackHp } from './rewind';
import { updateFallen } from './bossEnd';
import { approach, cdOf } from './walk';
import { updatePost } from './dojo';
import { roused } from './hunt';
import { blinded, stareTick, stunned } from './back';
import { aimOf, turnTo } from './face';
import type { Mon } from './types'; import type { AttackData } from './data';
import { aiK, tickAilments } from './afflict';
import { halted } from './ledger';
import { stands } from './still';

const AI: Record<MonKind, (e: Mon, dt: number) => void> = {
  slime(e) {
    const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.slime, sp = M.speed, A = M.attacks.bite;
    if (e.state === 'idle') {
      turnTo(e, dx >= 0 ? 1 : -1, 'look'); e.vx *= 0.8; e.vy *= 0.8;
      if (e.st > 0.3) {
        if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) go(e, 'wind');
        // a hop never carries it past the hero (BACKLOG 18)
        else { go(e, 'hop'); e.vz = 150; e.vx = Math.sign(dx || 1) * Math.min(sp * rnd(0.8, 1.2) * roused(e) /* (BACKLOG 289) */, Math.abs(dx) / (2 * 150 / G)); e.vy = Math.abs(dy) > 4 ? Math.sign(dy) * sp * 0.5 : 0; }
      }
    }
    else if (e.state === 'hop') { if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.vy = 0; } }
    else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'lunge'); e.vz = A.vz ?? 0; e.vx = e.face * (A.speed ?? 0); } }
    else if (e.state === 'lunge') {
      lungeHit(e, A);
      if (e.z <= 0 && e.st > 0.1) { go(e, 'idle'); e.vx = 0; e.cd = cdOf(A); }
    }
    else go(e, 'idle');
  },
  skeleton(e) {
    const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.skeleton, sp = M.speed, A = M.attacks.slash;
    if (e.state === 'idle' || e.state === 'walk') {
      turnTo(e, dx >= 0 ? 1 : -1, 'look');
      if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
      else { approach(e, M.gap ?? 0, sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    }
    else swingStates(e, A, 'slash');
  },
  imp(e) {
    const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.imp, sp = M.speed;
    const T = M.attacks.throw, S = M.attacks.smash, close = adx < (S.reach ?? 0);
    // it keeps facing the same way through the slam: the blast circle shown from the wind-up start does not move
    if (e.state !== 'smash') turnTo(e, dx >= 0 ? 1 : -1, 'look');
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
  bandit, gunner, wolf, clock, golem, bat, gargoyle, guard, construct, echo, inquisitor, wraith, beetle, inkshade,
  boss: bossAI,
  /** The training post (BACKLOG 24) stands still and never hits back. */
  dummy() {},
  prop() {},
  post: updatePost,
};

export function updateMon(e: Mon, dt: number): void {
  const hero = W.hero;
  if (e.kind === 'prop') { e.anim += dt; e.st += dt; if (e.flash > 0) e.flash -= dt; updateProp(e, dt); return; }
  // ailments (BACKLOG 45): damage ticks run in real time; slow / freeze / bind run the monster's own clock (its AI state
  // timers, attack cooldown, walking) at `k`; hit reactions keep full speed
  tickAilments(e, dt);
  if (halted(e)) { if (e.flash > 0) e.flash -= dt; if (e.inv > 0 && e.inv < 90) e.inv -= dt; if (e.brkCd > 0 && !stands(e)) e.brkCd -= dt; return; } // 时停 (BACKLOG 254): as it stood, in the air too
  const k = aiK(e), kdt = dt * k;
  e.anim += kdt; e.st += kdt; if (e.flash > 0) e.flash -= dt; if (e.inv > 0 && e.inv < 90) e.inv -= dt; if (e.cd > 0) e.cd -= kdt;
  if (e.brkCd > 0) e.brkCd -= dt;
  if (e.daze) e.daze = Math.max(0, e.daze - dt); // 晶甲虫's daze runs in real time, through its hit reactions too (BACKLOG 118)
  stareTick(e, dt); // 愣一下 (BACKLOG 281b): real time, through its hit reactions too
  if (e.kind === 'post') { if (k > 0) updatePost(e, kdt); else { e.vx = 0; e.vy = 0; } return; } // a 修炼场 post runs its own states (BACKLOG 41)
  if (e.kind === 'boss') { pushBack(e, dt); if (!e.dead) trackHp(e, dt); }
  switch (e.state) {
    case 'spawn':
      e.vx = 0; e.vy = 0;
      if (e.kind === 'boss') { if (e.z <= 0 && e.st > 0.2) { go(e, 'idle'); e.cd = 1.2; e.inv = 0; shake(8); sfx('slam'); dust(e.x, e.y, 16); W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 320, life: 0.35, max: 0.35, col: LAMP_ORANGE }); } }
      else if (e.st >= (W.D.monsters[e.kind as MobKind].spawnInv ?? 0)) go(e, 'idle');
      return;
    case 'hurt': e.vx *= 0.85; e.vy = 0; e.stun -= dt; if (e.stun <= 0) { go(e, 'idle'); e.juggle = 0; e.bounced = false; dizzy(e); } return;
    case 'air': return;
    case 'down': e.vx *= 0.8; e.vy = 0; if (e.st >= DOWN_TIME) { go(e, 'getup'); e.inv = e.kind === 'boss' ? 0 : W.D.monsters[e.kind as MobKind].getupInv ?? 0; } return;
    // an interrupted elite (BACKLOG 32; a boss handles its own in logic/boss.ts): out of armor, it can be launched
    case 'interrupted': if (e.kind === 'boss') break; e.vx = 0; e.vy = 0; if (e.st > (W.D.monsters[e.kind as MobKind].brkStun ?? 0)) { go(e, 'idle'); e.cd = Math.max(e.cd, 0.3); } return;
    case 'getup': e.vx = 0; if (e.st >= 0.3) { go(e, 'idle'); e.juggle = 0; e.bounced = false; dizzy(e); } return;
    case 'dead':
      if (e.kind === 'boss') { updateFallen(e, dt, (x, y) => makeMon('prop', x, y)); return; }
      if (isLiving(e)) { updateYield(e); return; }
      e.vx *= 0.9; e.vy = 0; if (e.z <= 0 && e.st > 0.75) { if (e.kind === 'clock') scatterGears(e); else if (e.kind === 'inkshade') inkPuddle(e); else dissolve(e); e.remove = true; } return;
  }
  if (dazed(e)) { e.vx = 0; e.vy = 0; if (e.state !== 'idle') go(e, 'idle'); return; } // 晶甲虫's broken crystal (BACKLOG 118): stands dazed, takes hits
  if (!hero || hero.dead) { e.vx *= 0.8; e.vy = 0; return; }
  if (k <= 0) { e.vx = 0; e.vy = 0; return; } // frozen or bound: stands still, does not act
  if (stunned(e) && (e.state === 'idle' || e.state === 'walk')) { e.vx = 0; e.vy = 0; if (e.state === 'walk') go(e, 'idle'); return; } // 愣一下 (BACKLOG 281b)
  // 修炼场 放怪 with 行动 off (BACKLOG 55): stands and takes hits, never walks or attacks; a move under way when it was
  // switched off is dropped (wind-up, armor and aim line go with it; review 55). A boss checks in logic/boss.ts.
  if (e.foe && !e.foe.act && e.kind !== 'boss') { e.vx = 0; e.vy = 0; if (e.state !== 'idle') { go(e, 'idle'); e.mv = ''; } return; }
  const f = AI[e.kind]; if (f) f(e, kdt);
  if (['walk', 'hop', 'idle'].includes(e.state) && e.vx * e.face < 0 && blinded(e)) e.vx = 0; // 致盲 (BACKLOG 285): nobody walks backwards, it gropes about where it is
}

/** Not pushed by the crowd: whoever 时停 holds (BACKLOG 254), the boss, the training post and the 修炼场 posts. */
export const fixed = (e: Mon): boolean => e.kind === 'boss' || e.kind === 'dummy' || e.kind === 'post' || halted(e);
/** A run to a set end, `loose` s into it (BACKLOG 313): the crowd does not push it back the way `p` goes any more, or it would run on the spot. */
const runsFree = (e: Mon, p: number): boolean => { if (e.state !== 'lunge' || p * e.cdir >= 0) return false; const t = (W.D.monsters as Record<string, { attacks: Record<string, AttackData> }>)[e.kind]?.attacks[e.mv]?.loose; return t !== undefined && e.st >= t; };
/** Pushes overlapping grounded monsters apart (the boss does not move); one already taken out this frame (`remove`) pushes no one. */
export function separate(): void {
  const ents = W.ents;
  for (let i = 0; i < ents.length; i++) {
    const a = ents[i]; if (a.dead || a.remove || a.z > 0 || a.kind === 'prop') continue;
    for (let j = i + 1; j < ents.length; j++) {
      const b = ents[j]; if (b.dead || b.remove || b.z > 0 || b.kind === 'prop') continue;
      const dx = b.x - a.x, dy = b.y - a.y, rx = (a.w + b.w) * 0.4;
      if (Math.abs(dx) < rx && Math.abs(dy) < 6) { const p = (rx - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1); if (!fixed(a) && !runsFree(a, -p)) a.x -= p * 0.5; if (!fixed(b) && !runsFree(b, p)) b.x += p * 0.5; }
    }
  }
}
