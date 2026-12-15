// 统领降临 and 全军冲锋 (BACKLOG 115, docs/ART.md 亡骑统领沃伦, 特效·统领降临): a big ghost-blue circle on the ground
// behind the hero and 亡骑统领沃伦 rising out of it on a warhorse whose legs fade into mist: a see-through heavy knight
// about 72 px tall on a horse about 56 long, a long pale plume streaming back from the helm, a broad longsword with earth on
// its tip. He floats behind the hero, hooves off the ground; a 魂爆 raises the sword and flashes the whole screen his
// ghost blue, each enemy sending up a soul flame of the circle's colour (logic/commander.ts); a 亡灵版本 is a ghost-blue
// swing bigger than the hero's. 全军冲锋: three rows of four mist riders with long swords ride across, a ghost-blue mist
// trailing under the hooves, while he points his sword ahead. He takes no hits, so he never has an outline.
// Colours: ghost blue, deep indigo shade, the plume grey-white (no cold cyan, no star white-gold).
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { VW, VH } from '../logic/consts';
import { lordLook, LORD_COL } from '../logic/commander';
import { g } from './gfx';

const SHADE = '#2a3566', DEEP = '#141a33', PLUME = '#d8d6cc', EARTH = '#6b4a2f';
/** How long a swing and a raise show (s). */
const SWING = 0.3, RAISE = 0.45;

function rect(x: number, y: number, w: number, h: number, col: string): void { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }
function blob(x: number, y: number, rx: number, ry: number, col: string): void { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }

/** A mist horse and its rider at (`x`, foot `y`), facing `f`, see-through `a`; `big` 1 for him, smaller for a rider; `arm` the sword's turn. */
function rider(x: number, y: number, f: number, a: number, big: number, arm: number, plume: boolean): void {
  const t = game.atime;
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(f * big, big);
  // the horse: mist where the legs would be, a long body, a neck and a head reaching forward
  for (let i = 0; i < 5; i++) { g.globalAlpha = a * (0.12 + i * 0.04); blob(-18 + i * 9 + Math.sin(t * 3 + i) * 2, -4 - (i % 2) * 2, 7, 3, LORD_COL); }
  g.globalAlpha = a * 0.55;
  blob(0, -18, 24, 9, SHADE); blob(0, -19, 22, 8, LORD_COL);
  g.beginPath(); g.moveTo(14, -24); g.lineTo(24, -38); g.lineTo(30, -36); g.lineTo(22, -20); g.closePath(); g.fillStyle = LORD_COL; g.fill(); // neck
  rect(24, -40, 10, 5, LORD_COL); rect(31, -38, 2, 1, DEEP); // head, an empty eye
  rect(19, -38, 3, 8, PLUME); // the mane, pale
  g.globalAlpha = a * 0.3; blob(-22, -16, 5, 3, LORD_COL); // the tail fading
  // the knight: plates over a dark shade, sitting high
  g.globalAlpha = a * 0.65;
  rect(-8, -50, 16, 22, SHADE); rect(-7, -50, 14, 20, LORD_COL);
  rect(-11, -51, 5, 6, LORD_COL); rect(6, -51, 5, 6, LORD_COL); // pauldrons
  rect(-6, -62, 12, 12, LORD_COL); rect(-5, -57, 10, 2, DEEP); // closed helm, the slit
  const fl = Math.sin(t * 11) > 0 ? 1 : 0; g.globalAlpha = a; rect(-1, -58 - fl, 3, 2, '#ffffff'); // a soul flame inside
  if (plume) { // a long grey-white plume streaming back off the helm
    g.globalAlpha = a * 0.8; g.strokeStyle = PLUME; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -63); g.quadraticCurveTo(-10, -70 + Math.sin(t * 4) * 2, -24, -64 + Math.sin(t * 5) * 3); g.stroke();
  }
  // the arm and the broad longsword (earth on its tip)
  g.globalAlpha = a * 0.75; rect(5, -46, 7, 3, LORD_COL);
  g.save(); g.translate(12, -45); g.rotate(arm);
  rect(-1, -2, 3, 5, SHADE); rect(2, -4, 1, 9, LORD_COL); rect(3, -2, 22, 4, LORD_COL); rect(25, -2, 3, 4, EARTH);
  g.restore();
  g.restore(); g.globalAlpha = 1;
}

/** He, his swings and second blows, the 魂爆's flash and 全军冲锋. */
export function drawCommander(cam: number): void {
  const L = lordLook(), t = game.atime;
  if (L.flash < 0.25) { g.globalAlpha = (1 - L.flash / 0.25) * 0.28; g.fillStyle = LORD_COL; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
  for (const b of L.blows) { const k = (t - b.at) / 0.5; g.globalAlpha = (1 - k) * 0.8; g.strokeStyle = LORD_COL; g.lineWidth = 2; g.beginPath(); g.ellipse(b.x - cam, b.y, b.r * (0.6 + k * 0.6), b.r * 0.3 * (0.6 + k * 0.6), 0, 0, Math.PI * 2); g.stroke(); }
  for (const s of L.swings) {
    const k = (t - s.at) / 0.4, r = clamp(s.r * 0.7, 26, 90);
    g.globalAlpha = (1 - k) * 0.85; g.strokeStyle = LORD_COL; g.lineWidth = 5 * (1 - k) + 1; g.lineCap = 'round';
    g.save(); g.translate(Math.round(s.x - cam), Math.round(s.y)); g.scale(s.face, 1);
    g.beginPath(); g.arc(10, -40, r, -1.3, -1.3 + 2.4 * Math.min(1, k * 3)); g.stroke(); g.restore();
  }
  g.globalAlpha = 1;
  const C = L.charge;
  if (C) for (const dy of C.rows) for (let i = 0; i < C.riders; i++) {
    const x = C.lead - C.dir * i * C.gap - cam, y = C.y + dy;
    g.globalAlpha = 0.35; g.fillStyle = LORD_COL; g.fillRect(Math.round(Math.min(x, x - C.dir * 40)), Math.round(y - 3), 40, 3); // the mist trailing under the hooves
    rider(x, y - 4, C.dir, 0.85, 0.6, -0.5, false);
  }
  const at = L.at; if (!at) return;
  // rising out of the circle for the first 0.6 s; then floating, hooves off the ground
  const rise = clamp(at.age / 0.6, 0, 1), bob = Math.sin(t * 2.5) * 1.5, x = at.x - cam, foot = at.y - 4 - 6 * rise + bob;
  if (at.age < 1.2) { const k = clamp(at.age / 1.2, 0, 1); g.globalAlpha = (1 - k) * 0.8; g.strokeStyle = LORD_COL; g.lineWidth = 2; g.beginPath(); g.ellipse(x, at.y, 44, 13, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(x, at.y, 30, 9, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
  // the sword: raised up for a 魂爆, swung through a 亡灵版本, pointed ahead in 全军冲锋, else held low forward
  const arm = L.raise < RAISE ? -1.4 : L.swing < SWING ? -1.2 + 2 * (L.swing / SWING) : C ? -0.1 : 0.35;
  g.save(); g.beginPath(); g.rect(x - 60, foot - 90 * rise - 10, 120, 90 * rise + 20); g.clip();
  rider(x, foot + (1 - rise) * 40, at.face, 0.9, 1, arm, true);
  g.restore();
  if (L.raise < RAISE) { g.globalAlpha = (1 - L.raise / RAISE) * 0.6; blob(x + at.face * 10, foot - 80, 10, 10, LORD_COL); g.globalAlpha = 1; }
}
