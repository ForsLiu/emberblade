// 晶甲虫 (BACKLOG 118, SPEC M4 4., docs/ART.md 小怪的招式): a beetle with white-gold star-dust crystals on its back. From
// `minReach` to `reach` away and lined up in depth it lowers its head and rams along an aim band drawn on the floor from
// the start of the wind-up (the same run as 石像鬼's horn charge, logic/mobs4.ts). The first heavy hit that lands breaks
// its crystal: the beetle is dazed `crystal.stun` s (it still takes hits, can be launched and knocked down, but does not
// act); once per beetle. It never backs off: a hero right up against it gets rammed too (`minReach` 0, BACKLOG 118 review).
import { W, sfx } from './state';
import { rnd } from './util';
import { burst } from './fx';
import { go } from './combat';
import { hornStates } from './mobs4';
import { approach } from './walk';
import { aimOf, turnTo } from './face';
import type { Mon } from './types';

/** Crystal shards: star dust (white-gold, docs/ART.md: 星屑 may use it). */
const SHARD = ['#fff6d8', '#ffd36b', '#e8c872'];

export function beetle(e: Mon, dt: number): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.beetle, R = M.attacks.ram;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx >= (R.minReach ?? 0) && adx < (R.reach ?? 0) && Math.abs(dy) < (R.depth ?? 0)) { go(e, 'wind'); e.mv = 'ram'; e.cdir = e.face; e.cx = e.x; e.vx = 0; e.vy = 0; }
    // close up and out of its row: it lines up in depth (never backs off), then rams from where it stands
    else if (adx < (R.reach ?? 0)) { e.vx = 0; e.vy = Math.abs(dy) > (R.depth ?? 0) - 2 ? Math.sign(dy) * M.speed * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle'; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else hornStates(e, R, dt);
}

/** A heavy hit landed on it: the first one breaks the crystal (shards fly) and dazes it; later ones do nothing more. */
export function crackCrystal(e: Mon): void {
  const C = W.D.monsters.beetle.crystal;
  if (e.kind !== 'beetle' || e.cracked || !C) return;
  e.cracked = true; e.daze = C.stun; e.mv = '';
  for (let i = 0; i < 10; i++) W.parts.push({ t: 'spark', x: e.x + rnd(-6, 6), y: e.y, z: e.z + e.h + 2, vx: rnd(-70, 70), vz: rnd(60, 150), life: rnd(0.4, 0.7), max: 0.7, size: 2, col: SHARD[i % 3], g: 480 });
  burst(e.x, e.y, e.z + e.h + 2, 6, SHARD[0], 80, 0.3, 2); sfx('brk');
}

/** Still dazed (the time runs down in logic/monsters.ts updateMon): it does not act, hit reactions still run. */
export const dazed = (e: Mon): boolean => (e.daze ?? 0) > 0;
/** Back on its feet after a 盾击 (BACKLOG 316): it stands dizzy from here, by the same rule. */
export function dizzy(e: Mon): void { if (e.dazeUp) { e.daze = Math.max(e.daze ?? 0, e.dazeUp); e.dazeUp = undefined; } }
