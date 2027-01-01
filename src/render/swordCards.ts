// The 剑士's 动作卡 (BACKLOG 238, docs/ART.md 动作卡), written here as they are there, and the geometry behind them: which
// plane the sword swings in, where hand and point are. Numbers only, no canvas. A line of a card is "seconds pose"; `!`
// after the seconds marks a blow (it moves with the move's own hit time, so a faster weapon needs no card of its own).

/** One key pose, every number given (docs/ART.md 一个关键姿势怎么写). */
export interface Key {
  /** The plane: how flat (null: as flat as the hit box is deep), its tilt, the height of its middle (up is less), the angle in it. */
  k: number | null; th: number; cy: number; u: number;
  /** 伸: shoulder to hand. */ reach: number;
  lean: number; crouch: number; /** 扭, -1 to 1. */ twist: number;
  legA: number; legB: number; liftA: number; liftB: number;
  /** The empty hand from the chest; `both` 1: it holds the grip too. */ far: [number, number]; both: number;
  /** The whole body turned (thrown, lying). */ rot: number;
  /** 握, 插: the sword hand is here instead. */ grip?: [number, number];
  /** 刺: the light is a thrust's. */ stab?: boolean; /** The middle of the plane is here, not at the sword arm's shoulder (双刀's other hand). */ mid?: number;
  /** 跪, 换 (BACKLOG 251, 0 to 1): on one knee; the weapon is in the other hand, this one is the empty. */ kneel?: number; swap?: number;
  /** 左 (BACKLOG 240): the 短剑 in the other hand, about that arm's shoulder. */ left?: Left;
  /** 刺客 (BACKLOG 286): 空, no 匕首 in this hand; 跃, off the floor (px); 没, into it (0 to 1); 回, the head looking back. 翻 is `rot`, about the middle of the body. */ bare?: boolean; up?: number; sink?: number; back?: boolean;
  /** 骑士 (BACKLOG 320): the shield. */ shield?: Shield;
}
/** 盾: its middle, in the sprite's frame; 面, how much of its face is seen (over 1: nearer to us); 转, turned in the picture, radians; 背, on his back; 踩, flat under his feet. */
export interface Shield { x: number; y: number; wide: number; tilt: number; back?: boolean; flat?: boolean }
export interface Left { k: number | null; th: number; u: number; reach: number; cy?: number; grip?: [number, number]; bare?: boolean }
/** Every plane: [flat, tilt, height over the floor]. 刺 is upright and only its reach changes; 插 is upright, point down. */
const PLANES: Record<string, [number | null, number, number]> = { 竖: [1, 0, 26], 平: [null, 0, 18], 斜落: [0.6, 0.4, 26], 斜挑: [0.6, -0.4, 24], 刺: [1, 0, 26], 插: [1, 0, 26] };
/** Where the empty hand is when a card says nothing: loose in front of the waist. */
const LOOSE: [number, number] = [6, -18];
/** 插: how high both hands are on the grip of a sword stuck in the floor. */
const STUCK = 30;

const two = (s: string, sep: string): [number, number] => { const [a, b] = s.split(sep).map(Number); return [a, b]; };
/** Reads a pose as docs/ART.md writes it, e.g. `平2.5 伸8 倾-3 沉3 扭-1 腿5/-6 手10,-23`; one that names no plane keeps what it does not say from `was`, the one before. */
export function pose(card: string, was?: Key): Key {
  const keeps = !!was && !/(^|\s)(竖|平|斜落|斜挑|刺|插)/.test(card), q: Key = keeps ? { ...was, far: [...was.far] } : { k: 1, th: 0, cy: -26, u: 0.63, reach: 9, lean: 0, crouch: 0, twist: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, far: [...LOOSE], both: 0, rot: 0 };
  if (was?.shield) q.shield = { ...was.shield }; // (it stays as it was until a card says otherwise)
  let high = keeps ? was.crouch - was.cy : 26, own: number | null = null;
  for (const w of card.trim().split(/\s+/)) {
    const m = /^([^\d.,/-]+)(.*)$/.exec(w)!, name = m[1], v = m[2], n = Number(v);
    if (PLANES[name]) { [q.k, q.th, high] = PLANES[name]; if (name === '插') { q.u = Math.PI / 2; q.grip = [n, -STUCK]; } else q.u = n; if (name === '刺') q.stab = true; }
    else if (name === '左握') q.left = { ...q.left!, grip: two(v, ',') }; else if (name === '左伸') q.left = { ...q.left!, reach: n }; else if (name === '左高') q.left = { ...q.left!, cy: -n }; else if (name === '左空') q.left = { ...q.left!, bare: true };
    else if (name === '空') q.bare = true; else if (name === '翻') q.rot = n; else if (name === '跃') q.up = n; else if (name === '没') q.sink = n; else if (name === '回') q.back = true;
    else if (name === '盾') { const [x, y] = two(v, ','); q.shield = { x, y, wide: q.shield?.wide ?? 1, tilt: q.shield?.tilt ?? 0 }; } else if (name === '面') q.shield!.wide = n; else if (name === '转') q.shield!.tilt = n; else if (name === '背') q.shield!.back = true; else if (name === '踩') q.shield!.flat = true;
    else if (name[0] === '左') { const [k, th] = PLANES[name.slice(1)]; q.left = { k, th, u: n, reach: Math.abs(n) < 0.01 ? 14 : 9 }; }
    else if (name === 'k') q.k = n; else if (name === '高') own = n;
    else if (name === '伸') q.reach = n; else if (name === '倾') q.lean = n; else if (name === '沉') q.crouch = n; else if (name === '扭') q.twist = n;
    else if (name === '腿') [q.legA, q.legB] = two(v, '/'); else if (name === '提') [q.liftA, q.liftB] = two(v, '/');
    else if (name === '手') q.far = two(v, ','); else if (name === '双') q.both = 1; else if (name === '握') q.grip = two(v, ',');
    else if (name === '跪') q.kneel = v ? n : 1; else if (name === '换') q.swap = 1;
    else throw new Error(`动作卡: ${w}`);
  }
  q.cy = own === null ? -high + q.crouch : -own; // a height a card gives has the crouch in it already
  return q;
}

/** How a stroke's light lies: along the swing; a thrust's spindle; an upright line down to the point. */
export type LightKind = 'swing' | 'stab' | 'drop' | /** as a swing, all the way round, behind him too (BACKLOG 251) */ 'round';
export interface Card {
  keys: { t: number; hit: boolean; key: Key }[]; /** Holds its last key while in the air. */ air?: boolean;
  /** A branch's own skill: 三派的味道 is in the card already. */ own?: boolean; /** The light's colour, if not a plain blow's or a 重击's. */ ink?: 'blood' | 'soul' | 'gold' | 'time' | 'fire' | 'bolt';
  /** Where the light is, [from key, to key, kind]; without it, round every blow; `true`: the left hand's. */ light?: [number, number, LightKind, true?][];
  /** Its light lingers as a 重击's. */ heavy?: boolean; /** The body whirls round: from, to (s of the card), times. */ whirl?: [number, number, number]; /** Its light is a narrow band, this much of the way at once (s). */ narrow?: number; /** 太刀 home in its sheath from here (s of the card). */ home?: number; /** 旋刃: round and round from the blow to the key after it. */ turns?: boolean;
}
export function card(...lines: string[]): Card {
  let was: Key | undefined; return { keys: lines.map((l) => { const [t, ...rest] = l.split(' '), key = (was = pose(rest.join(' '), was)); return { t: parseFloat(t), hit: t.endsWith('!'), key }; }) };
}

/** The moves (BACKLOG 238: 普攻, 冲刺斩, 空中斩, 后跳, 前滚翻); the skills' are in swordSkills.ts. */
export const CARDS: Record<string, Card> = {
  atk1: card('0.04 平2.5 伸8 倾-3 沉3 扭-1 腿5/-6 手10,-23', '0.09! 平0 伸14 倾4 沉3 扭0 腿10/-8 手-4,-24', '0.13 平-2.7 伸12 倾5 沉2 扭1 腿9/-7 手-11,-22'),
  atk2: card('0.05 斜挑2.3 伸8 倾4 沉5 扭-1 腿7/-5 双', '0.10! 斜挑0 伸14 倾6 沉3 扭0 腿11/-8 手-4,-24', '0.14 斜挑-1.0 k0.9 伸14 倾5 沉1 扭1 腿10/-8 手-11,-21'),
  atk3: card('0.14 竖3.58 伸8 倾-6 沉-1 扭-0.5 腿9/-4 提6/0 双', '0.20! 竖6.48 伸13 倾8 沉4 扭0 腿13/-9 双', '0.25 竖6.74 伸12 倾9 沉7 扭0.5 腿14/-10 双'),
  dash: card('0.03 刺0.1 伸4 倾3 沉5 扭-1 腿9/-9 手12,-23', '0.08! 刺0 伸9 倾6 沉5 扭0.5 腿13/-11 手-12,-24', '0.13 平-2.8 伸8 倾7 沉5 扭0.6 腿13/-11 手-10,-22', '0.17! 平0 伸11 倾5 沉5 扭0 腿12/-10 手-3,-24', '0.21 平2.4 伸11 倾4 沉6 扭-1 腿13/-9 手10,-22'),
  air: { ...card('0.03 斜落-2.4 k0.9 伸9 倾-4 扭1 腿5/2 提9/7 手-8,-31', '0.08! 斜落0.2 k0.9 伸14 倾6 扭0 腿2/-6 提5/9 手6,-30', '0.13 斜落1.3 k0.9 伸14 倾8 扭-1 腿-2/-8 提4/10 手-12,-30', '0.32 斜落0.8 k0.9 伸12 倾4 扭-0.5 腿4/-7 提7/9 手-13,-26'), air: true },
  back: { ...card('0.03 平1.2 倾-2 沉5 扭-1 腿9/-3 手8,-22', '0.15 竖-0.6 倾-7 腿9/4 提9/11 手-13,-28', '0.30 平2.2 伸10 倾4 沉7 扭-1 腿9/-10 手9,-12'), air: true },
  roll: card('0.03 平2.6 伸8 倾9 沉9 腿4/-11 手8,-16', '0.15 平2.6 伸8 倾9 沉9 腿4/-4 手8,-12', '0.29 平2.3 伸10 倾5 沉7 扭-1 腿9/-9 手10,-14'),
};
/** 前滚翻: tucked into the ball between these. */
export const BALL: [number, number] = [0.04, 0.26];

/** The states that are no moves. */
export const STILL = {
  /** Four frames of one breath. */ idle: ['竖0.60 倾0 沉0 腿4/-4 手6,-19', '竖0.63 沉1 扭-0.3 腿4/-4 手6,-18', '竖0.65 沉1 扭-0.4 腿4/-4 手5,-18', '竖0.63 沉1 扭-0.3 腿4/-4 手6,-18'].map((l) => pose(l)),
  walk: pose('握4,-22 竖-2.3 倾1 手8,-19'), run: pose('平2.6 高12 伸10 倾6 沉2 扭-0.6'), brake: pose('平2.2 倾-3 沉3 腿10/-6 手10,-22'),
  jump: { up: pose('竖2.4 倾3 腿5/-7 提10/0 手8,-33'), top: pose('平2.0 倾0 沉-1 腿4/-1 提9/8 手-9,-28'), fall: pose('竖4.08 倾2 腿6/-5 提3/5 手-11,-32'), land: pose('竖2.5 倾3 沉6 腿8/-8 手10,-15'), /** With the sword before him already (after a 空中斩). */ set: pose('竖0.4 倾3 沉5 腿7/-7 手-9,-20') },
  hurt: [pose('竖2.5 伸10 倾-7 沉1 扭-1 腿6/-5 手6,-25'), pose('竖2.2 倾-4 沉4 扭-0.5 腿7/-7 手4,-19'), pose('竖0.63 倾1 沉2 腿5/-5 手7,-21')],
  /** Thrown: rising the limbs are flung ahead, falling the sword trails. */ air: [pose('竖2.2 伸11 倾-3 腿10/6 提9/6 手13,-30'), pose('竖2.0 伸11 腿7/2 提7/3 手12,-27'), pose('竖2.4 伸12 倾-2 腿8/3 提10/6 手12,-31')],
  down: pose('握-8,-20 竖1.82 腿3/-2 手6,-16'), getup: [pose('握15,-21 竖1.57 倾6 沉9 腿9/-6 双'), pose('握15,-23 竖1.57 倾3 沉4 腿7/-7 双')],
};
/** 灵阵师's runed arm hangs held out behind when nothing is being done, so its lit runes are seen. */
export const RUNE_REST: [number, number] = [-8, -16];

const lerp = (a: number, b: number, q: number): number => a + (b - a) * q;
/** 2π turned off or on `u` until it is the nearest to `to`. */
export const near = (u: number, to: number): number => u + Math.round((to - u) / (Math.PI * 2)) * Math.PI * 2;

/** The box a swing has to fill: [front, half its depth]; 平 with no box is as flat as a 普攻. */
export type Reach = { front: number; depth: number };
export const FLAT: Reach = { front: 44, depth: 15 };
const flat = (q: Key, r: Reach): number => q.k ?? r.depth / r.front;

/** The middle of the swing's plane: the sword arm's shoulder, at the plane's height. */
export const middle = (q: Key): [number, number] => [q.mid ?? 2 + 0.6 * q.lean + 3 * q.twist, q.cy];
/** 双刀's other hand as a key pose of its own: the same body, its sword and its shoulder. */
export const leftOf = (q: Key): Key => { const { k, th, u, reach, cy, grip } = q.left!; return { ...q, k, th, u, reach, cy: cy ?? -26 + q.crouch, grip, mid: -2 + 0.6 * q.lean - 3 * q.twist, left: undefined }; };
/** The way the sword points at angle `u` of `q`'s plane, on the picture; shorter than 1 where it comes at the camera. */
export function aim(q: Key, r: Reach, u = q.u): [number, number] {
  const x = Math.cos(u), y = flat(q, r) * Math.sin(u), c = Math.cos(q.th), s = Math.sin(q.th); return [x * c - y * s, x * s + y * c];
}
export function handOf(q: Key, r: Reach): [number, number] {
  if (q.grip) return [...q.grip]; const [cx, cy] = middle(q), [ax, ay] = aim(q, r); return [cx + ax * q.reach, cy + ay * q.reach];
}
/** The lowest the point may go: the floor, further down the picture where the swing comes towards the camera. */
export const FRONT = 17;
export const floorOf = (q: Key, r: Reach): number => { const k = flat(q, r); return Math.sin(q.u) > 0 ? FRONT * Math.min(1, Math.max(0, (1 - k) / 0.4)) : 0; };
/** Hand and point of a sword `len` long; `bob` moves both; `high`: off the floor, nothing stops the point. */
export function swordAt(q: Key, r: Reach, len: number, bob = 0, high = false): { hand: [number, number]; tip: [number, number] } {
  const [hx, hy] = handOf(q, r), [ax, ay] = aim(q, r), low = high ? Infinity : floorOf(q, r);
  return { hand: [hx, Math.min(hy + bob, low)], tip: [hx + ax * len, Math.min(hy + ay * len + bob, low)] };
}
/** From `a` to `b`, `q` of the way: every number straight, the hand too where either end is a 握. */
export function mix(a: Key, b: Key, q: number, r: Reach): Key {
  if (q <= 0) return a; if (q >= 1) return b;
  const n = (k: 'th' | 'cy' | 'u' | 'reach' | 'lean' | 'crouch' | 'twist' | 'legA' | 'legB' | 'liftA' | 'liftB' | 'both' | 'rot'): number => lerp(a[k], b[k], q);
  const ha = a.grip || b.grip ? handOf(a, r) : null, hb = ha && handOf(b, r);
  let left = b.left ?? a.left; const s = a.shield, o = b.shield, held = q < 0.5 ? s ?? o : o ?? s, shield: Shield | undefined = s && o ? { ...held!, x: lerp(s.x, o.x, q), y: lerp(s.y, o.y, q), wide: lerp(s.wide, o.wide, q), tilt: lerp(s.tilt, o.tilt, q) } : held;
  if (a.left && b.left) { const m = mix(leftOf(a), leftOf(b), q, r); left = { k: m.k, th: m.th, u: m.u, reach: m.reach, cy: m.cy, grip: m.grip, ...((q < 0.5 ? a : b).left!.bare ? { bare: true } : {}) }; }
  return {
    k: a.k === b.k ? a.k : lerp(flat(a, r), flat(b, r), q), th: n('th'), cy: n('cy'), u: n('u'), reach: n('reach'), lean: n('lean'), crouch: n('crouch'), twist: n('twist'), legA: n('legA'), legB: n('legB'), liftA: n('liftA'), liftB: n('liftB'),
    far: [lerp(a.far[0], b.far[0], q), lerp(a.far[1], b.far[1], q)], both: n('both'), rot: n('rot'), ...(a.kneel || b.kneel ? { kneel: lerp(a.kneel ?? 0, b.kneel ?? 0, q) } : {}), ...(a.swap || b.swap ? { swap: lerp(a.swap ?? 0, b.swap ?? 0, q) } : {}), ...(a.up || b.up ? { up: lerp(a.up ?? 0, b.up ?? 0, q) } : {}), ...(a.sink || b.sink ? { sink: lerp(a.sink ?? 0, b.sink ?? 0, q) } : {}), ...((q < 0.5 ? a : b).bare ? { bare: true } : {}), ...((q < 0.5 ? a : b).back ? { back: true } : {}), ...(left ? { left } : {}), ...(shield ? { shield } : {}), ...(ha && hb ? { grip: [lerp(ha[0], hb[0], q), lerp(ha[1], hb[1], q)] as [number, number] } : {}),
  };
}
/** The sword (and its trail) is on the far side of the body: swung into the picture, or carried on the shoulder, past the back of the head. */
export const inside = (q: Key, r: Reach, u = q.u): boolean => (flat(q, r) < 0.95 ? Math.sin(u) < -0.05 : !!q.grip && Math.sin(u) < 0 && Math.cos(u) < 0);
