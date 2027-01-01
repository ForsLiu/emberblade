// Movement integration, gravity, room bounds and landing reactions.
import { G, ROOM, ROOM_EDGE } from './consts';
import { W, sfx } from './state';
import { clamp } from './util';
import { dust, shake } from './fx';
import { go } from './combat';
import { endMove } from './hero';
import { boonLand } from './boonHits';
import { plungeLand } from './mage'; import { mountLands } from './mount';
import type { Actor, Mon } from './types';

/** Keeps an x inside the room's walls. */
export const roomX = (x: number): number => clamp(x, ROOM_EDGE, ROOM.w - ROOM_EDGE);

/** `k` scales movement along the floor only (a slowed, frozen or bound monster, BACKLOG 45); height and gravity run at `dt`. */
export function phys(e: Actor, dt: number, k = 1): void {
  if (e.kind === 'hero' && e.xDone) e.xDone = false; else e.x += e.vx * dt * k; // a sped-up lunge moved them already (BACKLOG 67)
  e.y += e.vy * dt * k;
  if (e.z > 0 || e.vz > 0) { e.vz -= G * dt; e.z += e.vz * dt; if (e.z <= 0) { const v = e.vz; e.z = 0; e.vz = 0; onLand(e, v); } }
  e.x = roomX(e.x); e.y = clamp(e.y, ROOM.top, ROOM.bot);
}

/** `v` is the vertical speed at touchdown (negative). Fast-falling launched monsters bounce once. */
function onLand(e: Actor, v: number): void {
  const hero = W.hero;
  if (e === hero) {
    if (hero.state === 'jump' || hero.state === 'move') boonLand(hero); // 重落 (BACKLOG 152): a jump or an air move comes down
    if (hero.state === 'jump') { hero.state = 'idle'; hero.st = 0; dust(hero.x, hero.y, 4); sfx('land'); mountLands(hero); }
    else if (hero.state === 'move' && plungeLand(hero)) { /* 坠地 (BACKLOG 247): the rest of the move is getting up */ }
    else if (hero.state === 'move' && hero.mkey === 'air') { endMove(hero); dust(hero.x, hero.y, 4); }
    else if (hero.state === 'air') { hero.state = 'down'; hero.st = 0; hero.vx *= 0.4; dust(hero.x, hero.y, 8); shake(2); sfx('land'); }
    else if (hero.state === 'dead') dust(hero.x, hero.y, 6);
    return;
  }
  const m = e as Mon;
  if (m.state === 'air') {
    if (!m.bounced && v < -260) { m.bounced = true; m.vz = -v * 0.32; m.z = 0.01; dust(m.x, m.y, 5); sfx('land'); return; }
    go(m, 'down'); m.vx *= 0.4; dust(m.x, m.y, 7); sfx('land');
  } else if (m.state === 'dead') dust(m.x, m.y, 6);
}
