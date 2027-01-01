// Story props (BACKLOG 26, SPEC M2 剧情事件): grey statues lit by three hits, lock pillars smashed by three hits, a seat
// the hero stands in, and captives freed by a boss fight. Any hero attack counts as one hit, once per move; enemies never
// hit them; they never block anyone or the door. What was not done stays for the next visit (it lives in the save flags).
// A lock pillar only gives once the room is clear (哈罗德's cage: after the fight, never by a stray swing in it, BACKLOG 30).
// The blueprint a lit boss leaves on the floor plays its line once the hero walks up to it.
import { propRoom } from './rooms';
import { onaHit } from './lake';
import { shardMeant, shardHit, shardStep } from './boons';
import { chestHit } from './abyss';
import { breakBottle } from './gunYard';
import { popBubble } from './wandYard';
import { kidStep } from './shadeKid';
import { game, W, save, sfx, writeSave } from './state';
import { fxRnd, rnd } from './util';
import { LAMP_ORANGE } from './consts';
import { lookAtFree } from './camera';
import { burst, dust, stop } from './fx';
import { say, sayOnce, speakerOf } from './bubbles';
import { recordLit } from './stats';
import { bossSeated, seatOn, sitDown } from './seat';
import { staffStep } from './staff';
import type { PropData } from './data';
import type { Mon } from './types';

/** 松绑's chain (docs/ART.md 特效·松绑): black iron, two shades. */
const CHAIN_IRON = '#6a6672', CHAIN_DARK = '#3a3640';

/** Grey-statue grey and the white-gold sparks of lighting (docs/ART.md 灰像灰, 特效·点亮). */
export const STATUE_GREY = '#8d8f99';
const SPARK = ['#fff6d8', '#ffd36b'];

/** Whether hero hits count on props: off while a bot plays with `story` false (it walks past them, BACKLOG 26). */
export const propRules = { count: true };

/** The prop is still waiting: not lit, smashed, sat in or freed. */
function pending(p: PropData): boolean {
  const f = save.flags;
  if (p.kind === 'statue' || p.kind === 'captive') return !f.rescued[p.who!];
  // the seat is there on every first clear (回到落座之前 puts it back), never on a replay (BACKLOG 34)
  if (p.kind === 'seat') return seatOn();
  return !f[p.flag!];
}

/** Body [w, h] of a prop from data/props.json. */
function body(p: PropData): [number, number] {
  const P = W.D.props;
  return p.kind === 'lock' ? P.lock : p.kind === 'seat' ? P.seat : P.people[p.who!];
}

/** Puts the current room's pending props in the world; `make` builds a bare 'prop' entity (combat.makeMon, passed in to keep imports one-way). */
export function spawnProps(make: (x: number, y: number) => Mon): void {
  if (W.ents.some((e) => e.kind === 'prop')) return; // already placed (entering the room, then its first wave)
  const props = W.D.dungeons[game.dungeon]?.props ?? [];
  for (const p of props) {
    if (p.room !== propRoom() || !pending(p)) continue;
    const e = make(p.x, p.y ?? W.D.props.y), [w, h] = body(p);
    Object.assign(e, { w, h, face: 1, state: 'idle', inv: 0 });
    e.prop = { kind: p.kind, who: p.who ?? '', flag: p.flag ?? '', line: p.line ?? '', hits: 0, casts: [], side: -1, t: 0, lines: p.lines, throne: p.throne, scaffold: p.scaffold };
    if (p.scaffold) e.z = W.D.props.deck; // 玛格 bound on the 刑台's deck (BACKLOG 111)
    W.ents.push(e);
  }
}

/** The story props in the room. */
export const propsInRoom = (): Mon[] => W.ents.filter((e) => e.kind === 'prop');
/** Someone just lit or freed in the room is still lighting up or speaking (the bots wait for them before the door, BACKLOG 111). */
export const propSpeaking = (): boolean => propsInRoom().some((e) => e.state === 'lit' || game.talk.some((b) => b.ent === e));
/** A captive is still bound in the room (a `frees` wind-up would let them go). */
export const captiveWaits = (): boolean => propsInRoom().some((e) => e.prop!.kind === 'captive' && e.state === 'idle');
/** A grey statue still waiting to be lit (the bots knock on these after clearing a room). */
export const greyStatues = (): Mon[] => propsInRoom().filter((e) => e.prop!.kind === 'statue' && e.state === 'idle');

/** A story prop a blow does something to now (a grey statue, an open lock, the banner pole, a 残光, the chest, a bottle, 奥娜): the 枪手's bullets fly past any other, and the 枪托 is not swung at one (BACKLOG 202). Anyone who is no prop: always. */
export function strikable(e: Mon): boolean {
  const p = e.prop; if (e.kind !== 'prop') return true;
  if (p?.kind === 'ona') return true;
  if (!p || e.state !== 'idle') return false;
  if (p.kind === 'boon') return shardMeant(e);
  if (p.kind === 'chest' || p.kind === 'bottle' || p.kind === 'bubble') return true;
  return propRules.count && (p.kind === 'statue' || p.kind === 'pole' || (p.kind === 'lock' && game.doorOpen));
}

/**
 * A hero attack (move number `cast`) touched prop `e`: a statue or lock pillar counts one hit per move and lights or
 * breaks at props.json `hits`. Returns true when the hit counted.
 */
export function propHit(e: Mon, cast: number): boolean {
  const p = e.prop, h = W.hero;
  if (p?.kind === 'bottle') { if (e.state === 'idle') breakBottle(e); return true; } // 「玛格教开枪」 (BACKLOG 203)
  if (p?.kind === 'bubble') { if (e.state !== 'idle') return false; popBubble(e); return true; } // 「温蒂的课」 (BACKLOG 248)
  if (p?.kind === 'plank' || p?.kind === 'wall') return false;
  if (p?.kind === 'boon') { shardHit(e); return false; }
  if (p?.kind === 'chest') return chestHit(e, cast); // 探底's 旧矿灯 (BACKLOG 156): three knocks open it // 残光 (BACKLOG 152): a hit takes it in
  if (p?.kind === 'ona') { onaHit(e, cast); return false; } // 镜湖 (BACKLOG 113): she is invincible; a hit is a light taken in
  if (!p || !propRules.count || e.state !== 'idle' || (p.kind !== 'statue' && p.kind !== 'lock' && p.kind !== 'pole') || p.casts.includes(cast)) return false;
  if (p.kind === 'lock' && !game.doorOpen) return false; // the gate's banner pole (BACKLOG 37) counts at once: there is no fight
  p.casts.push(cast); p.hits++; p.side = h && h.x < e.x ? -1 : 1;
  e.flash = 0.1; stop(0.04); sfx('hit');
  const z = e.h * 0.55;
  for (let i = 0; i < 5; i++) W.parts.push({ t: 'spark', x: e.x + p.side * e.w * 0.4, y: e.y, z: z + rnd(-6, 6), vx: p.side * rnd(20, 70), vz: rnd(30, 90), life: 0.4, max: 0.4, size: 2, col: STATUE_GREY, g: 400 });
  if (p.hits >= W.D.props.hits) { if (p.kind === 'statue') light(e); else smash(e); }
  return true;
}

/** Lighting (docs/ART.md 特效·点亮): white-gold sparks burst, grey flakes fall off; the person is rescued at once. */
function light(e: Mon): void {
  const p = e.prop!;
  e.state = 'lit'; e.st = 0;
  burst(e.x, e.y, e.h * 0.6, 18, SPARK[0], 140, 0.5, 3); burst(e.x, e.y, e.h * 0.6, 10, SPARK[1], 100, 0.5, 2);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 6, vr: 220, life: 0.35, max: 0.35, col: SPARK[0] });
  flakes(e, 16); sfx('clear');
  save.flags.rescued[p.who] = true; recordLit(p.who); writeSave();
}

/** A lock pillar (or the gate's banner pole, which has no flag: logic/gate.ts reads its state) gives: flag set, bits fly. */
function smash(e: Mon): void {
  const p = e.prop!;
  e.state = 'broken'; e.st = 0; flakes(e, 12); dust(e.x, e.y, 10); sfx('slam');
  if (p.flag) { (save.flags as unknown as Record<string, boolean>)[p.flag] = true; writeSave(); }
}

/** Grey flakes peeling off and falling. */
function flakes(e: Mon, n: number): void {
  for (let i = 0; i < n; i++) W.parts.push({ t: 'dust', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y, z: rnd(4, e.h), vx: rnd(-40, 40), vz: rnd(20, 80), life: 0.7, max: 0.7, size: rnd(1, 3), col: STATUE_GREY, g: 300 });
}

/**
 * A captive is let go (BACKLOG 33, 发条矿场): rescued and saved at once; the clamp springs open, it hops out of its cart
 * saying its line, then runs out of the room to the left (gone once off screen and done talking).
 */
export function freeCaptive(e: Mon): boolean {
  const p = e.prop; if (!p || p.kind !== 'captive' || e.state !== 'idle') return false;
  save.flags.rescued[p.who] = true; recordLit(p.who); writeSave();
  e.state = 'lit'; e.st = 0; e.face = -1; dust(e.x, e.y, 6); sfx('brk');
  if (p.scaffold) unchain(e); // 玛格 let go on the 刑台 (SPEC M5 1d)
  if (p.line) say(p.line, e);
  return true;
}

/**
 * 玛格 let go on the 刑台 (docs/ART.md 特效·松绑): the post's chain snaps in the middle, three or four black iron lengths
 * drop onto the deck and bounce, a few lamp-orange sparks; the camera looks over at her (logic/camera.ts).
 */
function unchain(e: Mon): void {
  const z = e.z, top = e.z + e.h * 0.6;
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'dust', x: e.x + fxRnd(-6, 6), y: e.y + fxRnd(-2, 2), z: top - i * 4, vx: fxRnd(-50, 50), vz: fxRnd(30, 90), life: 2.2, max: 2.2, size: 4, col: i % 2 ? CHAIN_IRON : CHAIN_DARK, g: 420, fl: z });
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'spark', x: e.x + fxRnd(-4, 4), y: e.y, z: top, vx: fxRnd(-90, 90), vz: fxRnd(40, 140), life: 0.8, max: 0.8, size: 2, col: LAMP_ORANGE, g: 500, fl: z });
  lookAtFree(e.x, e);
}

/** Frees the next captive still in its cart, in the boss's `captives` order (芬恩 before 莉拉); false when none is left. */
export function freeNext(order: string[]): boolean {
  const left = propsInRoom().filter((e) => e.prop!.kind === 'captive' && e.state === 'idle');
  for (const who of order) { const e = left.find((c) => c.prop!.who === who); if (e) return freeCaptive(e); }
  return false;
}

/**
 * A person who comes out at the end of a boss fight: the one who drove a lit machine (bosses.json `pilot`, 格林) climbs
 * down from its cockpit at x, y, `z` px up; the one a yielding boss leaves behind (托比, BACKLOG 34) steps out at z 0.
 * Then they walk out to the left. `make` as in spawnProps.
 */
export function spawnPerson(make: (x: number, y: number) => Mon, who: string, x: number, y: number, z: number): Mon {
  const e = make(x, y), [w, h] = W.D.props.people[who];
  Object.assign(e, { w, h, z, face: -1, state: 'lit', inv: 0 });
  e.prop = { kind: 'pilot', who, flag: '', line: '', hits: 0, casts: [], side: -1, t: z }; // `t`: the cockpit height it climbs down from
  W.ents.push(e);
  return e;
}

/** The person is still saying (or waiting to say) a line. */
const talking = (e: Mon): boolean => game.talk.some((b) => b.ent === e);

/** The blueprint a lit boss leaves on the floor at x, y (it speaks once the hero is within props.json `planNear` px along the room) (BACKLOG 30, docs/ART.md 物件·图纸); `make` as in spawnProps. */
export function dropPlan(make: (x: number, y: number) => Mon, x: number, y: number, line: string): void {
  const e = make(x, y), [w, h] = W.D.props.plan;
  Object.assign(e, { w, h, face: 1, state: 'idle', inv: 0 });
  e.prop = { kind: 'plan', who: 'plan', flag: '', line, hits: 0, casts: [], side: -1, t: 0 };
  W.ents.push(e); dust(x, y, 4);
}

/** One step of a prop: the lit person stands, speaks and walks out to the left; the seat counts the hero standing in it; the blueprint speaks once the hero is near. */
export function updateProp(e: Mon, dt: number): void {
  const p = e.prop!, P = W.D.props, h = W.hero;
  if (p.kind === 'chest') { p.t += dt; return; } // 旧矿灯 (BACKLOG 156): `t` since the last knock (the shake)
  if (p.kind === 'shade') { kidStep(e, dt); return; } // 影子孩子 (BACKLOG 163)
  if (p.kind === 'boon') { shardStep(e, dt); return; } // 残光 (BACKLOG 152): bobbing, taken in, sinking
  if (p.kind === 'ona') { p.t += dt; return; } // 奥娜 (BACKLOG 113): logic/lake.ts moves her; `t` since the last blow on her cane
  if (p.kind === 'folk' || p.kind === 'pole' || p.kind === 'letter' || p.kind === 'master' || p.kind === 'bottle' || p.kind === 'plank' || p.kind === 'wall' || p.kind === 'bubble') return; // the gate's cast moves in logic/gate.ts, the 训练场's masters in logic/train.ts
  if (p.kind === 'staff') { staffStep(e); return; } // the 摘星杖 (BACKLOG 119): picked up when the hero walks onto it
  if (p.kind === 'plan') {
    // along the room only: at any depth (playtest 30)
    if (e.state === 'idle' && h && !h.dead && Math.abs(h.x - e.x) < P.planNear) { e.state = 'read'; sayOnce(p.line, e); }
    return;
  }
  // the first grey statue a hero comes near once the room is clear: what to do with it (BACKLOG 231); the king on his throne keeps his silence
  if (p.kind === 'statue' && !p.throne && e.state === 'idle' && propRules.count && game.doorOpen && h && !h.dead && Math.abs(h.x - e.x) < P.sayNear && !game.talk.length) sayOnce('statue.knock', h);
  // lines waiting for the hero to be near (托比 stepping out from behind the table, BACKLOG 34)
  if (p.queue?.length && h && Math.abs(h.x - e.x) < P.sayNear) { for (const k of p.queue) { const s = speakerOf(k, e); if (s) say(k, s); } p.queue = []; }
  // a freed captive hops out of its cart (its line was said when it was freed); a pilot climbs down from the cockpit
  if (e.state === 'lit' && (p.kind === 'captive' || p.kind === 'pilot')) {
    const T = p.kind === 'captive' ? P.hop : P.light, u = Math.min(1, e.st / (T || 1));
    e.z = p.kind === 'captive' ? Math.sin(Math.PI * u) * P.hopUp + (1 - u) * (p.scaffold ? P.deck : P.cartUp) : (1 - u) * p.t;
    if (u >= 1) { e.z = 0; e.state = 'leave'; e.st = 0; e.face = -1; }
  } else if (e.state === 'lit' && e.st >= (p.kind === 'statue' ? P.light : 0)) {
    e.state = 'leave'; e.st = 0; e.face = -1;
    if (p.line) say(p.line, e);
    for (const k of p.lines ?? []) say(k, e); // the king's two lines, in order (BACKLOG 111)
  } else if (e.state === 'leave') {
    // with lines still waiting (托比) it walks up to the hero first, so they are always said (BACKLOG 54), then leaves left
    e.face = p.queue?.length && h ? (h.x > e.x ? 1 : -1) : -1;
    e.x += e.face * P.walk * dt;
    if (e.x < -e.w && !talking(e) && !p.queue?.length) e.remove = true;
  } else if (p.kind === 'seat' && e.state === 'idle' && h && !h.dead) {
    // only while its boss still waits seated (or with no boss in the room yet); a story-free bot never sits
    const inside = propRules.count && Math.abs(h.x - e.x) < e.w / 2 && Math.abs(h.y - e.y) < P.seatDepth && h.z <= 0 && (bossSeated() || !game.boss);
    p.t = inside ? p.t + dt : 0;
    if (p.t >= P.sit) { e.state = 'used'; e.st = 0; sitDown(p.flag); }
  }
}

/** How far sitting down has filled (0 to 1): the time stood in the seat over props.json `sit` (BACKLOG 54: drawn as a ring in front of the chair). */
export const seatProgress = (e: Mon): number => (e.prop?.kind === 'seat' && e.state === 'idle' && W.D.props.sit > 0 ? Math.min(1, e.prop.t / W.D.props.sit) : 0);

/** Whether the forge is open: the person named by props.json `forge` (布鲁诺) has been lit. */
export const forgeOpen = (): boolean => !!save.flags.rescued[W.D.props.forge];
