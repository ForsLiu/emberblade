// 魔法师 (BACKLOG 247, SPEC M9 5., docs/CLASS.md 魔法师): 普攻's 飞弹, which go after whoever is in front, 坠地, 气浪 and 闪现. The state
// machine is logic/hero.ts, which asks here; the crystal is logic/crystal.ts. Numbers: `moves.mage` and data/skills.json.
import { sfx, W } from './state';
import { inp } from './input';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { boxHit, hitTarget } from './combat';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { blast } from './blast';
import { strikable } from './props';
import { roomX } from './physics';
import { bigOf } from './pace';
import { mage } from './crystal';
import { isPillar } from './setForms';
import { boltMark, dyeNow } from './reaction';
import { boonHeavy } from './boonHits';
import { goesThrough, splitOut } from './portal';
import { cloudStrikes } from './weather';
import { cycleNow } from './orbs';
import { byHim, leavesPast, pastDoes, pastK, pastName, pastStands } from './past';
import { layTrail, type MageMove } from './mageSets';
import type { BoltSpec, MeleeHit, MoveSpec } from './data';
import type { WeaponMove } from './saint';
import type { BoltProj, Hero, Mon } from './types';

const STAR = '#fff6d8', GOLD = '#ffd36b';
/** Where a 飞弹 leaves the 法杖: px in front and up. */
export const TIP = { x: 14, z: 30 };
/** How many places back a 飞弹's tail remembers. */
const TAIL = 6;

/** 普攻 `key` as a 魔法师 does it, walking on meanwhile; null for any other class. */
export function mageAttack(key: 'atk1' | 'atk2' | 'atk3'): MoveSpec | null {
  const M = mage(); return M ? ({ ...M[key], walk: M.moveAtk * W.D.hero.walk } as WeaponMove) : null;
}

/** Whom a 飞弹 leaving `h` goes after: the nearest in front within `aim`; nobody: null, straight on. */
function aimAt(h: { x: number; y: number; face: number }, past = false): Mon | null {
  const [far, deep] = mage()!.aim; let best: Mon | null = null, d0 = Infinity;
  for (const m of W.ents) {
    if (m.dead || m.remove || m.state === 'spawn' || !strikable(m) || (past && !meant(m))) continue;
    const dx = (m.x - h.x) * h.face, dy = Math.abs(m.y - h.y), d = Math.hypot(dx, dy); if (dx < 0 || dx - m.w / 2 > far || dy > deep || d >= d0) continue;
    best = m; d0 = d;
  }
  return best;
}
const RAD = Math.PI / 180;
/** The 飞弹 of the move under way whose time has come. */
export function boltsOut(e: Hero, d: MoveSpec, t: number): void {
  d.bolts?.forEach((s, i) => {
    const id = -1 - i; if (t < s.t || e.hitDone.has(id)) return; e.hitDone.add(id);
    const big = !!s.heavy, side = (s.side ?? 0) * RAD, x = e.x + e.face * TIP.x;
    W.projs.push({ isProj: true, k: 'bolt', x, y: e.y, z: e.z + TIP.z, dir: e.face > 0 ? side : Math.PI - side, from: e.x, thrown: e.x, aim: aimAt(e), t: 0, h: s, src: e.mkey ?? 'other', cast: e.cast, big, mark: dyeNow()?.mark, was: [] });
    if (big && leavesPast(e.mkey)) { const k = pastK(e.cast), cast = e.cast; pastDoes(e, (q) => pastBolt(q, s, k, cast)); } // 时空回廊 (BACKLOG 265)
    burst(x, e.y, e.z + TIP.z, big ? 7 : 3, GOLD, big ? 90 : 50, 0.2, 2); sfx(big ? 'boltBig' : i || e.mkey === 'atk2' ? 'bolt2' : 'bolt');
  });
}
/** A 大飞弹 `s` of a 旧我's, × `k`, from where `q` stands, after whoever is before him then. */
function pastBolt(q: { x: number; y: number; z: number; face: number }, s: BoltSpec, k: number, cast: number): void {
  const x = q.x + q.face * TIP.x; W.projs.push({ isProj: true, k: 'bolt', x, y: q.y, z: q.z + TIP.z, dir: q.face > 0 ? 0 : Math.PI, from: q.x, aim: aimAt(q, true), t: 0, h: { ...s, mult: (s.mult ?? 1) * k, stop: 0 }, src: pastName(), cast, big: true, past: true, was: [] });
  burst(x, q.y, q.z + TIP.z, 6, STAR, 80, 0.2, 2); sfx('boltBig', { past: true });
}
/** 时空回廊 (BACKLOG 265, logic/corridor.ts): one of him stands at `at`; `wait` s from now, and as long as his arm takes, he turns to the nearest there is and throws a 大飞弹, × `k`. */
export function throwsBolt(h: Hero, at: { x: number; y: number }, wait: number, k: number): void {
  const m = mage()?.atk3, s = m?.bolts?.find((b) => b.heavy), cast = h.cast; if (!m || !s) return;
  pastStands(h, at, Math.max(wait, s.t), m, 'atk3', s.t, (q) => { const l = W.ents.filter(meant).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0]; if (l && Math.abs(l.x - q.x) > 1) q.face = Math.sign(l.x - q.x); pastBolt(q, s, k, cast); });
}
/** Whom a 旧我's 大飞弹 goes after: enemies; nothing the hero has to choose with a blow of his own. */
const meant = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);
/** The way from `a` to `b`, the short way round. */
const turnTo = (a: number, b: number): number => { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
/** One step: it turns toward whom it is after, as far as it can; that one fallen, straight on. Gone at the first it strikes, at its end, at a wall. */
export function updateBolt(p: BoltProj, dt: number): void {
  const s: BoltSpec = p.h, m = p.aim; if (m && (m.dead || m.remove)) p.aim = null;
  p.was.unshift([p.x, p.y, p.z]); if (p.was.length > TAIL) p.was.length = TAIL;
  if (p.aim) { const w = s.turn * RAD * dt; p.dir += clamp(turnTo(p.dir, Math.atan2(p.aim.y - p.y, p.aim.x - p.x)), -w, w); }
  p.z += clamp((p.aim ? p.aim.z + p.aim.h * 0.5 : p.z) - p.z, -90 * dt, 90 * dt);
  const was = p.x, x0 = p.from ?? was; p.from = undefined; p.x += Math.cos(p.dir) * s.speed * dt; p.y += Math.sin(p.dir) * s.speed * dt;
  const lo = Math.min(x0, p.x) - s.r, hi = Math.max(x0, p.x) + s.r; dbgPush(lo, hi, p.y, s.depth, 0, s.top, 0, 0.04);
  let hit: Mon | null = null, d0 = Infinity;
  for (const e of W.ents) {
    if (e.dead || e.remove || e.state === 'spawn' || !strikable(e) || (p.past && !meant(e)) || e.x + e.w / 2 < lo || e.x - e.w / 2 > hi || Math.abs(e.y - p.y) >= s.depth || e.z >= s.top) continue;
    const d = Math.abs(e.x - x0); if (d < d0) { d0 = d; hit = e; }
  }
  if (hit) {
    const face = Math.cos(p.dir) < 0 ? -1 : 1;
    const h = s.light && hit.z > 0 ? { ...s, light: undefined } : s; // a small one staggers nobody on their feet (BACKLOG 258); in the air it keeps them up
    const lit = p.src === 'atk3' && p.mark && cycleNow() ? { ...h, mark: { k: p.mark, id: p.cast } } : h; // 元素轮转 (BACKLOG 262): a 大飞弹 sets reactions off too
    const on = hit, land = (): boolean => hitTarget(W.hero!, on, lit, p.x - Math.cos(p.dir) * 40, p.src, p.cast);
    if (p.past) byHim(land); else if (land()) { boltMark(hit, p.mark, p.src); if (p.src === 'atk3') { boonHeavy(W.hero!, p.cast, face); cloudStrikes(W.hero!); /* BACKLOG 259 */ } } // 追光 on a 大飞弹 (BACKLOG 257)
    burst(p.x, p.y, p.z, p.big ? 14 : 5, STAR, p.big ? 130 : 80, 0.3, 2); if (p.big && !p.past) shake(3);
    p.dead = true; return;
  }
  // 天洞's last blow (BACKLOG 270): his own 飞弹, thrown from close by; from afar it flies past (it finds its own way, and a big one is a heavy blow), wherever he has run to since
  if (!p.past && p.thrown !== undefined && strikeSpots((q) => q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - p.y) < s.depth && q.z <= p.z + s.r && Math.abs(q.x - p.thrown!) - q.w / 2 <= ENDINGS.choice.near, { heavy: s.heavy, cast: p.cast, key: p.src })) { p.dead = true; burst(p.x, p.y, p.z, p.big ? 14 : 5, STAR, p.big ? 130 : 80, 0.3, 2); return; }
  if (goesThrough(p, was)) { p.aim ??= aimAt({ x: p.x, y: p.y, face: Math.cos(p.dir) < 0 ? -1 : 1 }, p.past); splitOut(p); /* 钟楼 5 件 (BACKLOG 268) */ return; } // 传送门 (BACKLOG 261)
  if (p.t >= s.life || p.x < 4 || p.x > ROOM.w - 4) { p.dead = true; burst(p.x, p.y, p.z, 3, GOLD, 40, 0.25, 2); }
}

/** 坠地: straight down, nothing sideways; where it lands the ring opens and the rest of the move is getting up. */
export function plungeStep(e: Hero, d: MoveSpec): void { if (!d.plunge || e.slammed) return; e.vx = 0; e.vy = 0; if (e.z > 0) { e.vz = -d.plunge.speed; strikeSpots((s) => boxHit(e, d.plunge!.body, s), { cast: e.cast, key: e.mkey ?? undefined }); } else plungeLand(e); }
/** The hero touched the floor in the middle of it (logic/physics.ts). False: no 坠地, or already down. */
export function plungeLand(e: Hero): boolean {
  const P = e.move?.plunge; if (!P || e.slammed) return false;
  e.slammed = true; e.vx = 0; e.jvx = 0; blast(e, P.blast, { big: 1, src: e.mkey ?? 'other', cast: e.cast });
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 6, vr: P.blast.r / 0.16, life: 0.2, max: 0.2, col: GOLD });
  burst(e.x, e.y, 4, 10, STAR, 120, 0.35, 2); dust(e.x, e.y, 8); shake(4); sfx('slam'); return true;
}

/** Where the 闪现 under way set off and how far it goes; the light left there bursts at `at`. */
const B = { cast: -1, x: 0, y: 0, z: 0, dx: 0, dy: 0, face: 1, gone: 0, at: -Infinity, burst: false };
/** A new run, 一键复位, another branch or class: no 闪现 under way (casts are counted from 0 again, so the last one's number may come back). */
export function resetBlink(): void { B.cast = -1; }
/** Another room in the middle of one: where it set off is not in here, so nothing goes off there (BACKLOG 256). */
export function blinkLeaves(): void { B.burst = true; }
/** 闪现, each step of a move with `blink`: off the way held (none: the way faced), the height kept; then the burst where it began. */
export function blinkStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.blink; if (!K) return;
  if (B.cast !== e.cast) {
    const ax = Math.sign(inp.ax), ay = Math.sign(inp.ay);
    Object.assign(B, { cast: e.cast, x: e.x, y: e.y, z: e.z, dx: (ax || (ay ? 0 : e.face)) * K.dist, dy: ay * K.deep, face: e.face, gone: 0, burst: false });
  }
  e.vx = 0; e.vy = 0; if (e.z > 0) e.vz = 0;
  const u = clamp((t - K.t) / K.time, 0, 1); if (u > B.gone) { e.x = roomX(e.x + B.dx * (u - B.gone)); e.y = clamp(e.y + B.dy * (u - B.gone), ROOM.top, ROOM.bot); B.gone = u; }
  if (t < K.at || B.burst) return;
  B.burst = true; const big = bigOf(e), T = (d as MageMove).trail; if (T) { layTrail(e, T, B.x, B.y, big); return; } /* BACKLOG 256 */ blast({ x: B.x, y: B.y }, K.blast, { big, src: e.mkey ?? 'other', cast: e.cast });
  W.parts.push({ t: 'ringfx', x: B.x, y: B.y, z: 0, r: 4, vr: (K.blast.r * big) / 0.2, life: 0.22, max: 0.22, col: GOLD }); burst(B.x, B.y, B.z + 20, 14, STAR, 110, 0.4, 2);
}
/** The figure of light where the 闪现 under way began (the drawing), until it bursts; how far along the hero is. Null: none. */
export function blinkFrom(h: Hero | null): { x: number; y: number; z: number; face: number; gone: number } | null { return h && h.move?.blink && B.cast === h.cast ? (B.burst && B.gone >= 1 ? null : { ...B }) : null; }

/** What a 魔法师's blow with a box looks and sounds like as it lands (no sword's trail): 气浪's wave of light up off the floor, 杖扫's low arc. */
export function mageFx(e: Hero, key: string | null, h: MeleeHit): void {
  if (key === 'gust') {
    if (isPillar(e.move)) return; // 晨曦 5 件 (BACKLOG 256): the pillar is drawn on its own
    for (let i = 0; i < 16; i++) W.parts.push({ t: 'spark', x: e.x + e.face * rnd(0, h.box[1]), y: e.y + rnd(-10, 10), z: rnd(0, 6), vx: e.face * rnd(30, 110), vz: rnd(140, 300), life: 0.35, max: 0.35, size: i % 3 ? 2 : 3, col: i % 3 ? GOLD : STAR, g: 420 });
    // (the wave itself: render/staffMarks.ts)
    dust(e.x + e.face * 20, e.y, 8); shake(3); sfx('gust');
  } else if (key === 'dash') { for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x: e.x + e.face * (12 + i * 6), y: e.y + rnd(-4, 4), z: rnd(2, 8), vx: e.face * rnd(120, 220), vz: rnd(20, 80), life: 0.2, max: 0.2, size: 2, col: i % 2 ? GOLD : STAR, g: 200 }); dust(e.x + e.face * 14, e.y, 6); sfx('swing'); }
}
