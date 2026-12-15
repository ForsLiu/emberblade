// 晶甲虫 (BACKLOG 118), drawn from docs/ART.md 小怪 and 小怪的招式: a low beetle in a night-ink shell with cold cyan seams,
// white-gold star-dust crystals growing out of its back (the weak spot: a heavy hit breaks them); once broken only
// stubs are left, and while dazed a ring of little cold cyan sparks turns over it. Ram: it lowers its head, the crystals
// flare, then it runs shell first. Faces right; mirrored for face −1.
import { clamp } from '../logic/util';
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { g, px, ell } from './gfx';

const SHELL = '#1c2236', SHELL_L = '#2e3854', SHELL_D = '#0e111c', CYAN = '#5fd0e0', LEG = '#141826';
const CRYSTAL = '#fff6d8', CRYSTAL_M = '#ffd36b', CRYSTAL_D = '#b08d57', STUB = '#6a5a40';

function knockRot(s: string): number { return s === 'air' ? -0.7 : s === 'down' || s === 'dead' ? Math.PI : s === 'getup' ? -0.5 : 0; }

/** One crystal: a thin spike `h` px tall leaning `lean`, white-gold with a darker side. */
function spike(x: number, y: number, h: number, lean: number, glow: number): void {
  g.save(); g.translate(x, y); g.rotate(lean);
  px(-1, -h, 2, h, CRYSTAL_M); px(-1, -h, 1, h, CRYSTAL); px(0, -h - 1, 1, 1, CRYSTAL);
  if (glow > 0) { const a = g.globalAlpha; g.globalAlpha = a * glow; px(-2, -h - 2, 4, 3, CRYSTAL); g.globalAlpha = a; }
  g.restore();
}

export function drawBeetle(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.beetle.attacks.ram;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  const rot = knockRot(s); if (rot) { g.translate(0, -7); g.rotate(rot); g.translate(0, 7); }
  const k = s === 'wind' && e.mv === 'ram' ? clamp(e.st / A.wind, 0, 1) : 0, run = s === 'lunge';
  const step = s === 'walk' || run ? Math.sin(e.anim * (run ? 30 : 12)) * 1.5 : 0, nod = run ? 2 : 2 * k;
  // six short legs (three a side, the far ones darker)
  for (let i = 0; i < 3; i++) { const lx = -7 + i * 6, o = (i % 2 ? step : -step); px(lx + o, -3, 1, 3, LEG); px(lx - o + 2, -3, 1, 3, SHELL_D); px(lx + o - 1, -1, 2, 1, LEG); }
  // the shell: a low dome, ink with a lighter top and cold cyan seams
  ell(0, -7, 11, 6, SHELL_D); ell(0, -8, 10, 5, SHELL); ell(-1, -10, 7, 2, SHELL_L);
  px(-1, -12, 1, 9, CYAN); px(-8, -7, 15, 1, SHELL_D); px(-6, -6, 3, 1, CYAN); px(3, -6, 3, 1, CYAN);
  // the head: low and blunt, lowered for the ram; two short mandibles
  const hx = 10, hy = -6 + nod;
  ell(hx, hy, 4, 3, SHELL_D); px(hx + 1, hy - 2, 3, 1, SHELL_L); px(hx + 3, hy + 1, 3, 1, LEG); px(hx + 3, hy - 1, 3, 1, LEG);
  px(hx + 1, hy - 1, 1, 1, CYAN);
  // the crystals on its back (star dust, the weak spot); stubs once broken
  if (!e.cracked) {
    const glow = run ? 0.6 : k * 0.6;
    spike(-4, -12, 6, -0.3, glow); spike(0, -13, 8, 0.05, glow); spike(4, -12, 5, 0.35, glow); spike(-7, -10, 3, -0.6, glow);
    px(-5, -13, 10, 1, CRYSTAL_D);
  } else { px(-4, -13, 2, 1, STUB); px(0, -14, 2, 2, STUB); px(4, -13, 1, 1, STUB); }
  g.restore();
  // dazed: little cold cyan sparks circling over it (not mirrored)
  if ((e.daze ?? 0) > 0 && !e.dead) {
    for (let i = 0; i < 3; i++) { const a = e.anim * 6 + i * 2.1; px(sx + Math.cos(a) * 8 - 1, sy - 20 + Math.sin(a) * 2 - 1, 2, 2, i % 2 ? CYAN : '#a8eef6'); }
  }
}
