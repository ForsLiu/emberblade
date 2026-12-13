// BACKLOG 94 (SPEC M3.6 10.): 血刃's branch skills after 转职, 修炼场 only in M3.6. 鲜血链接 ties the nearest enemy in front
// within 200 px for 15 s; while tied, 40 % of the HP the hero loses (monster hits, HP costs, 暴走's drain) goes onto it as
// 转嫁 (no defense, no crit, no "deal more") and the hero loses that much less; it snaps when the enemy falls; bosses too.
// 断头台 pays 8 % HP, × 2 on a target under half its HP, and a kill with it heals 15 % and makes 夺血 ready.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf, moveArmor, inSpan } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { directDmg, heroTerms, monTerms } from '../../src/logic/damage';
import { frenzyBuff } from '../../src/logic/frenzy';
import { linked, linkNow } from '../../src/logic/bloodLink';
import { execOf } from '../../src/logic/guillotine';
import { knows } from '../../src/logic/absorb';
import { branchPick } from '../../src/logic/branchBot';
import { tidyBar } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { SkillKey } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

function fresh(dojo = true): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: 'blood', cleared: 5, lv: 30 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(94);
  if (dojo) { startDojo('town', true); W.ents = W.ents.filter((e) => e.kind !== 'post'); } else { resetRun(); tidyBar(); }
  game.wave = 99; game.cleared = true;
  W.hero!.x = 300; W.hero!.y = 222; W.hero!.face = 1;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.dojo = null; });

const hero = () => W.hero!;
const L = () => W.D.skills.bloodLink!.link!;
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
function steps(n: number): void { for (let i = 0; i < n; i++) tick(STEP); }
const at = (s: number): number => Math.round(s / STEP);
function cast(k: SkillKey): void { const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k); }
/** Casts 鲜血链接 and steps until the move is over. */
function link(): void { cast('bloodLink'); steps(at(W.D.skills.bloodLink!.dur + 0.05)); }

describe('鲜血链接: the tie', () => {
  it('ties the nearest enemy in front within 200 px; bosses too; another cast ties a new one and starts the time over', () => {
    const far = mon('skeleton', 470), near = mon('skeleton', 420); mon('skeleton', 250); // behind: never
    link();
    expect(linked()).toBe(near);
    expect(linkNow()!.left).toBeGreaterThan(L().time - 1);
    const boss = mon('boss', 360);
    steps(at(2)); link();
    expect(linked()).toBe(boss);
    expect(linkNow()!.left).toBeGreaterThan(L().time - 1);
    expect(far.hp).toBe(far.maxHp);
    expect([L().range, L().time, L().share]).toEqual([200, 15, 0.4]);
  });

  it('nobody within reach: nothing tied (the cast still costs its mana)', () => {
    mon('skeleton', 300 + 260);
    const h = hero(); link();
    expect(linked()).toBeNull();
    expect(h.maxMp - h.mp).toBeGreaterThan(W.D.skills.bloodLink!.mp - 10); // paid (a little mana comes back during the move)
  });

  it('lasts 15 s', () => {
    mon('skeleton', 400); link();
    steps(at(L().time - 1)); expect(linked()).not.toBeNull();
    steps(at(1.2)); expect(linked()).toBeNull();
  });

  it('snaps when the tied enemy falls', () => {
    const m = mon('skeleton', 400); link();
    m.hp = 1; const h = hero(); h.hp = h.maxHp;
    hitTarget({ team: 1, atk: 200, lv: 1, hit: 999 } as never, h, { mult: 1, knock: 0, stun: 0 }, h.x + 10);
    expect(m.dead || m.hp <= 0).toBe(true);
    steps(1); expect(linked()).toBeNull();
  });
});

describe('鲜血链接: 40 % of what the hero loses goes onto it', () => {
  it('a monster hit: the tied enemy takes 40 % as 转嫁 (no defense, no crit, no "deal more"); the hero loses that much less', () => {
    const m = mon('skeleton', 400); m.pdef = 5000; link(); // defense does not touch 转嫁
    overrideRandom(() => 0); // the monster hit lands
    const h = hero(); h.hp = h.maxHp; const a = { team: 1, atk: 300, lv: 30, hit: 999 } as never;
    const dmg = directDmg(monTerms(a, 1, h)), part = Math.round(dmg * 0.4);
    const t0 = runStats().ways.transfer, hp0 = m.hp;
    hitTarget(a, h, { mult: 1, knock: 0, stun: 0 }, h.x + 10);
    expect(h.maxHp - h.hp).toBe(dmg - part);
    expect(hp0 - m.hp).toBe(part);
    expect(runStats().ways.transfer - t0).toBe(part);
    expect(runStats().moves.bloodLink.dmg).toBe(part); // counted under 鲜血链接
    expect(runStats().branch.linked).toBe(part);
  });

  it('裂骨斩\'s HP cost: 40 % goes onto it, the hero pays the rest', () => {
    const m = mon('skeleton', 400); link();
    const h = hero(); h.hp = h.maxHp; m.x = 900; // out of 裂骨斩's reach: only the cost moves HP
    const cost = Math.round(h.maxHp * W.D.skills.cleave!.hp!), part = Math.round(cost * 0.4), hp0 = m.hp;
    cast('cleave'); tick(STEP);
    expect(h.maxHp - h.hp).toBe(cost - part);
    expect(hp0 - m.hp).toBe(part);
  });

  it('暴走\'s drain: each tick 40 % goes onto it', () => {
    const m = mon('skeleton', 400);
    cast('frenzy'); for (let i = 0; i < 60 && !frenzyBuff(); i++) tick(STEP);
    steps(at(0.5)); link();
    const h = hero(); h.hp = h.maxHp; const hp0 = m.hp;
    const per = Math.round(h.maxHp * W.D.skills.frenzy!.buff!.drain!), part = Math.round(per * 0.4);
    steps(at(5)); // 10 drain ticks
    expect(h.maxHp - h.hp).toBe(10 * (per - part));
    expect(hp0 - m.hp).toBe(10 * part);
  });

  it('a tied boss takes its share too', () => {
    const b = mon('boss', 380); link(); expect(linked()).toBe(b);
    overrideRandom(() => 0);
    const h = hero(); h.hp = h.maxHp; const a = { team: 1, atk: 300, lv: 30, hit: 999 } as never, hp0 = b.hp;
    const dmg = directDmg(monTerms(a, 1, h));
    hitTarget(a, h, { mult: 1, knock: 0, stun: 0 }, h.x + 10);
    expect(hp0 - b.hp).toBe(Math.round(dmg * 0.4));
  });
});

describe('断头台', () => {
  const G = () => W.D.skills.guillotine!;
  it('pays 8 % of max HP; × 2 on a target under half its HP: 49 % and 51 % differ exactly × 2', () => {
    // it leaps about 60 px forward and strikes 0 to 60 px in front of where it lands
    const lo = mon('skeleton', 395), hi = mon('skeleton', 395, 240);
    lo.hp = lo.maxHp * 0.49; hi.hp = hi.maxHp * 0.51;
    expect(heroTerms(lo, 3.4, 'guillotine').mult).toBe(2 * heroTerms(hi, 3.4, 'guillotine').mult); // the skill multiplier, exactly
    const d2 = directDmg(heroTerms(lo, 3.4, 'guillotine')), d1 = directDmg(heroTerms(hi, 3.4, 'guillotine'));
    expect(Math.abs(d2 - 2 * d1)).toBeLessThanOrEqual(1); // the number, up to rounding
    expect(execOf(G(), 49, 100)).toBe(2); expect(execOf(G(), 51, 100)).toBe(1);
    // the slam itself: both stand in front, inside its reach
    const h = hero(); h.hp = h.maxHp; const a0 = lo.hp, b0 = hi.hp;
    cast('guillotine'); tick(STEP);
    expect(h.maxHp - h.hp).toBe(Math.round(h.maxHp * 0.08));
    steps(at(G().dur));
    expect(Math.abs((a0 - lo.hp) - 2 * (b0 - hi.hp))).toBeLessThanOrEqual(1);
    expect(b0 - hi.hp).toBeGreaterThan(0);
  });

  it('strikes only in front', () => {
    const back = mon('skeleton', 330), front = mon('skeleton', 395); // it lands about 360: 30 px behind, 35 px in front
    cast('guillotine'); steps(at(G().dur));
    expect(back.hp).toBe(back.maxHp);
    expect(front.hp).toBeLessThan(front.maxHp);
  });

  it('the bot\'s window (65–105 px in front) is where the slam lands on the target', () => {
    for (const dx of [65, 85, 105]) {
      fresh(); const m = mon('skeleton', 300 + dx);
      cast('guillotine'); steps(at(G().dur));
      expect(m.hp, String(dx)).toBeLessThan(m.maxHp);
    }
  });

  it('a kill heals 15 % of max HP and makes 夺血 ready', () => {
    W.D.branches.blood.core!.leech = 0; // 饮血 off: only the kill heals
    const m = mon('skeleton', 395); m.hp = 1;
    const h = hero();
    cast('guillotine'); tick(STEP);
    h.hp = Math.round(h.maxHp * 0.3); h.cds.drain = 10;
    const healed0 = runStats().branch.healed;
    steps(at(G().dur));
    expect(m.dead).toBe(true);
    expect(runStats().branch.healed - healed0).toBeCloseTo(h.maxHp * 0.15, 6);
    expect(h.hp - Math.round(h.maxHp * 0.3)).toBeGreaterThanOrEqual(h.maxHp * 0.15); // plus a little regeneration
    expect(h.cds.drain).toBe(0);
  });

  it('no kill: no heal, 夺血 keeps its cooldown', () => {
    W.D.branches.blood.core!.leech = 0; // 饮血 off
    mon('skeleton', 395);
    const h = hero();
    cast('guillotine'); tick(STEP);
    h.hp = Math.round(h.maxHp * 0.3); h.cds.drain = 10; const healed0 = runStats().branch.healed;
    steps(at(G().dur));
    expect(runStats().branch.healed).toBe(healed0);
    expect(h.cds.drain).toBeGreaterThan(9);
  });
});

describe('the three skills: 霸体, 无敌, learning, info and the bot', () => {
  it('statusOf agrees with each skill\'s armor and inv every step', () => {
    for (const k of ['bloodRush', 'bloodLink', 'guillotine'] as SkillKey[]) {
      fresh(); mon('skeleton', 600);
      const h = hero(), s = W.D.skills[k]!; h.inv = 0;
      cast(k); tick(STEP);
      let n = 0;
      while (h.mkey === k && n < 200) {
        const want = inSpan(s.inv, h.mt) ? 'inv' : moveArmor(s.armor, h.mt) ? 'armor' : null;
        if (h.inv <= 0.03 || want === 'inv') expect(statusOf(h), `${k} ${h.mt}`).toBe(want);
        n++; tick(STEP);
      }
      expect(n, k).toBeGreaterThan(5);
    }
    expect(W.D.skills.bloodLink!.armor).toBe(false); expect(W.D.skills.bloodLink!.inv).toBeNull();
    expect(W.D.skills.guillotine!.armor).toEqual([0, 0.55]); expect(W.D.skills.guillotine!.inv).toBeNull();
  });

  it('only the 修炼场\'s 学会全部技能 teaches them: normal play does not', () => {
    endDojo(); game.dojo = null; fresh(false);
    for (const k of ['bloodRush', 'bloodLink', 'guillotine'] as SkillKey[]) expect(knows(k), k).toBe(false);
    fresh(true);
    for (const k of ['bloodRush', 'bloodLink', 'guillotine'] as SkillKey[]) expect(knows(k), k).toBe(true);
    setHeroSw({ learnAll: false });
    for (const k of ['bloodLink', 'guillotine'] as SkillKey[]) expect(knows(k), k).toBe(false);
  });

  it('skill info: the words of docs/STORY.md M3.6 with the numbers from the data', () => {
    const t = (k: SkillKey) => skillInfo(k)!.lines.map((l) => l.text);
    expect(t('bloodLink')).toEqual(expect.arrayContaining(['血刃 · 其他 · 物理', '把一道血线连到最近的敌人身上。', '连着时，你失去的生命有 40% 改扣它的。', '留 15 秒，它倒下就断。']));
    expect(skillInfo('bloodLink')!.parts).toEqual([]);
    const h = hero();
    expect(t('guillotine')).toEqual(expect.arrayContaining(['血刃 · 剑术 · 物理', '跃起，把剑竖着劈下去。', '敌人生命低于一半时，伤害 ×2。', `用它打倒敌人，回 ${Math.round(h.maxHp * 0.15)} 生命。`, '打倒敌人时，夺血的冷却立刻转好。']));
    expect(skillInfo('guillotine')!.parts[0].part).toBe('落地砸击');
  });

  it('the bot ties a boss or an elite in 暴走, and brings 断头台 down on a target under half its HP', () => {
    const h = hero(); h.hp = h.maxHp * 0.4; // under 暴走's HP rule, over 裂骨斩's? keep both off
    for (const k of ['cleave', 'drain', 'frenzy', 'bloodRush'] as SkillKey[]) h.cds[k] = 99;
    const b = mon('boss', 380);
    expect(branchPick(h)).not.toBe('bloodLink'); // not in 暴走
    cast('frenzy'); h.cds.frenzy = 0; // force the buff on via a cast
    for (let i = 0; i < 60 && !frenzyBuff(); i++) tick(STEP);
    steps(at(1)); h.cds.frenzy = 99; h.cds.cleave = 99;
    expect(branchPick(h)).toBe('bloodLink');
    h.cds.bloodLink = 99;
    b.x = h.x + 80; b.hp = b.maxHp * 0.6; expect(branchPick(h)).not.toBe('guillotine');
    b.hp = b.maxHp * 0.4; expect(branchPick(h)).toBe('guillotine');
    b.x = h.x + 30; expect(branchPick(h)).not.toBe('guillotine'); // too close: it would leap over (playtest 94)
  });
});
