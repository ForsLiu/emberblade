// The stored roster's version (BACKLOG 189, SPEC M7 5.): `v` in ui/persist.ts ROSTER_KEY; one without it is version 0.
// Changing what is stored means one more step at the end of STEPS, and one more fixture in tests/fixtures/saves/. So does
// anything new a save can name (a piece, a skill, a branch, a class: SPEC M8 5.): an older game would quietly throw it away,
// only the number keeps it off. tests/fixtures/saves/ids.json holds what each version knows. Such a step is LIGHT. The
// fields filled in one by one as a character is put to use (logic/gear.ts fixSave) stay as they are. No storage here.

type Stored = Record<string, unknown>;

const isObj = (v: unknown): v is Stored => !!v && typeof v === 'object' && !Array.isArray(v);
/** The branches' basic skills, learned by level or star core before 拜师 (as they were at version 1: a step never changes). */
const BASIC: Record<string, readonly string[]> = { blood: ['cleave', 'drain'], rune: ['iceCircle', 'fireCircle'], saint: ['draw', 'slash'] };
/** `uses` without the other branches' basic skills: 你的影子 learns what was cast since 拜师, and an old save cannot tell when. None picked: nothing to change. */
function ownUses(s: Stored): Stored {
  if (typeof s.branch !== 'string' || !Object.hasOwn(BASIC, s.branch) || !isObj(s.uses)) return {};
  const out = Object.keys(BASIC).filter((b) => b !== s.branch).flatMap((b) => BASIC[b]);
  return { uses: Object.fromEntries(Object.entries(s.uses).filter(([k]) => !out.includes(k))) };
}

/** Chapter 1 had five dungeons at version 2 (a step never changes). */
const CH1 = 5;
/** M1's own ending, after 灰烬林, wrote `finished` too; since M2 it means 第一章结尾, which comes after all of chapter 1. Not there yet: not seen, or 镇门 and the letter would never come (BACKLOG 199). */
const ch1Unseen = (s: Stored): Stored => (s.finished === true && !(typeof s.cleared === 'number' && s.cleared >= CH1) ? { finished: false } : {});

/** A skill a step brings: learned from `lv` on, or once `cleared` dungeons are behind (as they were at that version: a step never changes). */
type New = { k: string; lv?: number; cleared?: number };
const NEW_204: readonly New[] = [{ k: 'grenade', cleared: 1 }, { k: 'fanfire', cleared: 2 }, { k: 'spinKick', lv: 9 }, { k: 'hover', cleared: 5 }];
const NEW_205: readonly New[] = [{ k: 'bigShot', lv: 3 }, { k: 'windup', lv: 6 }, { k: 'flamer', cleared: 3 }, { k: 'turret', cleared: 4 }];
/** What the 魔法师's skills are learned by as each is made (SPEC M9 6.). */
const NEW_249: readonly New[] = [{ k: 'starcall', cleared: 1 }, { k: 'ray', cleared: 2 }, { k: 'gravity', lv: 9 }, { k: 'slit', cleared: 5 }];
const NEW_250: readonly New[] = [{ k: 'fireball', lv: 3 }, { k: 'salamander', lv: 6 }, { k: 'icicle', cleared: 3 }, { k: 'iceWolf', cleared: 4 }];
/** The 刺客's (SPEC M10 6.). */
const NEW_284: readonly New[] = [{ k: 'slipBehind', lv: 3 }, { k: 'knifeFan', cleared: 1 }, { k: 'jabs', cleared: 2 }, { k: 'hookChain', cleared: 3 }];
const NEW_285: readonly New[] = [{ k: 'fang', lv: 6 }, { k: 'beartrap', lv: 9 }, { k: 'sand', cleared: 4 }, { k: 'arrowRain', cleared: 5 }];
/** The 骑士's (SPEC M11 7.). */
const NEW_318: readonly New[] = [{ k: 'maul', cleared: 1 }, { k: 'lightHammer', lv: 3 }, { k: 'swath', cleared: 2 }, { k: 'revive', cleared: 3 }];
const NEW_319: readonly New[] = [{ k: 'sunder', lv: 6 }, { k: 'dragonBreath', lv: 9 }, { k: 'chains', cleared: 4 }, { k: 'dragonRush', cleared: 5 }];
/** 补学 (SPEC M8 4.): what a hero of class `cls` would have learned already goes into the first empty slots (a full bar: only the skill page has it) and into `fresh`. */
function taught(s: Stored, news: readonly New[], cls = 'gunner'): Stored {
  if (s.cls !== cls) return {};
  const n = (v: unknown): number => (typeof v === 'number' ? v : 0), ks = news.filter((x) => n(s.cleared) >= (x.cleared ?? 0) && n(s.lv) >= (x.lv ?? 0)).map((x) => x.k);
  const bar = Array.isArray(s.bar) ? [...(s.bar as unknown[])] : null, fresh = Array.isArray(s.fresh) ? [...(s.fresh as unknown[])] : null;
  for (const k of ks) { if (fresh && !fresh.includes(k)) fresh.push(k); const i = bar && !bar.includes(k) ? bar.indexOf(null) : -1; if (i >= 0) bar![i] = k; }
  return { ...(bar ? { bar } : {}), ...(fresh ? { fresh } : {}) };
}

/** STEPS[n] takes the contents of version n to n + 1 (`v` itself is written by `upgrade`). A step must not change what it is given. */
export const STEPS: readonly ((r: Stored) => Stored)[] = [
  (r) => r, // 0 → 1: only the number, every character stays as it is
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...ownUses(s), time: null, timeEnd: null } : s)) }), // 1 → 2: casts from before 拜师 out, no play time known (BACKLOG 190)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...ch1Unseen(s) } : s)) }), // 2 → 3: M1's ending is not 第一章结尾
  (r) => r, // 3 → 4: only the number: the 枪手, the guns (BACKLOG 203)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_204) } : s)) }), // 4 → 5: 手雷, 快枪, 回旋踢射, 滞空射击 (BACKLOG 204)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_205) } : s)) }), // 5 → 6: 加农炮, 发条兵, 火焰喷射器, 哨戒炮台 (BACKLOG 205)
  (r) => r, // 6 → 7: only the number: 重炮手, 排热冲击 (BACKLOG 207; nobody could have learned it before)
  (r) => r, // 7 → 8: only the number: 发条师, 齐射 (BACKLOG 208)
  (r) => r, // 8 → 9: only the number: 双枪客, 换弹 (BACKLOG 209)
  (r) => r, // 9 → 10: only the number: 礼花, 惊雷, 流萤, 冷枪 (BACKLOG 212)
  (r) => r, // 10 → 11: only the number: 加特林, 迫击炮, 星光炮 (BACKLOG 214; chapter two is still shut for the 枪手)
  (r) => r, // 11 → 12: only the number: 旋翼蜂, 铁卫, 超载 (BACKLOG 215)
  (r) => r, // 12 → 13: only the number: 枪舞, 双枪连射, 致命一枪 (BACKLOG 216); chapter two opens for the 枪手, whom no core of it has taught before
  (r) => r, // 13 → 14: only the number: 天降重装 (BACKLOG 217; the 镜湖 is still shut for the 枪手)
  (r) => r, // 14 → 15: only the number: 总动员 (BACKLOG 219; still shut)
  (r) => r, // 15 → 16: only the number: 双弹舱 (BACKLOG 220; still shut)
  (r) => r, // 16 → 17: only the number: 重炮手's own 神器 and 史诗 (BACKLOG 221)
  (r) => r, // 17 → 18: only the number: 发条师's (BACKLOG 222)
  (r) => r, // 18 → 19: only the number: 双枪客's (BACKLOG 223)
  (r) => ({ ...r, stash: [], rev: 0 }), // 19 → 20: 公会仓库, and the count of writes that tells two pages apart (BACKLOG 226)
  (r) => r, // 20 → 21: only the number: 气浪, 闪现 (BACKLOG 247; no 魔法师 can be made yet)
  (r) => r, // 21 → 22: only the number: the 魔法师, 31 法杖 (BACKLOG 248)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_249, 'mage') } : s)) }), // 22 → 23: 引星, 扫光, 引力井, 空间切割 (BACKLOG 249)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_250, 'mage') } : s)) }), // 23 → 24: 火球, 冰锥, 火蜥蜴, 冰狼 (BACKLOG 250)
  (r) => r, // 24 → 25: only the number: 元素师, 雷击 (BACKLOG 252; the 训练场 is still shut for the 魔法师)
  (r) => r, // 25 → 26: only the number: 召唤师, 替身 (BACKLOG 253; still shut)
  (r) => r, // 26 → 27: only the number: 奇术师, 时停 (BACKLOG 254; still shut)
  (r) => r, // 27 → 28: only the number: 星尘, 晴雷, 行星, 哑钟 (BACKLOG 257)
  (r) => r, // 28 → 29: only the number: 冰墙, 雷云, 火雨 (BACKLOG 259; chapter two is still shut for the 魔法师)
  (r) => r, // 29 → 30: only the number: 雷鸟, 石魔像, 共鸣爆发 (BACKLOG 260; still shut)
  (r) => r, // 30 → 31: only the number: 传送门, 逆转, 时差 (BACKLOG 261); chapter two opens for the 魔法师
  (r) => r, // 31 → 32: only the number: 元素轮转 (BACKLOG 262; the 镜湖 is still shut for the 魔法师)
  (r) => r, // 32 → 33: only the number: 共鸣核心 (BACKLOG 263)
  (r) => r, // 33 → 34: only the number: 时空回廊 (BACKLOG 265)
  (r) => r, // 34 → 35: only the number: 元素师's (BACKLOG 266)
  (r) => r, // 35 → 36: only the number: 召唤师's (BACKLOG 267)
  (r) => r, // 36 → 37: only the number: 奇术师's (BACKLOG 268)
  (r) => r, // 37 → 38: only the number: 扫腿, 烟雾弹 (BACKLOG 282; no 刺客 can be made yet)
  (r) => r, // 38 → 39: only the number: the 刺客, 31 匕首 (BACKLOG 283)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_284, 'assassin') } : s)) }), // 39 → 40: 影步, 甩刀, 乱刺, 锁链钩 (BACKLOG 284)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_285, 'assassin') } : s)) }), // 40 → 41: 蛇吻, 捕兽夹, 撒沙, 箭雨 (BACKLOG 285)
  (r) => r, // 41 → 42: only the number: 影舞者, 影印 (BACKLOG 287; the 训练场 is still shut for the 刺客)
  (r) => r, // 42 → 43: only the number: 毒牙, 引爆 (BACKLOG 288; as above)
  (r) => r, // 43 → 44: only the number: 猎人, 标记箭 (BACKLOG 289; as above)
  (r) => r, // 44 → 45: only the number: 星钉, 旱雷, 燕子, 袖里刀 (BACKLOG 292)
  (r) => r, // 45 → 46: only the number: 缚链, 影分身, 影杀 (BACKLOG 294; chapter two is still shut for the 刺客)
  (r) => r, // 46 → 47: only the number: 酸液瓶, 麻痹针, 撕裂 (BACKLOG 295)
  (r) => r, // 47 → 48: only the number: 爆炸陷阱, 营火, 蓄力射击 (BACKLOG 296)
  (r) => r, // 48 → 49: only the number: 影缚 (BACKLOG 297; the 镜湖 is still shut for the 刺客)
  (r) => r, // 49 → 50: only the number: 毒巢 (BACKLOG 298; as above)
  (r) => r, // 50 → 51: only the number: 围猎 (BACKLOG 299; as above)
  (r) => r, // 51 → 52: only the number: 影舞者's own gear (BACKLOG 300)
  (r) => r, // 52 → 53: only the number: 毒牙's own gear (BACKLOG 301)
  (r) => r, // 53 → 54: only the number: 猎人's own gear (BACKLOG 302)
  (r) => r, // 54 → 55: only the number: the 骑士 has numbers of his own (BACKLOG 315; none can be made yet)
  (r) => r, // 55 → 56: only the number: 盾击, and 格挡 a 骑士's from the start (BACKLOG 316; none can be made yet)
  (r) => r, // 56 → 57: only the number: the 骑士, 31 剑盾 (BACKLOG 317)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_318, 'knight') } : s)) }), // 57 → 58: 重锤, 审判之锤, 横扫, 复苏 (BACKLOG 318)
  (r) => ({ ...r, slots: (r.slots as unknown[]).map((s) => (isObj(s) ? { ...s, ...taught(s, NEW_319, 'knight') } : s)) }), // 58 → 59: 破甲斩, 龙息, 审讯锁链, 龙突 (BACKLOG 319)
  (r) => r, // 59 → 60: only the number: 圣骑士, 祈祷 (BACKLOG 321; the 训练场 is still shut for the 骑士)
  (r) => r, // 71 → 72: only the number: 宣判 (BACKLOG 336)
  (r) => r, // 72 → 73: only the number: 人龙一体 (BACKLOG 337)
  (r) => r, // 73 → 74: only the number: 圣骑士's own gear (BACKLOG 338)
  (r) => r, // 74 → 75: only the number: 惩戒骑士's own gear (BACKLOG 339)
  (r) => r, // 75 → 76: only the number: 龙骑士's own gear (BACKLOG 340)
  (r) => r, // 60 → 61: only the number: 惩戒骑士 (BACKLOG 322)
  (r) => r, // 61 → 62: only the number: 化身 (BACKLOG 323)
  (r) => r, // 62 → 63: only the number: 龙骑士, 换形 (BACKLOG 324)
  (r) => r, // 63 → 64: only the number: 火花's name `pet`, none is 火花 (BACKLOG 325)
  (r) => r, // 64 → 65: only the number: 星雹, 滚雷, 回力盾, 缺口 (BACKLOG 328)
  (r) => r, // 65 → 66: only the number: 圣光护盾, 圣域, 光之冲锋 (BACKLOG 330; chapter two is still shut for the 骑士)
  (r) => r, // 66 → 67: only the number: 焚罪, 威压, 处刑 (BACKLOG 331)
  (r) => r, // 67 → 68: only the number: 翼形 (BACKLOG 332)
  (r) => r, // 68 → 69: only the number: 骑乘 (BACKLOG 333)
  (r) => r, // 69 → 70: only the number: 龙威 (BACKLOG 334)
  (r) => r, // 70 → 71: only the number: 行走圣坛 (BACKLOG 335; the 镜湖 is still shut for the 骑士)
];
export const SAVE_VERSION = STEPS.length;
/** Steps (by the version they start from) that write only the number and skills now learned: no copy of the text is kept for them, a dozen would fill the storage. 3 → 4 is not one: what v1.0.0 stored is kept; nor 19 → 20, which stores something new. */
const LIGHT: ReadonlySet<number> = new Set([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75]);
/** The text of a roster of version `from` is kept before it is upgraded: some step on the way is not a light one. */
export const keepsCopy = (from: number, to = SAVE_VERSION, light = LIGHT): boolean => { for (let v = from; v < to; v++) if (!light.has(v)) return true; return false; };

/** Contents of version `from`, step by step up to this game's version. */
export function upgrade(r: object, from: number, steps = STEPS): Stored {
  let out = r as Stored;
  for (let v = from; v < steps.length; v++) out = { ...steps[v](out), v: v + 1 };
  return out;
}

/** What a stored text holds: nothing, a roster of version `from`, one from a newer game, or something that cannot be read. */
export type Opened = { is: 'none' | 'newer' | 'bad' } | { is: 'ok'; from: number; data: Stored };
export function openRoster(text: string | null): Opened {
  if (!text) return { is: 'none' };
  let r: unknown;
  try { r = JSON.parse(text); } catch { return { is: 'bad' }; }
  if (r === null) return { is: 'none' };
  if (!isObj(r)) return { is: 'bad' };
  const v = r.v ?? 0; // the version first: a newer game may well store something else than slots
  if (typeof v !== 'number' || v < 0 || !Number.isInteger(v)) return { is: 'bad' };
  if (v > SAVE_VERSION) return { is: 'newer' };
  return Array.isArray(r.slots) ? { is: 'ok', from: v, data: r } : { is: 'bad' };
}
