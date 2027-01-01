// 血刃's screen and floor looks (BACKLOG 46, docs/ART.md 剑士分支的技能特效): the blood-red vignette of 血怒 and the bone
// crack 裂骨斩 leaves on the ground.
import { rageTier } from '../logic/blood';
import { drainBuff, grabNow } from '../logic/drain';
import { frenzyBuff, roarNow } from '../logic/frenzy';
import { linkedAll, linkMotes, linkSnap, MOTE_T } from '../logic/bloodLink';
import { skillSpec } from '../logic/branch';
import { game } from '../logic/state';
import { VH } from '../logic/consts';
import { W } from '../logic/state';
import { clamp } from '../logic/util';
import { drawSplit } from './held';
import type { CrackFx, Hero } from '../logic/types';
import { g } from './gfx';
import { cx, S } from './screen';
import { heroPose } from './heroPose';
import { emptyHand } from './swordArm';
import { swordAt } from './swordCards';

const BLOOD = '#b3202a';

/** 血怒: a blood-red rim around the visible part of the buffer (`x0`, `w`), faint below half HP, thick below a quarter. */
export function drawRageVignette(x0: number, w: number): void {
  const tier = rageTier(W.hero); if (!tier) return;
  const a = tier > 1 ? 0.55 : 0.28, cx = x0 + w / 2, cy = VH / 2, r = Math.hypot(w, VH) / 2;
  const grd = g.createRadialGradient(cx, cy, r * (tier > 1 ? 0.45 : 0.6), cx, cy, r);
  grd.addColorStop(0, 'rgba(179,32,42,0)'); grd.addColorStop(1, `rgba(179,32,42,${a})`);
  g.fillStyle = grd; g.fillRect(x0, 0, w, VH);
}

/** A jagged blood-red crack across the floor, fading out; a `seam` (断头台, BACKLOG 94) is a straight cut across the floor's depth. */
export function drawCrack(p: CrackFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), x = Math.round(p.x - cam), y = Math.round(p.y);
  if (p.len) { drawSplit(p, cam); return; } // 重锤's (BACKLOG 318)
  if (p.seam) {
    g.globalAlpha = k; g.fillStyle = '#20141a'; g.fillRect(x - 2, y - 9, 4, 18); // the dark of the cut
    g.fillStyle = BLOOD; g.fillRect(x - 1, y - 10, 2, 20); g.fillRect(x - 2 * p.face, y - 3, 1, 6);
    g.globalAlpha = 1; return;
  }
  g.globalAlpha = k; g.strokeStyle = BLOOD; g.lineWidth = 2; g.beginPath();
  const pts: [number, number][] = [[-16, 1], [-9, -2], [-3, 2], [3, -1], [9, 3], [16, 0]];
  pts.forEach(([dx, dy], i) => (i ? g.lineTo(x + dx * p.face, y + dy) : g.moveTo(x + dx * p.face, y + dy))); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3 * p.face, y + 2); g.lineTo(x - 6 * p.face, y + 6); g.moveTo(x + 9 * p.face, y + 3); g.lineTo(x + 12 * p.face, y - 3); g.stroke();
  g.globalAlpha = 1;
}

/** 饮血突进: the hero stretches into a blood-red afterimage while lunging (the long band is render/swordMarks.ts); drawn before the hero and its status outline (not part of the body). */
export function drawBloodTrail(h: Hero, sx: number, sy: number): void {
  if (h.state !== 'move' || h.mkey !== 'bloodRush' || !h.move?.lunge || h.mt > h.move.lunge[1]) return;
  const a0 = g.globalAlpha;
  for (let i = 3; i >= 1; i--) {
    const x = Math.round(sx - h.face * i * 8); g.globalAlpha = a0 * 0.12 * (4 - i); g.fillStyle = BLOOD;
    g.fillRect(x - 3, sy - 37, 7, 8); g.fillRect(x - 5, sy - 28, 10, 15); g.fillRect(x - 4, sy - 13, 8, 12);
  }
  g.globalAlpha = a0;
}

/** 夺血's hand of light (BACKLOG 241), facing right: open as it goes out, closed on what it holds: a light, the blood, its shade, the dark round the fingers. */
const LIT = '#e04a52', CLAW: Record<string, string> = { a: LIT, b: BLOOD, c: '#6e1a2a', d: '#20141a' };
const OPEN = ['.....ab......', '......abb....', '..ab...abba..', '..abb...bbba.', '.abbbbb..cbb.', 'abbbbbbbbb.ca', 'abbbbbbbbbbba', 'cbbbbbbb.ccb.', '.cbbbbb.bbba.', '..ccbbb..cbba', '.....cbb..cc.', '......cca....'];
const GRIP = ['...dddddddd...', '..daaaaaaaad..', '.dabbbbbbbbbd.', '.dbbddddddbbd.', 'dabbdaaaaadd..', 'dabbbbbbbbbbd.', 'dbbbdddddddbbd', 'dbbbdaaaaadddd', 'dbbbbbbbbbbbd.', 'dcbbdddddddd..', '.dcbbd...daad.', '..dccbbbbbbbd.', '...dddddddddd.'];
function claw(rows: readonly string[], x: number, y: number, face: number, a: number): void {
  const a0 = g.globalAlpha; g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(face, 1); g.globalAlpha = a; rows.forEach((r, j) => [...r].forEach((c, i) => { if (CLAW[c]) { g.fillStyle = CLAW[c]; g.fillRect(i - 6, j - 6, 1, 1); } })); g.restore(); g.globalAlpha = a0;
}
/**
 * 夺血 (BACKLOG 88, docs/ART.md 夺血): a blood-red hand of light closing on the one held; while held, three thin threads run
 * from it to the hero's chest, flaring at each mouthful; while strength is up, a faint blood-red band round the sword arm.
 */
export function drawDrain(cam: number): void {
  const h = W.hero; if (!h) return;
  // the left arm reaches out with a blood-red hand of light, caught or not (docs/ART.md 夺血: 主角伸出左手)
  if (h.state === 'move' && h.mkey === 'drain') {
    // from the hand itself (BACKLOG 239) to the front edge of what it can grab, open as it goes out, closing on what it holds
    const G = skillSpec('drain')?.grab, t0 = G?.t ?? 0.12, p = heroPose(h), [ux, uy] = emptyHand(p, Math.round(p.lean * 0.5), Math.round(p.bob + p.crouch), null), hx = h.x - cam + h.face * ux, hy = h.y - h.z + uy;
    const out = clamp((h.mt - t0 * 0.5) / (t0 * 0.5), 0, 1), back = clamp((h.mt - t0 - 0.06) / 0.1, 0, 1), len = ((G?.box[1] ?? 36) - ux) * out * (1 - back);
    const bar = (x: number, y: number, w: number, t: number): void => { if (w > 0) g.fillRect(Math.round(hx + (h.face > 0 ? x : -x - w)), Math.round(hy + y), Math.round(w), t); };
    // an arm of light, thin at the wrist, and an open claw at its end (BACKLOG 241)
    if (len > 2 && !grabNow()) { for (let x = 0; x < len - 6; x += 2) { const t = 2 + Math.round(3 * x / len); g.globalAlpha = 0.45 + 0.35 * x / len; g.fillStyle = BLOOD; bar(x, -t / 2, 2, t); g.fillStyle = LIT; bar(x, -t / 2, 2, 1); } claw(OPEN, hx + h.face * (len - 7), hy, h.face, 0.9); }
    g.globalAlpha = 1;
  }
  const G = grabNow();
  // 饿狼 (BACKLOG 135, docs/ART.md): the hand splits into one for each enemy caught, their threads all running into the chest
  for (const { m } of G?.ms ?? []) {
    const mx = Math.round(m.x - cam), my = Math.round(m.y - m.z - (m.held ?? 0)), top = my - m.h * 0.6;
    const hx = Math.round(h.x - cam + h.face * 3), hy = Math.round(h.y - h.z - 24), flare = game.atime - G!.sipAt < 0.15;
    // the hand: a palm and four fingers wrapped round the enemy's middle
    // a bit bigger and brighter than one hand used to be, so three of them read apart (playtest 135)
    claw(GRIP, mx - h.face * 4, top + (flare ? -1 : 0), h.face, flare ? 1 : 0.85);
    // the threads, brighter at a mouthful
    g.globalAlpha = flare ? 0.95 : 0.5; g.strokeStyle = flare ? '#e04a52' : BLOOD; g.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      const wob = Math.sin(game.atime * 9 + i * 2) * 3;
      g.beginPath(); g.moveTo(mx, top + i * 3); g.quadraticCurveTo((mx + hx) / 2, (top + hy) / 2 + wob + i * 4, hx, hy + i); g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (drainBuff() && !h.dead) {
    const p = heroPose(h), at = p.cut && p.reach ? swordAt(p.cut, p.reach, 30, p.bob, p.off).hand : [7, -24], d = p.ball ? 0 : p.flip ? -h.face : h.face, sx = Math.round(h.x - cam + d * at[0]), sy = Math.round(h.y - h.z + at[1]); // round the fist, wherever it is
    g.globalAlpha = 0.35 + 0.15 * Math.sin(game.atime * 5); g.strokeStyle = BLOOD; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(sx, sy, 4, 2, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
}

/** The HUD icon for 夺血's strength (docs/ART.md 主角身上的增益): a 7×7 blood-red drop with a small up arrow, night-blue edge,
 * centred at (`x0`, `y0`); returns the whole seconds left to write after it, or null when the buff is off. */
export function drawBuffHud(x0: number, y0: number): number | null {
  const b = drainBuff(); if (!b) return null;
  const x = x0 * S, y = y0 * S, INK = '#141a33';
  cx.beginPath(); cx.moveTo(x, y - 3.5 * S); cx.quadraticCurveTo(x + 3 * S, y, x + 2.4 * S, y + 1.6 * S); cx.arc(x, y + 1.2 * S, 2.4 * S, 0.2, Math.PI - 0.2); cx.quadraticCurveTo(x - 3 * S, y, x, y - 3.5 * S);
  cx.fillStyle = BLOOD; cx.fill(); cx.lineWidth = Math.max(1, S * 0.6); cx.strokeStyle = INK; cx.stroke();
  // the arrow: a stem and a head, light on the drop
  cx.fillStyle = '#f2c6c0'; cx.fillRect(x - 0.4 * S, y - 0.6 * S, 0.8 * S, 2.6 * S);
  cx.beginPath(); cx.moveTo(x - 1.4 * S, y); cx.lineTo(x, y - 1.6 * S); cx.lineTo(x + 1.4 * S, y); cx.fill();
  return Math.ceil(b.left);
}

/** 暴走's roar (BACKLOG 90, docs/ART.md 暴走): two blood-red rings on the floor closing in on the hero over 0.35 s. */
export function drawRoar(cam: number): void {
  const r = roarNow(), L = 0.35; if (r.age < 0 || r.age > L) return;
  const k = r.age / L, x = Math.round(r.x - cam), y = Math.round(r.y);
  g.strokeStyle = BLOOD; g.lineWidth = 2;
  for (const off of [0, 0.25]) {
    const q = Math.min(1, k + off), rad = r.r * (1 - q) + 14 * q;
    g.globalAlpha = 0.7 * (1 - q); g.beginPath(); g.ellipse(x, y, rad, rad * 0.3, 0, 0, Math.PI * 2); g.stroke();
  }
  g.globalAlpha = 1;
}

/** The HUD icon for 暴走 (docs/ART.md 主角身上的增益): a 7×7 open blood-red wolf's maw, night-blue edge, centred at (`x0`, `y0`);
 * returns the whole seconds left, or null when it is off. */
export function drawFrenzyHud(x0: number, y0: number): number | null {
  const b = frenzyBuff(); if (!b) return null;
  const x = x0 * S, y = y0 * S, INK = '#141a33', u = S;
  // the head and jaws in profile, open to the right: a full upper jaw with the skull behind it, a lower jaw hanging open
  cx.beginPath(); cx.moveTo(x - 3.5 * u, y - 1.5 * u); cx.lineTo(x - 1.5 * u, y - 3.5 * u); cx.lineTo(x + 3.5 * u, y - 2.2 * u); cx.lineTo(x + 3.2 * u, y - 0.9 * u); cx.lineTo(x - 0.5 * u, y - 0.2 * u);
  cx.lineTo(x + 3 * u, y + 2.2 * u); cx.lineTo(x + 2.2 * u, y + 3.5 * u); cx.lineTo(x - 2.5 * u, y + 2.4 * u); cx.lineTo(x - 3.5 * u, y + 0.6 * u); cx.closePath();
  cx.fillStyle = BLOOD; cx.fill(); cx.lineWidth = Math.max(1, u * 0.6); cx.strokeStyle = INK; cx.stroke();
  // fangs on both jaws pointing into the mouth, and the eye
  cx.fillStyle = '#f2c6c0';
  for (const tx of [0.8, 2.2]) {
    cx.beginPath(); cx.moveTo(x + tx * u, y - 1.2 * u + tx * 0.1 * u); cx.lineTo(x + (tx + 0.7) * u, y - 1.3 * u); cx.lineTo(x + (tx + 0.3) * u, y - 0.2 * u); cx.fill();
    cx.beginPath(); cx.moveTo(x + tx * u, y + 1.2 * u); cx.lineTo(x + (tx + 0.7) * u, y + 1.6 * u); cx.lineTo(x + (tx + 0.2) * u, y + 0.5 * u); cx.fill();
  }
  cx.fillStyle = INK; cx.fillRect(x - 1.2 * u, y - 2.4 * u, 0.9 * u, 0.9 * u);
  return Math.ceil(b.left);
}

/** A point on 鲜血链接's line at `f` (0 hero, 1 enemy): the quadratic whose control point is `sag` px below the middle. */
const onLine = (x0: number, y0: number, x1: number, y1: number, sag: number, f: number): [number, number] => {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag, u = 1 - f;
  return [u * u * x0 + 2 * u * f * mx + f * f * x1, u * u * y0 + 2 * u * f * my + f * f * y1];
};

/**
 * 鲜血链接 (BACKLOG 94, docs/ART.md): a 2 px blood-red line with a dark edge from the hero's chest to the tied enemy's, sagging a little and
 * swaying; a blood-red mote runs along it at each 转嫁; when it snaps it breaks in the middle and the two halves fall.
 */
export function drawLink(cam: number): void {
  const h = W.hero, motes = linkMotes();
  // 狼牙 3 件 (BACKLOG 135): a line to each enemy tied; 狼牙 2 件's sips run back along it, enemy to chest
  if (h && !h.dead) linkedAll().forEach((e, i) => {
    const x0 = h.x - cam + h.face * 3, y0 = h.y - h.z - 24, x1 = e.x - cam, y1 = e.y - e.z - e.h * 0.55;
    const taut = h.state === 'move' && h.mkey === 'bloodLink', sag = taut ? 0 : 6 + Math.sin(game.atime * 3 + i * 1.7) * 2; // pulled straight as the fist jerks it back
    // a dark cord, the blood in it, a light along its top (BACKLOG 241)
    for (const [c, w, a, up] of [['#20141a', 4, 0.55, 0], [BLOOD, 2, 0.95, 0], [LIT, 0.7, 0.9, -0.7]] as const) { g.strokeStyle = c; g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.moveTo(x0, y0 + up); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2 + up, x1, y1 + up); g.stroke(); }
    g.globalAlpha = 0.9; g.fillStyle = '#e04a52';
    for (const m of motes) {
      if (m.e !== e) continue;
      const f = clamp(m.age / MOTE_T, 0, 1), [mx, my] = onLine(x0, y0, x1, y1, sag * 2, m.back ? 1 - f : f), z = m.back ? 5 : 4;
      g.fillRect(Math.round(mx) - (z >> 1), Math.round(my) - (z >> 1), z, z);
    }
    g.globalAlpha = 1;
  });
  const s = linkSnap(), L = 0.45; if (s.age < 0 || s.age > L) return;
  // the two halves drop from the middle, fading
  const k = s.age / L, x0 = s.x0 - cam, y0 = s.y0 - s.z0, x1 = s.x1 - cam, y1 = s.y1 - s.z1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, fall = 40 * k * k;
  g.strokeStyle = BLOOD; g.lineWidth = 2; g.globalAlpha = 0.9 * (1 - k);
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + mx) / 2, (y0 + my) / 2 + fall * 0.5, mx - 3, my + fall); g.stroke();
  g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + mx) / 2, (y1 + my) / 2 + fall * 0.5, mx + 3, my + fall); g.stroke();
  g.globalAlpha = 1;
}
