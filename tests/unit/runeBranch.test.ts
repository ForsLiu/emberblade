// BACKLOG 95 (SPEC M3.6 10.): 灵阵师's branch skills after 转职, 修炼场 only in M3.6. 镇魂斩 as before (it blows up 炎魂阵
// and 瘟魂阵 too; an enemy in N circles takes N blasts). 亡骑召唤 (SPEC M3 6.): a 亡灵骑士 for 20 s strikes only the enemy
// the hero is fighting (the one the hero last struck) within 160 px of the hero, takes no hits, blocks nobody; casting again starts its
// time over. 瘟魂阵: a circle whose 起阵 barely hurts (× 0.3); the enemies in it are poisoned, still 3 s after they leave;
// a poisoned enemy takes 15 % more from the hero (added to the other "deal more"); 降灵 takes it in for 瘟.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { go, heroFoe, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf, moveArmor, inSpan } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { heroStats } from '../../src/logic/heroStats';
import { faithPower, faithTime, heroUp, mainK } from '../../src/logic/damage';
import { has, tickDmg } from '../../src/logic/afflict';
import { circles, runeUp } from '../../src/logic/rune';
import { knightNow } from '../../src/logic/knight';
import { possessBuff } from '../../src/logic/possess';
import { knows } from '../../src/logic/absorb';
import { branchPick } from '../../src/logic/branchBot';
import { tidyBar } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { SkillKey } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

function fresh(dojo = true): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: 'rune', cleared: 5, lv: 30 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(95);
  if (dojo) { startDojo('town', true); W.ents = W.ents.filter((e) => e.kind !== 'post'); } else { resetRun(); tidyBar(); }
  game.wave = 99; game.cleared = true;
  W.hero!.x = 300; W.hero!.y = 222; W.hero!.face = 1; W.hero!.inv = 99;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.dojo = null; });

const hero = () => W.hero!;
const am = (): number => heroStats().patk * mainK(heroStats().str);
/** 信仰 makes poison last longer and its "deal more" stronger (docs/GROWTH.md). */
const pow = (): number => faithPower(heroStats().fai), poisonT = (): number => faithTime(W.D.status.poison.time, heroStats().fai);
const S = () => W.D.skills.deathKnight!.summon!;
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
/** Nothing between the hero and the monsters. */
const h0 = (): void => { hero().x = 300; };
function steps(n: number): void { for (let i = 0; i < n; i++) tick(STEP); }
const at = (s: number): number => Math.round(s / STEP);
function cast(k: SkillKey): void { const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k); }
/** Casts `k` and plays the move out. */
function play(k: SkillKey): void { cast(k); steps(at(W.D.skills[k]!.dur + 0.05)); }
/** Keeps the monsters where they are (a hit knocks them back; the tests place them). */
const hold = (ms: Mon[], x: number[]): void => ms.forEach((m, i) => { m.x = x[i]; m.y = 222; m.z = 0; m.vx = 0; go(m, 'idle'); m.cd = 99; });

describe('镇魂斩 blows up all three kinds of circle', () => {
  it('ice, fire and plague circles on one spot: an enemy in all three takes three blasts, then none is left', () => {
    const h = hero(), C = W.D.circles;
    for (const k of ['iceCircle', 'fireCircle', 'plagueCircle'] as SkillKey[]) play(k);
    expect(circles.map((c) => c.kind)).toEqual(['ice', 'fire', 'plague']);
    const m = mon('slime', 300 + C.ahead);
    h.x = 700; // the sword reaches nobody; the hero stands in no circle
    expect(runeUp()).toBe(0);
    for (const e of W.ents) delete e.fx; // nothing ticking during the swing
    const a = m.hp; play('requiem');
    expect(a - m.hp).toBe(3 * Math.round(am() * W.D.skills.requiem!.detonate!.mult!));
    expect(circles.length).toBe(0);
  });
});

describe('亡骑召唤', () => {
  it('a knight comes, strikes only the hero\'s target every 1.1 s (every third one × 1.6) and goes after 20 s', () => {
    const h = hero(), a = mon('slime', 360), b = mon('slime', 350, 230);
    play('deathKnight');
    expect(knightNow()).not.toBeNull();
    expect(runStats().branch.summons).toBe(1);
    // nobody fought yet: it strikes nobody
    steps(at(3)); expect(a.hp).toBe(a.maxHp); expect(b.hp).toBe(b.maxHp);
    hitTarget(hero(), a, { mult: 0.01 }, 300, 'atk'); expect(heroFoe.m).toBe(a); // the hero strikes it
    const hits: number[] = []; let last = a.hp;
    for (let i = 0; i < at(4.5); i++) { tick(STEP); hold([a, b], [360, 350]); if (a.hp !== last) { hits.push(last - a.hp); last = a.hp; } }
    expect(hits.length).toBe(4); // 1.1 s apart: 0, 1.1, 2.2, 3.3
    expect(b.hp).toBe(b.maxHp); // never the other one, though it stands right there
    const one = Math.round(am() * S().mult!), third = Math.round(am() * S().third.mult);
    expect(hits).toEqual([one, one, third, one]);
    expect(runStats().moves.deathKnight.dmg).toBe(hits.reduce((x, y) => x + y, 0)); // counted under 亡骑召唤
    expect(W.nums.some((n) => n.ref === a && n.src === 'knight')).toBe(true); // 合并的数字 (BACKLOG 126): its numbers merge under its source (1.1 s apart: one hit each)
    expect(h.x).toBe(300);
    heroFoe.m = null; // nothing to strike (no hit-stop) for the rest of its time
    steps(at(knightNow()!.left - 0.2)); expect(knightNow()).not.toBeNull();
    steps(at(0.4)); expect(knightNow()).toBeNull();
  });

  it('a focus more than 160 px from the hero is not struck; it stays within 200 px of the hero', () => {
    const h = hero(), far = mon('slime', 300 + S().sight + 40);
    play('deathKnight'); heroFoe.m = far;
    for (let i = 0; i < at(4); i++) { tick(STEP); hold([far], [300 + S().sight + 40]); }
    expect(far.hp).toBe(far.maxHp);
    expect(knightNow()!.target).toBeNull();
    h.x = 900; steps(2); expect(Math.abs(knightNow()!.x - h.x)).toBeLessThanOrEqual(S().leash);
  });

  it('damage over time does not pull it off the hero\'s target (playtest 95: a 瘟魂阵\'s poison on another enemy)', () => {
    const a = mon('slime', 360), b = mon('slime', 300 + W.D.circles.ahead + 200);
    h0(); play('deathKnight');
    hitTarget(hero(), a, { mult: 0.01 }, 300, 'atk');
    b.fx = { poison: { time: 9, age: 0, n: 0, src: 'plagueCircle', per: 5, pow: 1 } };
    for (let i = 0; i < at(3); i++) { tick(STEP); hold([a, b], [360, 300 + W.D.circles.ahead + 200]); }
    expect(knightNow()!.target).toBe(a);
    expect(b.hp).toBeLessThan(b.maxHp); // the poison ticked
    expect(game.focus).toBe(b); // the HP bar may follow the ticks; the knight does not
  });

  it('casting again starts the time over (still one knight); it is no actor: no hits, no blocking, no outline', () => {
    play('deathKnight'); steps(at(10));
    expect(knightNow()!.left).toBeLessThan(S().life - 9);
    play('deathKnight');
    expect(knightNow()!.left).toBeGreaterThan(S().life - 1);
    expect(runStats().branch.summons).toBe(2);
    // not among the entities: monsters cannot pick it, hit it or be blocked by it, and statusOf never sees it
    expect(W.ents.some((e) => (e as { kind: string }).kind === 'knight')).toBe(false);
  });
});

describe('瘟魂阵', () => {
  it('起阵 × 0.3; enemies in it are poisoned each tick by the formula, still poisoned 3 s after leaving, then not', () => {
    const m = mon('slime', 300 + W.D.circles.ahead), a = m.hp;
    play('plagueCircle');
    expect(circles.map((c) => c.kind)).toEqual(['plague']);
    expect(W.D.skills.plagueCircle!.circle!.erupt.mult).toBe(0.3);
    expect(a - m.hp).toBe(Math.round(am() * 0.3)); // 起阵 only (the first poison tick comes 0.5 s later)
    steps(at(0.6)); expect(has(m, 'poison')).toBe(true);
    // walk it out of the circle: each tick is the formula, and it runs 3 s more
    const left = (): number => m.fx!.poison!.time - m.fx!.poison!.age;
    for (let i = 0; i < 60 && left() < poisonT() - 0.02; i++) tick(STEP); // the circle has just put it on again: a full 3 s (× 信仰) left
    m.x = 900; const one = m.fx!.poison!.per;
    expect(one).toBe(tickDmg(m, 'poison', 'plagueCircle')); // the formula (with the poison already on, its own "deal more" counts)
    const before = m.hp; steps(at(W.D.status.poison.tick)); hold([m], [900]);
    expect(before - m.hp).toBe(one);
    expect(W.D.status.poison.time).toBe(3);
    steps(at(poisonT() - W.D.status.poison.tick - 0.3)); expect(has(m, 'poison')).toBe(true);
    steps(at(0.5)); expect(has(m, 'poison')).toBe(false);
  });

  it('a poisoned enemy takes 15 % more from the hero, added to the other "deal more" (standing in a circle)', () => {
    const h = hero(), m = mon('slime', 300 + W.D.circles.ahead);
    h.x = 800; const base = heroUp(m, 'atk');
    h.x = 300; play('plagueCircle'); steps(at(0.6)); expect(has(m, 'poison')).toBe(true);
    h.x = 800; expect(heroUp(m, 'atk') - base).toBeCloseTo(W.D.status.poison.vuln! * pow(), 6);
    h.x = 300 + W.D.circles.ahead; // standing in the circle too: 灵阵师's +15 % adds on
    expect(heroUp(m, 'atk') - base).toBeCloseTo(W.D.status.poison.vuln! * pow() + W.D.branches.rune.core!.inBuff!, 6);
  });

  it('降灵 takes it in: a sword hit poisons and gives 3 MP back', () => {
    const h = hero();
    play('plagueCircle'); play('possess');
    expect(possessBuff()!.kind).toBe('plague');
    const m = mon('slime', 330);
    cast('spin'); tick(STEP); expect(h.mkey).toBe('spin'); h.mp = 0; // paid; now count only what comes back
    // each sword hit gives exactly mpOnHit back on top of the natural regen (a step's regen is well under 1)
    const P = W.D.skills.possess!.absorb!.plague.mpOnHit, gains: number[] = [];
    for (let i = 0; i < at(W.D.skills.spin!.dur + 0.05); i++) { const before = h.mp; tick(STEP); gains.push(h.mp - before); }
    const regen = Math.max(...gains.filter((g) => g < 1)), hits = gains.filter((g) => g > regen + 0.5);
    expect(has(m, 'poison')).toBe(true);
    expect(regen).toBeLessThan(1);
    expect(hits.length).toBeGreaterThan(0);
    for (const g of hits) expect(g - regen).toBeCloseTo(P, 6);
  });
});

describe('the three skills: 霸体, 无敌, learning, info and the bot', () => {
  it('statusOf agrees with each skill\'s armor and inv every step', () => {
    for (const k of ['requiem', 'deathKnight', 'plagueCircle'] as SkillKey[]) {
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
    expect(W.D.skills.deathKnight!.armor).toBe(true); expect(W.D.skills.deathKnight!.inv).toBeNull();
    expect(W.D.skills.plagueCircle!.armor).toBe(false); expect(W.D.skills.plagueCircle!.inv).toBeNull();
  });

  it('data: the knight swings from inside its own box (stand within reach, lift within depth)', async () => {
    const { Skill } = await import('../../src/logic/skillSchema');
    expect(Skill.safeParse(W.D.skills.deathKnight).success).toBe(true);
    const bad = clone(W.D.skills.deathKnight!); bad.summon!.stand = 60;
    expect(Skill.safeParse(bad).success).toBe(false);
    const deep = clone(W.D.skills.deathKnight!); deep.summon!.lift = 20;
    expect(Skill.safeParse(deep).success).toBe(false);
  });

  it('only the 修炼场\'s 学会全部技能 teaches them: normal play does not', () => {
    endDojo(); game.dojo = null; fresh(false);
    for (const k of ['requiem', 'deathKnight', 'plagueCircle'] as SkillKey[]) expect(knows(k), k).toBe(false);
    fresh(true);
    for (const k of ['requiem', 'deathKnight', 'plagueCircle'] as SkillKey[]) expect(knows(k), k).toBe(true);
    setHeroSw({ learnAll: false });
    for (const k of ['requiem', 'deathKnight', 'plagueCircle'] as SkillKey[]) expect(knows(k), k).toBe(false);
  });

  it('skill info: the words of docs/STORY.md M3.6 with the numbers from the data', () => {
    const t = (k: SkillKey) => skillInfo(k)!.lines.map((l) => l.text);
    expect(t('deathKnight')).toEqual(expect.arrayContaining(['灵阵师 · 其他 · 物理', '召出一名亡灵骑士，跟着你打。', '它只打你正在打的敌人。', '留 20 秒，不挨打，不挡路。', '消耗魔力：60', '冷却：25 秒', '霸体：整个动作']));
    expect(skillInfo('deathKnight')!.parts.map((p) => [p.part, p.mult])).toEqual([['亡灵骑士', 1.1], ['亡灵骑士', 1.6]]);
    expect(t('plagueCircle')).toEqual(expect.arrayContaining(['灵阵师 · 阵法 · 物理', '在身前画一个瘟魂阵。', `中毒：每跳 ${tickDmg(null, 'poison', 'plagueCircle')}，跳 6 次`,
      `走出阵还会再掉 ${Number(poisonT().toFixed(2))} 秒。`, `中毒的敌人受到你的伤害 +${Number((0.15 * pow() * 100).toFixed(1))}%。`, '每个法阵留 10 秒，放几个都行。', '站在阵里，你的伤害 +15%。']));
    expect(skillInfo('plagueCircle')!.parts.map((p) => [p.part, p.mult])).toEqual([['起阵', 0.3]]);
  });

  it('the bot calls the knight when an enemy is near and none is out; 瘟魂阵 takes its turn with the other circles', () => {
    const h = hero();
    for (const k of ['cleave', 'drain', 'requiem', 'possess', 'iceCircle', 'fireCircle', 'plagueCircle', 'commander'] as SkillKey[]) h.cds[k] = 99; // 统领降临 (BACKLOG 115) opens first once a circle is out
    expect(branchPick(h)).toBeNull(); // nobody near
    const m = mon('slime', 300 - 100); // behind, within sight
    expect(branchPick(h)).toBe('deathKnight');
    play('deathKnight'); h.cds.deathKnight = 0;
    expect(branchPick(h)).not.toBe('deathKnight'); // one is out
    m.x = 360; h.cds.deathKnight = 99;
    for (const k of ['iceCircle', 'fireCircle', 'plagueCircle'] as SkillKey[]) h.cds[k] = 0;
    const order: SkillKey[] = [];
    for (let i = 0; i < 3; i++) { const k = branchPick(h)!; order.push(k); play(k); hold([m], [360]); h.cds[k] = 0; }
    expect([...order].sort()).toEqual(['fireCircle', 'iceCircle', 'plagueCircle']); // each kind in turn
  });
});
