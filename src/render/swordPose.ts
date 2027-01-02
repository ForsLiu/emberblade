// How the 剑士 stands and swings, and the 魔法师 with the 法杖 (BACKLOG 251, staffCards.ts) (BACKLOG 238, docs/ART.md 剑士的动作): runs the 动作卡 of swordCards.ts along the move's own
// clock, and goes from one state to the next without a jump. 剑圣's go by the weapon in hand (swordWeapons.ts, BACKLOG 240).
import { game, save, W } from '../logic/state';
import { lookBranch, skillSpec } from '../logic/branch';
import { clamp } from '../logic/util';
import type { Box, MoveSpec, ShapeId, SkillSpec, WeaponId } from '../logic/data';
import type { Hero } from '../logic/types';
import { stride, type Pose } from './heroPose';
import { aim, BALL, CARDS, FLAT, handOf, leftOf, mix, near, RUNE_REST, STILL, swordAt, type Card, type Key, type LightKind, type Reach } from './swordCards';
import { GUARD, HELD, SIP, SKILLS } from './swordSkills';
import { chargeNow } from '../logic/draw'; import { heldNow } from '../logic/held';
import { guardNow } from '../logic/guard';
import { setFxOf, stompOf } from '../logic/setMoves';
import { isBack } from '../logic/draw';
import { heroWeapon } from '../logic/saint';
import { pointed, sinceSwap, swapOpen } from '../logic/swap';
import { swordLen } from './swordArm';
import { ARTS, flurry, wheel, type Run } from './swordArts';
import { beatsOf } from './swordBeats';
import type { MageMove } from '../logic/mageSets';
import { STAFF_CARDS, STAFF_GUARD, STAFF_STILL, BOOK_STILL, CHRONO_STILL, SUMMON_STILL, stick, TREADS } from './staffCards';
import { hookClock, jabs, rend, knifeCard, KNIFE_CARDS, KNIFE_GUARD, KNIFE_STILL, overClock } from './knifeCards';
import { RAVEN_IDLE } from './ravenOutfit';
import { VENOM_IDLE } from './venomOutfit';
import { thrownBack, tumbles } from './chase';
import { HUNT_CARDS, BOW_HELD, HUNT_GUARD, HUNT_IDLE, HUNT_RUN, HUNT_WALK, huntCard } from './hunterCards';
import { perClass } from '../logic/heroClass';
import { SHIELD_CARDS, SHIELD_GUARD, SHIELD_HELD, SHIELD_STILL } from './shieldCards';
import { breathBack } from './drill'; import { under } from '../logic/burrow';
import { PALADIN_IDLE } from './holyOutfit'; import { JUDGE_IDLE } from './judgeOutfit';
import { ramNow } from '../logic/shieldman'; import { kegNow, midCharge } from '../logic/shieldSets';
import { planted } from '../logic/might'; import { PLANT } from './dragonCards'; import { nightOn } from '../logic/night'; import { heroShape } from '../logic/shapes'; import { petNow } from '../logic/pet'; import { cutCard, diveSlope, winged } from '../logic/wings'; import { WING_CARDS, WING_GUARD, CHIN_IDLE, DRILL_CARDS, DRILL_STILL, FREE_CARDS, WARD_CARDS, WARD_GUARD, WARD_HELD, WARD_IDLE } from './dragonCards';
import { MOUNT_CARDS, MOUNT_OFF, MOUNT_STILL, MOUNT_STOP } from './mountCards'; import { mounted, mountSeen } from '../logic/mount';
import { AVATAR, NIGHT_CARDS, NIGHT_STILL } from './nightCards';
import { booked } from '../logic/ledger';
import { crossed, follows, HOLDS, HOME, HOME_TIME, inHands, STANDS, SWAP, WEAPON_CARDS } from './swordWeapons';

/** What each class that is on 动作卡 stands, blocks and strikes by: the 剑士, and the 魔法师 with the 法杖 (BACKLOG 251). */
interface Deck { cards: Record<string, Card>; still: typeof STILL; guard: typeof GUARD }
const BLADE: Deck = { cards: { ...ARTS, ...SKILLS, ...CARDS }, still: STILL, guard: GUARD }, DECKS: Record<string, () => Deck> = { swordsman: () => BLADE, gunner: () => BLADE, mage: () => staffDeck(STAFF_STILL), assassin: () => (hunts() ? huntDeck() : { cards: knifeCards(), still: lookBranch() === 'raven' ? { ...KNIFE_STILL, idle: RAVEN_IDLE } : lookBranch() === 'venom' ? { ...KNIFE_STILL, idle: VENOM_IDLE } : KNIFE_STILL, guard: KNIFE_GUARD }), knight: () => (nightOn() ? { cards: nightCards(), still: NIGHT_STILL, guard: SHIELD_GUARD } : { cards: heroShape() ? dragonCards(heroShape()!) : knightCards(), still: lookBranch() === 'paladin' ? { ...SHIELD_STILL, idle: PALADIN_IDLE } : lookBranch() === 'judge' ? { ...SHIELD_STILL, idle: JUDGE_IDLE } : lookBranch() === 'dragon' || heroShape() ? { ...SHIELD_STILL, ...(heroShape() === 'ward' ? { idle: WARD_IDLE } : heroShape() === 'drill' ? DRILL_STILL : heroShape() === 'mount' ? { idle: MOUNT_STILL.idle, brake: MOUNT_STOP, jump: { ...SHIELD_STILL.jump, land: MOUNT_STOP, set: MOUNT_STOP } } : petNow()?.act === 'chin' ? { idle: CHIN_IDLE } : {}) } : SHIELD_STILL, guard: heroShape() === 'ward' ? WARD_GUARD : W.hero && W.hero.z > 0 && winged() ? WING_GUARD : SHIELD_GUARD }) /* BACKLOG 315 */ };
/** The 骑士's, and as the 夜罚者 (BACKLOG 323). */
let knightsOwn: Record<string, Card> | null = null, nights: Record<string, Card> | null = null; // (made when asked for: they come with the class)
const knightCards = (): Record<string, Card> => (knightsOwn ??= { ...SHIELD_CARDS, avatar: AVATAR, shape: FREE_CARDS.shape, offHer: MOUNT_OFF }), nightCards = (): Record<string, Card> => (nights ??= { ...knightCards(), ...NIGHT_CARDS });
/** … a 龙骑士's, the 龙技 as 火花 is (BACKLOG 324). */
let freed: Record<string, Card> | null = null, warded: Record<string, Card> | null = null, drilled: Record<string, Card> | null = null, flown: Record<string, Card> | null = null, ridden: Record<string, Card> | null = null; const dragonCards = (id: ShapeId): Record<string, Card> => (id === 'ward' ? (warded ??= { ...knightCards(), ...WARD_CARDS }) : id === 'wing' ? (flown ??= { ...knightCards(), ...WING_CARDS }) /* 332 */ : id === 'mount' ? (ridden ??= { ...knightCards(), ...MOUNT_CARDS }) /* 333 */ : id === 'drill' ? (drilled ??= { ...knightCards(), ...DRILL_CARDS }) /* BACKLOG 325 */ : (freed ??= { ...knightCards(), ...FREE_CARDS }));
/** A 猎人's (BACKLOG 289), and every card a 刺客 of any branch may need; made when asked for, as the 魔法师's: they come with the class. */
const hunts = (): boolean => save.cls === 'assassin' && lookBranch() === 'hunter'; let every: Record<string, Card> | null = null;
const knifeCards = (): Record<string, Card> => (every ??= { ...KNIFE_CARDS, ...HUNT_CARDS }), huntDeck = (): Deck => ({ cards: knifeCards(), still: { ...KNIFE_STILL, idle: HUNT_IDLE, walk: HUNT_WALK, run: HUNT_RUN }, guard: HUNT_GUARD });
/** The 魔法师's, made when asked for: the cards come with the class (BACKLOG 265b). */
const staffDeck = (still: typeof STAFF_STILL): Deck => ({ cards: STAFF_CARDS, still, guard: STAFF_GUARD });
const deck = (): Deck => { const b = save.cls === 'mage' ? lookBranch() : null; return b === 'summon' ? staffDeck(SUMMON_STILL) : b === 'chrono' ? staffDeck(booked() ? BOOK_STILL : CHRONO_STILL) : perClass(DECKS)(); }, staff = (): boolean => save.cls === 'mage', knives = (): boolean => save.cls === 'assassin';

type At = { t: number; hit: number; key: Key };
/** One blow drawn with a trail: from the wind-up's end `t0` to the stop `t1`; which hit it is, struck at `at`; `span`: only so much of it is lit at once (旋刃, s). */
export interface Stroke { t0: number; t1: number; hit: number; at: number; kind: LightKind; span?: number;
  /** What it strikes and whether as a 重击, where that is no `hits` of the move; the 短剑's own; the weapon it is done with. */ box?: Box; heavy?: boolean; left?: boolean; w?: WeaponId | null }
/** `box`: what it strikes when that is no `hits` of the move (旋刃's, 断头台's ahead). */
export interface Line { keys: At[]; strokes: Stroke[]; r: Reach; cancel: number; dur: number; air: boolean; box?: Box; /** The boxes of its `hits`. */ hits?: Box[]; ink?: Card['ink']; heavy: boolean; /** The clock's own landing (坠星斩, 断头台). */ lands?: number;
  /** The weapon whose card it is; when 太刀 is home; the body whirling: from, to, times. */ w?: WeaponId | null; home?: number; whirl?: [number, number, number] }

const smooth = (q: number): number => q * q * (3 - 2 * q);

/** 三派的味道: 血刃 winds further back and swings further through; 灵阵师 stays upright, the runed hand held up ahead. */
function flavour(list: At[], b: string | null): void {
  list.forEach((o, i) => {
    const k = (o.key = { ...o.key }), next = list[i + 1], prev = list[i - 1], winds = !!next && next.hit >= 0 && o.hit < 0, ends = !!prev && prev.hit >= 0 && o.hit < 0;
    if (b === 'blood' && winds !== ends) {
      const from = (winds ? next : prev).key;
      if (Math.abs(k.u - from.u) > 0.2) k.u += Math.sign(k.u - from.u) * 0.3;
      if (winds) { k.lean += Math.sign(k.lean) * 2; if (k.liftA + k.liftB === 0) { k.crouch += 1; k.cy += 1; } }
    }
    if (b === 'rune') { k.lean -= Math.sign(k.lean) * Math.min(2, Math.abs(k.lean)); k.twist /= 2; if (!k.both) k.far = [9 + Math.round(Math.cos(k.u)), -28 + Math.round(Math.sin(k.u))]; }
  });
}
/** The 解放 of each 觉醒. */
const UNLEASHED: Record<string, string> = { bloodStar: 'starFall', commander: 'lordCharge', swordField: 'swordRain' };
/** Which card hero move `d` of key `k` is on (`w`: with that weapon's own); null: no card. */
function cardOf(k: string, d: MoveSpec, w: WeaponId | null, h: Hero): string | null {
  if (knives()) { const f = (hunts() && huntCard(k, h.move)) || knifeCard(h, k); return f === 'jabs' || f === 'rend' || deck().cards[f] ? f : null; } // (BACKLOG 286)
  if (staff()) { const f = setFxOf(d)?.kind === 'finish' ? 'finish' : (d as MageMove).sweep ? 'sweep' : d.name === skillSpec(k)?.unleash?.name ? `${k}Out` : k; return STAFF_CARDS[f] ? f : null; } // 灰烬 5 件 (BACKLOG 256)
  if (save.cls === 'knight') { const x = setFxOf(d), f = !x ? (d.name === skillSpec(k)?.unleash?.name ? `${k}Out` /* 335 */ : k) : x.kind === 'stomp' ? (x.i ? 'stompDeep' : 'stomp') : x.kind === 'keg' ? (midCharge(h) ? 'keg' : 'kegLast') : x.kind, q = f === 'air' && winged() ? cutCard(d) /* 332 */ : f === 'back' && d.name === W.D.moves.knight.mount.back.name ? 'offHer' /* 333 */ : f; return deck().cards[q] ? q : null; } // (BACKLOG 315; the sets': 327)
  const s = skillSpec(k), fx = setFxOf(d); if (fx) return fx.kind !== 'stomp' ? 'finish' : fx.i ? 'stompDeep' : 'stomp';
  if (s?.unleash && d.name === s.unleash.name) return UNLEASHED[k] ?? null;
  if (k === 'drain' && s?.grab && d.dur <= s.grab.whiff.dur) return 'drainMiss';
  return (w && WEAPON_CARDS[w][k]) || RUNS[k] || CARDS[k] || SKILLS[k] || ARTS[k] ? k : null;
}
/** The moves that are a run of cuts laid out by the data. */
const RUNS: Record<string, (d: MoveSpec, beats: number[]) => Run> = { flurry, wheel, jabs: (d, beats) => jabs(d, beats), rend: (d, beats) => rend(d, beats) /* (of the 刺客's file, which comes later) */ };
/** The moments of a move that strikes with no `hits` of its own: the wave, the circle, the grab and the throw, 拔刀术's cut … */
function moments(d: MoveSpec, k: string, mkey: string): number[] {
  if (d.bolts) return d.bolts.map((q) => q.t);
  if (knives()) { const t = d.knives?.[0].t ?? d.smoke?.t ?? d.hook?.t ?? d.trap?.t ?? d.rainOf?.t ?? d.snap?.t ?? d.brand?.t ?? d.decoy?.t ?? d.kill?.t ?? d.acid?.t ?? d.fire?.t ?? (k === 'twinShadeOut' ? skillSpec(mkey)?.unleash?.burial?.t : k === 'nestOut' ? skillSpec(mkey)?.unleash?.tide?.t : k === 'huntOut' ? skillSpec(mkey)?.unleash?.last?.t : undefined) ?? (k === 'imprintJump' ? d.imprint?.jump.t : d.imprint?.t); return t === undefined ? [] : [t]; }
  const s = d as Partial<SkillSpec> & { cut?: { t: number }; beam?: object }; if (k === 'stomp' || k === 'stompDeep') { const t = stompOf(mkey)?.at; return t === undefined ? [] : [t]; }
  if (s.beam) return [skillSpec(mkey)?.release?.lunge?.[0] ?? 0.02]; // 光剑's 拔刀术: the beam is out at once
  if (s.grab) return [s.grab.t, s.grab.inv[1]];
  if (k === 'spin' && d.multi) return [d.multi.from]; if (k === 'starFall') { const f = skillSpec('bloodStar')?.unleash?.fall; return f ? [f.blast.t] : []; }
  if (k === 'sentenceOut') return [skillSpec(mkey)!.unleash!.doom!.t]; // 末日审判 (BACKLOG 336)
  if (k === 'oneBodyOut') return [skillSpec(mkey)!.unleash!.wall!.from]; // 真龙降临 (BACKLOG 337)
  if (k === 'altarOut') return [skillSpec(mkey)!.unleash!.dawn!.t]; // 黎明降临 (BACKLOG 335)
  const t = s.wave?.t ?? s.circle?.t ?? s.cut?.t ?? s.pull?.t ?? s.link?.t ?? s.absorb?.t ?? s.summon?.t ?? s.star?.t ?? s.pit?.t ?? s.slit?.t ?? s.ball?.t ?? s.darts?.t ?? s.strike?.t ?? s.trade?.t ?? s.chord?.t ?? s.halt?.t ?? s.wall?.t ?? s.cloud?.t ?? s.rain?.t ?? s.portal?.t ?? s.turn?.t ?? s.drift?.t ?? s.spirit?.t ?? s.blink?.t ?? (k === 'cycleOut' ? skillSpec(mkey)?.unleash?.storm?.t : k === 'corridorOut' ? skillSpec(mkey)?.unleash?.still?.t : undefined) ?? (staff() ? s.multi?.from : undefined); return t === undefined ? [] : [t];
}
/** The card's keys on this move's own clock: every blow at the moment its hit really comes. */
function timeline(d: MoveSpec, mkey: string, b: string | null, w: WeaponId | null, was: string, beats: number[]): Line {
  if (RUNS[mkey]) { const L = laid(RUNS[mkey](d, beats), d, w, mkey === 'flurry'); return mkey === 'jabs' || mkey === 'rend' ? { ...L, ink: undefined, strokes: [] } : L; }
  const arm = w ? WEAPON_CARDS[w][mkey] : undefined, c: Card = arm ?? deck().cards[mkey], struck = (d.hits ?? []).filter((h) => h.box), hits: { t: number; box?: Box; heavy?: boolean }[] = struck.length ? struck : moments(d, mkey, was).map((t) => ({ t })), blows = c.keys.filter((o) => o.hit).map((o) => o.t), n = Math.min(blows.length, hits.length || blows.length);
  const at = (i: number): number => hits[i]?.t ?? blows[i], last = blows[n - 1] ?? 0, lastAt = n ? at(n - 1) : 0;
  const when = (t: number): number => { if (!n) return t; if (t >= last) return lastAt + (t - last) * (lastAt / last); let a = 0, A = 0; for (let i = 0; i < n; i++) { if (t <= blows[i]) return A + (t - a) * (at(i) - A) / (blows[i] - a); a = blows[i]; A = at(i); } return t; };
  const keys: At[] = []; let hit = 0;
  for (const o of c.keys) {
    keys.push({ t: when(o.t), hit: o.hit ? hit++ : -1, key: o.key });
  }
  if (!c.own) flavour(keys, b);
  if (mkey === 'drain') sips(keys, (d as Partial<SkillSpec>).grab?.ticks ?? []);
  const turn = c.turns && d.multi ? 2 * d.multi.every! : 0; // 旋刃: two cuts a turn
  if (turn) { const [, a, z, end] = keys; z.t = d.multi!.to; z.key = { ...a.key, u: a.key.u - Math.PI * 2 * (z.t - a.t) / turn }; end.t = Math.max(end.t, z.t + 0.03); end.key.u = z.key.u - (((z.key.u - end.key.u) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); }
  if (isBack(d)) for (const o of keys) o.key = turned(o.key);
  armed(keys, w, !!turn);
  const strokes: Stroke[] = c.light ? c.light.map(([i, j, kind, left]) => ({ t0: keys[i].t, t1: keys[j].t, hit: 0, at: keys[j].t, kind, w: arm && w, ...(left ? { left } : {}) }))
    : keys.flatMap((o, i) => (o.hit < 0 ? [] : hands(o.key).map((left) => ({ t0: keys[turn ? i : i - 1].t, t1: keys[i + 1].t, hit: o.hit, at: o.t, kind: o.key.stab ? 'stab' as const : 'swing' as const, left, w: arm && w, ...(c.narrow ? { span: c.narrow } : {}), ...(turn ? { span: turn * 0.75 } : {}) }))));
  const slam = d.slam?.front ? ([0, d.slam.range, d.slam.depth, 0, 30] as Box) : undefined, own = turn ? d.multi!.box : slam, box = hits[hits.length - 1]?.box ?? own, r = box ? { front: box[1], depth: box[2] } : FLAT;
  return { keys, strokes, r, cancel: Math.max(d.cancel, keys[keys.length - 1].t), dur: d.dur, air: !!c.air, box: own, hits: struck.map((h) => h.box!), ink: c.ink, heavy: !!c.heavy, ...((d.hop && (d.slam || (d as Partial<SkillSpec>).maul)) || d.plunge ? { lands: lastAt } : {}), w: arm && w, ...(c.home === undefined ? {} : { home: when(c.home) }), ...(c.whirl ? { whirl: [when(c.whirl[0]), when(c.whirl[1]), c.whirl[2]] as [number, number, number] } : {}) };
}
/** Which hands strike in a blow's pose (true: the left): the one whose sword is straight ahead, both where both are. */
function hands(k: Key): boolean[] { if (!k.left) return [false]; const l = Math.abs(near(k.left.u, 0)) < 0.01; return l ? (Math.abs(near(k.u, 0)) < 0.5 ? [false, true] : [true]) : [false]; }
/** 剑术院 5 件's cut back: the same way backwards. */
const turned = (k: Key): Key => ({ ...k, u: -k.u, twist: -k.twist, ...(k.left ? { left: { ...k.left, u: -k.left.u } } : {}) });
/** The card's keys as the weapon in hand does them; 双刀's 短剑, where the card says nothing of it, half a beat behind (`round`: across from the other). */
function armed(keys: At[], w: WeaponId | null, round: boolean): void {
  if (!w) return; const lag = w === 'dual' && !keys[0].key.left ? keys.map((o) => (round ? { ...o.key, u: o.key.u + Math.PI } : along(keys, Math.max(keys[0].t, o.t - 0.04), FLAT))) : null;
  keys.forEach((o, i) => { o.key = inHands(o.key, w); if (lag) o.key = { ...o.key, left: follows(lag[i]) }; });
}
/** 流光连斩, 轮斩 as a line: every cut where the data has it; `one`: all with the weapon in hand. */
function laid(run: Run, d: MoveSpec, w: WeaponId | null, one: boolean): Line {
  const keys: At[] = run.keys.map((o) => ({ t: o.t, key: o.key, hit: run.cuts.findIndex((c) => c.at === o.t) })); if (one) armed(keys, w, false);
  return { keys, strokes: run.cuts.map((c) => ({ t0: c.t0, t1: c.t1, hit: 0, at: c.at, kind: c.stab ? 'stab' : 'swing', box: c.box, heavy: !!c.heavy, left: !!c.left, w: c.w ?? w })), r: d.multi ? { front: d.multi.box[1], depth: d.multi.box[2] } : FLAT, cancel: Math.max(d.cancel, keys[keys.length - 1].t), dur: d.dur, air: false, ink: 'gold', heavy: false, w, ...(one ? { whirl: [d.hits![0].t + 0.05, d.dur, 1] as [number, number, number] } : {}) };
}
/** 夺血's mouthfuls, each a jerk of the shoulders, between the catch and the throw. */
function sips(keys: At[], ticks: readonly number[]): void {
  const held = keys[2].key, out: At[] = [];
  for (const t of ticks) out.push({ t, hit: -1, key: held }, { t: t + SIP.time * 0.3, hit: -1, key: { ...held, lean: SIP.lean } }, { t: t + SIP.time, hit: -1, key: held });
  keys.splice(3, 0, ...out.filter((o) => o.t > keys[2].t && o.t < keys[3].t - 0.005)); // then the arm goes back for the throw
}
/** Kept by what it was made of: the tuning panel changes a move's times and box in place. */
const lines = new WeakMap<MoveSpec, { id: string; line: Line }>();
/** The hero's move on its card, or null: no move, or one whose card is not done. */
export function lineOf(h: Hero): Line | null {
  const d = h.move, w = heroWeapon(), k = h.state === 'move' && d && h.mkey ? cardOf(h.mkey, d, w, h) : null; if (!d || !k) return null;
  const beats = RUNS[k] ? beatsOf(h) : [], id = `${k} ${beats} ${save.branch} ${w} ${d.cancel} ${d.dur} ${d.hits?.map((q) => `${q.t} ${q.box}`)} ${moments(d, k, h.mkey!)} ${isBack(d)} ${d.multi?.box} ${d.slam?.range} ${(d as Partial<SkillSpec>).grab?.ticks}`, had = lines.get(d); if (had?.id === id) return had.line;
  const line = timeline(d, k, save.branch, w, h.mkey!, beats), late = knives() ? hookClock(h)?.late : undefined; if (late !== undefined) { line.cancel = Math.max(d.cancel - late, line.keys[line.keys.length - 1].t); line.dur = Math.max(d.dur - late, line.cancel); }
  lines.set(d, { id, line }); return line;
}

/** When this leap came down, by the move's clock. */
const landings = new WeakMap<Hero, { cast: number; at: number }>();
/** The time on the card: the move's clock, but in 坠星斩 and 断头台 how far through its leap the hero is, and from the landing on the clock again. */
export function clockOf(h: Hero, L: Line): number {
  if (knives()) return overClock(h) ?? hookClock(h)?.t ?? h.mt; // over somebody in a 坠刺, the hook has caught (BACKLOG 286)
  if (h.move!.ram && save.cls === 'knight' && kegNow(h) === null) { // 冲锋 stopped short of its time: what comes after the blow begins there (BACKLOG 320)
    if (!ramNow()?.stop) return h.mt; const at = L.keys.find((q) => q.hit >= 0)!.t; let l = landings.get(h); if (l?.cast !== h.cast || h.mt < l.at) landings.set(h, l = { cast: h.cast, at: h.mt });
    return at + (h.mt - l.at) * (L.dur - at) / Math.max(0.05, L.dur - l.at);
  }
  if (L.lands === undefined) return h.mt; const hop = h.move!.hop, down = h.move!.plunge;
  if (down) { // 坠地 (BACKLOG 251): straight down until the floor is there; what is left of the move is getting up
    if (!h.slammed) return Math.min(h.mt, L.keys[L.keys.findIndex((q) => q.hit >= 0) - 1].t); let l = landings.get(h); if (l?.cast !== h.cast || h.mt < l.at) landings.set(h, l = { cast: h.cast, at: h.mt });
    return L.lands + (h.mt - l.at) * (L.dur - L.lands) / Math.max(0.05, L.dur - l.at);
  }
  if (!hop) return h.mt;
  if (!h.slammed) return L.lands * clamp((hop - h.vz) / (2 * hop), 0, 0.999);
  let l = landings.get(h); if (l?.cast !== h.cast || h.mt < l.at) landings.set(h, l = { cast: h.cast, at: h.mt });
  return L.lands + h.mt - l.at;
}

/** The runed arm's place while nothing is done with it. */
const rest = (k: Key): Key => (lookBranch() === 'rune' ? { ...k, far: RUNE_REST } : k);
/** The breath's frame now. */
const breath = (): Key => { const w = heroWeapon(); return rest((w ? STANDS[w] : deck().still.idle)[Math.floor(game.atime * 3 / (Math.PI * 2) * 4) % 4]); };
const to = (a: Key, b: Key, q: number, r: Reach = FLAT): Key => mix({ ...a, u: near(a.u, b.u), rot: near(a.rot, b.rot), ...(a.left && b.left ? { left: { ...a.left, u: near(a.left.u, b.left.u) } } : {}) }, b, q, r);
/** Along a card's keys, `t` between its first and its last. */
function along(K: At[], t: number, r: Reach): Key {
  for (let i = 1; i < K.length; i++) if (t <= K[i].t) {
    const a = K[i - 1], b = K[i], q = (t - a.t) / (b.t - a.t);
    return mix(a.key, b.key, b.hit >= 0 ? q ** 1.3 : a.hit >= 0 ? q : smooth(q), r); // faster and faster into the blow
  }
  return K[K.length - 1].key;
}

/** The pose `t` seconds into a move; `from`: how the hero stood when it began. */
export function keyAt(L: Line, t: number, from: Key | null): Key {
  const K = L.keys, first = K[0], end = K[K.length - 1];
  if (t <= first.t) return to(from ?? breath(), first.key, smooth(clamp(t / first.t, 0, 1)), L.r);
  if (t <= end.t) return along(K, t, L.r);
  const on = L.air ? 0 : clamp((t - end.t) / Math.max(0.01, L.cancel - end.t), 0, 1), held: Key = on ? { ...end.key, lean: end.key.lean + 1.5 * on * Math.sign(end.key.lean || 1) } : end.key; // stopped, the body still goes on a little
  if (L.air || t <= L.cancel) return held;
  const late = save.branch === 'blood' ? 0.25 : 0; // 血刃 is half a beat late coming up
  return to(held, breath(), smooth(clamp(((t - L.cancel) / Math.max(0.01, L.dur - L.cancel) - late) / (1 - late), 0, 1)), L.r);
}

/** What was drawn last: the way into the next state starts from it. Only read when the state changes, so a frame drawn twice is the same twice. */
interface Mem { id: string; state: string; at: number; st: number; seen: number; from: Key | null; last: Key; was: string; stored?: number; storedAt?: number; /** 太刀 was home in its sheath last; so when this state began. */ home?: boolean; homeAt?: boolean }
const mems = new WeakMap<Hero, Mem>();
/** Not drawn for this long (s), the hero starts afresh. */
const GAP = 0.3, BLEND = 0.08;
/** How long the 法杖 is leant on in taking off, s. */
const PUSH = 0.08;
const CLOCKED = new Set(['hurt', 'air', 'down', 'getup', 'dead']);
function enter(h: Hero): Mem {
  const t = game.atime, m = mems.get(h), air = h.state === 'jump' && h.airAtk ? '*' : '', swap = h === W.hero && h.state === 'idle' && heroWeapon() ? (swapOpen() ? ' 换剑' : sinceSwap() < SWAP.time ? ' drawn' : '') : '', id = h.state === 'move' ? `${h.mkey} ${h.cast}` : h.state + air + swap;
  if (m && m.id === id && t >= m.seen && t - m.seen < GAP && !(CLOCKED.has(h.state) && h.st < m.st)) { m.st = h.st; m.seen = t; return m; }
  const live = m && t >= m.seen && t - m.seen < GAP, n: Mem = { id, state: h.state, at: t, st: h.st, seen: t, from: live ? m.last : null, was: live ? (m.state === 'move' ? m.id.split(' ')[0] : m.state) : '', last: breath(), homeAt: !!live && !!m.home };
  mems.set(h, n); return n;
}

const through = (list: readonly Key[], v: number, hi: number): Key => (v >= hi ? list[0] : v >= 0 ? to(list[1], list[0], v / hi) : v >= -hi ? to(list[1], list[2], -v / hi) : list[2]);
/** The pose of a state that is no move, `t` seconds in; `p` has the legs of a step in it already. */
function still(h: Hero, m: Mem, p: Pose): Key {
  const t = game.atime - m.at, s = h.state, from = m.from, { still: S, guard: GUARD } = deck(), w = heroWeapon();
  const into = (k: Key, over = BLEND): Key => (from && t < over ? to(from, k, smooth(t / over)) : k), legs = { legA: p.legA, legB: p.legB, liftA: p.liftA ?? 0, liftB: p.liftB ?? 0 };
  if (mounted() && (s === 'walk' || s === 'run' || s === 'jump')) { const [a, b] = MOUNT_STILL[s], q = s === 'jump' ? clamp(0.5 - h.vz / 300, 0, 1) : 0.5 - 0.5 * Math.cos(mountSeen().ran / (s === 'run' ? 84 : 48) * Math.PI * 2); return into(to(a, b, q)); } // (BACKLOG 333)
  if (s === 'walk' && staff()) return into(stick({ ...S.walk, ...legs }, legs.legA, legs.liftA));
  if (s === 'walk' && S.walk.shield) { const down = Math.abs(p.legA) > 3 ? 1 : 0; return into({ ...S.walk, ...legs, crouch: S.walk.crouch + down, shield: { ...S.walk.shield, y: S.walk.shield.y + 2 * down } }); } // 骑士: a thud at each step
  if (s === 'walk') return into({ ...rest(S.walk), ...legs });
  if (s === 'run' && knives()) return into({ ...S.run, ...legs, legA: p.legA * 1.3, legB: p.legB * 1.3 });
  if (s === 'run') return into(rest({ ...S.run, ...legs, far: [2 - p.legA, -20 - Math.round(Math.abs(p.legA) * 0.3)] })); // the empty hand swings against the leg
  if (s === 'jump') {
    if (h.airAtk && m.was === 'air' && from) { const q = smooth(clamp(t / 0.3, 0, 1)); return { ...from, u: from.u + 0.35 * q, crouch: from.crouch + 2 * q, cy: from.cy + 2 * q, legA: from.legA + 5 * q, legB: from.legB - 2 * q, rot: from.rot * (1 - q) }; } // the 空中斩 leaves the sword low until the floor, the legs reaching for it
    const up = through([S.jump.up, S.jump.top, S.jump.fall].map(rest), h.vz, 150);
    if (staff() && t < PUSH + 0.06 && h.vz > 0 && m.was !== 'air' && m.was !== 'back') { const k = STAFF_STILL.jump.push; return t < PUSH ? to(from ?? breath(), k, smooth(clamp(t / 0.025, 0, 1))) : to(k, up, smooth((t - PUSH) / 0.06)); } // off the butt of the staff (BACKLOG 272)
    return into(up);
  }
  if (s === 'hurt') {
    const all = h.st + Math.max(0, h.stun || 0), half = Math.max(0.04, all / 2), out = Math.max(half, all - 0.08), [a, b, c] = S.hurt;
    const k = h.st < 0.03 ? to(from ?? breath(), a, h.st / 0.03) : h.st < half ? to(a, b, smooth((h.st - 0.03) / (half - 0.03))) : h.st < out ? b : to(b, c, clamp((h.st - out) / 0.08, 0, 1));
    return h.vx * h.face > 1 ? { ...k, lean: -k.lean } : k; // struck from behind: thrown forward
  }
  if (s === 'air') return into({ ...through(S.air, h.vz, 150), rot: h.vz >= 0 ? -1.35 + 0.85 * clamp(h.vz / 200, 0, 1) : -1.35 - 0.35 * clamp(-h.vz / 200, 0, 1) });
  if (s === 'down' || s === 'dead') return into({ ...S.down, rot: -Math.PI / 2 }, s === 'dead' ? 0.14 : BLEND);
  if (s === 'getup') {
    const lying: Key = { ...S.down, rot: -Math.PI / 2 }, [a, b] = S.getup;
    return h.st < 0.1 ? to(from ?? lying, a, smooth(h.st / 0.1)) : h.st < 0.2 ? to(a, b, (h.st - 0.1) / 0.1) : to(b, breath(), smooth(clamp((h.st - 0.2) / 0.1, 0, 1)));
  }
  if (s === 'charge') { // 拔刀术: lower as it fills; a 剑气斩 pressed in, the thumb goes to the guard
    const q = heldNow(); if ((q?.k === 'pray' || q?.k === 'revive') && q.walks) { const k = SHIELD_HELD.afoot, s2: Pose = { ...p }; if (Math.hypot(h.vx, h.vy) > 5) { stride(s2, h.anim * 8, 5, 2); return into({ ...k, legA: s2.legA, legB: s2.legB, liftA: s2.liftA!, liftB: s2.liftB! }); } return into(k); } /* BACKLOG 330 */ if (q?.k === 'pray') { const [up, a, b] = SHIELD_HELD.holy; return h.st < 0.06 ? to(from ?? breath(), up, smooth(h.st / 0.06)) : h.st < 0.12 ? to(up, a, (h.st - 0.06) / 0.06) : to(a, b, q.n && q.sinceBeat < 0.34 ? Math.sin(Math.PI * q.sinceBeat / 0.34) : 0); } if (q?.k === 'dragonBreath') { const [a, b] = WARD_HELD, k = h.st < 0.06 ? to(from ?? breath(), a, smooth(h.st / 0.06)) : to(a, b, smooth(Math.min(1, (h.st - 0.06) / 0.04))), walks = Math.hypot(h.vx, h.vy) > 5, j = Math.floor(h.st * 20) % 2; if (!walks) return { ...k, lean: k.lean - j }; const s2: Pose = { ...p }; stride(s2, h.anim * 8, 5, 2); return { ...k, legA: s2.legA, legB: s2.legB, liftA: s2.liftA!, liftB: s2.liftB! }; } /* BACKLOG 324 */ if (q) { const [a, b] = q.k === 'revive' ? SHIELD_HELD.pray : SHIELD_HELD.hammer; if (q.k === 'revive') return into(to(a, b, q.n && q.sinceBeat < 0.24 ? Math.sin(Math.PI * q.sinceBeat / 0.24) : 0)); const k = to(a, b, smooth(q.p)), shake = q.p > 0.4 && Math.floor(h.st * 30) % 2 ? 1 : 0; return into({ ...k, grip: [k.grip![0] + shake, k.grip![1]] }); } // BACKLOG 318
    if (knives()) { const q = chargeNow()?.p ?? 0, b = to(BOW_HELD[0], BOW_HELD[1], q), shake = q > 0.5 && Math.floor(h.st * 30) % 2 ? 1 : 0; return into({ ...b, far: [b.far[0], b.far[1] + shake], ...(hunts() ? {} : { bare: true }) }); } // 蓄力射击 (BACKLOG 296)
    const c = chargeNow(), H = w ? HOLDS[w] : HELD, k = to(H[0], H[1], c?.p ?? 0), n = c?.stored ?? 0; if (n > (m.stored ?? 0)) m.storedAt = game.atime; m.stored = n;
    return into(game.atime - (m.storedAt ?? -1) < 0.1 ? { ...k, far: [0, k.far[1] + 2] } : k);
  }
  if (s === 'guard' && save.cls === 'knight' && guardNow(h).stun <= 0 && Math.hypot(h.vx, h.vy) > 5 && t >= 0.1) { const q: Pose = { ...p }; stride(q, h.anim * 8, 5, 2); return { ...GUARD.hold, legA: q.legA, legB: q.legB, liftA: q.liftA!, liftB: q.liftB! }; } // 举盾, going slowly (BACKLOG 316)
  if (s === 'guard' && planted()) return h.st < 0 ? (h.st < -0.05 ? to(from ?? breath(), PLANT.up, smooth(clamp(1 + (h.st + 0.05) / 0.07, 0, 1))) : to(PLANT.up, PLANT.hold, smooth(1 + h.st / 0.05))) : guardNow(h).sincePerfect < 0.15 ? PLANT.perfect : guardNow(h).sinceBlock < 0.12 ? to(PLANT.hit, PLANT.hold, smooth(guardNow(h).sinceBlock / 0.12)) : PLANT.hold;
  if (s === 'guard') return guardNow(h).sinceBlock < 0.12 ? to(GUARD.hit, GUARD.hold, smooth(guardNow(h).sinceBlock / 0.12)) : t < 0.04 ? to(from ?? breath(), GUARD.up, t / 0.04) : to(GUARD.up, GUARD.hold, smooth(clamp((t - 0.04) / 0.06, 0, 1)));
  if (h === W.hero && guardNow(h).sincePerfect < 0.15) return into(GUARD.perfect, 0.04); // 完美格挡 knocks it away
  if (h === W.hero && w && s === 'idle' && swapOpen()) { const at = pointed(); return into({ ...SWAP.wait, ...(at && at in SWAP.at ? { far: SWAP.at[at as WeaponId] } : {}) }); } // 换剑: the hand goes to the one pointed at
  if (h === W.hero && w && s === 'idle' && sinceSwap() < SWAP.time) { // the new one out, a flourish, and down
    const v = sinceSwap(), end = breath(); return v < SWAP.outTime ? to(from ?? breath(), SWAP.out, smooth(v / SWAP.outTime)) : mix(SWAP.out, { ...end, u: near(end.u, SWAP.out.u) - Math.PI * 2 }, smooth((v - SWAP.outTime) / (SWAP.time - SWAP.outTime)), FLAT);
  }
  if (w === 'tachi' && m.homeAt && s === 'idle' && t < HOME_TIME + 0.1) return t < HOME_TIME ? into(HOME) : to(HOME, breath(), smooth((t - HOME_TIME) / 0.1)); // 太刀 stays home a moment
  const stop = m.was === 'run' ? S.brake : m.was === 'jump' || m.was === 'air' ? (from && Math.cos(from.u) > 0 ? S.jump.set : S.jump.land) : null, dt = m.was === 'run' ? 0.1 : BLEND; // the feet dug in; the knees giving on landing
  if (from && stop && t < dt * 2.2) return t < dt ? to(from, rest(stop), smooth(t / dt)) : to(rest(stop), breath(), smooth((t - dt) / (dt * 1.2)));
  return into(breath());
}

/** How far round (its sine) a turning body shows its back. */
const AWAY = 0.6;
/** Fills `p` for the 剑士. */
export function swordPose(h: Hero, p: Pose): void {
  const L = lineOf(h); if (h.state === 'move' && !L) return; // a move of no card (none of the 剑士's: tests/draw/sword240.test.ts)
  const m = enter(h), t = L ? clockOf(h, L) : 0, w = heroWeapon(), k1 = L ? keyAt(L, t, m.from) : bare(h, still(h, m, p), w), k0 = steps(h, k1, p), k = L && h.mkey === 'spin' && !setFxOf(h.move) ? facing(L, t, k0, p) : L && h.mkey === 'swath' && !setFxOf(h.move) ? swath(L, t, k0, p) : k0, r = L?.r ?? FLAT; m.last = k0; if (h.state === 'idle') p.bob = 0; // the breath is in the card
  const over = knives() ? tumbles(h) ?? null : null /* 终猎 (BACKLOG 299) */, ball = L && ((h.mkey === 'roll' && h.mt >= BALL[0] && h.mt <= BALL[1]) || over !== null), [ax, ay] = aim(k, r);
  Object.assign(p, { lean: k.lean, crouch: k.crouch, legA: k.legA, legB: k.legB, liftA: k.liftA, liftB: k.liftB, arm: Math.atan2(ay, ax), rot: over !== null ? over : ball ? (h.mt - BALL[0]) / (BALL[1] - BALL[0]) * Math.PI * 2 : k.rot, twist: k.twist, far: k.far, cut: k, reach: r, off: h.z > 0 || Math.abs(k.rot) > 0.05 });
  if (L && h.mkey === 'dragonBreath' && winged() && k.rot > 0) p.rot = k.rot * (1.4 + clamp(diveSlope(), 0.55, 1.3)) / 1.95; // 俯冲 as steep as its way (BACKLOG 332)
  if (k.left) { const [x, y] = handOf(leftOf(k), r); p.far = [x - Math.round(k.lean * 0.5), y - Math.round(k.crouch)]; } // that arm goes where its sword is
  if ((k.kneel ?? 0) > 0.5) p.kneel = true;
  if (k.shield) { behind(h, L, t, k, p, m); if (under(h) === null) { if (k.up) p.hop = (p.hop ?? 0) + k.up; if (k.sink) p.sink = k.sink; } } // (钻地, BACKLOG 325)
  if (knives()) { const q = thrownBack(h); if (q) { p.slide = q.back; if (q.up) p.hop = q.up; } } // (BACKLOG 305c)
  if (knives()) { if (k.up) p.hop = (p.hop ?? 0) + k.up; if (k.sink) p.sink = k.sink; if (k.back) p.look = true; if (L && k.rot) p.pivot = 20; if (h.mkey === 'jabs' && L) p.nod = 2; if (h.mkey === 'sweep' && L?.whirl && t > L.whirl[0] && t < L.whirl[1]) p.legA *= Math.max(0.2, Math.abs(Math.cos((t - L.whirl[0]) / (L.whirl[1] - L.whirl[0]) * Math.PI * 2))); /* the leg comes round past the camera */ const q = hunts() ? 0 : toss(h); if (q) p.toss = q; if (h.state === 'idle' && lookBranch() !== 'venom' /* he blows on the point: venomOutfit.ts */ && !hunts()) p.twirl = twirl(); }
  if (L?.whirl && t > L.whirl[0] && t < L.whirl[1]) { const q = (t - L.whirl[0]) / (L.whirl[1] - L.whirl[0]) * L.whirl[2] * Math.PI * 2; if (Math.cos(q) < 0) p.flip = true; if (Math.sin(q) > AWAY) p.back = true; }
  if (k !== k0 && Math.sin(k.u) < -AWAY) p.back = true; // 旋刃 turned away: only his back is seen
  m.home = w === 'tachi' && (L ? L.home !== undefined && t >= L.home : h.state === 'charge' || (h.state === 'idle' && !!m.homeAt && game.atime - m.at < HOME_TIME)); if (m.home) p.home = true;
  if (L) { const e = shine(L, t); if (e) p.ext = e; }
  if (ball) p.ball = true; else delete p.ball;
  if (L) { p.whip = h.mkey === 'frenzy' && t > 0.16 && t < 0.4 ? 200 : whip(L, t, m.from); p.spin = false; if (h.mkey === 'frenzy' && t > 0.16 && t < 0.38) p.nod = -2; } // 暴走: the head thrown back, the cloak up
  if (L && h.mkey === 'deathKnight' && t > 0.07 && t < 0.22) p.nod = 2; // the head bowed over the grip
  if (L && (h.mkey === 'back' || (h.mkey === 'commander' && h.move!.name === skillSpec('commander')?.unleash?.name && t > 0.12))) { p.over = true; if (h.mkey === 'commander') p.whip = 200; } // 全军冲锋: the wind of the riders from behind
  if (h.state === 'down' || h.state === 'dead') { if (h.st < 0.1) p.hop = Math.round(3 * Math.sin(Math.PI * h.st / 0.1)); if (h.state === 'dead' && h.z <= 0) p.drop = clamp((game.atime - m.at) / 0.25, 0, 1); }
}
/** 受击: the left 匕首 knocked out of the hand, up over it and caught again (0 to 1 of the way). */
const toss = (h: Hero): number => { if (h.state !== 'hurt') return 0; const all = h.st + Math.max(0, h.stun || 0); return all < 0.12 ? 0 : clamp(h.st / (all * 0.8), 0, 1) % 1; };
/** At rest: now and then the near 匕首 goes once round a finger (radians). */
const twirl = (): number => { const t = game.atime % 3.4; return t < 0.36 ? smooth(t / 0.36) * Math.PI * 2 : 0; };
/** A state's pose with the weapon in hand. */
function bare(h: Hero, k: Key, w: WeaponId | null): Key { return w === 'dual' && h.state === 'guard' ? crossed(k) : inHands(k, w); }
/** The legs of a move that walks as it cuts (流光连斩, 双刀's 普攻): the steps, the body as it was. */
function steps(h: Hero, k: Key, p: Pose): Key {
  const d = h.move as (MoveSpec & { walk?: number }) | null; if (h.state !== 'move' || !d || !(h.mkey === 'flurry' || d.walk || (staff() && TREADS.has(h.mkey!)) || (knives() && h.mkey === 'jabs')) || Math.hypot(h.vx, h.vy) < 20 || h.z > 0) return k;
  const q: Pose = { ...p }; stride(q, h.anim * 10, 6, 3); return { ...k, legA: q.legA, legB: q.legB, liftA: q.liftA!, liftB: q.liftB! };
}
/** 光剑's blade of light longer than it stands (px): out to the front edge of what it strikes, and back in a piece at a time; below 0, dimmed (just thrown off as a 剑气斩). */
function shine(L: Line, t: number): number {
  for (const s of L.strokes) {
    if (s.w !== 'light' || t <= s.t0) continue; const hit = keyAt(L, s.at, null), box = s.box ?? L.box ?? L.hits?.[s.hit]; if (!box) return L.ink === 'gold' && t > s.at && t < s.at + 0.1 ? -1 : 0;
    const full = Math.max(0, (box[1] - handOf(hit, L.r)[0]) / Math.max(0.5, aim(hit, L.r)[0]) - swordLen('light')), end = Math.min(L.cancel, s.t1 + 0.16); if (t >= end) continue;
    return t < s.at ? full * ((t - s.t0) / (s.at - s.t0)) ** 2 : t <= s.t1 ? full : Math.floor(full * (1 - (t - s.t1) / (end - s.t1)) / 6) * 6;
  }
  return 0;
}
/** 旋刃: four ways to face in a turn (front, back, and both mirrored), the body always behind the sword; one foot off the floor. */
function facing(L: Line, t: number, k: Key, p: Pose): Key {
  if (t < L.strokes[0].t0 || t > L.strokes[0].t1) return k;
  const q: Key = { ...k, twist: -Math.sin(k.u), liftB: 4 }; if (Math.cos(k.u) >= 0) return q;
  p.flip = true; return { ...q, u: Math.PI - k.u, ...(k.left ? { left: { ...k.left, u: Math.PI - k.left.u } } : {}) };
}
/** 横扫 (BACKLOG 320): he goes round with the sword, his back to us as it is on the far side. */
function swath(L: Line, t: number, k: Key, p: Pose): Key {
  const blows = L.keys.filter((o) => o.hit >= 0); if (t < blows[0].t || t > blows[blows.length - 1].t + 0.03) return k;
  const q: Key = { ...k, twist: -Math.sin(k.u) }; if (Math.cos(k.u) >= 0) return q; p.flip = true; return { ...q, u: Math.PI - k.u };
}
/** How long after he has stopped the plates fall back into place, and how long they are at it (s). */
const LATE = 0.05, FALL = 0.1;
/** 骑士: the shield as the card has it, that arm behind it; his legs in a 冲锋; the turning of a 龙突; the plates half a beat late. */
function behind(h: Hero, L: Line | null, t: number, k: Key, p: Pose, m: Mem): void {
  const s = k.shield!; p.shield = s; if (!s.back && !s.flat) p.far = [s.x - 2 - Math.round(k.lean * 0.5), s.y - Math.round(k.crouch)];
  const stop = L ? L.keys[L.keys.length - 1].t : h.state === 'idle' && (m.was === 'run' || m.was === 'jump') ? 0.06 : null, on = (L ? t : game.atime - m.at) - (stop ?? Infinity) - LATE; if (on > 0 && on < FALL) p.rattle = on < FALL / 2 ? 2 : 1;
  if (!L) return; const blow = kegNow(h) !== null ? h.move!.lunge![1] : L.keys.find((o) => o.hit >= 0)?.t ?? 0;
  if (h.move!.ram && h.mkey === 'dash' /* (龙盾击: it is 火花 that drags him, BACKLOG 324) */ && t > L.keys[0].t && t < blow) { const q: Pose = { ...p }; stride(q, h.mt * 42, 11, 5); p.legA = q.legA; p.legB = q.legB; p.liftA = q.liftA; p.liftB = q.liftB; }
  if (h.mkey === 'lightRush' && t > L.keys[0].t && t < h.move!.lunge![1]) { const q: Pose = { ...p }; stride(q, h.mt * 46, 12, 5); p.legA = q.legA; p.legB = q.legB; p.liftA = q.liftA; p.liftB = q.liftB; } // BACKLOG 330
  if (h.mkey === 'dragonRush' && !winged() && k.rot > 0.25) { const a = (t - L.keys[0].t) * 34; p.twist = Math.cos(a); p.back = Math.sin(a) > AWAY; }
  if (k.rot) p.pivot = 20; const back = breathBack(h); if (back) p.slide = back;
}
/** The rush of air of the swing, which the cloth feels 0.05 s late (px/s, as `follow` gives). */
function whip(L: Line, t: number, from: Key | null): number {
  const at = (s: number): [number, number] => swordAt(keyAt(L, Math.max(0, s), from), L.r, 30, 0, true).tip, a = at(t - 0.06), b = at(t - 0.04);
  return Math.min(200, Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02 * 0.1);
}
