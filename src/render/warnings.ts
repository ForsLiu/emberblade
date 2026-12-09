// Ground warnings for enemy attacks (BACKLOG 19). Every shape comes from logic/zones.ts, the same functions the hit checks
// use, so what is drawn is exactly where the attack lands.
import { W } from '../logic/state';
import { clamp } from '../logic/util';
import { blastZone, chargeLane, ringZone, type Ellipse } from '../logic/zones';
import { g } from './gfx';

const RED = '#ff4040';

function ellipse(z: Ellipse, cam: number, fill: number, line: number, width = 1): void {
  g.beginPath(); g.ellipse(z.x - cam, z.y, z.rx, z.ry, 0, 0, Math.PI * 2);
  g.globalAlpha = fill; g.fillStyle = RED; g.fill(); g.globalAlpha = line; g.strokeStyle = RED; g.lineWidth = width; g.stroke(); g.globalAlpha = 1;
}

/** Bomb blast areas (from release / slam until they go off), the boss's charge aim line and shock-ring reach. */
export function drawWarnings(cam: number): void {
  for (const p of W.projs) if (p.k === 'bomb') { const k = clamp(p.t / p.T, 0, 1); ellipse(blastZone(p.tx, p.ty, p.A), cam, 0.15 + 0.2 * k, 0.4 + 0.5 * k); }
  for (const e of W.ents) {
    if (e.kind !== 'boss' || e.dead) continue;
    const A = W.D.monsters.boss.attacks, blink = Math.floor(e.st * 10) % 2 === 0;
    if (e.state === 'chargeW') {
      const L = chargeLane(e, A.charge), k = clamp(e.st / A.charge.wind, 0, 1);
      g.globalAlpha = 0.1 + 0.15 * k; g.fillStyle = RED; g.fillRect(L.x0 - cam, L.y - L.depth, L.x1 - L.x0, L.depth * 2);
      g.globalAlpha = 0.5 + 0.4 * k; g.fillRect(L.x0 - cam, L.y - 0.5, L.x1 - L.x0, 1);
      g.strokeStyle = RED; g.lineWidth = 1; g.strokeRect(L.x0 - cam + 0.5, L.y - L.depth + 0.5, L.x1 - L.x0 - 1, L.depth * 2 - 1); g.globalAlpha = 1;
    } else if (e.state === 'stompW') {
      ellipse(ringZone(e.x, e.y, A.stomp), cam, blink ? 0.2 : 0.12, blink ? 1 : 0.6, 2);
    }
  }
}
