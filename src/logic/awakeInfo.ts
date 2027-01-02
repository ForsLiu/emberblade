// What each 觉醒技 does while its state is on (docs/STORY.md 觉醒技): its own lines, from the data the fight reads. The skill info
// (logic/skillInfo.ts) and the 觉醒 icon's info on the HUD (logic/statusInfo.ts, BACKLOG 236) show the same.
import { selfK } from './chronoGear';
import { fill, TXT } from './text';
import { crownFast } from './saintGear';
import { pastSooner } from './past';
import { dawnHeal } from './altar';
import type { SkillSpec } from './data';

/** Up to `d` decimals, no trailing zeros. */
const num = (v: number, d = 2): string => String(Number(v.toFixed(d)));

/** The lines of 觉醒技 `data` ([] for any other skill); `mine`: with what the hero wears. */
export function awakenLines(data: SkillSpec, mine = true): string[] {
  const T = TXT.tip, out: string[] = [], push = (l: string): void => { out.push(l); }, fld = data.awaken?.field;
  // 血星 (BACKLOG 114, docs/STORY.md 觉醒技): its own lines, from the data the fight reads (logic/bloodStar.ts, blood.ts)
  const st = data.awaken?.star, fall = data.unleash?.fall;
  if (st && fall) {
    push(T.starHp); push(fill(T.starRate, { 数字: num(0.01 / st.mpToHp, 1) })); push(T.starLight); push(T.starMore);
    push(fill(T.starLeech, { 倍数: num(st.leechMul), 百分比: num(st.linkShare * 100, 1) })); if (st.noLeech.length) push(T.starNoLeech); if (st.guardShare) push(T.starGuard); push(fill(T.starRing, { 百分比: num(fall.rings.share * 100, 1) }));
  }
  // 统领降临 (BACKLOG 115, docs/STORY.md 觉醒技): its own lines, from the data the fight reads (logic/commander.ts)
  const lord = data.awaken?.lord;
  if (lord) { push(T.lordSafe); push(T.lordCircle); push(T.lordSword); push(T.lordRequiem); push(T.lordPossess); push(fill(T.lordKnight, { 个数: lord.knights })); push(T.lordRiposte); }
  const suit = data.awaken?.suit; if (suit) { push(fill(T.suitMs, { 百分比: num(suit.ms * 100, 1) })); push(T.suitArms); push(fill(T.suitQuick, { 百分比: num(suit.cd * 100, 1) })); push(T.suitHeat); push(T.suitGuns); push(T.suitShoulder); push(fill(T.suitGuard, { 个数: suit.shoulder.guard })); push(T.suitCarpet); push(T.suitReady); } // 天降重装 (BACKLOG 217, 218)
  const mu = data.awaken?.muster; if (mu) for (const l of [T.musterSpring, T.musterLoose, fill(T.musterFast, { 百分比: num(mu.cd * 100, 1) }), T.musterArc, T.musterLit, T.musterSmall, T.musterGuard, T.musterColossus]) push(l); // 总动员 (BACKLOG 219)
  const db = data.awaken?.chamber; if (db) { for (const l of [T.chamberTwo, T.chamberGlue, fill(T.chamberQuick, { 百分比: num(db.quick * 100, 1) }), T.chamberRing]) push(l); push(fill(T.chamberGuard, { 个数: db.guard })); push(T.chamberRain); } // 双弹舱 (BACKLOG 220)
  const cy = data.awaken?.cycle; if (cy) for (const l of [T.cycleOrb, T.cycleThrow, fill(T.cycleCd, { 百分比: num(cy.cd * 100, 1) }), T.cycleLent, T.cycleGuard, fill(T.cycleStorm, { 个数: data.unleash?.storm?.per ?? 0 })]) push(l); // 元素轮转 (BACKLOG 262)
  const rs = data.awaken?.resonate; if (rs) for (const l of [T.netPays, T.netPair, T.netOne, fill(T.netAgain, { 百分比: num(rs.again * 100, 1) }), T.netLit, fill(T.netCd, { 百分比: num(rs.cd * 100, 1) }), T.netTight, T.netGuard, ...(data.unleash?.stag ? [fill(T.netStag, { 秒: num(data.unleash.stag.time, 1) }), fill(T.netStagNet, { 倍数: num(data.unleash.stag.net) }), T.netStagKeys] : []), fill(T.netOver, { 百分比: num(rs.keep * 100, 1) })]) push(l); // 共鸣核心 (BACKLOG 263), 星灵 (264)
  const cr = data.awaken?.corridor, sl = data.unleash?.still; if (cr && sl) for (const l of [fill(T.corThree, { 个数: cr.after.length }), fill(T.corAgain, { 秒: num(cr.after[0] * (mine ? pastSooner() : 1)), 百分比: num((mine ? selfK(cr.mult, true) : cr.mult) * 100, 1) }), T.corAlso, T.corLeft, T.corDoors, fill(T.corCd, { 百分比: num(cr.cd * 100, 1) }), T.corBurst, T.corGuard, fill(T.corStill, { 秒: num(sl.time, 1) }), fill(T.corBook, { 倍数: num(sl.cd) }), fill(T.corEnd, { 百分比: num((sl.more - 1) * 100, 1) }), T.corHeavy]) push(l); // 时空回廊, 终焉时刻 (BACKLOG 265)
  const tw = data.awaken?.twin; if (tw) for (const l of [fill(T.twinAlso, { 百分比: num(tw.k * 100, 1) }), T.twinBack, T.twinSwap, fill(T.twinCd, { 百分比: [num((tw.cd.slipBehind ?? 1) * 100, 1), num((tw.cd.shadowKill ?? 1) * 100, 1)] }), T.twinKill, T.twinLink, fill(T.twinMore, { 百分比: num(tw.more * 100, 1) }), T.twinGuard, fill(T.twinBurial, { 次数: data.unleash?.burial?.per ?? 0 }), T.twinSoft]) push(l); // 影缚 (BACKLOG 297)
  const ne = data.awaken?.nest, ti = data.unleash?.tide; if (ne && ti) for (const l of [T.nestAdds, T.nestSpread, T.nestOnce, fill(T.nestSnap, { 百分比: num((ne.cd.detonate ?? 1) * 100, 1) }), fill(T.nestWide, { 百分比: num((Math.max(...Object.values(ne.wide)) - 1) * 100, 1) }), T.nestRend, T.nestFog, T.nestPuff, T.nestGuard, T.nestTide, fill(T.nestNext, { 倍数: num(ti.more) })]) push(l); // 毒巢 (BACKLOG 298)
  const hu = data.awaken?.hunt, la = data.unleash?.last; if (hu && la) for (const l of [T.huntSkill, fill(T.huntArrows, { 次数: hu.arrows }), T.huntFirst, fill(T.huntTwo, { 百分比: num((hu.cd.beartrap ?? 1) * 100, 1) }), T.huntRain, T.huntSwap, T.huntFire, T.huntDraw, T.huntRoll, T.huntGuard, fill(T.huntLast, { 百分比: num(la.per * 100, 1) }), T.huntPins]) push(l); // 围猎 (BACKLOG 299)
  const al = data.awaken?.altar, dn = data.unleash?.dawn; if (al && dn) for (const l of [fill(T.altarBeat, { 次数: al.blows }), T.altarLit, T.altarStruck, T.altarPray, T.altarFree, fill(T.altarCd, { 百分比: num((al.cd.sanctum ?? 1) * 100, 1) }), T.altarGuard, fill(T.altarDawn, { 百分比: num(dn.per * 100, 1) }), fill(T.altarHeal, { 百分比: num(dawnHeal(dn) * 100, 1) })]) push(l); // 行走圣坛 (BACKLOG 335)
  const se = data.awaken?.sentence, dm = data.unleash?.doom; if (se && dm) { const pct: Record<number, number[]> = { 8: [se.cd.dread ?? 1, se.cd.verdict ?? 1], 9: [se.rest.k], 11: [dm.per], 12: [dm.own] }; T.sentence.forEach((l, i) => push(fill(l, { 个数: se.least, 秒: num(se.secs, 2), ...(pct[i] ? { 百分比: pct[i].map((v) => num(v * 100, 1)) } : {}) }))); } // 宣判 (BACKLOG 336)
  const ob = data.awaken?.oneBody, fw = data.unleash?.wall; if (ob && fw) { const pct: Record<number, number> = { 1: ob.per, 3: ob.cd, 10: fw.per / (fw.hit.mult ?? 1) }; T.oneBody.forEach((l, i) => push(fill(l, { 秒: num(ob.sooner), ...(pct[i] ? { 百分比: num(pct[i] * 100, 1) } : {}) }))); } // 人龙一体 (BACKLOG 337)
  // 剑域 (BACKLOG 116, docs/STORY.md 觉醒技): its own lines, from the data the fight reads (logic/swordField.ts)
  if (fld) {
    push(T.fieldEach); push(T.fieldWeapon); push(fill(T.fieldSwap, { 个数: fld.swapVolley })); push(T.fieldVolley);
    // BACKLOG 126 (docs/STORY.md M5 技能信息·觉醒技补的几行): the 完美格挡 volley and what each weapon's swords carry
    push(fill(T.fieldGuard, { 个数: fld.guardVolley }));
    const sw = fld.swords; if (sw.great.heavy) push(T.fieldGreat); if (sw.tachi.critStatus) push(T.fieldTachi);
    if (sw.light.pct) push(fill(T.fieldLight, { 百分比: num(sw.light.pct * 100, 1) }));
    // 白冠 2 件 (BACKLOG 137, docs/STORY.md M5 技能信息): 换剑 has no cooldown, its swords come at most every `swapGap` s
    if (mine && crownFast() && fld.swapGap) push(fill(T.fieldSwapGap, { 秒: num(fld.swapGap, 1) }));
  }
  return out;
}
