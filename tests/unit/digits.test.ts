// BACKLOG 74 (SPEC M3.5 验收 “伤害数字不超过 5 位”): the biggest number the game can show stays under 100000. A Lv50 hero in a
// made-up Lv50 史诗 +12 set built from the slot formula, every "deal more" in the data switched on at once, a crit, on a
// target with no defense, with the biggest multiplier in the data (裂骨斩's lowHp at almost no HP included); and the
// hardest boss hit on a hero with no defense. BACKLOG 100 (SPEC M3.6 验收 “三速、范围、伤害的上限”): the M3.6 skills too —
// 断头台's ×2 on a low target, 拔刀术 at a full charge with the heaviest weapon — and 暴走's "deal more" and 夺血's strength.
// BACKLOG 105: also with the real Lv40 and Lv30 稀有 +12 sets (chapter two's gear and its fixed affixes).
// BACKLOG 114 (SPEC M4 技能总表): 血星's 血光 at the dearest payment in the state (断头台's × 2 on a low target included) and
// 血星坠's burst.
// BACKLOG 134 (SPEC M5): the 史诗 and sets' own hits (破绽's 重创, 雷鸣's bolt and the rest of epics.json and sets.json).
// BACKLOG 135 (SPEC M5 验收): 暴走 stacked by 血誓部 3 件 (the layers one layer's time holds at this gear's cooldown cut).
// BACKLOG 136, 158 (Q149): a sword skill with 剑冢 3 件's most stacks (`max`), on its own as 灵阵师, who alone can wear it: her
// "deal more" within reach (a circle, poison's 易伤), not 血刃's 血怒 and 暴走 nor 剑圣's 连斩心得 (守墓人 2 件's blast is in sets.json's multipliers).
// BACKLOG 169 (SPEC M6 验收): the ten real sets and ten 史诗 too, on a Lv50 hero.
// BACKLOG 154 (SPEC M5.5 残光总表): the 残光's hits (回锋, 连珠 and the rest of well.json's), 蓄锋's lights (× its `mult` of
// the fullest cut; three are three numbers), 剑鸣's light (光剑's 剑气斩 × `mult`) and 暴走 with 放血 pressed from full HP.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { heroStats } from '../../src/logic/heroStats';
import { directDmg, mainK, monTerms, faithPower, faithTime } from '../../src/logic/damage';
import { dawnMult } from '../../src/logic/altar';
import { doomMult } from '../../src/logic/sentence'; import { leaveMult, wallMult } from '../../src/logic/oneBody';
import { frenzyOf } from '../../src/logic/frenzy';
import { buffOf } from '../../src/logic/drain';
import { lightMult } from '../../src/logic/bloodStar';

const CAP = 100000;
const LV = 50, ENH = 12, EPIC = 4;

/** Every `mult` in a JSON tree, with the `lowHp` of the object holding it (1 + lowHp at almost no HP). */
function mults(o: unknown, low = 0, out: number[] = []): number[] {
  if (Array.isArray(o)) { for (const v of o) mults(v, low, out); return out; }
  if (!o || typeof o !== 'object') return out;
  const r = o as Record<string, unknown>, l = typeof r.lowHp === 'number' ? r.lowHp : low;
  if (typeof r.mult === 'number') out.push(r.mult * (1 + l));
  for (const v of Object.values(r)) mults(v, l, out);
  return out;
}

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });

describe('damage numbers have at most 5 digits (SPEC M3.5 验收)', () => {
  it('Lv50, a Lv50 史诗 +12 set, every "deal more", a crit, no defense: the biggest hit in the data is under 100000', () => {
    const D = W.D, first = D.equipment.length;
    // one made-up Lv50 史诗 per slot (the ring takes its 冷却缩减, which does not touch the number)
    for (const slot of SLOTS) D.equipment.push({ name: `Lv50 ${slot}`, slot, lv: LV, tier: EPIC, ...(slot === 'ring' ? { ring: 'cdr' } : {}), desc: '' } as (typeof D.equipment)[number]);
    const gear = SLOTS.map((slot, i) => ({ id: first + i, lv: slot === 'weapon' ? ENH : 0 }));
    // BACKLOG 105: the real top sets too — chapter two's Lv40 稀有 +12 (冷却缩减) and Lv30 稀有 +12 (暴击伤害 +3% each)
    const real = (lv: number): { id: number; lv: number }[] => SLOTS.map((slot) => ({ id: D.equipment.findIndex((e) => e.lv === lv && e.tier === 2 && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 }));
    // BACKLOG 169: every real 史诗 +12 with every 防具 and 首饰 set (they count as Lv50 on a Lv50 hero), the Lv50 稀有 in the slots left
    const id = (f: (e: (typeof D.equipment)[number]) => boolean): number => D.equipment.findIndex(f), rare50 = real(50);
    const his = Object.entries(D.sets).filter(([, s]) => s.branch !== 'cannon' && s.branch !== 'clock' && s.branch !== 'pistol' && s.branch !== 'element' && s.branch !== 'summon' && s.branch !== 'chrono' && s.branch !== 'raven' && s.branch !== 'venom' && s.branch !== 'hunter' && s.branch !== 'paladin' && s.branch !== 'judge' && s.branch !== 'dragon'); // (the others' own: below, BACKLOG 221–223, 266–268, 300–302, 338–340)
    const grown = Object.keys(D.epics).filter((fx) => D.equipment.some((e) => e.fx === fx && e.cls === 'swordsman')).flatMap((fx) => his.filter(([, s]) => s.kind === 'armor').flatMap(([a]) => his.filter(([, s]) => s.kind === 'acc').map(([c]) => SLOTS.map((slot, i) => {
      const own = slot === 'weapon' ? id((e) => e.fx === fx) : id((e) => e.slot === slot && (e.set === a || e.set === c)); return own >= 0 ? { id: own, lv: slot === 'weapon' ? ENH : 0 } : rare50[i]; }))));
    expect(grown).toHaveLength(10 * 7 * 3); expect(new Set(grown.flat().map((g) => D.equipment[g.id].set).filter(Boolean)).size).toBe(10);
    const sets = [gear, real(40), real(30), real(45), real(50), ...grown]; // BACKLOG 151: the well's Lv45 and Lv50 稀有 +12 too
    for (const g of sets.slice(1)) expect(g.every((x) => x.id >= 0 && x.id < first)).toBe(true);
    const B = D.branches as unknown as Record<string, { core: Record<string, unknown> }>;
    // M3.6 (BACKLOG 100): 断头台's `exec` multiplies its own multiplier on a target under half HP; 拔刀术's full charge
    // (`charge.mult` is a pair) times the weapon in hand's `draw.mult`; the weapons' own attack and 剑气斩 multipliers
    const weapons = B.saint.core.weapons as Record<string, { draw?: { mult?: number } }>;
    const exec = Object.values(D.skills).filter((s) => s.exec).map((s) => Math.max(...mults({ ...s, exec: undefined })) * s.exec!.mult);
    const drawFull = Object.values(D.skills).filter((s) => s.charge).map((s) => Math.max(...s.charge!.mult) * Math.max(1, ...Object.values(weapons).map((w) => w.draw?.mult ?? 1)));
    expect(exec.length).toBeGreaterThan(0); expect(drawFull.length).toBeGreaterThan(0);
    // 血星 (BACKLOG 114): a 血光 for every skill paid in HP in the state (a mana cost turned into HP), × its own `exec`; the burst
    const star = D.skills.bloodStar!.awaken!.star!, fall = D.skills.bloodStar!.unleash!.fall!;
    const lights = Object.values(D.skills).filter((s) => !s.awaken).map((s) => lightMult(star, s.mp > 0 ? s.mp * star.mpToHp : s.hp ?? 0) * (s.exec?.mult ?? 1));
    expect(Math.max(...lights)).toBeGreaterThanOrEqual(lightMult(star, 0.1)); // at least the 10 % one (3 ×)
    expect(mults(D.skills)).toContain(fall.blast.mult);
    // 统领降临 (BACKLOG 115): 全军冲锋 a row, the 魂爆, his strike back (the 亡灵版本 are × 0.6 of a skill: smaller than its own)
    const lord = D.skills.commander!; for (const v of [lord.unleash!.charge!.mult, lord.awaken!.lord!.burst.mult, lord.awaken!.lord!.riposte.mult]) expect(mults(D.skills)).toContain(v);
    expect(lord.awaken!.lord!.echo.mult).toBeLessThan(1);
    // 剑域 (BACKLOG 116): each weapon's flying sword (万剑齐发's swords are the same ones, one hit each; a bundle is one number of many hits)
    const field = D.skills.swordField!.awaken!.field!; for (const w of Object.values(field.swords)) expect(mults(D.skills)).toContain(w.mult);
    // M5 (BACKLOG 134, SPEC M5 史诗总表 伤害 5 位数): every 史诗's and set's own hits — 破绽's 重创 (× 10), 雷鸣's bolt, the sets' rings and pillars
    const gearTop = Math.max(...mults(D.epics), ...mults(D.sets));
    expect(mults(D.epics)).toContain((D.epics.flaw as { mult: number }).mult); expect(mults(D.epics)).toContain((D.epics.thunder as { mult: number }).mult);
    // 剑冢 3 件 (BACKLOG 136): a sword skill with the most stacks (`max`) × (1 + next × max)
    const tb = D.sets.swordTomb.bonus['3']!; expect(tb.max).toBeGreaterThanOrEqual(1);
    const tomb = Math.max(...Object.values(D.skills).filter((k) => k.cat === 'sword').map((k) => Math.max(0, ...mults(k)))) * (1 + tb.next! * tb.max!);
    // 残光 (BACKLOG 154): every boon's own multiplier; 蓄锋's light × the fullest 拔刀术 cut; 剑鸣 × each weapon's 剑气斩
    const WB = D.well.boons as unknown as Record<string, Record<string, number>>;
    expect(mults(D.well.boons)).toContain(WB.riposte.mult); expect(mults(D.well.boons)).toContain(WB.beads.mult);
    const edge = Math.max(...drawFull) * WB.edgeHold.mult, call = Math.max(...Object.values(weapons).map((w) => ((w as { slash?: { mult?: number } }).slash?.mult ?? D.skills.slash.wave!.mult ?? 0))) * WB.swordCall.mult;
    const top = Math.max(...mults(Object.fromEntries(Object.entries(D.skills).filter(([, s]) => s.cls !== 'assassin' && s.cls !== 'knight'))) /* the 刺客's with what a 刺客 wears: below (终猎, BACKLOG 299); the 骑士's (黎明降临, 335) */, ...mults(D.moves), ...mults(weapons), ...exec, ...drawFull, ...lights, fall.blast.mult, gearTop, ...mults(D.well.boons).filter((m) => m > 1), edge, call);
    expect(top).toBeGreaterThanOrEqual(4.2); // 裂空波; 裂骨斩 at almost no HP is its mult × 2
    const rage = Math.max(...(B.blood.core.rage as { dmg: number }[]).map((r) => r.dmg)) - 1;
    // standing in a 灵阵师 circle (every circle's inBuff, the biggest)
    const circle = Math.max(0, ...[...JSON.stringify(B.rune).matchAll(/"inBuff":\s*([\d.]+)/g)].map((m) => Number(m[1])));
    expect(circle).toBeGreaterThan(0);
    // 连斩心得 has no cap (BACKLOG 81): one stack for each skill the 剑圣 has (the four base skills and the branch's own)
    const chain = (B.saint.core.chain as { step: number }).step * Object.values(D.skills).filter((s) => (s.school === 'common' || s.school === 'saint') && s.cls !== 'gunner' && s.cls !== 'mage' && s.cls !== 'assassin' && s.cls !== 'knight').length;
    let worst = 0, worstBleed = 0, worstTomb = 0, offBranch = 0;
    for (const g of sets) for (const branch of ['blood', 'rune', 'saint', null] as const) {
      const off = g.some((x) => { const b = D.equipment[x.id].branch; return b && b !== branch; }); // worn on since a test-stage 转职 (hero.json `test`): counted apart, below
      const s = heroStats({ lv: LV, cls: 'swordsman', branch, gear: g });
      const vuln = (D.status.poison.vuln ?? 0) * faithPower(s.fai); // break cuts defense (BACKLOG 86): the hit below is on 0 defense anyway
      // 暴走 (BACKLOG 90): its "deal more" adds to 血怒's (SPEC M3.6 7.), stronger with 信仰; 夺血's strength (BACKLOG 88)
      // 血誓部 3 件 (BACKLOG 135): as many layers as 2 件's cooldown, after this gear's cooldown cut, fits in one layer's time
      const fz = frenzyOf(D.skills.frenzy, s.fai)!, oath = D.sets.bloodOath.bonus, st = oath['3']!.stack!;
      const layers = 1 + Math.floor((fz.time * st.life) / (oath['2']!.cd! * (1 - s.cdr)));
      expect(layers).toBeGreaterThanOrEqual(2);
      const bleed = (1 - WB.bleedOut.to) * WB.bleedOut.per; // 放血 (BACKLOG 154) from full HP
      expect(bleed).toBeGreaterThan(0);
      const frenzy = fz.dmg * (1 + st.per * (layers - 1)), frenzyBleed = (fz.dmg + bleed) * (1 + st.per * (layers - 1)), str = 1 + buffOf(D.skills.drain, s.fai).str;
      expect(frenzy).toBeGreaterThanOrEqual(D.skills.frenzy.buff!.dmg!); expect(D.skills.frenzy.buff!.dmg).toBeGreaterThan(0);
      const up = rage + circle + chain + vuln + frenzy;
      for (const [atk, main] of [[s.patk, s.str * str], [s.matk, s.int]]) {
        const n = directDmg({ mult: top, atk, main: mainK(main), crit: s.critDmg, up, def: 0, lv: LV });
        const nBleed = directDmg({ mult: top, atk, main: mainK(main), crit: s.critDmg, up: up - frenzy + frenzyBleed, def: 0, lv: LV });
        const nTomb = branch === 'rune' ? directDmg({ mult: tomb, atk, main: mainK(main), crit: s.critDmg, up: circle + vuln, def: 0, lv: LV }) : 0;
        if (off) { offBranch = Math.max(offBranch, n, nBleed, nTomb); continue; }
        worst = Math.max(worst, n); worstBleed = Math.max(worstBleed, nBleed); worstTomb = Math.max(worstTomb, nTomb);
      }
    }
    // Q165 (BACKLOG 170: 剑冢 3 件 +200% → +190%): with another branch's 防具 kept on through a test-stage 转职 too
    console.log(`biggest with another branch's pieces on: ${offBranch}`); expect(offBranch).toBeGreaterThan(10000); expect(offBranch).toBeLessThan(CAP);
    expect(worst).toBeGreaterThan(10000); // the check is not trivially passing: it is a 5-digit number
    console.log(`biggest hero hit: ${worst}`);
    expect(worst, `biggest hero hit ${worst}`).toBeLessThan(CAP);
    console.log(`biggest 灵阵师 hit with 剑冢 3 件: ${worstTomb}`);
    expect(worstTomb).toBeGreaterThan(10000);
    expect(worstTomb, `biggest 灵阵师 hit with 剑冢 3 件 ${worstTomb}`).toBeLessThan(CAP);
    console.log(`biggest hero hit with 放血 (no 剑冢): ${worstBleed}`);
    expect(worstBleed).toBeGreaterThan(10000);
    expect(worstBleed, `biggest hero hit with 放血 ${worstBleed}`).toBeLessThan(CAP);
  });

  it('a 枪手 too (BACKLOG 211, 212, 221–223): Lv50, each 史诗 gun +12 with each 防具套 grown to 50, 重炮手 in 炮匠 and 发条师 in 钥匙串, 双枪客 in 赌徒 too, the most of everything a branch of theirs has', () => {
    const D = W.D, C = D.branches as unknown as Record<string, { core: { heat?: { max: number; per: number }; legion?: number; twin?: { up: number } } }>;
    const at = (f: (e: (typeof D.equipment)[number]) => boolean): number => D.equipment.findIndex(f), guns = D.equipment.flatMap((e, i) => (e.cls === 'gunner' && e.tier === EPIC ? [i] : []));
    const kits = guns.flatMap((w) => Object.entries(D.sets).filter(([, s]) => s.byCls?.gunner || (s.branch === 'cannon' || s.branch === 'clock' || s.branch === 'pistol') && s.kind === 'armor').map(([k, S]) => SLOTS.map((slot) => ({ id: slot === 'weapon' ? w : [at((e) => (e.set === k || !!S.branch && e.set === ({ cannon: 'gunsmith', clock: 'keyring', pistol: 'gambler' } as Record<string, string>)[S.branch]) && e.slot === slot), at((e) => e.lv === LV && e.tier === 2 && e.slot === slot)].find((i) => i >= 0)!, lv: slot === 'weapon' ? ENH : 0 }))));
    expect(kits).toHaveLength(10 * 7); expect(kits.flat().every((g) => g.id >= 0)).toBe(true);
    // a 手雷 set off by a bullet, 换弹's first bullet: on top of the biggest multiplier of all, whichever it is
    const own = Object.values(D.skills).filter((s) => s.cls === 'gunner'), top = Math.max(...mults(own), ...mults(D.moves.gunner), ...mults(D.epics), ...Object.values(D.sets).flatMap((s) => mults(s.byCls ?? {})), ...mults(D.well.boons)) * D.skills.grenade.lob!.shot * D.skills.ammo.panel!.first!;
    // 闷雷 with all the heat in it (BACKLOG 221): the fullest 星光炮, on the heat built up again meanwhile
    const P = D.epics.pentThunder as { mult: number }, beam = Math.max(...D.skills.starCannon.charge!.mult) * (1 + P.mult); expect(beam).toBeGreaterThan(20);
    let worst = 0;
    for (const g of kits) for (const [branch, up] of [['cannon', C.cannon.core.heat!.max * C.cannon.core.heat!.per], ['clock', C.clock.core.legion! * 10], ['pistol', C.pistol.core.twin!.up], [null, 0]] as const) {
      const s = heroStats({ lv: LV, cls: 'gunner', branch, gear: g }); if (g.some((x) => (D.equipment[x.id].branch ?? branch) !== branch)) continue; worst = Math.max(worst, directDmg({ mult: branch === 'cannon' ? Math.max(top, beam) : top, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: up + (D.status.poison.vuln ?? 0) * faithPower(s.fai), def: 0, lv: LV }));
    }
    console.log(`biggest 枪手 hit: ${worst}`); expect(worst).toBeGreaterThan(10000); expect(worst, `biggest 枪手 hit ${worst}`).toBeLessThan(CAP);
  });

  it('a 魔法师 too (BACKLOG 256, 257; 元素师\'s own: 266, 召唤师\'s: 267, 奇术师\'s: 268): Lv50, each 史诗 法杖 and the best plain one +12 with each 通用防具套 grown to 50, the hardest blow of all, everything that makes an enemy take more', () => {
    const D = W.D, at = (f: (e: (typeof D.equipment)[number]) => boolean): number => D.equipment.findIndex(f), wands = D.equipment.flatMap((e, i) => (e.cls === 'mage' && !e.branch && (e.tier === EPIC || (e.lv === LV && e.tier === 2)) ? [i] : [])), H = D.sets.nightwatch.byCls!.mage.bonus['5']!.hoard!; expect(wands).toHaveLength(5);
    const top = Math.max(D.skills.starcall.star!.mult! * H.mult[1], ...mults(Object.values(D.skills).filter((s) => s.cls === 'mage')), ...mults(D.moves.mage), ...mults(D.epics), ...Object.values(D.sets).flatMap((s) => mults(s.byCls?.mage ?? {})), ...mults(D.well.boons)); expect(top).toBeGreaterThanOrEqual(5.5);
    let worst = 0; for (const wand of wands) for (const k of ['nightwatch', 'ash', 'brass', 'dawn']) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? wand : [at((e) => e.set === k && e.slot === slot), at((e) => e.lv === LV && e.tier === 2 && e.slot === slot)].find((i) => i >= 0)!, lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'mage', branch: null, gear: g }); worst = Math.max(worst, directDmg({ mult: top, atk: s.matk, main: mainK(s.int), crit: s.critDmg, up: (D.status.poison.vuln ?? 0) * faithPower(s.fai) + (D.status.shock.pct ?? 0) * faithPower(s.fai), def: 0, lv: LV }));
    }
    // 元素师 in 天气房, 三色 and either staff (BACKLOG 266): the hardest reaction, the last of a row of twenty
    const R = D.branches.element.core!.react!, row = 1 + D.sets.threeColors.bonus['3']!.chain! * 19, his = Math.max(top, Math.max(R.shatter.own.mult! * R.shatter.frozen, R.overload.mult!) * row);
    for (const [wand] of D.equipment.flatMap((e, i) => (e.cls === 'mage' && e.branch === 'element' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? wand : at((e) => (e.set === 'weatherRoom' || e.set === 'threeColors') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'mage', branch: 'element', gear: g }); worst = Math.max(worst, directDmg({ mult: his, atk: s.matk, main: mainK(s.int), crit: s.critDmg, up: (D.status.poison.vuln ?? 0) * faithPower(s.fai) + (D.status.shock.pct ?? 0) * faithPower(s.fai), def: 0, lv: LV }));
    }
    // 召唤师 in 立约人, 音叉 and either staff (BACKLOG 267): 共鸣爆发 over twenty lines' worth, or a big 石魔像 it calls on once more, with twenty of a kind out
    const G = D.sets.covenant.bonus['5']!.one!, ch = D.skills.chord.chord!, each = D.sets.tuningFork.bonus['3'] && D.sets.tuningFork.bonus['2']!.bond!, big = Math.max(top, ...mults(D.epics.chorusOrb), ch.mult! + ch.more * 3, Math.max(...Object.values(D.skills).flatMap((s) => (s.spirit ? [s.spirit.hit.mult!] : []))) * G.mult * ch.again); expect(big).toBeGreaterThan(7);
    for (const [wand] of D.equipment.flatMap((e, i) => (e.cls === 'mage' && e.branch === 'summon' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? wand : at((e) => (e.set === 'covenant' || e.set === 'tuningFork') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'mage', branch: 'summon', gear: g }); worst = Math.max(worst, directDmg({ mult: big, atk: s.matk, main: mainK(s.int), crit: s.critDmg, up: each! * 19 + (D.status.poison.vuln ?? 0) * faithPower(s.fai) + (D.status.shock.pct ?? 0) * faithPower(s.fai), def: 0, lv: LV }));
    }
    // 奇术师 in 钟楼, 怀表 and either staff (BACKLOG 268): his own hardest, or a 旧我 of 回音's over the hardest that leaves one (what 时停 settles comes in blows of `cap` at most)
    const L = D.sets.belfry.bonus['3']!.self!, E = D.epics.seashell.mult as number, left = Object.values(D.skills).filter((s) => s.cls === 'mage' && s.past), self = Math.max(top, Math.max(D.skills.starcall.star!.mult! * H.mult[1], ...mults(left)) * L.mult * E); expect(self).toBeGreaterThan(7); expect(D.skills.halt.halt!.cap).toBeLessThan(CAP);
    for (const [wand] of D.equipment.flatMap((e, i) => (e.cls === 'mage' && e.branch === 'chrono' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? wand : at((e) => (e.set === 'belfry' || e.set === 'pocketWatch') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'mage', branch: 'chrono', gear: g }); worst = Math.max(worst, directDmg({ mult: self, atk: s.matk, main: mainK(s.int), crit: s.critDmg, up: (D.status.poison.vuln ?? 0) * faithPower(s.fai) + (D.status.shock.pct ?? 0) * faithPower(s.fai), def: 0, lv: LV }));
    }
    console.log(`biggest 魔法师 hit: ${worst}`); expect(worst).toBeGreaterThan(5000); expect(worst).toBeLessThan(CAP);
  });

  it('a 骑士 too (BACKLOG 328; the branches\' own gear and the 觉醒: 349): Lv50, each 史诗 剑盾 and the best plain one +12 with each 通用防具套 grown to 50; the hardest blow, with a boss\'s hardest, 完美, on the shield as well, against five 罪状 (ten of them on it come to six digits: SPEC has that with 349)', () => {
    const D = W.D, at = (f: (e: (typeof D.equipment)[number]) => boolean): number => D.equipment.findIndex(f), arms = D.equipment.flatMap((e, i) => (e.cls === 'knight' && !e.branch && (e.tier === EPIC || (e.lv === LV && e.tier === 2)) ? [i] : [])); expect(arms).toHaveLength(5);
    const K = D.moves.knight, own = Object.values(D.skills).filter((s) => s.cls === 'knight'), top = Math.max(...mults(own), ...mults(K), ...mults(D.epics), ...Object.values(D.sets).flatMap((s) => mults(s.byCls?.knight ?? {})), ...mults(D.well.boons)); expect(top).toBeGreaterThanOrEqual(4.5);
    const G = D.skills.guard.byCls!.knight.guard.gift!, foes = Math.max(...Object.values(D.bosses).flatMap((b) => mults(b.attacks))), gift = foes * G.k, C = D.branches.judge.core!.sins!; expect(gift).toBeGreaterThan(1); let worst = 0, back = 0, ten = 0, dawn = 0, doom = 0, wall = 0; const L = D.skills.altar, R = L.unleash!.dawn!, H = D.branches.paladin.core!.holy!;
    for (const arm of arms) for (const k of ['nightwatch', 'ash', 'brass', 'dawn']) for (const branch of ['paladin', 'judge', 'dragon', null] as const) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? arm : [at((e) => e.set === k && e.slot === slot), at((e) => e.lv === LV && e.tier === 2 && e.slot === slot)].find((i) => i >= 0)!, lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'knight', branch, gear: g }), up = branch === 'judge' ? C.up * 5 + C.more * 5 + C.night.up : 0.3, hit = (mult: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up, def: 0, lv: LV }); worst = Math.max(worst, hit(top)); back = Math.max(back, hit(top + gift)); ten = Math.max(ten, hit(top + gift * 10));
      if (branch === 'judge') doom = Math.max(doom, directDmg({ mult: doomMult(D.skills.sentence.unleash!.doom!, 250, 5) /* 末日审判 (BACKLOG 336) on fifty with five each */, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: C.up * 5 + C.night.up, def: 0, lv: LV }));
      if (branch === 'dragon') { const B = D.skills.oneBody; wall = Math.max(wall, directDmg({ mult: Math.max(wallMult(B.unleash!.wall!, 30) /* 真龙降临 (BACKLOG 337) after thirty 换形 */, leaveMult(B.awaken!.oneBody!.leave.drill, 12)), atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: 0.3, def: 0, lv: LV })); }
      if (branch === 'paladin') dawn = Math.max(dawn, directDmg({ mult: dawnMult(R, Math.floor(faithTime(L.awaken!.time, s.fai) / L.awaken!.altar!.gap)) /* 黎明降临 (BACKLOG 335) after a beat every 0.25 s from the first to the last */, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: H.up * H.n, def: 0, lv: LV }));
    }
    // 圣骑士 in 晨祷, 烛台 and either 剑盾 (BACKLOG 338): all five beats of a 复苏 over a full bar with every stage on; 黎明降临 and his hardest in them
    let spill = 0; for (const [arm] of D.equipment.flatMap((e, i) => (e.cls === 'knight' && e.branch === 'paladin' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? arm : at((e) => (e.set === 'matins' || e.set === 'candlestick') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true); const s = heroStats({ lv: LV, cls: 'knight', branch: 'paladin', gear: g }), B = D.skills.revive.beat!, hit = (mult: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: H.up * H.n, def: 0, lv: LV });
      spill = Math.max(spill, hit(B.n * (B.heal + B.holy * H.n) * faithPower(s.fai) * 100 * D.sets.candlestick.bonus['3']!.spill!.per)); worst = Math.max(worst, hit(top)); back = Math.max(back, hit(top + gift)); dawn = Math.max(dawn, hit(dawnMult(R, Math.floor(faithTime(L.awaken!.time, s.fai) / L.awaken!.altar!.gap))));
    }
    expect(spill).toBeGreaterThan(1000); expect(spill).toBeLessThan(CAP); console.log(`biggest 烛台: ${spill}`);
    let sealed = 0; // 惩戒骑士 in 铁律, 判词 and either 剑盾 (BACKLOG 339): all five against them, each worth more, as the 夜罚者; 处刑 by five of them, 末日审判 on fifty
    for (const [arm] of D.equipment.flatMap((e, i) => (e.cls === 'knight' && e.branch === 'judge' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? arm : at((e) => (e.set === 'ironLaw' || e.set === 'waxSeal') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true); const s = heroStats({ lv: LV, cls: 'knight', branch: 'judge', gear: g }), up = D.sets.ironLaw.bonus['3']!.sinUp! * 5 + C.night.up, V = D.skills.verdict.hits![0], hit = (mult: number, more = C.more * 5): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: up + more, def: 0, lv: LV });
      worst = Math.max(worst, hit(top), hit(V.mult! + V.sin! * 5)); back = Math.max(back, hit(top + gift)); sealed = Math.max(sealed, hit(doomMult(D.skills.sentence.unleash!.doom!, 250, 5), 0));
    }
    let red = 0; // 龙骑士 in 红鳞, 缰绳 and either 剑盾 (BACKLOG 340): 龙突 there and back, each way twice as hard (a drill's blows are one number), 真龙降临 after fifty-five 换形
    for (const [arm] of D.equipment.flatMap((e, i) => (e.cls === 'knight' && e.branch === 'dragon' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? arm : at((e) => (e.set === 'redScales' || e.set === 'reins') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true); const s = heroStats({ lv: LV, cls: 'knight', branch: 'dragon', gear: g }), F = D.skills.dragonRush.forms!, k = D.sets.redScales.bonus['5']!.rushBack!.mult, hit = (mult: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: 0.3, def: 0, lv: LV });
      worst = Math.max(worst, hit(top), hit(k * (F.drill!.multi!.mult! * 7 + F.drill!.hits![0].mult!)), hit(k * F.mount!.multi!.mult!)); back = Math.max(back, hit(top + gift)); red = Math.max(red, directDmg({ mult: wallMult(D.skills.oneBody.unleash!.wall!, 55), atk: s.patk, main: mainK(s.str), crit: s.critDmg, up: 0 /* (nothing of his own makes it more: SPEC M11 三个觉醒, 真龙降临) */, def: 0, lv: LV }));
    }
    console.log(`biggest 真龙降临 in his own: ${red}`); expect(red).toBeGreaterThan(wall); expect(red).toBeLessThan(CAP * 0.9);
    console.log(`biggest 末日审判 in his own: ${sealed}`); expect(sealed).toBeGreaterThan(doom); expect(sealed).toBeLessThan(CAP * 0.9);
    console.log(`biggest 骑士 hit: ${worst}, with 还礼: ${back}, with ten: ${ten}, 黎明降临: ${dawn}, 末日审判: ${doom}, 真龙降临: ${wall}`); expect(wall).toBeGreaterThan(5000); expect(wall).toBeLessThan(CAP); expect(doom).toBeGreaterThan(5000); expect(doom).toBeLessThan(CAP * 0.8); expect(dawn).toBeGreaterThan(5000); expect(dawn).toBeLessThan(CAP); expect(worst).toBeGreaterThan(5000); expect(back).toBeLessThan(CAP);
  });

  it('a 刺客 too (BACKLOG 292; 影舞者\'s own: 300, 毒牙\'s 301, 猎人\'s 302): Lv50, each 史诗 匕首 and the best plain one +12 with each 通用防具套 grown to 50; the hardest blow, all that can stick in one enemy drawn out at once, fifty layers of poison settled at once', () => {
    const D = W.D, at = (f: (e: (typeof D.equipment)[number]) => boolean): number => D.equipment.findIndex(f), knives = D.equipment.flatMap((e, i) => (e.cls === 'assassin' && !e.branch && (e.tier === EPIC || (e.lv === LV && e.tier === 2)) ? [i] : [])), A = D.moves.assassin; expect(knives).toHaveLength(5);
    const own = Object.values(D.skills).filter((s) => s.cls === 'assassin'), top = Math.max(...mults(own), ...mults(A), ...mults(D.epics), ...Object.values(D.sets).flatMap((s) => mults(s.byCls?.assassin ?? {})), ...mults(D.well.boons)); expect(top).toBeGreaterThanOrEqual(4.5);
    // 拔刀, one number (logic/numMerge.ts): the quiver, what 箭雨 and 甩刀 leave. 引爆: each layer all its time to go
    const stuck = Math.max(A.belt.n, A.quiver.n) + D.skills.arrowRain.rainOf!.n + D.skills.knifeFan.hits![0].stick!, pull = stuck * A.pull.mult, C = D.branches.venom.core!.venom!, more = D.skills.detonate.snap!.more; expect(stuck).toBeGreaterThanOrEqual(22);
    let worst = 0, all = 0, snap = 0, last = 0; const L = D.skills.hunt.unleash!.last!; for (const knife of knives) for (const k of ['nightwatch', 'ash', 'brass', 'dawn']) for (const branch of ['raven', 'venom', 'hunter', null] as const) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? knife : [at((e) => e.set === k && e.slot === slot), at((e) => e.lv === LV && e.tier === 2 && e.slot === slot)].find((i) => i >= 0)!, lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'assassin', branch, gear: g }), up = branch === 'raven' ? D.branches.raven.core!.back!.up : branch === 'hunter' ? 0.3 : (D.status.poison.vuln ?? 0) * faithPower(s.fai), hit = (mult: number, crit: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit, up, def: 0, lv: LV }), crit = s.critDmg + (branch === 'raven' ? s.crit : 0);
      worst = Math.max(worst, hit(top, crit)); if (branch === 'hunter') last = Math.max(last, hit(L.hit.mult! + 56 * L.per /* 终猎 with all the traps he can lay in one state: 51 in an empty room (review 299) */, crit)); all = Math.max(all, hit(pull, crit)); if (branch === 'venom') snap = Math.max(snap, hit(50 * C.coat.mult * (C.coat.time / C.coat.tick) * faithPower(s.fai) * C.five.full * (1 + C.five.up * 5) * more, 1));
    }
    // 影舞者 in 鸦羽, 断链 and either pair (BACKLOG 300): his hardest and all that can be drawn out, from behind (what goes down the chain is a share of one such)
    for (const [knife] of D.equipment.flatMap((e, i) => (e.cls === 'assassin' && e.branch === 'raven' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? knife : at((e) => (e.set === 'ravenCoat' || e.set === 'brokenChain') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'assassin', branch: 'raven', gear: g }), hit = (mult: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit: s.critDmg + s.crit, up: D.sets.ravenCoat.bonus['3']!.stab!, def: 0, lv: LV }); worst = Math.max(worst, hit(top)); all = Math.max(all, hit(pull));
    }
    // 毒牙 in 蛇医, 五味 and either pair (BACKLOG 301): the same fifty layers on somebody in a bog, and more of them dealt; what he really gets to, 瘟疫之潮's one with it: tests/sim/venom301.test.ts
    let own301 = 0; const VS = D.sets.snakeDoctor.bonus, FS = D.sets.fiveFlavors.bonus, N = D.skills.detonate.snap!;
    for (const [knife] of D.equipment.flatMap((e, i) => (e.cls === 'assassin' && e.branch === 'venom' ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? knife : at((e) => (e.set === 'snakeDoctor' || e.set === 'fiveFlavors') && e.slot === slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'assassin', branch: 'venom', gear: g }), up = (D.status.poison.vuln ?? 0) * faithPower(s.fai), hit = (mult: number, crit: number, u: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit, up: u, def: 0, lv: LV }), ticks = Math.floor(faithTime(C.coat.time, s.fai) / C.coat.tick);
      const rest = hit(50 * C.coat.mult * ticks * (1 + s.dotUp + D.growth.faith.power * s.fai) * C.five.full * (1 + C.five.up * 5) * FS['2']!.settle!, 1, up), blow = hit(N.mult * 5 + VS['5']!.bog!.hit.mult, s.critDmg, up + C.five.up * 5); own301 = Math.max(own301, rest + blow);
    }
    console.log(`毒牙 in his own: 引爆 ${own301}`); expect(own301).toBeGreaterThan(5000); expect(own301).toBeLessThan(CAP);
    // 猎人 in 灰林猎人, 诱饵 and either bow (BACKLOG 302): a trap on the 猎物, all that can stick in it, one arrow of a 蓄力射击, 终猎 with all the traps, on the 猎物
    let own302 = 0; const TW = D.sets.greyWoods.bonus['3']!.prey!, up302 = D.sets.bait.bonus['2']!.arrow!;
    const plain = (slot: string): number => at((e) => e.lv === LV && e.tier === 2 && e.slot === slot), core = (slot: string): number => at((e) => e.name.startsWith('星核钢') && e.slot === slot), all8 = (slot: string): number => at((e) => (e.set === 'greyWoods' || e.set === 'bait') && e.slot === slot);
    // … and mixed: two of 诱饵, the third a ring that shortens cooldowns, and 稀有 for the rest: more traps still (review 302)
    for (const wear of [all8, (slot: string) => (['ring', 'shoes', 'gloves'].includes(slot) ? plain(slot) : all8(slot)), (slot: string) => (slot === 'ring' ? plain(slot) : all8(slot)), (slot: string) => (['bottom', 'head', 'bracelet', 'necklace'].includes(slot) ? all8(slot) : core(slot)) /* the hardest found: two of each, all else 暴击伤害 */]) for (const [knife] of D.equipment.flatMap((e, i) => (e.cls === 'assassin' && (e.branch === 'hunter' || (e.tier === EPIC && !e.branch)) ? [[i]] : []))) {
      const g = SLOTS.map((slot) => ({ id: slot === 'weapon' ? knife : wear(slot), lv: slot === 'weapon' ? ENH : 0 })); expect(g.every((x) => x.id >= 0)).toBe(true);
      const s = heroStats({ lv: LV, cls: 'assassin', branch: 'hunter', gear: g }), hit = (mult: number, up: number): number => directDmg({ mult, atk: s.patk, main: mainK(s.str), crit: s.critDmg, up, def: 0, lv: LV });
      own302 = Math.max(own302, hit(L.hit.mult! + 82 * L.per /* 77 is the most found, an 箭雨 on a crowd the moment before (tests/sim/hunter302.test.ts) */, up302), hit(stuck * A.pin.mult * L.pin, up302), hit(D.skills.blastTrap.trap!.blast!.mult! * TW, 0), hit(D.skills.fullDraw.charge!.mult[1], up302));
    }
    console.log(`猎人 in his own: ${own302}`); expect(own302).toBeGreaterThan(5000); expect(own302).toBeLessThan(CAP);
    console.log(`biggest 刺客 hit: ${worst}, 拔刀: ${all}, 引爆: ${snap}, 终猎: ${last}`); for (const v of [worst, all, snap, last]) { expect(v).toBeGreaterThan(5000); expect(v).toBeLessThan(CAP); }
  });

  it('the hardest boss hit on a hero with no defense is under 100000 too', () => {
    const D = W.D;
    let worst = 0;
    for (const b of Object.values(D.bosses as Record<string, { lv: number; atk: number; attacks: Record<string, unknown> }>)) {
      const top = Math.max(...mults(b.attacks));
      worst = Math.max(worst, directDmg(monTerms({ atk: b.atk, lv: b.lv } as Parameters<typeof monTerms>[0], top, { kind: 'dummy', pdef: 0, mdef: 0 })));
    }
    expect(worst).toBeGreaterThan(0);
    console.log(`biggest boss hit: ${worst}`);
    expect(worst, `biggest boss hit ${worst}`).toBeLessThan(CAP);
  });
});
