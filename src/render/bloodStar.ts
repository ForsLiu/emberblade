// 血星 and 血星坠 (BACKLOG 114, docs/ART.md 特效·血星, 血星坠): a blood-red star over the hero's head, from 6 px across up
// to about 24 as blood is stored, turning slowly and dripping; the 血光 a blood-red vertical beam onto the target, thicker
// the more HP was paid, splashing a ring of blood drops (logic/bloodStar.ts sends those). 血星坠: the star falls in front
// of the hero, blood-red shock rings close in and the dragged enemies trail blood lines into it, it bursts into a blood
// light and the rings of blood go out, one drawn for each; then it hangs over the head again, at its smallest. The
// blood-red steam off the hero is logic/bloodStar.ts's particles (like 暴走's).
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { starLook, starNow } from '../logic/bloodStar';
import { awakeNow, isAwake } from '../logic/awake';
import { skillSpec } from '../logic/branch';
import { starShares } from '../logic/bloodStar';
import { fill, TXT } from '../logic/text';
import { g } from './gfx';

/** How long a 完美格挡's blood line and the star's swell last (game s). */
const GUARD_T = 0.35;
/** At most this many share dots are drawn (docs/ART.md 血星 M5). */
const DOTS = 6;
const BLOOD = '#b3202a', LIGHT = '#e04a52', WINE = '#6e1a2a', NIGHT = '#140a10', PALE = '#f2c6c0', STAR = '#fff6d8';

/** A star of `n` points of radius `r` (inner `r × k`) at (`x`, `y`), turned by `a`. */
function starPath(x: number, y: number, r: number, k: number, a: number, n = 5): void {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r * k : r, t = a - Math.PI / 2 + (i * Math.PI) / n; g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
  g.closePath();
}
/** The blood star itself, `d` px across, at (`x`, `y`): a dark edge, the red body, a pale heart; two drops falling from it. */
function bloodStar(x: number, y: number, d: number): void {
  const a = game.atime * 0.9, r = d / 2;
  g.fillStyle = WINE; starPath(x, y, r + 1, 0.5, a); g.fill();
  g.fillStyle = BLOOD; starPath(x, y, r, 0.5, a); g.fill();
  g.fillStyle = LIGHT; starPath(x, y, r * 0.55, 0.5, a); g.fill();
  g.fillStyle = PALE; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  for (const ph of [0, 0.5]) {
    const k = (game.atime * 1.3 + ph) % 1; g.globalAlpha = 1 - k;
    g.fillStyle = BLOOD; g.fillRect(Math.round(x + (ph ? 2 : -2)), Math.round(y + r * 0.6 + k * 14), 1, 2);
  }
  g.globalAlpha = 1;
}

/**
 * SPEC M5 1b (docs/ART.md 血星 M5): a row of 2×2 blood-red dots under the star, 1 px apart, one for each share stored
 * (血星坠's extra rings); past 6 only 6 are drawn and "×{份数}" is written to the right; gone once 血星坠 has fallen.
 */
function shareDots(x: number, y: number, store: number): void {
  const P = skillSpec(awakeNow()?.key ?? '')?.unleash?.fall; if (!P) return;
  const n = starShares(store, P); if (n <= 0) return;
  const shown = Math.min(n, DOTS), w = shown * 3 - 1, x0 = Math.round(x - w / 2), yy = Math.round(y);
  const label = n > DOTS ? fill(TXT.tip.starShares, { 份数: n }) : '';
  // each dot ringed in night ink, so it reads over the hero's hair and the fence without hiding the head (playtest 123)
  g.fillStyle = NIGHT; for (let i = 0; i < shown; i++) g.fillRect(x0 + i * 3 - 1, yy - 1, 4, 4);
  g.fillStyle = LIGHT; for (let i = 0; i < shown; i++) g.fillRect(x0 + i * 3, yy, 2, 2);
  if (label) {
    g.font = 'bold 10px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 2; g.strokeStyle = NIGHT;
    g.strokeText(label, x0 + w + 3, yy + 1); g.fillText(label, x0 + w + 3, yy + 1);
  }
}

/** Over the hero's head, or on its way to where 血星坠 falls; the drag, the burst and the rings; the 血光. */
export function drawBloodStar(cam: number): void {
  const h = W.hero, L = starLook();
  if (h && starNow() && !h.dead) {
    const d = 6 + 18 * clamp(L.store, 0, 1), hx = h.x - cam, hy = h.y - h.z - h.h - 12 + Math.sin(game.atime * 2) * 1.5;
    const f = L.fall;
    if (f && !f.blasted) {
      // it drops from the head to the spot in 0.15 s, grown, and the shock rings close in on it while the enemies are dragged
      const k = clamp(f.t / 0.15, 0, 1), sx = f.x - cam, sy = f.y - 30, x = hx + (sx - hx) * k, y = hy + (sy - hy) * k;
      const P = skillSpec(awakeNow()?.key ?? '')?.unleash?.fall;
      if (P && f.t < P.pull.time) {
        g.strokeStyle = BLOOD; g.lineWidth = 2;
        for (const off of [0, 0.5]) {
          const q = ((f.t / P.pull.time) * 2 + off) % 1, rad = P.pull.range * (1 - q) + 8 * q;
          g.globalAlpha = 0.75 * (1 - q); g.beginPath(); g.ellipse(sx, f.y, rad, rad * 0.3, 0, 0, Math.PI * 2); g.stroke();
        }
        g.globalAlpha = 0.85; g.lineWidth = 1; g.strokeStyle = LIGHT;
        for (const m of f.pulled) { const mx = m.x - cam, my = m.y - m.z - m.h * 0.55; g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo((mx + x) / 2, (my + y) / 2 + 6, x, y); g.stroke(); }
        g.globalAlpha = 1;
      }
      bloodStar(x, y, Math.max(d, 18) + 6 * k);
    } else {
      // 完美格挡 (SPEC M5 1a, docs/ART.md 格挡): a blood line from the enemy that struck into the star, which swells
      const gk = (game.atime - L.guard.at) / GUARD_T, m = L.guard.m;
      if (gk >= 0 && gk < 1 && m && !m.dead) {
        const mx = m.x - cam, my = m.y - m.z - m.h * 0.55;
        g.globalAlpha = 0.9 * (1 - gk); g.strokeStyle = BLOOD; g.lineWidth = 3; g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo((mx + hx) / 2, (my + hy) / 2 - 10, hx, hy); g.stroke();
        g.strokeStyle = LIGHT; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
      }
      bloodStar(hx, hy, d + (gk >= 0 && gk < 1 ? 8 * Math.sin(Math.PI * gk) : 0));
      shareDots(hx, hy + d / 2 + 2, L.store);
    }
  }
  // the burst: a blood-red light on the spot, swelling and fading
  const b = L.blast, ba = game.atime - b.at;
  if (ba >= 0 && ba < 0.35) {
    const k = ba / 0.35, x = b.x - cam, r = b.r * (0.6 + 0.6 * k);
    g.globalAlpha = 0.55 * (1 - k); g.fillStyle = BLOOD; g.beginPath(); g.ellipse(x, b.y - 10, r, r * 0.55, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.8 * (1 - k); g.fillStyle = LIGHT; g.beginPath(); g.ellipse(x, b.y - 10, r * 0.45, r * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
  // the rings of blood going out along the floor
  for (const w of L.waves) {
    const k = clamp((game.atime - w.at) / 0.4, 0, 1), x = w.x - cam, r = w.r * (0.8 + 0.2 * k);
    g.globalAlpha = 0.9 * (1 - k); g.strokeStyle = WINE; g.lineWidth = 5; g.beginPath(); g.ellipse(x, w.y, r, r * 0.3, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = BLOOD; g.lineWidth = 3; g.stroke(); g.strokeStyle = LIGHT; g.lineWidth = 1; g.stroke();
    g.globalAlpha = 1;
  }
  // 血光: a vertical blood-red beam from the sky onto the target, wider the more was paid
  for (const l of L.lights) {
    const k = clamp((game.atime - l.at) / 0.3, 0, 1); if (k >= 1) continue;
    const x = l.x - cam, y = l.y, w = 2 + l.share * 40;
    g.globalAlpha = 0.8 * (1 - k); g.fillStyle = BLOOD; g.fillRect(Math.round(x - w / 2), 0, Math.round(w), Math.round(y));
    g.globalAlpha = 1 - k; g.fillStyle = LIGHT; g.fillRect(Math.round(x - Math.max(1, w / 4)), 0, Math.max(1, Math.round(w / 2)), Math.round(y));
    g.globalAlpha = 0.6 * (1 - k); g.fillStyle = BLOOD; g.beginPath(); g.ellipse(x, y, 6 + w, (6 + w) * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
}

/**
 * Opening a 觉醒技 outside the 镜湖's scene (docs/ART.md 特效·觉醒: 四角星一闪 behind the hero, 0.6 s; the white outline of
 * the invincible open is statusOf's): a big star white-gold four-pointed star swells and fades behind the hero.
 */
export function drawAwakeFlash(cam: number): void {
  const h = W.hero, k0 = h?.mkey; if (!h || !k0 || !isAwake(k0) || game.lake?.phase === 'show') return;
  const s = skillSpec(k0); if (!s || h.move?.name !== s.name || h.mt > 0.6) return;
  const k = clamp(h.mt / 0.6, 0, 1), x = Math.round(h.x - cam), y = Math.round(h.y - h.z - h.h * 0.6), r = 18 + 40 * k, a = (1 - k * k) * (k0 === 'twinChamber' || k0 === 'cycle' || k0 === 'corridor' || k0 === 'resonate' || k0 === 'twinShade' || k0 === 'nest' || k0 === 'hunt' || k0 === 'altar' || k0 === 'sentence' || k0 === 'oneBody' ? 0.35 : 1); // 双弹舱's guns turning, 元素轮转's three colours are what to see (playtest 220, 262)
  g.globalCompositeOperation = 'lighter'; g.fillStyle = STAR;
  g.globalAlpha = 0.25 * a; g.beginPath(); g.ellipse(x, y, r * 0.45, r * 0.45, 0, 0, Math.PI * 2); g.fill(); // the glow round its heart
  g.globalAlpha = 0.9 * a; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.22, y - r * 0.22); g.lineTo(x + r, y); g.lineTo(x + r * 0.22, y + r * 0.22);
  g.lineTo(x, y + r); g.lineTo(x - r * 0.22, y + r * 0.22); g.lineTo(x - r, y); g.lineTo(x - r * 0.22, y - r * 0.22); g.closePath(); g.fill();
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
