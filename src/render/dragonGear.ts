// What a 龙骑士's own gear looks like at work (BACKLOG 340, docs/ART.md 套装和史诗的特效·骑士的; the rules: logic/dragonGear.ts): 红鳞 5 件, the lump of fire her head has in its teeth from a 完美举盾 on, which goes with her there and back; 缰绳, longer
// lines of wind behind him and the bell at his wrist, lit while the next 龙技 is free, ringing as it goes; 龙牙, a tooth turning over and over with a tail of fire; 火种, the fire on somebody swelling to a ball and flying apart. Ember, lamp and 龙红; the
// flames on whom she has set alight stand higher with 红鳞 3 件 (render/ailments.ts). No random number is asked for.
import { bellLit, bellRang, carries, POP_SEEN, popsNow, reinK, rushReady, teethNow } from '../logic/dragonGear';
import { under } from '../logic/burrow';
import { petNow } from '../logic/pet';
import { heroShape } from '../logic/shapes';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { flush, rect } from './batch';
import { ell, g } from './gfx';

const INK = '#14101c', RED = '#c8322a', FIRE = '#ff8a2a', LAMP = '#ffc266', CORE = '#fff6d8', BONE = '#fbf5e6', BONE_DK = '#a2967e', GOLD = '#d8ab4a', GOLD_DK = '#7a5a2a', WIND = '#efe3c8';

/** A lump of fire at (`x`, `y`) on the screen, `r` px; its tongues blown to `way` (0: upward). */
function lump(x: number, y: number, r: number, way: number): void {
  const T = Math.floor(game.atime * 18); for (const [c, k] of [[RED, 1], [FIRE, 0.74], [LAMP, 0.46]] as const) for (let i = 0; i < 5; i++) { // tongues first, each a little column
    const u = (i - 2) / 2, n = Math.round((r * (1.5 - Math.abs(u) * 0.7) + ((i * 5 + T * 3) % 4)) * k), w = Math.max(1, Math.round(r * 0.45 * k)); if (way) rect(c, way > 0 ? x : x - n, Math.round(y + u * r * 0.8 * k), n, w); else rect(c, Math.round(x + u * r * 0.8 * k - w / 2), y - n, w, n); }
  for (const [c, k] of [[RED, 1], [FIRE, 0.75], [LAMP, 0.48], [CORE, 0.24]] as const) { const q = Math.max(1, Math.round(r * k)); rect(c, x - q, y - Math.round(q * 0.7), q * 2, Math.round(q * 1.4)); rect(c, x - Math.round(q * 0.7), y - q, Math.round(q * 1.4), q * 2); }
}
/** Where her teeth are as she is now, off his feet, px. */
const TEETH = { ward: [19, -22], drill: [15, -20], wing: [-3, -47], mount: [45, -42] } as const;

/** Behind everybody, on the floor: the light of a fire that goes off, the wind of 缰绳. */
export function drawDragonFloor(cam: number): void {
  const now = game.atime, a0 = g.globalAlpha, h = W.hero;
  for (const q of popsNow()) { const u = (now - q.at) / POP_SEEN; if (u >= 1) continue; const e = 1 - (1 - Math.min(1, u * 2.2)) ** 2; g.globalAlpha = a0 * 0.28 * (1 - u); ell(Math.round(q.x - cam), Math.round(q.y), q.r * e, q.ry * e, LAMP); } // (lamp light, never red: a red field is an enemy's warning)
  const id = heroShape(), v = h ? Math.abs(h.vx) : 0; if (h && reinK() > 1 && (id === 'wing' || id === 'mount') && v > 90 && ['run', 'walk', 'jump'].includes(h.state)) {
    const f = Math.sign(h.vx), on = id === 'mount', T = (now * 5) % 1, long = Math.round(on ? 46 : 34); // two lines, slipping back, broken where they end
    [on ? 46 : 34, on ? 24 : 15].forEach((z, i) => { const s = (T + i * 0.5) % 1, back = (on ? 40 : 16) + 14 * s, x = h.x - cam - f * back, y = Math.round(h.y - h.z - z); g.globalAlpha = a0 * 0.75 * (1 - s * 0.7); rect(WIND, Math.round(f > 0 ? x - long : x), y, long, 1); rect(WIND, Math.round(f > 0 ? x - long - 9 : x + long + 4), y, 5, 1); flush(g); });
  }
  g.globalAlpha = a0;
}

function tooth(x: number, y: number, a: number): void {
  const c = Math.round(a / (Math.PI / 4)) & 7, dx = [1, 1, 0, -1, -1, -1, 0, 1][c], dy = [0, 1, 1, 1, 0, -1, -1, -1][c]; // an eighth of a round at a time: broad at the root, a point
  const at = (i: number, w: number, col: string): void => rect(col, Math.round(x + dx * i - w / 2), Math.round(y + dy * i - w / 2), w, w); for (let i = -6; i <= 7; i++) at(i, Math.max(3, 8 - Math.round((i + 6) * 0.42)), INK); for (let i = -5; i <= 6; i++) at(i, Math.max(1, 6 - Math.round((i + 6) * 0.42)), i < -3 ? FIRE : i > 4 ? '#ffffff' : BONE); at(-2, 2, BONE_DK); at(1, 2, BONE_DK);
}
/** Over everybody. */
export function drawDragonGear(cam: number): void {
  const now = game.atime, a0 = g.globalAlpha, h = W.hero;
  for (const q of teethNow()) {
    const s = Math.hypot(q.vx, q.vy) || 1, x = q.x - cam, y = q.y - q.z, t = now - q.at, far = Math.min(54, t * s); for (let d = Math.floor(far / 6); d > 0; d--) { const k = 1 - d / 10, w = Math.max(2, Math.round(9 * k)), u = x - (q.vx / s) * d * 6, v = y - (q.vy / s) * d * 6 + Math.round(Math.sin(d * 1.7 - now * 40) * 2); rect(RED, Math.round(u - w / 2) - 1, Math.round(v - w / 2), w + 2, w); rect(d > 4 ? FIRE : LAMP, Math.round(u - w / 2) + 1, Math.round(v - w / 4), Math.max(1, w - 2), Math.max(1, w >> 1)); } tooth(x, y, t * 26 * (q.vx < 0 ? -1 : 1)); flush(g);
  }
  for (const q of popsNow()) {
    const t = now - q.at, u = t / POP_SEEN; if (u >= 1) continue; const x = Math.round(q.x - cam), y = Math.round(q.y) - 26, grow = clamp(t / 0.09, 0, 1); if (u < 0.45) { g.globalAlpha = a0 * 0.6; lump(x, y, Math.round(5 + 7 * grow * (q.r / 50)), 0); flush(g); } // (whoever is in it is to be seen, and what he is about)
    g.globalAlpha = a0 * clamp((1 - u) * 1.8, 0, 1); if (t > 0.07) for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2, e = 1 - (1 - u) ** 2, d = q.r * e * (0.75 + 0.25 * ((i * 7) % 4) / 3), w = Math.max(2, Math.round(5 * (1 - u))); rect(RED, Math.round(x + Math.cos(a) * d - w / 2) - 1, Math.round(y + Math.sin(a) * d * 0.7 - w / 2) - 1, w + 2, w + 2); rect(i % 2 ? FIRE : LAMP, Math.round(x + Math.cos(a) * d - w / 2), Math.round(y + Math.sin(a) * d * 0.7 - w / 2), w, w); } flush(g);
  }
  if (!h || h.dead || under(h) !== null /* (nobody is to be seen: 钻地) */) { g.globalAlpha = a0; return; } g.globalAlpha = a0;
  const id = heroShape(), left = rushReady(), C = carries(h), p = petNow(), X = h.x - cam, Y = h.y - h.z;
  if (C.way) lump(Math.round(X + h.face * (id === 'mount' ? 66 : C.way < 0 ? 28 : 46)), Math.round(Y - (id === 'mount' ? 34 : 23)), 7, -h.face * C.way); // it goes before him
  else if (p && p.act === 'leap' && C.her) lump(Math.round(p.x - cam + p.face * 9), Math.round(p.y - p.z), 6, -p.face);
  else if (left > 0 && (left > 2 || Math.floor(now * 8) % 2)) { if (p) lump(Math.round(p.x - cam + p.face * 13), Math.round(p.y - p.z - 4), 4, 0); else if (id && id !== 'free') lump(Math.round(X + h.face * TEETH[id][0]), Math.round(Y + TEETH[id][1]), 5, 0); } flush(g); // in her teeth, going out towards the end
  const lit = bellLit(), rang = bellRang(); if (lit > 0 || rang < 0.35) { // the bell at his wrist
    const on = id === 'mount', s = rang < 0.35 ? Math.round(Math.sin(rang * 50) * 2) : 0, x = Math.round(X + h.face * (on ? 12 : 9)) + s, y = Math.round(Y - (on ? 36 : 17)); for (const [u, v, w, n] of [[-1, -6, 3, 2], [-2, -4, 5, 2], [-3, -2, 7, 3], [-5, 1, 11, 3], [-2, 4, 5, 3]] as const) rect(INK, x + u - 1, y + v - 1, w + 1, n + 1); rect(GOLD_DK, x - 1, y - 6, 2, 1); rect(GOLD, x - 2, y - 4, 4, 2); rect(GOLD, x - 3, y - 2, 6, 3); rect(LAMP, x - 5, y + 1, 9, 1); rect(GOLD_DK, x - 5, y + 2, 9, 1); rect(CORE, x - 2, y - 3, 1, 4); rect(CORE, x - 1 - s, y + 4, 2, 2); // a crown, a waist, a wide lip, the clapper under it
    if (rang < 0.35) { const d = 7 + Math.round(rang * 40); g.globalAlpha = a0 * (1 - rang / 0.35); for (const [u, v] of [[-1, 0], [1, 0], [-0.7, -0.7], [0.7, -0.7], [0, -1]] as const) rect(CORE, Math.round(x + u * d) - 1, Math.round(y + v * d) - 1, u && v ? 2 : v ? 2 : 4, u && !v ? 2 : 3); } else { const b = Math.floor(now * 6) % 3; rect(CORE, x + [5, -7, 1][b], y + [-5, -3, -8][b], 2, 2); }
    flush(g);
  }
  g.globalAlpha = a0;
}
