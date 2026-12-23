// 晶甲虫 (BACKLOG 118; redrawn for M6, BACKLOG 179), drawn from docs/ART.md 小怪 and 小怪的招式: a low beetle in a night-ink shell with cold cyan seams,
// white-gold star-dust crystals growing out of its back (the weak spot: a heavy hit breaks them); once broken only
// stubs are left, and while dazed a ring of little cold cyan sparks turns over it. Ram: it lowers its head, the crystals
// flare, then it runs shell first. Faces right; mirrored for face −1.
import { W } from '../logic/state';
import type { Mon } from '../logic/types';
import { px, tinted } from './gfx';
import { INK_LINE, limb, type Ramp } from './figure';
import { dome, lightOn } from './bossFigure';
import { breathe, CYAN, CYAN_L, jolt, mob, part } from './mobFigure';

const SHELL: Ramp = ['#4d5c8a', '#28304e', '#131829'], LEG: Ramp = ['#3a4468', '#1d2338', '#10142a'], CRYSTAL: Ramp = ['#fff6d8', '#ffd36b', '#b08d57'], STUB: Ramp = ['#8a785a', '#6a5a40', '#463c30'], TEAL = '#2f7486'; // weak spot
/** The crystals on its back: root x, y, tip x, y, width. */
const SPIKES = [[-7, -11, -11, -16, 3], [-3, -13, -5, -22, 4], [1, -13, 2, -24, 4], [5, -12, 9, -19, 3]] as const;

/** 晶甲虫 on its six legs; on its back, legs in the air, when it is down. */
export function drawBeetle(e: Mon, sx: number, sy: number): void {
  const s = e.state, A = W.D.monsters.beetle.attacks.ram, run = s === 'lunge', b = breathe(e), k = s === 'wind' && e.mv === 'ram' ? part(e, A.wind) : 0, daze = (e.daze ?? 0) > 0 && !e.dead;
  const c = Math.floor(e.anim * (run ? 30 : 12) / (Math.PI * 2) * 6) / 6 * Math.PI * 2, going = s === 'walk' || run, over = s === 'down' || s === 'dead' || (s === 'getup' && e.st < 0.12), fly = s === 'air' || (!!e.dead && e.z > 0);
  const back = Math.round(-4 * Math.min(1, k * 1.5) + (s === 'recover' ? 0 : jolt(e, 7))), nod = run ? 3 : 3 * Math.min(1, k * 2) + (daze ? 2 : 0), up = b.up + (k > 0.6 ? Math.floor(e.st * 24) % 2 : 0) + (s === 'getup' ? Math.round(6 * (1 - part(e, 0.3))) : 0);
  mob(e, sx, sy, false, () => {
    const legs = (far: boolean): void => {
      const c1 = far ? ([LEG[1], LEG[2], LEG[2]] as const) : LEG;
      for (let i = 0; i < 3; i++) {
        const x = -7 + i * 6 + back * 0.6, ph = c + i * 2.1 + (far ? Math.PI : 0), out = i - 1, w = over || fly ? 1 + Math.round(Math.sin(e.st * 14 + i * 2) * 2) : 0;
        if (over) { limb(x, -8, x + out * 2, -13 - w, 2, 2, LEG); limb(x + out * 2, -13 - w, x + out * 4 + 1, -11 - w, 1, 1, LEG); continue; }
        const o = going ? Math.cos(ph) * 3 : 0, y = w - (going ? Math.max(0, Math.sin(ph)) * 2 : 0);
        limb(x, -5, x + out * 3 + o * 0.5, -6 + y, 2, 2, LEG); limb(x + out * 3 + o * 0.5, -6 + y, x + out * 4 + o, -1 + y, 2, 1, c1);
      }
    };
    if (over) {
      // on its back: the shell a bowl under it, the belly's plates, legs kicking
      dome(0, -5, 11, 5, SHELL); px(-8, -8, 17, 3, LEG[1]); for (const x of [-5, 0, 5]) px(x, -8, 1, 3, TEAL); dome(11, -5, 3, 3, SHELL); px(12, -5, 1, 1, CYAN); legs(true); legs(false); return;
    }
    legs(true);
    // the head: blunt, a pair of mandibles, dropped for the ram
    const hx = 11 + back, hy = -6 + nod * 0.7 - up * 0.5; limb(hx + 2, hy, hx + 6, hy - 2 + nod * 0.5, 2, 2, LEG); limb(hx + 2, hy + 2, hx + 7, hy + 2, 2, 1, SHELL); dome(hx, hy, 4, 3, SHELL); px(hx + 1, hy - 1, 2, 1, CYAN); px(hx + 1, hy - 1, 1, 1, CYAN_L); limb(hx, hy - 3, hx + 5, hy - 7 + nod - b.late, 1, 1, LEG);
    // crystals growing out of the back (star dust, the weak spot), or the stubs once they are broken; the shell over their roots
    for (const [x0, y0, x1, y1, w] of SPIKES) { if (e.cracked) limb(x0 + back, y0 - up, x0 + back + (x1 - x0) * 0.25, y0 - up - 3, w, 2, STUB); else limb(x0 + back, y0 - up + 2, x1 + back, y1 - up, w, 1, CRYSTAL); } // weak spot
    dome(back, -7 - up, 11, 6, SHELL); limb(back - 9, -4 - up, back + 9, -4 - up, 2, 2, [SHELL[2], SHELL[2], SHELL[2]]); px(back - 7, -11 - up, 7, 1, '#7486bc'); limb(back + 1, -13 - up, back + 3, -4 - up, 1, 1, [CYAN, CYAN, CYAN]); limb(back - 5, -12 - up, back - 6, -4 - up, 1, 1, [TEAL, TEAL, TEAL]); limb(back + 7, -11 - up, back + 8, -5 - up, 1, 1, [TEAL, TEAL, TEAL]); px(back - 10, -3 - up, 20, 1, INK_LINE);
    legs(false);
  }, { pivot: 8, tip: fly, over: () => { if (!e.cracked && !over) { const v = run ? 0.5 : 0.6 * k; if (v > 0.05) lightOn(e, back, -17 - up, 12, 8, CRYSTAL[0], v); } } }); // weak spot
  // dazed: little cold cyan sparks circling over it (not mirrored)
  if (daze && !tinted()) for (let i = 0; i < 4; i++) { const a = e.anim * 6 + i * Math.PI / 2; px(sx + Math.cos(a) * 9 - 1, sy - 22 + Math.sin(a) * 3 - 1, 2, 2, i % 2 ? CYAN : CYAN_L); }
}
