// 灵阵师's and 剑圣's own skills on their 动作卡, and the three moves the sets add (BACKLOG 240, docs/ART.md 动作卡：灵阵师, 剑圣,
// 套装多出来的一下), written as they are there. 流光连斩 and 轮斩 are many short cuts one out of the other: `flurry` and
// `wheel` lay them out by the times in the data.
import type { Box, MoveSpec, SkillSpec, WeaponId } from '../logic/data';
import { card, near, pose, type Card, type Key } from './swordCards';

const own = (ink: Card['ink'], c: Card, more: Partial<Card> = {}): Card => ({ ...c, own: true, ink, ...more });

export const ARTS: Record<string, Card> = {
  possess: own('soul', card('0.08 竖0.5 伸12 倾6 沉5 扭0 腿10/-7 手9,-16', '0.15! 平1.9 伸10 倾-3 沉1 扭-1 腿7/-6 手3,-26', '0.22 握12,-28 竖-1.45 倾0 沉0 扭-0.3 腿5/-5 手5,-30'), { light: [] }),
  requiem: own('soul', card('0.12 竖-2.45 伸13 倾-2 沉-1 扭-0.4 腿6/-6 手9,-28', '0.18! 竖0.15 伸14 倾6 沉3 扭0 腿12/-9 手10,-24', '0.22 竖0.45 伸12 倾7 沉7 扭0.4 腿13/-9 双'), { narrow: 0.03 }),
  deathKnight: own('soul', card('0.15 插16 倾4 沉4 扭0 腿7/-6 双', '0.30! 握15,-32 竖-1.35 倾-3 沉-1 扭-0.6 腿8/-7 手-11,-22', '0.42 竖0 伸13 倾5 沉2 扭0.3 腿11/-8 手-9,-24'), { light: [] }),
  plagueCircle: own('soul', card('0.07 握6,-27 竖-0.1 倾0 沉2 扭-0.5 腿6/-6 手12,-29', '0.16! 平2.4 伸10 倾10 沉10 扭-1 腿14/-11 手14,-9', '0.22 平2.4 伸10 倾10 沉11 扭-1 腿14/-11 手14,-7', '0.28 平2.0 倾2 沉3 扭-0.6 腿9/-7 手13,-34'), { light: [] }),
  commander: own('soul', card('0.16 插14 倾5 沉8 扭0 腿9/-7 双', '0.35 插14 倾-2 沉2 扭0 腿7/-6 手-12,-37', '0.50 握13,-29 竖-1.45 倾0 沉0 扭-0.3 腿6/-6 手-9,-22'), { light: [] }),
  /** 全军冲锋, the 解放 of 统领降临. */
  lordCharge: own('soul', card('0.06 竖-1.7 伸13 倾-3 沉-1 扭-0.6 腿7/-7 手-10,-24', '0.16 竖0 伸14 倾8 沉3 扭0.4 腿14/-11 手-13,-26', '0.60 竖0 伸13 倾6 沉3 扭0.3 腿13/-10 手-12,-24'), { light: [[0, 1, 'swing']] }),
  rift: own('gold', card('0.22 平2.6 高10 伸9 倾5 沉8 扭-1 腿12/-10 手11,-20', '0.27 平2.6 高10 伸9 倾5 沉8 扭-1 腿12/-10 手11,-20', '0.32! 竖-0.3 伸14 倾2 沉0 扭0.4 腿11/-8 手-10,-18', '0.38 竖-2.2 伸13 倾-5 沉-3 扭1 腿6/-6 提0/5 手-12,-14'), { heavy: true }),
  swordField: own('gold', card('0.14 握7,-24 竖-1.57 倾0 沉1 扭-0.3 腿3/-3 手6,-26', '0.32 平0.8 高22 伸14 倾-2 沉1 扭-1 腿9/-8 手-15,-27', '0.50 竖0.62 伸9 倾0 沉0 扭-0.3 腿4/-4 手-6,-20'), { light: [] }),
  /** 万剑齐发, the 解放 of 剑域. */
  swordRain: own('gold', card('0.10 竖-0.9 伸9 倾2 沉4 扭0.5 腿7/-6 手6,-22', '0.22 握15,-32 竖-1.4 倾-3 沉-3 扭-0.6 腿7/-7 手-11,-20', '0.45 握15,-32 竖-1.4 倾-3 沉-3 扭-0.6 腿7/-7 手-11,-20', '0.55 竖0.1 伸14 倾5 沉2 扭0.3 腿12/-9 手-11,-25', '0.80 竖2.5 伸9 倾0 沉1 扭-0.6 腿6/-6 手3,-17'), { light: [[2, 3, 'swing']], home: 0.8 }),
  /** 巡夜者 5 件, the first press and the one after. */
  stomp: own(undefined, card('0.04 握14,-40 竖1.57 倾1 沉0 腿6/-6 提5/0 双', '0.08! 插16 倾6 沉7 腿11/-10 双', '0.16 插16 倾5 沉5 腿10/-10 双'), { light: [[0, 1, 'drop']], heavy: true }),
  stompDeep: own(undefined, card('0.02 握-2,-47 竖1.3 倾-6 沉-3 扭-0.8 腿12/-4 提16/0 双', '0.05 握4,-47 竖1.5 倾-5 沉-3 扭-0.6 腿14/-4 提17/0 双', '0.08! 插26 倾13 沉6 扭0.7 腿8/-19 双', '0.16 插26 倾12 沉5 扭0.6 腿8/-19 双'), { light: [[0, 1, 'drop']], heavy: true }),
  /** 灰烬 5 件. */
  finish: own(undefined, card('0.11 平2.8 高20 伸9 倾-4 沉6 扭-1 腿9/-9 手11,-24', '0.15! 平0 高20 伸14 倾9 沉7 扭0 腿16/-12 手-12,-24', '0.19 平-3.0 高20 伸14 倾6 沉8 扭1 腿14/-12 手-10,-20'), { heavy: true }),
};

/** One blow of a run of them: the pose it strikes in, from when to when its light runs, what it strikes, with which weapon and hand. */
export interface Cut { at: number; t0: number; t1: number; box?: Box; left?: boolean; w?: WeaponId; stab?: boolean; heavy?: boolean }
export interface Run { keys: { t: number; key: Key }[]; cuts: Cut[] }

/** The four ways a cut of 流光连斩 goes in turn, from where to where: each begins where the one before it stopped. */
const WAYS: readonly (readonly [string, number, number])[] = [['平', 1.7, -1.7], ['斜落', -1.9, 1.6], ['斜挑', 1.6, -1.8], ['竖', -2.2, 0.5]];
/** How much of the time from one cut to the next it is on its way before the blow, and after. */
const HALF = 0.39;
/** The shortest time between two of the blows `Ts`. */
const gap = (Ts: number[], every: number): number => Ts.reduce((s, T, i) => (i ? Math.min(s, T - Ts[i - 1]) : s), Ts.length > 1 ? Infinity : every);

/** `Ts`: when its cuts land (swordBeats.ts). */
export function flurry(d: MoveSpec, Ts: number[]): Run {
  const m = d.multi!, last = d.hits![0], half = gap(Ts, m.every ?? 0.1) * HALF, keys: Run['keys'] = [], cuts: Cut[] = [], till = last.t - 0.02;
  Ts.forEach((T, i) => {
    const [plane, a, b] = WAYS[i % 4], s = a > 0 ? -1 : 1, end = Math.min(T + half, till - 0.005);
    keys.push({ t: T - half, key: pose(`${plane}${a} 伸9 倾-2 沉1 扭${s} 腿6/-6 手${s < 0 ? '10,-23' : '-9,-24'}`) }, { t: T, key: pose(`${plane}0 伸13 倾8 沉5 腿14/-10 手-4,-26`) }, { t: end, key: pose(`${plane}${b} 伸11 倾5 沉4 扭${-s} 腿8/-7 手${s < 0 ? '-10,-22' : '9,-24'}`) });
    cuts.push({ at: T, t0: T - half, t1: end, box: m.box });
  });
  const [x, y, z] = card('0.98 斜挑-1.6 伸9 倾2 沉3 扭1 腿9/-8 手-10,-22', '1.00! 平0 伸14 倾6 沉4 扭0 腿13/-10 手3,-24', '1.05 平2.4 伸12 倾4 沉4 扭-1 腿12/-9 手10,-26').keys;
  keys.push({ t: till, key: x.key }, { t: last.t, key: y.key }, { t: last.t + 0.05, key: z.key }); cuts.push({ at: last.t, t0: till, t1: last.t + 0.05, box: last.box, heavy: true });
  return { keys, cuts };
}

const TURN = {
  great: card('0.06 竖-2.3 伸8 倾-7 沉-1 扭-0.6 腿8/-5 提5/0 双', '0.12! 竖0.2 伸12 倾10 沉5 腿14/-10 双', '0.17 竖0.40 伸12 倾11 沉8 腿15/-11 双'),
  tachi: card('0.28 平2.8 高17 伸5 倾5 沉6 扭-1 腿10/-10 手3,-16', '0.34! 斜挑0 伸14 倾9 沉5 腿15/-12 手-13,-24', '0.39 斜挑-1.5 伸12 倾5 沉3 扭1 腿12/-9 手-12,-22'),
  light: card('0.86 刺0 伸4 倾2 沉4 扭-1 腿6/-8 手13,-25', '0.90! 刺0 伸14 倾9 沉5 扭0.6 腿16/-12 手-14,-24', '1.00 刺-0.05 伸12 倾6 沉3 腿13/-10 手-12,-22'),
};
/** 双刀's turn: right and left by turns, the six ways in order; none goes back behind him, where the two blades were lost (BACKLOG 273). */
const CROSS: readonly (readonly ['右' | '左', string, number, number])[] = [['右', '平', 1.4, -1.4], ['左', '斜落', -1.4, 1.3], ['右', '斜挑', 1.4, -1.4], ['左', '平', -1.4, 1.4], ['右', '斜落', -1.4, 1.3], ['左', '斜挑', 1.4, -1.4]];

export function wheel(d: MoveSpec, Ts: number[]): Run {
  const keys: Run['keys'] = [], cuts: Cut[] = [];
  for (const u of (d as MoveSpec & Pick<SkillSpec, 'turns'>).turns ?? []) {
    if (u.weapon !== 'dual') {
      const K = TURN[u.weapon].keys, hit = K.findIndex((o) => o.hit), at = (i: number): number => u.t! + K[i].t - K[hit].t;
      K.forEach((o, i) => keys.push({ t: at(i), key: o.key })); cuts.push({ at: u.t!, t0: at(hit - 1), t1: at(hit + 1), box: u.box, w: u.weapon, stab: !!K[hit].key.stab, heavy: !!u.heavy }); continue;
    }
    const half = gap(Ts, u.every ?? 0.06) / 2;
    /** Where hand `hand` is at beat `i` (`q` -1 half before it, 0 on it, 1 half after): its last cut run on into its next. */
    const track = (hand: '右' | '左'): ((i: number, q: number) => Key) => {
      const mine = Ts.map((_, i) => i).filter((i) => CROSS[i % 6][0] === hand), at: { b: number; key: Key }[] = []; let turn = 0;
      for (const i of mine) {
        const [, plane, a, b] = CROSS[i % 6], was = at.at(-1)?.key.u; if (was !== undefined) turn = near(a, was) - a;
        [[-1, a, 11], [0, 0, 14], [1, b, 12]].forEach(([q, v, reach]) => at.push({ b: i * 2 + q, key: pose(`${plane}${v + turn} 伸${reach}`) }));
      }
      return (i, q) => {
        const b = i * 2 + q, n = at.findIndex((o) => o.b >= b); if (n <= 0) return (at[n] ?? at[at.length - 1]).key; const A = at[n - 1], B = at[n], v = (b - A.b) / (B.b - A.b);
        return v >= 1 ? B.key : { ...A.key, k: v < 0.5 ? A.key.k : B.key.k, th: A.key.th + (B.key.th - A.key.th) * v, cy: A.key.cy + (B.key.cy - A.key.cy) * v, u: A.key.u + (B.key.u - A.key.u) * v, reach: 11 };
      };
    }, right = track('右'), left = track('左');
    const both = (i: number, q: number): Key => {
      const R = right(i, q), l = left(i, q), s = CROSS[i % 6][0] === '右' ? 1 : -1, crouch = q ? 3 : 6;
      return { ...R, lean: q < 0 ? 2 : q ? 6 : 9, crouch, cy: R.cy + crouch, twist: s * (q < 0 ? -0.8 : q ? 0.8 : 0.2), legA: q ? 9 : 14, legB: q ? -8 : -11, left: { k: l.k, th: l.th, u: l.u, reach: l.reach } };
    };
    Ts.forEach((T, i) => { keys.push({ t: T - half, key: both(i, -1) }, { t: T, key: both(i, 0) }); cuts.push({ at: T, t0: T - half, t1: T + half, box: u.box, w: 'dual', left: CROSS[i % 6][0] === '左' }); });
    keys.push({ t: Ts[Ts.length - 1] + half, key: both(Ts.length - 1, 1) });
  }
  return { keys, cuts };
}
