// 剑域 and 万剑齐发 (BACKLOG 116, docs/ART.md 特效·剑域, 万剑齐发): a ring of small white-gold swords (`ring` of them, the
// weapon in hand's shape) circling the hero; each flying sword leaves the ring and darts at the one struck, breaking into
// motes of light where it lands (logic/swordField.ts's sparks); a bundle (万剑齐发, more than `bundle` in a frame) is several
// swords flying as one. 万剑齐发: the ring draws up into the sky and a row of white-gold sword shadows lights along the
// top of the screen while the swords come down on the enemies one after another. The swords are the hero's: white-gold
// edges on steel (docs/ART.md 颜色), never the pure white of the 无敌 outline.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { VW } from '../logic/consts';
import { skillSpec } from '../logic/branch';
import { awakeNow } from '../logic/awake';
import { heroWeapon } from '../logic/saint';
import { fieldLook, fieldNow, SWORD_COL } from '../logic/swordField';
import type { WeaponId } from '../logic/data';
import { g } from './gfx';
import { lightBlade, saintSword } from './saint';

/** One small sword of weapon `w` with its tip toward angle `a` (screen radians), hilt at (`x`, `y`), × `k` the size. */
function sword(x: number, y: number, a: number, w: WeaponId, k: number, alpha: number): void {
  g.save(); g.globalAlpha = alpha; g.translate(Math.round(x), Math.round(y)); g.rotate(a); g.scale(k, k);
  saintSword(w, game.atime); if (w === 'light') lightBlade(game.atime); g.restore();
}

/** Seconds since 万剑齐发 began (Infinity when it never did). */
const sinceVolley = (): number => game.atime - fieldLook().volley.at;

/** The ring around the hero: `ring` swords circling, tips up and out; drawn up into the sky in the first 0.3 s of 万剑齐发. */
function ring(cam: number): void {
  const h = W.hero, f = fieldNow(), a = awakeNow(); if (!h || h.dead || !f || !a) return;
  const n = f.ring, t = game.atime, w = heroWeapon() ?? 'great', up = clamp(sinceVolley() / 0.3, 0, 1), sv = sinceVolley();
  // after the volley's swords are out the ring comes back down
  const rise = sv < 1.8 ? up : 0, sx = h.x - cam, sy = h.y - h.z - 22 - rise * 140, fade = 1 - rise * 0.8;
  const open = clamp((a.time - a.left) / 0.4, 0, 1); // it rises out of the hero over the open
  for (let i = 0; i < n; i++) {
    const ang = t * 1.6 + (i / n) * Math.PI * 2, x = sx + Math.cos(ang) * 25 * open, y = sy + Math.sin(ang) * 8 * open - 4 * (1 - open);
    sword(x, y + 6, -Math.PI / 2 + Math.cos(ang) * 0.35, w, 0.5, (Math.sin(ang) < 0 ? 0.6 : 1) * fade * open);
  }
  g.globalAlpha = 0.22 * fade * open; g.strokeStyle = SWORD_COL; g.lineWidth = 1;
  g.beginPath(); g.ellipse(sx, sy + 6, 27, 9, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
}

/** The row of white-gold sword shadows along the top of the screen while 万剑齐发 sends its swords. */
function skyRow(): void {
  const L = fieldLook(), sv = sinceVolley(), sk = skillSpec(awakeNow()?.key ?? 'swordField')?.unleash?.volley;
  const time = sk?.time ?? 1.5; if (!(sv < time + 0.3)) return;
  const a = clamp(sv / 0.25, 0, 1) * clamp((time + 0.3 - sv) / 0.3, 0, 1), w = heroWeapon() ?? 'great', n = 14;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (VW / n) + Math.sin(game.atime * 3 + i) * 3, lit = L.volley.on && (i + Math.floor(sv * 20)) % 3 === 0;
    const y = 46 + (i % 2) * 8; // below the HUD bars
    g.globalAlpha = a * (lit ? 0.5 : 0.25); g.strokeStyle = SWORD_COL; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24); g.stroke();
    sword(x, y, Math.PI / 2, w, 0.7, a * (lit ? 1 : 0.6));
  }
  g.globalAlpha = 1; // (no band of light behind them: over a dark sky it read as a pane across the picture, BACKLOG 227)
}

/** 剑匣's swords (their flight has its own table `f`) that struck: each stays sunk in for two more frames (BACKLOG 183). Seen here frame by frame: the hit itself is over. */
const HOLD = 2 / 60;
/** Those still flying (`at` -1) or sunk in since `at`; a new run turns the clock back, and they are gone. */
export const sunk = new Map<object, { at: number; x: number; y: number; a: number; w: WeaponId }>();
function held(cam: number): void {
  const now = new Set<object>(fieldLook().flying);
  for (const [q, s] of sunk) {
    if (now.has(q)) continue;
    if (s.at < 0) s.at = game.atime; const age = game.atime - s.at; if (age > HOLD + 1e-6 || age < 0) { sunk.delete(q); continue; }
    const c = Math.cos(s.a), n = Math.sin(s.a), x = s.x - cam, y = s.y; g.globalAlpha = 0.5; g.strokeStyle = SWORD_COL; g.lineWidth = 4; g.beginPath(); g.moveTo(x - c * 24, y - n * 24); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1;
    sword(x - c * 14, y - n * 14, s.a, s.w, 0.8, 1);
  }
  for (const q of fieldLook().flying) if (q.f) sunk.set(q, { at: -1, x: q.m.x, y: q.m.y - (q.m.z + q.m.h * 0.6), a: Math.atan2(0.5, q.m.x >= q.fx ? 1 : -1), w: q.w });
}

/** Swords in flight from the ring (or the sky) to their target; a bundle as three swords side by side with a glow. */
function flying(cam: number): void {
  held(cam);
  for (const q of fieldLook().flying) {
    const p = clamp(1 - q.left / q.time, 0, 1), tx = q.m.x, ty = q.m.y - (q.m.z + q.m.h * 0.6);
    // a sword from the ring rises in an arc before it darts down (each one its own way, so many hits read as many swords); 万剑齐发's fall straight
    const fx = q.fx, fy = q.fy - q.fz, lift = q.volley ? 0 : 26 + ((q.cast * 7 + Math.round(q.fx)) % 3) * 8;
    const at = (u: number): [number, number] => [fx + (tx - fx) * u, fy + (ty - fy) * u - lift * 4 * u * (1 - u)];
    const [x0, y0] = at(p), [x1, y1] = at(Math.min(1, p + 0.08)), x = x0 - cam, y = y0, ang = Math.atan2(y1 - y0, x1 - x0 || 1e-6);
    // a short bright white-gold trail behind it (a 完美格挡's swords: twice as long, SPEC M5 1a)
    const [bx, by] = at(Math.max(0, p - (q.long ? 0.5 : 0.25)));
    g.globalAlpha = 0.6; g.strokeStyle = SWORD_COL; g.lineWidth = q.n > 1 ? 3 : 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx - cam, by); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1;
    const k = q.volley ? 0.7 : 0.55, back = 18 * k; // the hilt behind, the tip ahead
    const one = (ox: number): void => {
      const hx = x - Math.cos(ang) * back - Math.sin(ang) * ox, hy = y - Math.sin(ang) * back + Math.cos(ang) * ox;
      // the white-gold edge glow along the blade (docs/ART.md: the hero's white-gold)
      g.globalAlpha = 0.45; g.strokeStyle = SWORD_COL; g.lineWidth = 3; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + Math.cos(ang) * back * 2, hy + Math.sin(ang) * back * 2); g.stroke(); g.globalAlpha = 1;
      sword(hx, hy, ang, q.w, k, 1);
    };
    if (q.n > 1) for (const o of [-5, 0, 5]) one(o); else one(0);
  }
}

/** Where a sword struck: a short white-gold cross that fades (the motes are sparks). */
function stabs(cam: number): void {
  for (const s of fieldLook().stabs) {
    const k = (game.atime - s.at) / 0.35, x = s.x - cam, y = s.y - s.z, r = (s.n > 1 ? 9 : 6) * (0.6 + k);
    g.globalAlpha = (1 - k) * 0.85; g.strokeStyle = SWORD_COL; g.lineWidth = s.n > 1 ? 2 : 1;
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r * 0.6); g.lineTo(x, y + r * 0.6); g.stroke();
  }
  g.globalAlpha = 1;
}

/** 剑域's ring, the swords in flight, where they struck, 万剑齐发's row in the sky (render/scene.ts, over the actors). */
export function drawSwordField(cam: number): void {
  ring(cam); skyRow(); flying(cam); stabs(cam);
}
