// The 史诗 that hang on 收招 (BACKLOG 133, SPEC M5 7. and 史诗总表, docs/CLASS.md 剑士的史诗武器):
// - 收招: a skill-bar skill's cast ends, however it ends: its move runs out, it is cancelled into anything else, the hero is
//   hit out of it, a 拔刀术 charge is let go and its cut ends (the charge and the cut are one cast). The moves a set adds
//   after the skill's own (灰烬 5 件's finisher) belong to that cast; a 巡夜者 stomp, pressed again later, is no cast of its
//   own. 觉醒技's open move and its 解放 are each a cast. The `skip` skills (格挡, 换剑) never count.
// - 流星雨: `n` swords land one by one over `time` s, from `from` to `to` px in front of where the hero stood (near to far),
//   each within ±`depth` of the row; each strikes every enemy within a round of radius `r` once.
// - 回旋: a blade goes round the hero (an ellipse of radius `r` and depth `depth`, `lap` s a lap) `laps` times; each lap it
//   strikes each enemy it passes once. Several go round at once.
// A 枪手's 礼花 and 流萤 (BACKLOG 212) are the same two, drawn as fireworks and as a bullet of light going round; a 魔法师's 星尘 and
// 行星 (BACKLOG 257) as specks of stardust shaken off the staff and as a little stone with a ring; a 刺客's 星钉 and 燕子
// (BACKLOG 292) as nails of light driven into the floor and as a small forked knife; a 骑士's 星雹 and 回力盾 (BACKLOG 328)
// as pitted hailstones of light and as a little shield thrown round him.
// Both are 跟出来的伤害 (logic/extraHit.ts): their reach grows with 技能范围. Every number comes from data/epics.json.
import { W, sfx } from './state';
import { random, fxRandom } from './rng';
import { STAR } from './draw';
import { skillSpec } from './branch';
import { epicName, epicNow } from './sets';
import { perClass } from './heroClass';
import { extraBig, extraHit } from './extraHit';
import { inRing } from './setMoves';
import type { Rain, Orbit } from './data';
import type { Hero, Mon } from './types';

/** One sword of a 流星雨: where it lands, when (s after the 收招), whether it has. */
export interface RainSword { x: number; y: number; at: number; done: boolean }
/** One 流星雨: its swords, the round each strikes, s since the 收招. */
interface Shower { swords: RainSword[]; r: number; age: number; face: number }
/** One 回旋 blade: s since the 收招, where it started on the ellipse, which way it goes, who it struck each lap. */
interface Blade { age: number; a0: number; dir: number; r: number; depth: number; hit: Map<Mon, Set<number>>; x: number; y: number }

/** The skill cast that will 收招 (its key; `charge`: still a 拔刀术 charge, the cut to come is the same cast). */
let cur: { k: string; charge: boolean } | null = null;
/** How many 收招 brought the worn 史诗's effect since the reset (tests, state().epics). */
let ends = 0;
/** 流星雨's landing by class: 礼花 (BACKLOG 212) is drawn by its age, render/epicFx.ts; a 魔法师's 星尘 (BACKLOG 257) likewise, a small light where each speck lands. */
const LANDS: Record<string, (x: number, y: number) => void> = { swordsman: (x, y) => { stardust(x, y); sfx('hit'); }, gunner: () => sfx('pop'), mage: () => sfx('ting'), assassin: () => sfx('stick'), knight: () => sfx('hit') };
/** What an 回旋 breaks up into after its last lap: motes of light, a 魔法师's 行星 (BACKLOG 257) sand. */
const dusts = (): Record<string, string> => ({ swordsman: STAR, gunner: STAR, mage: '#b9a58a', assassin: STAR, knight: STAR }); // (asked for, not kept: `npm run dev` loads render/draw.ts later)
const S: Shower[] = [];
const B: Blade[] = [];
/** How long after its last sword a 流星雨 stays drawn (its ground flash; a 刺客's 星钉 stand in the floor a while, BACKLOG 292). */
const AFTER: Record<string, number> = { swordsman: 0.3, gunner: 0.3, mage: 0.3, assassin: 0.6, knight: 0.3 };

/** A new run, the 修炼场's 一键复位, a branch change, a new room: no cast waiting, no swords, no blades. */
export function resetEpics(): void { cur = null; ends = 0; S.length = 0; B.length = 0; }

/** The worn 史诗 that hangs on 收招, its data and its name (the stats key), else null. */
function endEpic(): { fx: 'meteorRain' | 'orbit'; name: string } | null {
  const fx = epicNow(); if (fx !== 'meteorRain' && fx !== 'orbit') return null;
  const name = epicName(fx); return name ? { fx, name } : null;
}
/** Whether skill `k`'s 收招 brings the worn 史诗's effect: a skill-bar skill not in its `skip`. */
const counts = (k: string, fx: string): boolean => !!skillSpec(k) && !(W.D.epics[fx]?.skip ?? []).includes(k);

/**
 * The hero started skill `k` (logic/hero.ts: its own move, not one a set added; `charge`: a 拔刀术 charge). A cast still
 * waiting ends here (cancelled into this one); a charge let go goes on as the same cast.
 */
export function epicCast(k: string, charge = false): void {
  if (cur && cur.charge && cur.k === k && !charge) { cur.charge = false; return; }
  if (cur) end(cur.k);
  cur = skillSpec(k) ? { k, charge } : null;
}

/** A cast of skill `k` that was no move of the hero's own is over (天降重装's arms, BACKLOG 217): it 收招s like any other, the hero's own goes on. */
export function epicDone(k: string): void { const own = cur; end(k); cur = own; }
/** Skill `k`'s cast ended: the worn 史诗 answers. */
function end(k: string): void {
  cur = null;
  const h = W.hero, e = endEpic(); if (!h || h.dead || !e || !counts(k, e.fx)) return;
  ends++;
  if (e.fx === 'meteorRain') rain(h, W.D.epics.meteorRain as Rain); else spin(h, W.D.epics.orbit as Orbit);
}
function rain(h: Hero, R: Rain): void {
  const swords: RainSword[] = [];
  for (let i = 0; i < R.n; i++) {
    const u = R.n > 1 ? i / (R.n - 1) : 0;
    swords.push({ x: h.x + h.face * (R.from + (R.to - R.from) * u), y: h.y + (random() * 2 - 1) * R.depth, at: (R.time * (i + 1)) / R.n, done: false });
  }
  S.push({ swords, r: R.r * extraBig(), age: 0, face: h.face });
}
function spin(h: Hero, O: Orbit): void {
  const big = extraBig();
  // several at once start `apart` degrees apart (docs/ART.md: 各自错开)
  B.push({ age: 0, a0: (h.face > 0 ? 0 : Math.PI) + B.length * ((O.apart * Math.PI) / 180), dir: h.face, r: O.r * big, depth: O.depth * big, hit: new Map(), x: h.x, y: h.y });
  sfx('swing');
}

/** A landed sword scatters into stardust (looks only: the fx random stream, so a seeded run never changes). */
function stardust(x: number, y: number): void {
  for (let i = 0; i < 10; i++) { const a = fxRandom() * Math.PI * 2, v = 25 + fxRandom() * 50; W.parts.push({ t: 'spark', x, y, z: 2, vx: Math.cos(a) * v, vy: 0, vz: Math.abs(Math.sin(a)) * v + 30, life: 0.45, max: 0.45, size: i % 3 ? 2 : 3, col: i % 3 ? STAR : '#ffe9b0', g: 200 }); }
}
/** Enemies an effect may strike: living, not story props. */
const foes = (): Mon[] => W.ents.filter((m) => !m.dead && m.kind !== 'prop');

/** Each step (logic/flow.ts, after the hero): a cast that is over 收招s; the swords land; the blades turn and strike. */
export function epicTick(dt: number): void {
  const h = W.hero;
  if (cur && h && !((h.state === 'move' && h.mkey === cur.k) || (cur.charge && h.state === 'charge'))) end(cur.k);
  if (!h || h.dead) { S.length = 0; B.length = 0; return; }
  const e = endEpic();
  for (const q of S.slice()) {
    q.age += dt;
    for (const s of q.swords) if (!s.done && q.age >= s.at - 1e-9) {
      s.done = true;
      if (e?.fx === 'meteorRain') { const R = W.D.epics.meteorRain as Rain; for (const m of foes()) if (inRing(s.x, s.y, q.r, q.r, m.x, m.y)) extraHit(m, { mult: R.mult, lift: R.lift, stun: R.stun }, s.x, e.name); }
      perClass(LANDS)(s.x, s.y);
    }
    if (q.swords.every((s) => s.done) && q.age >= q.swords[q.swords.length - 1].at + perClass(AFTER)) S.splice(S.indexOf(q), 1);
  }
  const O = W.D.epics.orbit as Orbit;
  for (const b of B.slice()) {
    const s0 = (Math.PI * 2 * b.age) / O.lap; b.age += dt; b.x = h.x; b.y = h.y;
    const s1 = (Math.PI * 2 * Math.min(b.age, O.lap * O.laps)) / O.lap;
    if (e?.fx === 'orbit') for (const m of foes()) {
      if (!inRing(h.x, h.y, b.r, b.depth, m.x, m.y)) continue;
      // how far round from where the blade started the enemy stands; the blade passes it at that angle, once a lap
      let psi = (Math.atan2((m.y - h.y) / b.depth, (m.x - h.x) / b.r) - b.a0) * b.dir; psi = ((psi % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      for (let n = 0; n < O.laps; n++) {
        const at = psi + Math.PI * 2 * n; if (!(at > s0 - (s0 === 0 ? 1e-9 : 0) && at <= s1)) continue;
        const got = b.hit.get(m) ?? new Set<number>(); if (got.has(n)) continue;
        got.add(n); b.hit.set(m, got); extraHit(m, { mult: O.mult, knock: O.knock, stun: O.stun }, h.x, e.name);
      }
    }
    if (b.age >= O.lap * O.laps - 1e-9) {
      B.splice(B.indexOf(b), 1);
      const a = bladeAngle(b, O); for (let i = 0; i < 10; i++) W.parts.push({ t: 'spark', x: h.x + Math.cos(a) * b.r + (fxRandom() - 0.5) * 16, y: h.y + Math.sin(a) * b.depth, z: h.z + 18, vx: (fxRandom() - 0.5) * 40, vy: 0, vz: 10 + fxRandom() * 30, life: 0.45, max: 0.45, size: 2, col: perClass(dusts()), g: 20 });
    }
  }
}
/** Where blade `b` is on its ellipse now (radians, the hero's floor ellipse). */
const bladeAngle = (b: Blade, O: Orbit): number => b.a0 + b.dir * ((Math.PI * 2 * b.age) / O.lap);

/** What the tests, the renderer and state().epics read: the 流星雨 swords (when each lands, s since), the 回旋 blades going round. */
export function epicsNow(): { ends: number; rain: { x: number; y: number; at: number; age: number; r: number; face: number }[]; orbit: { x: number; y: number; a: number; r: number; depth: number; age: number; lap: number; laps: number; dir: number }[] } {
  const O = W.D.epics.orbit as Orbit;
  return {
    ends,
    rain: S.flatMap((q) => q.swords.map((s) => ({ x: s.x, y: s.y, at: s.at, age: q.age, r: q.r, face: q.face }))),
    orbit: B.map((b) => ({ x: b.x, y: b.y, a: bladeAngle(b, O), r: b.r, depth: b.depth, age: b.age, lap: O.lap, laps: O.laps, dir: b.dir })),
  };
}
/** Whether a cast is waiting to 收招 (tests). */
export const castWaiting = (): string | null => cur?.k ?? null;
