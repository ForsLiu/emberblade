// The 通用防具套 that change a skill's own move (BACKLOG 131, SPEC M5 6. and 套装总表, docs/CLASS.md 剑士的通用防具套):
// - 巡夜者 (坠星斩): 3 件 the shock waves reach × `waveRange`; 5 件 after the landing, up to `stomp.times` more presses of
//   the key within `stomp.within` s: a stomp (a new move, 霸体 by data) whose ring grows to `rings[i].r` over `grow` s and
//   strikes each enemy in it once (× `rings[i].mult`, thrown outward). No mana; the cooldown stays the first one's.
// - 灰烬 (旋刃): 3 件 its hit box × `box` (both edges and the depth); 5 件 it walks at the hero's walk, and when it ends by
//   itself a finisher follows (a new move, 霸体 by data): the enemies around are pulled in front (an elite part way, a
//   boss not at all), then one cut.
// On a 枪手 (BACKLOG 211): 巡夜者 changes 手雷 (3 件 its radius × `blast`; 5 件 the small ones, logic/grenade.ts), 灰烬 快枪 (3 件 in
// setForms.ts; 5 件 the same walk and finisher, which goes out in place of the last shot). On a 魔法师 (BACKLOG 256): logic/mageSets.ts, and the same finisher after 扫光.
// On a 刺客 (BACKLOG 291): logic/knifeSets.ts, and the same finisher after 乱刺.
// These are the skill itself (改技能本身的): its key, its stats, 剑域's swords, 统领's 亡灵版本, 饮血 and 连斩心得 as usual;
// 技能范围 grows them. Cooldowns (2 件) go through sets.ts skillCd. Every number comes from data/sets.json.
import { fxRandom } from './rng';
import { inert } from './consts';
import { W, sfx } from './state';
import { hitTarget } from './combat';
import { shake } from './fx';
import { STAR } from './draw';
import { tierOf } from './afflict';
import { echoRing } from './commander';
import { heroSpeeds, rangeK } from './pace';
import { ringLoad } from './gunner';
import { statusOf } from './status';
import { skillBonus } from './sets';
import { skipMult } from './cannonGear';
import { crumbsOf } from './clockGear';
import { formMove, formsTick, pillarStep, fanOf, pillarOf, resetForms } from './setForms';
import { firesTick, mageForm, resetMageSets, type MageMove } from './mageSets';
import { mage } from './crystal';
import { knife } from './knives';
import { callPick, callPress, knifeForm, knifeSetsTick, resetKnifeSets, type KnifeMove } from './knifeSets';
import { skillSpec } from './branch';
import { smokeRolls } from './smoke';
import { shieldman } from './shieldman';
import { crackHere, nextKeg, resetShieldSets, seamOut, shieldForm, shieldSetsTick } from './shieldSets';
import type { Bomblets, Box, Finish, MoveSpec, Stomp } from './data';
import type { Hero, Mon } from './types';

/** A move a set added: which one (a stomp and its ring number, or the finisher). */
export type SetFx = { kind: 'stomp'; i: number } | { kind: 'finish' } | /** 甩刀's knives called back (logic/knifeSets.ts) */ { kind: 'call' } | /** one of 冲锋's kegs (logic/shieldSets.ts) */ { kind: 'keg'; i: number };
export type SetMove = MoveSpec & { setFx?: SetFx };

/** 灰烬's ash: ivory and 石墙灰 (docs/ART.md 套装和史诗的特效); mostly ivory, bigger and longer-lived flecks so it reads on the floor (playtest 131). */
const ASH = ['#efe3c8', '#4a4a5a'];
/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** Skill `k`'s 巡夜者 5 件 stomp data while it works, else null. */
export const stompOf = (k: string | null | undefined): Stomp | null => (k ? (skillBonus(k).stomp as Stomp | undefined) ?? null : null);
/** Skill `k`'s 灰烬 5 件 finisher data while it works, else null. */
export const finishOf = (k: string | null | undefined): Finish | null => (k ? (skillBonus(k).finish as Finish | undefined) ?? null : null);
/** What a 手雷 of skill `k` splits into with 巡夜者 5 件 on a 枪手 (BACKLOG 211), else null. */
export const bombletsOf = (k: string | null | undefined): Bomblets | null => (k ? (skillBonus(k).bomblets as Bomblets | undefined) ?? null : null);
/** Which set move `d` is (null: the skill's own). */
export const setFxOf = (d: MoveSpec | null | undefined): SetFx | null => (d as SetMove | null)?.setFx ?? null;

/** The stomp window: the skill it follows, seconds left, presses so far. */
const N = { k: '', left: 0, n: 0 };
/** A growing ring: where, its full radius and depth, the hit, who it struck, the skill and cast it counts under. */
interface Ring { x: number; y: number; r: number; depth: number; age: number; grow: number; mult: number; st: Stomp; hit: Set<Mon>; k: string; cast: number }
const R: Ring[] = [];
/** The finisher's pull: its cast, and each enemy pulled (from where, how far: 1 all the way). */
const P = { cast: -1, to: { x: 0, y: 0 }, cut: false, pulled: [] as { m: Mon; fx: number; fy: number; k: number }[], spots: [] as number[] };
/** How far off the row a pulled enemy may land (px, looks: well inside the cut's depth). */
const SPREAD = 6;

/** A new run, the 修炼场's 一键复位, a branch change: no window, no ring, no pull. */
export function resetSetMoves(): void { Object.assign(N, { k: '', left: 0, n: 0 }); R.length = 0; Object.assign(P, { cast: -1, cut: false, pulled: [], spots: [] }); resetForms(); resetMageSets(); resetKnifeSets(); resetShieldSets(); }

/**
 * Skill `key`'s own move as the sets change it (logic/hero.ts startMove, before 技能范围): 巡夜者 3 件's shock-wave reach,
 * 灰烬 3 件's box, 灰烬 5 件's walk (the hero's walk at their movement speed). A set's own move is left alone.
 */
export function setMove(key: string, d: MoveSpec): MoveSpec {
  if (setFxOf(d)) return d;
  const b = skillBonus(key), wr = b.waveRange as number | undefined, bx = b.box as number | undefined, wk = b.walk as number | undefined;
  if (wr && d.slam?.wave) d = { ...d, slam: { ...d.slam, wave: { ...d.slam.wave, range: d.slam.wave.range * wr } } };
  if (bx && d.multi) { const m = d.multi.box; d = { ...d, multi: { ...d.multi, box: [m[0] * bx, m[1] * bx, m[2] * bx, m[3], m[4]] as Box } }; }
  const bl = b.blast as number | undefined; if (bl && d.lob) d = { ...d, lob: { ...d.lob, r: d.lob.r * bl } }; // 巡夜者 3 件 on a 枪手 (BACKLOG 211)
  if (wk && (d.move || d.fan)) d = { ...d, move: W.D.hero.walk * wk * (1 + heroSpeeds().ms), ...(d.fan ? { lockFace: true } : {}) }; // 快枪 backs off shooting ahead (BACKLOG 229)
  if (b.turn && d.hold) d = { ...d, lockFace: false, move: (d.move ?? 0) * ((b.pace as number | undefined) ?? 1) }; // 攻城营 2 件 (BACKLOG 221)
  if (mage()) d = mageForm(b, d); else if (knife()) d = knifeForm(b, d); else if (shieldman()) d = shieldForm(key, b, d); // BACKLOG 256, 291, 327
  return formMove(key, d); // 黄铜, 晨曦 (BACKLOG 132)
}

/** The slam of skill `k` landed (logic/hero.ts moveStep): with 巡夜者 5 件 the stomp window opens. */
export function slamLanded(k: string | null): void {
  const st = stompOf(k); if (!st || !k) return;
  Object.assign(N, { k, left: st.within, n: 0 });
}
/** Presses of skill `k` that would stomp now: the window is open for it and presses are left. */
export const stompsLeft = (k: string): number => { const st = stompOf(k); return st && N.k === k && N.left > 0 && (!st.seam || crackHere()) ? Math.max(0, st.times - N.n) : 0; };

/** The time left to press 重锤 again, 0 to 1 (its key lights up, BACKLOG 327). */
export const seamShare = (k: string): number => { const st = stompOf(k); return st?.seam && stompsLeft(k) ? N.left / st.within : 0; };

/** Skill `k` pressed: a stomp when its window is open (on the ground); the move to start, else null. No mana, no cooldown. */
export function followPress(h: Hero, k: string): SetMove | null {
  const call = callPress(h, k); if (call) return call; const st = stompOf(k); if (!st || h.z > 0 || !stompsLeft(k)) return null;
  const i = N.n++;
  return { dur: st.dur, cancel: st.cancel, armor: st.armor ?? undefined, inv: st.inv, setFx: { kind: 'stomp', i } } as SetMove;
}

/** The hero's move is a skill that ends in 灰烬 5 件's finisher (the bots let it end by itself instead of cancelling it, BACKLOG 138). */
export const endsInFinish = (h: Hero): boolean => !!h.move && !!finishOf(h.mkey) && !setFxOf(h.move);
/** The move that follows skill `k`'s own when it ends by itself (灰烬 5 件's finisher), else null. */
export function afterMove(h: Hero): SetMove | null {
  const keg = nextKeg(h); if (keg) return keg; const k = h.mkey, f = finishOf(k); if (!f || setFxOf(h.move)) return null;
  const gun = h.move?.fan ? { gun: true as const } : {}; // 快枪's last shot (BACKLOG 211): a blow of the gun
  const last = (h.move as KnifeMove | null)?.round ? skillSpec(k!)?.hits?.at(-1) : undefined, own = last ? { pull: last.pull, coat: last.coat, stop: last.stop, shake: last.shake } : {}; // 乱刺's own last stab, which it stands for: it draws the 飞刀 out (BACKLOG 291)
  return { dur: f.dur, cancel: f.dur, armor: f.armor ?? undefined, inv: f.inv, hits: [{ t: f.pull.time, ...gun, ...own, box: f.box, mult: f.mult, knock: f.knock, stun: f.stun, ...(f.stop ? { stop: f.stop } : {}), ...(f.shake ? { shake: f.shake } : {}), ...(f.heavy ? { heavy: true as const } : {}) }], setFx: { kind: 'finish' }, ...(h.move?.fan || last ? { faceTo: h.face } : {}) } as SetMove; // (快枪's does not turn either, BACKLOG 229)
}

/** Enemies a set move can strike or pull: living, fighting, not invincible (props are struck by the ring as by a slam). */
const fighting = (m: Mon): boolean => !m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && statusOf(m) !== 'inv';
/** How far toward the hero `m` is pulled: a mob all the way, an elite × `elite`, a boss × `boss` (a 修炼场 post by its size; the trial post not at all). */
function pullK(m: Mon, f: Finish): number { if (m.kind === 'dummy') return 0; const t = tierOf(m); return t === 'boss' ? f.pull.boss : t === 'elite' ? f.pull.elite : 1; }

/** Per step of a set move `t` s in (logic/hero.ts moveStep): the stomp's ring, the finisher's pull; 灰烬's ash under 旋刃. */
export function setMoveStep(h: Hero, t: number): void {
  const fx = setFxOf(h.move), k = h.mkey;
  if (!fx) { pillarStep(h, t); if (k && finishOf(k)) { if (h.move?.multi && !(h.move as MageMove).sweep) for (let i = 0; i < 2; i++) ashDot(h.x + rnd(-12, 12), h.y + rnd(-4, 4), 0); else if (h.move?.fan && Math.hypot(h.vx, h.vy) > 12) ashDot(h.x - Math.sign(h.vx || h.face) * rnd(9, 16), h.y + rnd(-4, 4), 0); else if (shieldman()) for (let i = 0; i < 2; i++) ashDot(h.x + rnd(-14, 14), h.y + rnd(-5, 5), 0); } return; } // 快枪's trails behind, off the feet (playtest 211)
  if (fx.kind === 'stomp') { const st = stompOf(k); if (st && !h.slammed && t >= st.at) { h.slammed = true; if (st.seam) seamOut(h, st, fx.i); else ring(h, st, fx.i); } return; }
  const f = finishOf(k); if (!f) return;
  const big = rangeK(k);
  if (P.cast !== h.cast) {
    Object.assign(P, { cast: h.cast, cut: false, to: { x: h.x + h.face * f.pull.to, y: h.y } });
    P.pulled = W.ents.filter((m) => fighting(m) && Math.abs(m.x - h.x) <= f.pull.range * big && Math.abs(m.y - h.y) <= f.pull.depth * big).map((m) => ({ m, fx: m.x, fy: m.y, k: pullK(m, f) }));
    // each one lands a little off the others on the depth axis (not one heap on one spot, playtest 131), by where it came from
    P.spots = P.pulled.map((p) => P.to.y + Math.sign(p.fy - h.y) * Math.min(SPREAD, Math.abs(p.fy - h.y)));
    for (let i = 0; i < 28; i++) { const a = rnd(0, Math.PI * 2), r = f.pull.range * big; ashDot(h.x + Math.cos(a) * r, h.y + Math.sin(a) * f.pull.depth * big, 0, h); }
    sfx('skill');
  }
  const e = Math.min(1, t / f.pull.time), ease = 1 - (1 - e) * (1 - e);
  P.pulled.forEach((p, i) => { if (p.m.dead || p.k <= 0 || P.cut) return; p.m.x = p.fx + (P.to.x - p.fx) * p.k * ease; p.m.y = p.fy + ((P.spots[i] ?? P.to.y) - p.fy) * p.k * ease; p.m.vx = 0; p.m.vy = 0; });
  if (!P.cut && t >= f.pull.time) { P.cut = true; if (h.move?.hits?.[0].gun) { ringLoad(h); ashRing(h, f.box[1] * big * ASH_OUT); } else if (mage() || knife() || shieldman()) ashRing(h, f.box[1] * big); /* the 剑士's is his sword's own light and the arc of ash round it (render/swordMarks.ts, BACKLOG 240, 273) */ shake(4); sfx('heavy'); }
}

/** The last cut's ash goes this much farther out than it strikes (BACKLOG 273): a size over 旋刃's ring. Looks only. */
export const ASH_OUT = 1.45;
/** 快枪's last shot as the ring (BACKLOG 211): ash thrown out flat along the floor all round, `r` px (behind the hero too; a 枪手's ASH_OUT past what it strikes). */
function ashRing(h: Hero, r: number): void {
  for (const [k, col] of [[0.35, ASH[0]], [0.2, ASH[1]], [0.05, ASH[0]]] as const) W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: r * k, vr: (r * (1 - k)) / 0.25, life: 0.25, max: 0.25, col });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = rnd(0.5, 0.75) * r; W.parts.push({ t: 'spark', x: h.x + c * q, y: h.y + s * q * 0.4, z: rnd(0, 3), vx: c * r * 1.4, vy: s * r * 0.5, vz: rnd(20, 60), life: 0.35, max: 0.35, size: i % 3 ? 3 : 2, col: ASH[i % 4 ? 0 : 1], g: 160 }); }
}
/** One fleck of ash (looks only); `to`: it curls in toward the hero. */
function ashDot(x: number, y: number, z: number, to?: Hero): void {
  const vx = to ? (to.x - x) * 4 : rnd(-12, 12);
  W.parts.push({ t: 'spark', x, y, z: z + rnd(0, 4), vx, vy: 0, vz: rnd(8, 24), life: to ? 0.25 : 0.9, max: 0.9, size: 3, col: ASH[fxRandom() < 0.75 ? 0 : 1], g: 30 });
}

/** The stomp's ring `i` from where the hero stands (grows with 技能范围); 统领 answers with his own. */
function ring(h: Hero, st: Stomp, i: number): void {
  const big = rangeK(h.mkey), rg = st.rings[Math.min(i, st.rings.length - 1)], r = rg.r * big, k = h.mkey ?? '';
  R.push({ x: h.x, y: h.y, r, depth: r * st.depth, age: 0, grow: st.grow, mult: rg.mult, st, hit: new Set(), k, cast: h.cast });
  // drawn by render/scene.ts from ringsNow() (solid while it grows); it scatters into stardust at its full size
  shake(5); sfx('slam');
  echoRing(h, k, r, st.depth, ringHit(st, rg.mult));
}
/** A ring's hit: thrown outward (the knock goes away from the centre), lifted, staggered. */
export const ringHit = (st: Stomp, mult: number): { mult: number; knock: number; lift: number; stun: number } => ({ mult, knock: st.knock, lift: st.lift, stun: st.stun });
/** Whether (x, y) is inside an ellipse of radius `r` and depth `d` around (cx, cy). */
export const inRing = (cx: number, cy: number, r: number, d: number, x: number, y: number): boolean => ((x - cx) / r) ** 2 + ((y - cy) / d) ** 2 <= 1 + 1e-9;

/** Each step: the rings grow and strike each enemy they reach once; a ring at its full size scatters into stardust. */
export function setTick(dt: number): void {
  firesTick(); smokeRolls(); knifeSetsTick(dt); shieldSetsTick(dt); formsTick(); // 晨曦 5 件's pillar fades once its move is over (BACKLOG 132)
  if (N.left > 0) N.left = Math.max(0, N.left - dt);
  const h = W.hero; if (!h) { R.length = 0; return; }
  for (const q of R.slice()) {
    q.age += dt;
    const r = q.r * Math.min(1, q.age / q.grow), d = q.depth * Math.min(1, q.age / q.grow);
    for (const m of W.ents) if (!q.hit.has(m) && (m.kind === 'prop' || fighting(m)) && m.z < 30 && r > 0 && inRing(q.x, q.y, r, d, m.x, m.y) && hitTarget(h, m, ringHit(q.st, q.mult), q.x, q.k, q.cast)) q.hit.add(m);
    if (q.age >= q.grow - 1e-9) {
      R.splice(R.indexOf(q), 1);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; W.parts.push({ t: 'spark', x: q.x + Math.cos(a) * q.r, y: q.y + Math.sin(a) * q.depth, z: 2, vx: Math.cos(a) * 20, vy: 0, vz: rnd(20, 50), life: 0.4, max: 0.4, size: 2, col: STAR, g: 60 }); }
    }
  }
}
/** What the tests and the hitbox overlay read: the rings growing now (centre, radius and depth so far). */
export const ringsNow = (): { x: number; y: number; r: number; depth: number }[] => R.map((q) => ({ x: q.x, y: q.y, r: q.r * Math.min(1, q.age / q.grow), depth: q.depth * Math.min(1, q.age / q.grow) }));

/** The bots (SPEC M5 11.): with 巡夜者 5 件, after the landing they press the key again `bot.presses` times. */
export function stompPick(h: Hero): string | null {
  const call = callPick(h); if (call) return call; // 巡夜者 5 件 on a 刺客 (BACKLOG 291)
  const k = N.k, st = stompOf(k); if (!st || h.z > 0 || !stompsLeft(k)) return null;
  return N.n < st.bot.presses ? k : null;
}

/** The damage parts the sets add to skill `k`'s info now (docs/STORY.md M5 技能信息): each stomp's ring, the finisher's cut, the bursts, the pillar. */
export function setParts(k: string): ['ring1' | 'ring2' | 'finish' | 'blast' | 'pillar' | 'bomblet' | 'again' | 'small' | 'seam1' | 'seam2', number][] {
  const st = stompOf(k), f = finishOf(k), fan = fanOf(k), pil = pillarOf(k), out: ['ring1' | 'ring2' | 'finish' | 'blast' | 'pillar' | 'bomblet' | 'again' | 'small' | 'seam1' | 'seam2', number][] = [], bo = bombletsOf(k);
  if (st) st.rings.slice(0, st.times).forEach((r, i) => out.push([st.seam ? (i ? 'seam2' : 'seam1') : i ? 'ring2' : 'ring1', r.mult]));
  if (f) out.push(['finish', f.mult]);
  if (bo) out.push(['bomblet', bo.mult ?? 1]);
  if (fan) out.push(['blast', fan.burst.mult]); // 黄铜 5 件 (BACKLOG 132): each wave's burst
  const sk = skipMult(k); if (sk) out.push(['again', sk]); // 炮匠 3 件 (BACKLOG 221): where the shell hopped to
  const cr = crumbsOf(k); if (cr) out.push(['small', cr.mult ?? 1]); // 发条工坊 5 件 (BACKLOG 222)
  if (pil) out.push(['pillar', pil.mult]); // 晨曦 5 件: the pillar, in place of the hit (logic/skillInfo.ts drops it)
  return out;
}
/** The finisher's pull now (tests): each enemy pulled and how far toward the spot (1 all the way). */
export const pulledNow = (): { m: Mon; k: number }[] => P.pulled.map((p) => ({ m: p.m, k: p.k }));
