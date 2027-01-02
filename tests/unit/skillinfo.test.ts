// BACKLOG 77: the skill info. Its damage numbers are the damage function's on a target with no defense (no crit); its
// cooldown, costs, 霸体 and 无敌 are the data's; 旋刃's hit count is what a post standing in it really takes.
import { setWeapon } from '../../src/logic/saint';
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick, resetRun } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { endDojo, selPost } from '../../src/logic/dojo';
import { dojoStats } from '../../src/logic/dojoStats';
import { directDmg, heroAtkOf, heroTerms } from '../../src/logic/damage';
import { hpCost } from '../../src/logic/blood';
import { heroStats } from '../../src/logic/heroStats';
import { multiHits, skillInfo } from '../../src/logic/skillInfo';
import { hasEffect } from '../../src/logic/absorb';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

function fresh(): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(42);
}
beforeEach(fresh);

/** A target with no defense and nothing on it, like a fresh 修炼场 post. */
const zeroPost = { kind: 'post', pdef: 0, mdef: 0, fx: {} } as unknown as Mon;
/** The damage function on that target, crit taken out. */
const real = (mult: number, k: string): number => directDmg({ ...heroTerms(zeroPost, mult, k), crit: 1 });

/** Every skill with the branch that has it (BACKLOG 83: skills by id). */
const KEYS: [BranchId | null, SkillKey][] = Object.entries(DEFAULT_DATA.skills).map(([k, s]): [BranchId | null, SkillKey] => [s.school === 'common' || s.school === 'pistol' || s.school === 'cannon' || s.school === 'clock' || s.school === 'element' || s.school === 'summon' || s.school === 'chrono' || s.school === 'raven' || s.school === 'venom' || s.school === 'hunter' || s.school === 'paladin' || s.school === 'judge' || s.school === 'dragon' ? null : s.school, k]);

describe('skill info numbers (BACKLOG 77)', () => {
  it('every damage number is the damage function on a target with no defense, without crit', () => {
    for (const [b, k] of KEYS) {
      if (!hasEffect(W.D.skills[k]) || !W.D.skills[k].ways.length) continue; // 夺血, 炎魂阵, 剑气斩 strike nothing before BACKLOG 86–88; 降灵 hurts nobody (BACKLOG 91)
      if (W.D.skills[k].ways.every((w) => w === 'transfer')) continue; // 鲜血链接 (BACKLOG 94) only moves HP: no damage part (docs/STORY.md: 不写倍率)
      if (W.D.skills[k].decoy || W.D.skills[k].fire /* 营火 (BACKLOG 296): what burns, burns: told as that */) continue; /* 影分身 (BACKLOG 294): the 普攻's own numbers × its share, told as that */ if (W.D.skills[k].halt) continue; // 时停 (BACKLOG 254): what it settles is what others did, no number of its own
      save.branch = b; resetRun();
      const info = skillInfo(k)!; expect(info, k).toBeTruthy();
      expect(info.parts.length, k).toBeGreaterThan(0);
      for (const p of info.parts) expect(p.dmg, `${b} ${k} ${p.part}`).toBe(real(p.mult, k));
    }
  });

  it('裂骨斩 at low HP: the number follows the HP lost, the same as a hit', () => {
    save.branch = 'blood'; resetRun(); const h = W.hero!;
    h.hp = Math.round(h.maxHp * 0.3);
    const info = skillInfo('cleave')!;
    expect(info.parts[0].dmg).toBe(real(info.parts[0].mult, 'cleave'));
    expect(info.lines.map((l) => l.text)).toContain('现在是 ×1.7。');
    expect(info.lines.map((l) => l.text)).toContain('伤害随已损失的生命变高，最多 ×2。');
  });

  it('cooldown, MP and HP costs, 霸体 and 无敌 are the data’s', () => {
    for (const [b, k] of KEYS) {
      save.branch = b; resetRun();
      // 拔刀术 (BACKLOG 87): the windows are its release's; 夺血 (BACKLOG 88): 无敌 from the catch to the throw
      const d = W.D.skills[k], s = { ...d, ...(d.release ? { armor: d.release.armor, inv: d.release.inv } : {}), ...(d.grab ? { inv: d.grab.inv } : {}) } as { cd: number; mp: number; dur: number; armor?: boolean | [number, number]; inv?: [number, number] | null };
      const info = skillInfo(k)!;
      expect([info.cd, info.mp, info.hp], k).toEqual([s.cd, s.mp, hpCost(W.hero!, k)]);
      expect(info.armor, k).toEqual(s.armor === true ? [0, s.dur] : Array.isArray(s.armor) ? s.armor : null);
      expect(info.inv, k).toEqual(Array.isArray(s.inv) ? s.inv : null);
    }
  });

  it('the lines: 裂骨斩 (the example in docs/STORY.md) and 坠星斩', () => {
    save.branch = 'blood'; resetRun(); const h = W.hero!;
    const t = skillInfo('cleave')!.lines.map((l) => l.text);
    expect(t.slice(0, 4)).toEqual(['血刃 · 剑术 · 物理', '需要 Lv 3', '来源：升到 Lv 3 学会', '一记用生命付的重劈。']); // BACKLOG 85: a level teaches it; BACKLOG 91: the category in the head (docs/STORY.md M3.6 技能信息)
    const P = W.D.skills.cleave.hp!;
    expect(t).toContain(`消耗生命：最大生命的 ${Math.round(P * 100)}%（${Math.round(h.maxHp * P)}）`);
    expect(t).toContain('冷却：5 秒'); expect(t).toContain('霸体：0–0.24 秒'); expect(t).toContain('最多扣到剩 1 点。');
    save.branch = null; resetRun();
    const s = skillInfo('meteor')!, st = s.lines.map((l) => l.text);
    expect(st.slice(0, 3)).toEqual(['通用 · 剑术 · 物理', '需要 Lv 1', '来源：黑泥洼首领的星核']);
    expect(s.parts.map((p) => [p.part, p.mult, p.n])).toEqual([['落地砸击', 3.6, 1], ['冲击波', 1.4, 1]]);
    expect(st).toContain('霸体：整个动作'); expect(st).toContain('消耗魔力：60');
    expect(skillInfo('rise')!.lines[2].text).toBe('来源：开局就会');
    expect(s.lines.find((l) => l.text.startsWith('消耗魔力'))!.col).toBe('mp');
  });

  it('拔刀术 shows its 无敌 after the release; 弧光斩 no longer follows the weapon in hand; another branch’s skill (拜师 panel) shows its master', () => {
    save.branch = 'saint'; resetRun();
    expect(skillInfo('draw')!.lines.map((l) => l.text)).toContain('无敌：出刀后 0.02–0.16 秒');
    expect(skillInfo('arc')!.parts.map((p) => p.n)).toEqual([1]);
    setWeapon('dual'); // BACKLOG 92 (SPEC M3.6 9.): the weapons change the attack chain, not 弧光斩 (the M3 swords' waves are gone)
    const f = skillInfo('arc')!;
    expect(f.parts.map((p) => [p.mult, p.n])).toEqual([[W.D.skills.arc.wave!.mult, 1]]);
    save.branch = null; resetRun();
    expect(skillInfo('possess', 'rune')!.lines.map((l) => l.text).slice(0, 3)).toEqual(['灵阵师 · 其他', '需要 Lv 20', '来源：拜师时莫甘教']); // 降灵 hurts nobody: no type (BACKLOG 91)
    expect(skillInfo('Q')).toBeNull(); // no such skill id (skills are known by id since BACKLOG 83)
  });

  it('训练场: trying a master’s skill shows it free with the trial cooldown, the numbers trySkill uses', () => {
    save.branch = 'blood'; resetRun(); const h = W.hero!;
    game.train = { near: 'ulf' } as never; // next to a master: the skill they teach is free, its cooldown cut (logic/train.ts; SPEC M3.6 5.)
    const info = skillInfo('frenzy')!;
    expect([info.mp, info.hp]).toEqual([0, 0]);
    expect(info.lines.some((l) => l.text.startsWith('消耗'))).toBe(false);
    expect(skillInfo('cleave')!.hp).toBeGreaterThan(0); // the basic skills cost as usual
    press('frenzy'); for (let i = 0; i < 2; i++) tick(STEP);
    expect(h.cds.frenzy).toBeLessThanOrEqual(info.cd); expect(h.cds.frenzy).toBeGreaterThan(info.cd - 3 * STEP); // set to it on the cast, then counting down
    expect(info.cd).toBeLessThan(W.D.skills.frenzy.cd!);
    game.train = null;
  });

  it('旋刃: the hit count is what a post standing in it takes', () => {
    startDojo('town', true);
    const p = selPost()!, h = W.hero!; h.x = p.x - 10; h.y = p.y; h.face = 1;
    const n = multiHits(W.D.skills.spin.multi!);
    expect(skillInfo('spin')!.parts[0].n).toBe(n);
    press('spin'); for (let i = 0; i < 100; i++) tick(STEP);
    expect(dojoStats().moves.spin?.hits).toBe(n);
  });

  it('damage over time (no skill has one yet): per tick and how many ticks', () => {
    const c = W.D.skills.iceCircle.circle!; c.status = 'burn';
    save.branch = 'rune'; resetRun();
    const B = W.D.status.burn, line = skillInfo('iceCircle')!.lines.find((l) => l.text.startsWith('灼烧'));
    // BACKLOG 68: the tick is the one damage module's (main-stat bonus, DoT power and faith); faith makes it last longer
    const s = heroStats(), F = W.D.growth.faith;
    const per = Math.max(1, Math.round(B.mult * heroAtkOf() * (1 + s.str / W.D.growth.dmg.mainDiv) * (1 + s.dotUp + F.power * s.fai)));
    expect(line?.text).toBe(`灼烧：每跳 ${per}，跳 ${Math.floor((B.time * (1 + F.time * s.fai) + 1e-6) / B.tick)} 次`);
  });
});

describe('skill info words (docs/STORY.md M3.5 用的文案·技能信息, M3.6 技能信息（M3.6 起的改动和新增）)', () => {
  it('every template in text.json `tip` and every skill description is written there (placeholders aside)', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), part = (h: string): string => {
      const at = story.indexOf(h); expect(at, h).toBeGreaterThan(0);
      const ends = ['\n### ', '\n## '].map((m) => story.indexOf(m, at + 5)).filter((i) => i > 0); // up to the next heading of either level
      return story.slice(at, Math.min(...ends));
    };
    const sec = part('### 人龙一体（337）') + part('### 技能信息\n') + part('### 技能信息（M3.6 起的改动和新增）') + part('### 格挡\n') + part('### 觉醒技\n') + part('### 技能信息（M5 新增）') + part('### M5 留下没写进来的两格（补记）') + part('### 技能信息（枪手）') + part('### 被动的信息（枪手）') + part('### 技能信息（魔法师）') + part('### 技能信息（刺客）') + part('### 旧职业改的几句（M10）') + part('### 旧职业改的几句（M11）') + part('### 技能信息（骑士）'); // (the last: 五种子弹's mark, BACKLOG 209)
    // 格挡 (BACKLOG 112), 觉醒技 (BACKLOG 113): M4 用的文案; M5 (BACKLOG 123); M5.5 补记 (BACKLOG 143)
    const strs = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strs) : []);
    const descs = Object.values(W.D.skills).map((s) => s.desc);
    expect(Object.values(W.D.skills).filter((s) => s.cls !== 'gunner' && s.cls !== 'mage' && s.cls !== 'assassin' && s.cls !== 'knight')).toHaveLength(26); // BACKLOG 113: 血星, 统领降临, 剑域; BACKLOG 112: 格挡; BACKLOG 96: 流光连斩, 轮斩; BACKLOG 95: 亡骑召唤, 瘟魂阵; BACKLOG 85: 夺血, 炎魂阵, 剑气斩 (their effects come in 86–88); BACKLOG 90: 暴走; BACKLOG 91: 降灵; BACKLOG 92: 换剑; BACKLOG 94: 鲜血链接, 断头台
    const frags = [...strs(TXT.tip), ...descs].flatMap((v) => v.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean));
    for (const f of frags) expect(sec.includes(f), f).toBe(true);
  });
});
