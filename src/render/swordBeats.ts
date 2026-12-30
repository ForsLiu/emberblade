// When a run of cuts really strikes (BACKLOG 241): the data says "every 0.09 s", but the fight counts in steps of 1/60 s
// (logic/hero.ts runMove, moveStep), so 流光连斩 strikes every 0.1 s and 轮斩's 双刀 every 0.067 s, and with attack speed
// at other moments again. The picture follows the blows that land: the same steps are counted ahead here, and counted anew
// from the fight's own state whenever the speeds change on the way (a buff). In slow motion the steps are shorter: there
// every blow that lands sets the count right again (at most one step off before it).
import type { MoveSpec } from '../logic/data';
import type { Hero } from '../logic/types';
import { rendNow } from '../logic/venomArts';
import { clockRate, heroSpeeds, topRate, type Speeds } from '../logic/pace';

/** One step of the fight (s). */
const STEP = 1 / 60;
interface Plan { cast: number; mkey: string | null; move: MoveSpec; speeds: string; beats: number[] }
const plans = new WeakMap<Hero, Plan>();

/** The blows of `d.multi` from `t` s of the move's clock on, `left` s still to run to the next. */
function ahead(key: string, d: MoveSpec, sp: Speeds, t: number, left: number): number[] {
  const m = d.multi!, every = m.every || 0.1, n = Math.max(1, Math.ceil(topRate(key, d, sp) - 1e-9)), out: number[] = [];
  while (t <= m.to) {
    t += STEP / n * clockRate(key, d, t, sp); if (t < m.from || t > m.to) continue;
    left -= STEP / n * clockRate(key, d, t, sp); if (left <= 0) { out.push(t); left = every; }
  }
  return out;
}

/** The moments (s of the move's clock) at which the many cuts of the hero's move land. */
export function beatsOf(h: Hero): number[] {
  const d = h.move!, key = h.mkey!, m = d.multi; if (d.rend) return rendNow(h)?.beats ?? []; /* (as many as the wound is due: BACKLOG 295) */ if (!m) return [];
  const sp = heroSpeeds(key), speeds = `${sp.aspd} ${sp.cspd}`; let p = plans.get(h);
  if (!p || p.cast !== h.cast || p.move !== d || p.mkey !== key) plans.set(h, p = { cast: h.cast, mkey: key, move: d, speeds, beats: ahead(key, d, sp, 0, 0) });
  const on = h.mt >= m.from && h.mt <= m.to && h.multiT > 0, was = on ? h.mt - ((m.every || 0.1) - h.multiT) : -1; // when the last one landed
  const off = on && !p.beats.some((t) => Math.abs(t - was) < 1e-4);
  if (off || (speeds !== p.speeds && h.mt < m.to)) { p.beats = [...p.beats.filter((t) => t < (on ? was - 0.01 : h.mt)), ...(on ? [was] : []), ...ahead(key, d, sp, h.mt, on ? h.multiT : 0)]; p.speeds = speeds; }
  return p.beats;
}
