// What a 枪手's quick fire looks like beyond its single bullets (BACKLOG 227, docs/ART.md 枪手的技能特效): 加特林's unbroken fire and the
// little waterfall of brass, 枪舞's flat ring of fire with the cape a ring inside it, 双枪连射's rows of dashes ahead and behind,
// what a 致命一枪 aimed full leaves where it struck; the smoke still at the cannon's mouth while 炮匠 has a second shell; a boss's weak
// spot kept in sight through the white of a hit. Looks only, read from the moves under way: no part, no random number, no hit.
import { ammoCol, kindsNow } from '../logic/ammo';
import { armsHeld, armsNow, ARM_MOUTH, suitNow } from '../logic/exosuit';
import { breakable } from '../logic/combat';
import { againShare } from '../logic/cannonGear';
import { isGunner, SPIN } from '../logic/gunner';
import { bossOf } from '../logic/rooms';
import { game, W } from '../logic/state';
import { SPINS } from '../logic/twin';
import type { Actor, WaveProj } from '../logic/types';
import { ell, g, px } from './gfx';
import { CAPE } from './pistolOutfit';

const STAR = '#fff6d8', GOLD = '#ffd36b', FIRE = '#ff8a2a', LAMP = '#ffb347', BRASS = '#b08d57', DARK = '#4a3020', SMOKE = '#5a5a68';
/** The colour of kind `i` in the guns (双弹舱 has two), or lamp fire. */
const col = (i = 0): string => { const l = kindsNow(); return ammoCol(l[i % (l.length || 1)]) ?? FIRE; };
/** `w` px ahead (`f` 1) or behind from `d` that way. */
const out = (x: number, f: number, d: number, y: number, w: number, h: number, c: string): void => px(f > 0 ? x + d : x - d - w, y, w, h, c);
const dancing = (): boolean => { const h = W.hero; return !!h && h.state === 'move' && h.mkey === 'gunDance' && h.mt >= (h.move?.multi?.from ?? 0) && h.mt <= (h.move?.multi?.to ?? 0) + 0.06; };

/** Half of 枪舞's rings, round the hero's middle: `a0` π the far half (behind him), 0 the near one. The fire is a head with a long tail, twice round. */
function rings(cam: number, a0: number): void {
  const h = W.hero!, x = Math.round(h.x - cam), y = Math.round(h.y - h.z) - 25, a = g.globalAlpha, turn = h.mt * SPINS * Math.PI * 2; g.lineCap = 'butt';
  const arc = (rx: number, ry: number, dy: number, w: number, c: string, k: number, from = a0, to = a0 + Math.PI): void => { g.globalAlpha = a * k; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y + dy, rx, ry, 0, from, to); g.stroke(); };
  if (a0) { arc(20, 7, 2, 8, CAPE[2], 1); arc(21, 7, 0, 5, CAPE[1], 1); arc(22, 7, -2, 1, CAPE[0], 1); } else { const s = turn % Math.PI; arc(21, 8, 3, 3, CAPE[1], 1, Math.max(0, s - 1.1), Math.min(Math.PI, s + 0.5)); } // the cape: a full sweep behind him, before him only its hem going by
  arc(46, 14, 0, 5, col(), 0.35); arc(46, 14, 0, 3, col(1), 0.9); arc(46, 14, 0, 1, GOLD, 1);
  for (let i = 0; i < 12; i++) { const q = turn + (i % 2) * Math.PI - (i >> 1) * 0.16, s = Math.sin(q); if (s < 0 !== a0 > 0) continue; g.globalAlpha = a * (1 - i / 14); const r = 4 - (i >> 2); px(x + Math.cos(q) * 46 - r / 2, y + s * 14 - r / 2, r, r, i < 2 ? STAR : LAMP); }
  g.globalAlpha = a;
}
/** Behind everyone. */
export function drawGunBack(cam: number): void { if (dancing()) rings(cam, Math.PI); }

/** 加特林's fire at (`x`, `y`) and the brass off its breech `back` px behind, `z` px up: some twenty in the air, each its own arc down to the floor. */
function stream(x: number, y: number, f: number, back: number, z: number): void {
  const t = game.atime, w = Math.floor(t * 45) % 3;
  out(x, f, 0, y - 4, 9 + w * 2, 7, FIRE); out(x, f, 2, y - 3, 13 + w * 3, 5, FIRE); out(x, f, 0, y - 2, 11 + w * 2, 3, GOLD); out(x, f, 0, y - 1, 6 + w, 1, STAR);
  out(x, f, 4 + w, y - 6, 5, 2, LAMP); out(x, f, 5 - w, y + 3, 5, 2, LAMP);
  for (let i = 0; i < 20; i++) {
    const at = t / 0.5 + i / 20, u = (at % 1) * 0.5, k = Math.floor(at) + i * 7, d = back + (46 + (k * 13) % 34) * u, up = z + (34 + (k * 17) % 30) * u - 230 * u * u; if (up < -2) continue;
    const X = Math.round(x - f * d), Y = Math.round(y + z - up), flat = (Math.floor(t * 16) + i) % 2; px(X - 1, Y - 1, flat ? 4 : 2, flat ? 2 : 4, BRASS); px(X - 1, Y - 1, flat ? 2 : 1, flat ? 1 : 2, GOLD); px(X + (flat ? 2 : 0), Y + (flat ? 0 : 2), 1, 1, DARK);
  }
}

/** A 致命一枪 aimed full in the air last frame, by the bullet; and what they left: fire standing up where it struck, or the needle gone on out behind. */
let flying: { p: WaveProj; x: number; hit: number }[] = [];
const left: { x: number; y: number; z: number; f: number; k: string; at: number }[] = [];
function snipes(cam: number): void {
  const now = W.projs.filter((p): p is WaveProj => p.k === 'wave' && p.look === 'snipe' && !!p.full), t = game.atime;
  for (const q of flying) {
    if (q.p.hit.size <= q.hit) continue;
    for (const k of q.p.ammo ?? []) if (k === 'fire' || k === 'pierce') left.push({ x: q.p.x, y: q.p.y, z: q.p.z, f: q.p.face, k, at: t });
  }
  flying = now.map((p) => ({ p, x: p.x, hit: p.hit.size }));
  for (let i = left.length - 1; i >= 0; i--) {
    const q = left[i], u = (t - q.at) / (q.k === 'fire' ? 0.5 : 0.3); if (u >= 1 || u < 0) { left.splice(i, 1); continue; }
    const x = Math.round(q.x - cam), y = Math.round(q.y), a = g.globalAlpha;
    if (q.k === 'fire') for (let j = -3; j <= 3; j++) { // a tall sheaf of fire
      const h = Math.round((58 - Math.abs(j) * 13) * Math.min(1, u * 6) * (1 - u * u) + Math.sin(t * 34 + j * 2) * 4), X = x + j * 5 + Math.round(Math.sin(t * 19 + j) * 2); if (h < 3) continue;
      px(X - 3, y - h * 0.7, 6, h * 0.7, FIRE); px(X - 1, y - h, 3, h * 0.4, FIRE); if (Math.abs(j) < 3) px(X - 1, y - h * 0.55, 3, h * 0.55, LAMP); if (Math.abs(j) < 2) px(X, y - h * 0.3, 2, h * 0.3, STAR);
    } else { g.globalAlpha = a * (1 - u); const L = Math.round(150 * Math.min(1, u * 5)); out(x, q.f, 0, y - q.z - 2, L, 5, GOLD); out(x, q.f, 0, y - q.z - 1, L, 3, STAR); for (let j = 1; j < 4; j++) out(x, q.f, j * 22, y - q.z - 7 + j, 2, 15 - j * 2, STAR); }
    g.globalAlpha = a;
  }
}

/** Over the crowd. */
export function drawGunFire(cam: number): void {
  const h = W.hero; if (!h || !isGunner()) return; snipes(cam);
  const x = Math.round(h.x - cam), y = Math.round(h.y - h.z), f = h.face, t = game.atime;
  const arm = suitNow() && !armsHeld(h) ? armsNow().find((r) => r.k === 'gatling') : undefined;
  if (arm && arm.t >= (arm.d.hold?.from ?? 0)) stream(x + f * ARM_MOUTH.gatling[0], y - ARM_MOUTH.gatling[1], f, 28, ARM_MOUTH.gatling[1]);
  if (h.state !== 'move' && h.state !== 'idle') return;
  if (h.state === 'move' && h.mkey === 'gatling' && h.mt >= (h.move?.hold?.from ?? 0)) stream(x + f * SPIN.x, y - SPIN.z, f, 28, SPIN.z);
  if (dancing()) rings(cam, 0);
  const M = h.move?.multi;
  if (h.state === 'move' && h.mkey === 'twinRun' && M && h.mt >= M.from && h.mt <= M.to) for (const s of [1, -1]) for (let i = 0; i < 6; i++) { // as far as it strikes
    const u = (t * 4.2 + i / 6) % 1, d = 26 + (M.box[1] - 44) * u, v = y - 25 + (i % 3) * 3 - 3; out(x, s * f, d, v, 16, 2, col(i)); out(x, s * f, d + 11, v, 6, 2, STAR);
  }
  // 炮匠 (BACKLOG 221): the last shell's smoke still curling out of the cannon, back on the rack or on the shoulder again
  const again = againShare('bigShot'), up = h.state === 'move' && h.mkey === 'bigShot';
  if (!suitNow() && (up ? h.mt < (h.move?.shots?.[0].t ?? 0) && h.move?.name !== undefined && lit : again > 0)) for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1, a = g.globalAlpha; g.globalAlpha = a * 0.75 * (1 - u); ell(x + f * (up ? 30 : -14) + Math.sin(t * 3 + i * 2) * 3 * u - f * u * 5, y - (up ? 34 : 47) - u * 26, 2 + u * 5, 2 + u * 4, i % 2 ? '#8a8a9c' : SMOKE); g.globalAlpha = a; }
  lit = up ? lit : again > 0;
}
/** 炮匠's second shell was there to fire as the last move began. */
let lit = false;

/** While a hit whitens a boss that can be interrupted (a 枪手's quick guns whiten it half the time, playtest 216), its weak spot over the white. */
export function drawWeakThrough(e: Actor, sx: number, sy: number): void {
  if (e.kind !== 'boss' || e.dead || e.flash <= 0.06 || !isGunner() || !breakable(e)) return;
  const [wx, wy] = bossOf(e).weak, x = sx + e.face * wx, y = sy - wy; ell(x, y, 6, 6, '#10142a'); ell(x, y, 4.5, 4.5, GOLD); px(x - 1, y - 5, 2, 10, STAR); px(x - 5, y - 1, 10, 2, STAR); px(x - 2, y - 2, 4, 4, '#ffffff');
}
