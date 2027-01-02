// The words for 神器 and 史诗 (BACKLOG 128, docs/STORY.md M5 用的文案·装备信息, 套装的效果, 史诗的效果, 技能信息): each set's
// effect at a piece count and each 史诗's, with their numbers from data/sets.json and data/epics.json; the block under a
// piece in the equipment info; and the skill info's line. Pure (no DOM): ui/equip.ts and logic/skillInfo.ts show them.
import { W, save } from './state';
import { fill, TXT } from './text';
import { heroStats } from './heroStats';
import { frenzyOf } from './frenzy';
import { changes, epicNow, epicSpec, ownPiece, setCounts, setOn, setSpec, tierOf } from './sets';
import { isSkillKey } from './branch';
import { fillWords } from './padKeys';
import { learned } from './absorb';
import { inBar } from './skillbar';
import { SET_TIERS, type Equip, type SkillKey } from './data';

const r1 = (v: number): number => Math.round(v * 10) / 10;
const pct = (v: number): number => r1(v * 100);
type Vars = Record<string, number>;
type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === 'object' ? (v as Loose) : {});
const n = (v: unknown): number => (typeof v === 'number' ? v : 0);

/**
 * The numbers in set `id`'s words at piece count `c` (docs/STORY.md 套装的效果: the cell's {百分比}, {秒}, {数字}, {个数}),
 * all from its bonus: a cooldown multiplier is "-{百分比}%", a size multiplier "+{百分比}%".
 */
export function setVars(id: string, c: number): Vars {
  const b = obj(setSpec(id)?.bonus[String(c) as '2']);
  switch (`${id}.${c}`) {
    case 'nightwatch.3': return { 百分比: pct(n(b.waveRange ?? b.blast ?? b.range) - 1) }; // (`blast`, `range`, `bomblets`: a 枪手's, BACKLOG 211)
    case 'nightwatch.5': return b.bomblets ? { 个数: n(obj(b.bomblets).n), 倍数: n(obj(b.bomblets).shot), 秒: n(obj(b.bomblets).cdCut) } : b.plant ? { 秒: n(obj(b.plant).time) } : {}; // (`plant`: a 刺客's, BACKLOG 291)
    case 'ash.3': return b.reach ? {} : { 百分比: pct(n(b.box ?? b.range) - 1) };
    case 'brass.3': return b.dist ? { 百分比: pct(n(b.dist) - 1) } : {}; // a 魔法师's (BACKLOG 256)
    case 'brass.5': return b.kegs ? { 次数: n(obj(b.kegs).n) } : {}; // a 骑士's (BACKLOG 327)
    case 'bloodOath.2': return { 秒: n(b.cd) };
    case 'bloodOath.3': { const st = obj(b.stack); return { 百分比: pct(n(st.per)), 秒: r1((frenzyOf(W.D.skills.frenzy)?.time ?? 0) * n(st.life)) }; } // one layer at 信仰 now (frenzy.layerTime)
    case 'wolfFang.2': return { 数字: Math.round(heroStats().hp * n(obj(b.sip).pct)) };
    case 'wolfFang.3': return { 个数: n(b.links), 百分比: pct(n(b.solo)) };
    case 'gravekeeper.3': return { 百分比: pct(n(b.size) - 1), 秒: n(b.life) };
    case 'swordTomb.2': return { 百分比: pct(1 - n((b.cds as Record<string, unknown> | undefined)?.requiem)) };
    case 'swordTomb.3': return { 百分比: pct(n(b.next)) };
    case 'academy.2': return { 百分比: pct(1 - n(b.charge)) };
    case 'whiteCrown.2': return { 百分比: pct(n(b.first)) };
    case 'whiteCrown.3': return { 秒: n(b.keep) };
    case 'siege.5': return { 秒: n(obj(b.red).time) };
    case 'clockwork.3': return { 百分比: pct(n(b.spring) - 1) };
    case 'frontier.3': return { 秒: n(obj(b.volley).every) };
    case 'gunsmith.2': return { 秒: n(obj(b.again).within) };
    case 'weatherRoom.5': return { 秒: n(obj(b.melt).wallCd) };
    case 'threeColors.2': return { 个数: n(b.more) };
    case 'threeColors.3': return { 百分比: pct(n(b.chain)) };
    case 'covenant.2': return { 百分比: pct(n(b.hold) * W.D.skills.salamander.spirit!.hold), 数字: pct(n(b.hold) * W.D.skills.stoneGolem.spirit!.hold) };
    case 'belfry.3': return { 平时: pct(W.D.branches.chrono.core!.past!.mult), 回廊平时: pct(W.D.skills.corridor.awaken!.corridor!.mult), 回廊: pct(n(obj(b.self).corridor)), 百分比: pct(n(obj(b.self).mult)) };
    case 'belfry.5': return { 百分比: pct(n(obj(b.split).mult)) };
    case 'pocketWatch.2': return { 秒: n(obj(b.book).time), 百分比: pct(n(obj(b.book).more)) };
    case 'pocketWatch.3': return { 秒: n(obj(b.undo).within) };
    case 'ravenCoat.3': return { 平时: pct(W.D.branches.raven.core!.back!.up), 百分比: pct(n(b.stab)) };
    case 'brokenChain.2': return { 平时: pct(W.D.skills.linkChain.chain!.share), 百分比: pct(n(b.pass)) };
    case 'snakeDoctor.3': return { 百分比: pct(n(b.blast) - 1) };
    case 'snakeDoctor.5': return { 秒: n(obj(b.bog).time) };
    case 'fiveFlavors.2': return { 百分比: pct(n(b.settle) - W.D.skills.detonate.snap!.more) };
    case 'fiveFlavors.3': return { 秒: n(obj(b.relapse).gap) };
    case 'greyWoods.3': return { 平时: r1(W.D.branches.hunter.core!.hunt!.trap), 倍数: r1(n(b.prey)) };
    case 'bait.2': return { 平时: pct(W.D.branches.hunter.core!.hunt!.arrow), 百分比: pct(n(b.arrow)) };
    case 'matins.3': return { 平时: W.D.skills.pray.pray!.every, 秒: n(b.prayEvery) };
    case 'matins.5': return { 秒: n(obj(b.veil).every) };
    case 'candlestick.2': return { 秒: n(b.stay) - W.D.branches.paladin.core!.holy!.time };
    case 'ironLaw.3': return { 平时: pct(W.D.branches.judge.core!.sins!.up), 百分比: pct(n(b.sinUp)) };
    case 'waxSeal.2': return { 百分比: pct(n(b.burnK) - 1) };
    case 'redScales.3': return { 百分比: pct(n(b.fire) - 1) };
    case 'redScales.5': return { 倍数: n(obj(b.rushBack).mult) };
    case 'reins.2': return { 百分比: pct(n(b.ride) - 1) };
    case 'reins.3': return { 秒: n(obj(b.freeArt).within), 数字: n(obj(b.freeArt).every) };
    case 'tuningFork.2': return { 百分比: pct(n(b.bond)) };
    default: return typeof b.cd === 'number' ? { 百分比: pct(1 - b.cd) } : {};
  }
}
/** Set `id`'s effect at piece count `c`, its sentences in one line ('' when the text has none). */
export const setEffect = (id: string, c: number): string => ((TXT.gear.setsByCls[save.cls]?.[id] ?? TXT.gear.sets[id])?.[String(c) as '2'] ?? []).map((t) => fillWords(fill(t, setVars(id, c)))).join('');

/** The numbers in 史诗 `fx`'s words (docs/STORY.md 史诗的效果), from data/epics.json. */
export function epicVars(fx: string): Vars {
  const e = obj(W.D.epics[fx]);
  switch (fx) {
    case 'starChaser': case 'meteorRain': return { 个数: n(e.n) };
    case 'emptyBox': return { 百分比: pct(n(e.leak) - 1) };
    case 'kindling': return { 秒: n(e.every) };
    case 'daybreak': return { 个数: n(e.most) };
    case 'flaw': return { 百分比: pct(1 - n(e.atk)) };
    case 'scorpion': case 'bloodDrinker': return { 次数: n(e.every) };
    case 'hungryWolf': return { 个数: n(e.grab) };
    case 'requiemBlade': return { 秒: n(e.life) };
    case 'queenBee': case 'rod': case 'fireTrail': return { 秒: n(e.life) };
    case 'guideLamp': return { 次数: n(e.every), 半血次数: n(e.low), 百分比: pct(n(e.heal)) };
    case 'hourglass': return { 百分比: pct(1 - n(e.cd)) };
    case 'seashell': return { 倍数: n(e.mult) };
    case 'swordCase': return { 个数: n(e.awake) };
    default: return {};
  }
}
/** 史诗 `fx`'s effect, its sentences in one line. */
export const epicEffect = (fx: string): string => (TXT.gear.epicsByCls[save.cls]?.[fx] ?? TXT.gear.epics[fx] ?? []).map((t) => fill(t, epicVars(fx))).join('');

/** The skill piece `q` works through (its set's `skill`, its 史诗's `hang` or `skills`) when it is not on the bar, else null; of several (千刃, 镇魂, 不眠) one on the bar is enough; a skill not learned yet is not named: it cannot be put there (BACKLOG 169). */
function offBar(q: Equip): SkillKey | null {
  const ks = (q.fx ? epicSpec(q.fx)?.hang ?? epicSpec(q.fx)?.skills ?? [] : q.set ? [setSpec(q.set)?.skill] : []).filter((k): k is SkillKey => !!k && isSkillKey(k) && learned(k));
  return ks.length && !ks.some(inBar) ? ks[0] : null;
}

/** One line of the equipment info's 神器 / 史诗 block: `on` false is drawn dimmed; `mark` the set's colour at its start (`ring`: an accessory set's hollow mark). */
export interface GearLine { text: string; on: boolean; mark?: string; ring?: boolean; /** a point in its middle (BACKLOG 222) */ pip?: string; star?: boolean; /** something to put right: the skill it works through is off the bar (BACKLOG 183b) */ miss?: boolean }
/** What the equipment info shows for piece `q` besides its stats (docs/ART.md 装备信息（M5 起）). */
export interface GearInfo { only: { text: string; col: string } | null; off: string | null; lines: GearLine[] }

/**
 * Piece `q`'s 神器 / 史诗 block, with the hero's worn counts: the set's name and pieces worn (that count), then a line per
 * piece count (working ones lit); a 史诗's effect; a branch's own: "{分支名}专属" after the grade, and for a piece of
 * another branch (worn since a test-stage 转职) "别派专属，特效不生效。" with everything dimmed.
 */
export function gearInfo(q: Equip): GearInfo {
  const T = TXT.gear, br = q.branch ? W.D.branches[q.branch] : null, mine = ownPiece(q), lines: GearLine[] = [];
  if (q.set) {
    const s = W.D.sets[q.set], c = setCounts()[q.set] ?? 0, on = mine ? tierOf(q.set, c) : 0;
    if (s) {
      lines.push({ text: fill(T.setHead, { 套装名: s.name, 件数: c, 总件数: SET_TIERS[s.kind].at(-1) ?? 0 }), on: mine, mark: s.mark, ...(s.kind === 'acc' ? { ring: true } : {}), ...(s.pip ? { pip: s.pip } : {}) });
      for (const k of SET_TIERS[s.kind]) lines.push({ text: fill(T.setRow, { 件数: k, 效果: setEffect(q.set, k) }), on: k <= on, mark: s.mark, ...(s.kind === 'acc' ? { ring: true } : {}), ...(s.pip ? { pip: s.pip } : {}) });
    }
  }
  if (q.fx) lines.push({ text: fill(T.fx, { 效果: epicEffect(q.fx) }), on: mine, star: true });
  const off = mine ? offBar(q) : null; if (off) lines.push({ text: fill(T.offBar, { 技能名: W.D.skills[off]?.name ?? '' }), on: true, miss: true });
  return { only: br ? { text: fill(T.only, { 分支名: br.name }), col: br.col } : null, off: br && !mine ? T.off : null, lines };
}

/** The 穿上 note for a branch's own piece the hero cannot wear ("{分支名}专属，穿不上。"), or null when it fits the branch. */
export const cannotWear = (q: Equip): string | null => (q.branch && !ownPiece(q) ? fill(TXT.gear.cannot, { 分支名: W.D.branches[q.branch]?.name ?? '' }) : null);

/**
 * The skill info's last lines for skill `k` (docs/STORY.md 技能信息（M5 新增）): for a set that changes it and works now,
 * 「{套装名}」{件数} 件：{效果} at its highest working count; for the worn 史诗 that changes it (epics.json `skills`),
 * 「{装备名}」：{效果}. The numbers it changes (cooldown…) already show changed: they come from the fight's functions.
 */
const hangsOn = (id: string, c: number): string => (setSpec(id)!.bonus[String(c) as '2']?.undo ? 'turnBack' : setSpec(id)!.bonus[String(c) as '2']?.marks ? 'imprint' : setSpec(id)!.bonus[String(c) as '2']?.small ? 'arrowRain' : setSpec(id)!.bonus[String(c) as '2']?.kick ? 'beartrap' : ['prayEvery', 'veil', 'stay'].some((q) => q in (setSpec(id)!.bonus[String(c) as '2'] ?? {})) ? 'pray' : setSpec(id)!.bonus[String(c) as '2']?.cleft ? 'verdict' : setSpec(id)!.bonus[String(c) as '2']?.stamp ? 'avatar' : setSpec(id)!.bonus[String(c) as '2']?.fire ? 'dragonBreath' : setSpec(id)!.bonus[String(c) as '2']?.rushBack ? 'dragonRush' : setSpec(id)!.bonus[String(c) as '2']?.fall ? 'dragonMight' : changes(id)); // 红鳞 3, 5 件, 缰绳 2 件 the 龙技's (BACKLOG 340), 铁律 5 件 处刑's, 判词 3 件 化身's (BACKLOG 339), 晨祷 3, 5 件, 烛台 2 件 祈祷's (BACKLOG 338), 怀表 3 件 is 逆转's (BACKLOG 268), 断链 3 件 影印's (300), 灰林猎人 5 件 箭雨's, 诱饵 3 件 捕兽夹's (302)
export function gearSkillLines(k: string): string[] {
  const out: string[] = [];
  for (const [id, s] of Object.entries(W.D.sets)) {
    const on = [5, 3, 2].find((c) => c <= setOn(id) && hangsOn(id, c) === k && setSpec(id)!.bonus[String(c) as '2']); if (on) out.push(fill(TXT.gear.skillSet, { 套装名: s.name, 件数: on, 效果: setEffect(id, on) }));
  }
  const fx = epicNow(), e = fx ? epicSpec(fx) : null, wb = save.bag[save.worn.weapon];
  if (fx && e?.skills?.includes(k) && wb) out.push(fill(TXT.gear.skillEpic, { 装备名: W.D.equipment[wb.id].name, 效果: epicEffect(fx) }));
  return out;
}
