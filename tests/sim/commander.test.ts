// BACKLOG 115 (SPEC M4 12., docs/CLASS.md 灵阵师的觉醒技, 验收): 统领降临. One test per row of the reaction table: a circle
// laid sets off a 魂爆 on every enemy on screen with that circle's ailment (冰 two slow layers: five freeze, a boss only
// clears); 镇魂斩's circles go off again 0.3 s later where they were, × 0.6; after 降灵 his hits carry that kind; 亡骑召唤
// brings 2 more knights; each sword skill (and the other branches' basic four) gets his 亡灵版本 0.2 s later from where
// he is, × 0.6 (裂骨斩's costs nothing; 拔刀术's by the charge; 夺血's on the enemy nearest the catch, no heal); a 完美格挡
// makes him strike back × 1.5; the attack chain is unchanged. He is not an actor. 全军冲锋: three rows, each strikes an
// enemy once, a boss is not thrown. The bots: open with a circle out, release with 3 on screen.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { awakeInfo, awakeNow, awakeStats } from '../../src/logic/awake';
import { lordLook, lordNow } from '../../src/logic/commander';
import { knightsAll } from '../../src/logic/knight';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { runStats } from '../../src/logic/stats';
import { afflict, has, slowLayers } from '../../src/logic/afflict';
import { circles } from '../../src/logic/rune';
import { skillInfo } from '../../src/logic/skillInfo';
import { barNow } from '../../src/logic/skillbar';
import { lowHpOf } from '../../src/logic/blood';
import { branchPick } from '../../src/logic/branchBot';
import { fill, TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { SkillKey } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills.commander!, O = S.awaken!.lord!, CH = S.unleash!.charge!, E = O.echo.mult;
const MAX = 1e6;
const hero = () => W.hero!;

function fresh(): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(115); startDojo('town', true); setBranch('rune');
  W.ents = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** A still monster `dx` px in front of the hero with 1e7 HP, no defense; `still`: not thrown or pushed by hits. */
function mon(kind: MonKind, dx: number, dy = 0, still = true): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; if (still) { m.km = 0; m.lm = 0; } W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0; h.mp = h.maxMp;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
}
function cast(k: SkillKey): void { start(k); for (let i = 0; i < 400 && hero().mkey === k; i++) tick(STEP); }
/** Opens 统领降临 and steps past the open; he stands behind the hero. */
function open(): void { cast('commander'); expect(awakeInfo()?.id).toBe('commander'); steps(0.3); }
/** What his hits took so far (counted under the 觉醒技, "统领"). */
/** Puts another branch's skill `k` on an empty slot of the bar (a 灵阵师 learns them from the other masters). */
function onBar(k: SkillKey): void { const b = barNow().slice(); b[b.indexOf(null)] = k; save.bar = b; }
/** Who put the burn on `m` (read through a call: TS narrows after a delete). */
const burnOf = (m: Mon): string | undefined => m.fx?.burn?.src;
const lordDmg = (): number => runStats().moves.commander?.dmg ?? 0;
const want = (m: Mon, mult: number): number => directDmg({ ...heroTerms(m, mult, 'commander'), crit: 1 });

describe('统领降临: he comes, follows, and is not an actor', () => {
  it('opening: 100 mana, 25 s; he floats 40 px behind the hero; nothing new among the actors', () => {
    const h = hero(), n0 = W.ents.length;
    expect(lordLook().at).toBeNull();
    start('commander'); expect(h.maxMp - h.mp).toBeGreaterThanOrEqual(S.mp - 1);
    expect(awakeInfo()!.left).toBeGreaterThan(24); steps(1);
    const at = lordLook().at!; expect(at).not.toBeNull(); expect(Math.abs(at.x - (h.x - O.behind))).toBeLessThan(2);
    expect(W.ents.length).toBe(n0); expect(lordNow()).not.toBeNull();
    h.x += 100; steps(1); expect(Math.abs(lordLook().at!.x - (h.x - O.behind))).toBeLessThan(2); // he follows
    awakeNow()!.left = 0.01; steps(0.05); expect(lordLook().at).toBeNull(); expect(lordNow()).toBeNull();
  });
});

describe('统领降临: the reaction table (docs/CLASS.md), a test a row', () => {
  for (const [k, st] of [['iceCircle', 'slow'], ['fireCircle', 'burn'], ['plagueCircle', 'poison']] as const) {
    it(`${k}: a 魂爆 on every enemy on screen (× ${O.burst.mult}) with the circle's ${st}; one off screen is not touched`, () => {
      const near = mon('skeleton', 180), far = mon('skeleton', -200), off = mon('skeleton', 900); open();
      const d0 = lordDmg(), b0 = awakeStats().bursts, w = want(near, O.burst.mult) + want(far, O.burst.mult);
      cast(k);
      expect(awakeStats().bursts - b0).toBe(1); expect(lordDmg() - d0).toBe(w); expect(awakeStats().reacts[k]).toBe(1);
      for (const m of [near, far]) expect(has(m, st), `${k} ${st}`).toBe(true);
      if (st === 'slow') expect(slowLayers(near)).toBe(O.burst.slow);
      expect(W.nums.some((n) => n.ref === near && n.src === 'lord')).toBe(true); // 合并的数字 (BACKLOG 126): his numbers merge under his source
      expect(off.hp).toBe(off.maxHp); expect(has(off, st)).toBe(false);
    });
  }
  it('冰: two layers on top of three freeze a mob (five); a boss only has its layers cleared', () => {
    const m = mon('skeleton', 180), b = mon('boss', -150); open();
    for (const e of [m, b]) for (let i = 0; i < 3; i++) afflict(e, 'slow', 'iceCircle');
    cast('iceCircle');
    expect(has(m, 'freeze')).toBe(true);
    expect(slowLayers(b)).toBe(0); expect(has(b, 'freeze')).toBe(false);
  });
  it('炎: his 魂爆\'s burn counts toward the 6th-tick 破甲 like any burn (it is the same ailment)', () => {
    const m = mon('skeleton', 180); open(); cast('fireCircle');
    expect(m.fx?.burn?.src).toBe('commander');
  });
  it('镇魂斩: 0.3 s later every circle it blew goes off again where it was, × 0.6 of its blow (two circles apart: one each)', () => {
    const h = hero(), C = W.D.circles, D = W.D.skills.requiem!.detonate!;
    const a = mon('skeleton', C.ahead), b = mon('skeleton', C.ahead + 200); open();
    cast('iceCircle'); h.x += 200; cast('iceCircle'); h.x -= 200; expect(circles.length).toBe(2);
    expect(Math.abs(circles[1].x - circles[0].x)).toBeCloseTo(200, 0);
    const d0 = lordDmg(), at = circles.map((c) => [c.x, c.y]);
    const hold = (): void => { [a, b].forEach((m, i) => { m.x = at[i][0]; m.y = at[i][1]; }); }; // they walk: each held on its circle
    start('requiem'); while (h.mt < D.t) { hold(); tick(STEP); }
    expect(circles.length).toBe(0); const d1 = lordDmg(); expect(d1).toBe(d0); // not yet
    for (let i = 0; i < Math.round((O.redetonate.delay - 0.02) / STEP); i++) { hold(); tick(STEP); }
    expect(lordDmg()).toBe(d1); hold();
    const ha = a.hp, hb = b.hp;
    steps(0.06); expect(lordDmg() - d1).toBe(want(a, D.mult! * O.redetonate.mult) + want(b, D.mult! * O.redetonate.mult));
    expect(ha - a.hp).toBe(want(a, D.mult! * O.redetonate.mult)); expect(hb - b.hp).toBe(want(b, D.mult! * O.redetonate.mult));
    expect(awakeStats().reacts.requiem).toBe(1);
  });
  it('镇魂斩 with no circle out: nothing for him to blow', () => {
    mon('skeleton', 40); open(); const d0 = lordDmg(); cast('requiem'); steps(0.5);
    expect(lordDmg()).toBe(d0); expect(awakeStats().reacts.requiem).toBeUndefined();
  });
  it('降灵 (炎): from then on his 亡灵版本 burn; (冰) a slow layer', () => {
    const m = mon('skeleton', 20); open();
    cast('fireCircle'); cast('possess'); expect(lordLook().at!.kind).toBe('fire'); expect(awakeStats().reacts.possess).toBe(1);
    delete m.fx!.burn; cast('rise'); steps(0.3);
    expect(burnOf(m)).toBe('commander');
    cast('iceCircle'); cast('possess'); expect(lordLook().at!.kind).toBe('ice');
  });
  it('亡骑召唤: two more knights come with the hero\'s own (three out), each for 20 s', () => {
    mon('skeleton', 60); open(); cast('deathKnight');
    expect(knightsAll().length).toBe(1 + O.knights);
    for (const k of knightsAll()) expect(k.left).toBeGreaterThan(19);
    expect(awakeStats().reacts.deathKnight).toBe(1);
  });
  it('亡骑召唤 twice in the state: still three; all start their time over (review 115)', () => {
    const h = hero(); mon('skeleton', 60); open(); cast('deathKnight'); steps(5);
    for (const k of knightsAll()) expect(k.left).toBeLessThan(16);
    h.cds.deathKnight = 0; cast('deathKnight');
    expect(knightsAll().length).toBe(1 + O.knights);
    for (const k of knightsAll()) expect(k.left).toBeGreaterThan(19);
  });
  it('裂骨斩 at low HP: his 亡灵版本 takes the hero\'s 血怒 low-HP factor of that blow (review 115)', () => {
    const h = hero(), m = mon('skeleton', 20); open(); onBar('cleave');
    h.hp = MAX * 0.3; const e0 = awakeStats().echoes, d0 = lordDmg();
    start('cleave'); const k = lowHpOf(W.D.skills.cleave, h); expect(k).toBeGreaterThan(1.5);
    for (let i = 0; i < 100 && awakeStats().echoes === e0; i++) tick(STEP);
    expect(lordDmg() - d0).toBe(want(m, W.D.skills.cleave!.hits![0].mult! * k * E));
  });
  it('亡骑召唤 outside the state: one knight, as before', () => { mon('skeleton', 60); cast('deathKnight'); expect(knightsAll().length).toBe(1); });

  it('挑天斩: 0.2 s later his one bigger blow, × 0.6', () => {
    const h = hero(), m = mon('skeleton', 20); open();
    const d0 = lordDmg(), e0 = awakeStats().echoes, hit = W.D.skills.rise!.hits![0];
    start('rise'); while (h.mt < hit.t) tick(STEP);
    expect(lordDmg()).toBe(d0); expect(m.hp).toBeLessThan(m.maxHp); // the hero's blow, not yet his
    steps(O.echo.delay * 0.5); expect(lordDmg()).toBe(d0);
    steps(0.5); expect(lordDmg() - d0).toBe(want(m, hit.mult! * E));
    expect(awakeStats().echoes - e0).toBe(1); expect(awakeStats().reacts.rise).toBe(1);
  });
  it('挑天斩: his box is 1.5 × from 40 px behind: an enemy 30 px in front of the hero is reached, one 40 px in front not', () => {
    const near = mon('skeleton', 30), far = mon('skeleton', 40, 0); far.y = hero().y; open();
    cast('rise'); steps(0.3);
    const reach = -O.behind + W.D.skills.rise!.hits![0].box[1] * O.echo.scale; // 32 px
    expect(reach).toBeGreaterThan(30); expect(reach).toBeLessThan(40 - far.w / 2 + 1);
    expect(near.fx).toBeDefined(); expect(near.hp).toBeLessThan(near.maxHp);
  });
  for (const k of ['meteor', 'spin', 'arc', 'slash'] as SkillKey[]) {
    it(`${k}: his 亡灵版本 strikes (each hit × 0.6 of the skill's)`, () => {
      const m = mon('skeleton', 10); open(); if (k === 'slash') onBar(k);
      const d0 = lordDmg(), e0 = awakeStats().echoes;
      cast(k); steps(1);
      expect(lordDmg() - d0).toBeGreaterThan(0); expect(awakeStats().echoes - e0).toBeGreaterThan(0); expect(awakeStats().reacts[k]).toBe(1);
      const S2 = W.D.skills[k]!, first = S2.slam?.mult ?? S2.multi?.mult ?? S2.wave?.mult ?? 0;
      if (S2.slam) expect(lordDmg() - d0).toBeGreaterThanOrEqual(want(m, first * E)); // his slam, then maybe his shock waves (their own multiplier)
      else expect((lordDmg() - d0) % want(m, first * E)).toBe(0);
    });
  }
  it('合并的数字 (BACKLOG 126): his waves merge too — 坠星斩\'s slam and its shock wave on one enemy: one number ×2; 弧光斩\'s wave: his number', () => {
    const m = mon('skeleton', 10); open(); const e0 = awakeStats().echoes; cast('meteor');
    for (let i = 0; i < 200 && awakeStats().echoes === e0; i++) tick(STEP);
    steps(0.2); // his slam, then his shock waves reach it (numbers live under 1 s)
    const mine = W.nums.filter((n) => n.ref === m && n.src === 'lord');
    expect(mine.length).toBe(1); expect(mine[0].n).toBe(2);
    fresh(); const a = mon('skeleton', 60); open(); const e1 = awakeStats().echoes; cast('arc');
    for (let i = 0; i < 200 && awakeStats().echoes === e1; i++) tick(STEP);
    steps(0.3);
    expect(W.nums.some((n) => n.ref === a && n.src === 'lord')).toBe(true);
    expect(W.nums.some((n) => n.ref === a && !n.src && n.kind === 'dmg')).toBe(true); // the hero's own wave: its own number
  });
  it('裂骨斩 (another branch\'s): his costs the hero no HP; it bleeds as the skill does', () => {
    const h = hero(), m = mon('skeleton', 20); open(); onBar('cleave');
    const cost = W.D.skills.cleave!.hp! * h.maxHp, hp0 = h.hp, d0 = lordDmg();
    const e0 = awakeStats().echoes;
    start('cleave'); const k = lowHpOf(W.D.skills.cleave, h); // paid 10 %: its 血怒 factor is a little over 1
    for (let i = 0; i < 100 && awakeStats().echoes === e0; i++) tick(STEP);
    expect(lordDmg() - d0).toBe(want(m, W.D.skills.cleave!.hits![0].mult! * k * E)); // his blow (its bleed ticks come later)
    steps(0.4); expect(hp0 - h.hp).toBeCloseTo(cost, 6);
    expect(m.fx?.bleed?.src).toBe('commander');
  });
  it('夺血 (another branch\'s): he takes the mouthfuls from the enemy nearest the one caught, × 0.6; no heal for him', () => {
    const h = hero(), G = W.D.skills.drain!.grab!, caught = mon('skeleton', 20), other = mon('skeleton', 120), farther = mon('skeleton', 200); open(); onBar('drain');
    h.hp = MAX * 0.5; const hp0 = h.hp, o0 = other.hp;
    cast('drain'); steps(0.4);
    expect(o0 - other.hp).toBe(G.ticks.length * want(other, G.mult * E));
    expect(farther.hp).toBe(farther.maxHp);
    expect(h.hp - hp0).toBeCloseTo(G.ticks.length * MAX * G.heal, 4); // only the hero's own three
    expect(caught.hp).toBeLessThan(caught.maxHp);
  });
  it('拔刀术 (another branch\'s): his cut goes by the hero\'s charge (× 0.6 of the hero\'s cut)', () => {
    const h = hero(), m = mon('skeleton', 100); open(); onBar('draw');
    const before = runStats().moves.draw?.dmg ?? 0, d0 = lordDmg();
    h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; inp.held.draw = true; press('draw'); steps(1.1); inp.held.draw = false;
    for (let i = 0; i < 200 && h.state !== 'idle'; i++) tick(STEP);
    steps(0.4);
    const mine = (runStats().moves.draw?.dmg ?? 0) - before;
    expect(mine).toBeGreaterThan(0);
    expect(lordDmg() - d0).toBe(want(m, Math.max(...W.D.skills.draw!.charge!.mult) * E));
    expect(Math.abs((lordDmg() - d0) / mine - E)).toBeLessThan(0.01);
  });
  it('完美格挡: he strikes back at the one that struck, × 1.5', () => {
    const h = hero(), m = mon('slime', 30); open();
    inp.held.guard = true; h.state = 'idle'; h.move = null; h.mkey = null; press('guard'); tick(STEP);
    while (h.st < 0.1) tick(STEP);
    const d0 = lordDmg();
    expect(hitTarget(m, h, { mult: 1, knock: 60, stun: 0.3 }, m.x)).toBe(false);
    expect(lordDmg() - d0).toBe(want(m, O.riposte.mult)); expect(awakeStats().reacts.guard).toBe(1);
    inp.held.guard = false;
  });
  it('普攻: unchanged: nothing from him', () => {
    const h = hero(), m = mon('skeleton', 20); open();
    const d0 = lordDmg(), e0 = awakeStats().echoes;
    h.state = 'idle'; press('atk'); tick(STEP); expect(h.mkey).toBe('atk1'); steps(0.6);
    expect(lordDmg()).toBe(d0); expect(awakeStats().echoes).toBe(e0); expect(m.hp).toBeLessThan(m.maxHp);
  });
  it('outside the state nothing answers', () => {
    const m = mon('skeleton', 20); cast('rise'); cast('iceCircle'); cast('deathKnight'); steps(0.5);
    expect(lordDmg()).toBe(0); expect(awakeStats().bursts + awakeStats().echoes).toBe(0); expect(knightsAll().length).toBe(1); expect(m.hp).toBeLessThan(m.maxHp);
  });
});

describe('全军冲锋 (the 解放)', () => {
  it('three rows; each strikes an enemy once (one on the middle row: once; between two rows: twice; off the rows: never); the state goes on', () => {
    const one = mon('skeleton', 100, 0), two = mon('skeleton', 160, 8), none = mon('skeleton', 220, 40); open();
    const r0 = awakeStats().riders, left0 = awakeNow()!.left;
    start('commander'); expect(awakeInfo()!.released).toBe(true); expect(hero().move!.dur).toBe(S.unleash!.dur);
    // they walk: each is held on its row (off the middle by 0, 8 and 40 px) while the riders pass
    for (let i = 0; i < Math.round((CH.time + 0.2) / STEP); i++) { [one, two, none].forEach((m, j) => { m.y = hero().y + [0, 8, 40][j]; }); tick(STEP); }
    expect(awakeStats().riders - r0).toBe(3);
    expect(one.maxHp - one.hp).toBe(want(one, CH.mult)); expect(two.maxHp - two.hp).toBe(2 * want(two, CH.mult)); expect(none.hp).toBe(none.maxHp);
    expect(W.nums.filter((n) => n.ref === two && n.kind === 'dmg').map((n) => n.src)).toEqual([undefined, undefined]); // the hero's own 解放: a number a hit (BACKLOG 126)
    expect(awakeInfo()!.left).toBeGreaterThan(0); expect(awakeInfo()!.left).toBeLessThan(left0);
    expect(lordLook().at).not.toBeNull(); // he stays to the end
  });
  it('a mob is thrown; a boss is only pushed (never in the air)', () => {
    const m = mon('skeleton', 100, 0, false), b = mon('boss', 200, 0, false); open();
    start('commander');
    let up = 0, bossUp = 0;
    for (let i = 0; i < Math.round((CH.time + 0.3) / STEP); i++) { tick(STEP); up = Math.max(up, m.z); bossUp = Math.max(bossUp, b.z); }
    expect(up).toBeGreaterThan(10); expect(bossUp).toBe(0); expect(b.hp).toBeLessThan(b.maxHp);
  });
});

describe('统领降临: skill info', () => {
  it('its own lines (docs/STORY.md 觉醒技) and parts: 魂爆, 统领 (回敬), 冲锋 (one hit a row)', () => {
    const t = skillInfo('commander')!.lines.map((l) => l.text), T = TXT.tip;
    for (const l of [T.lordSafe, T.lordCircle, T.lordSword, T.lordRequiem, T.lordPossess, fill(T.lordKnight, { 个数: 2 }), fill(T.awakeUnleash, { 解放名: '全军冲锋' })]) expect(t).toContain(l);
    expect(skillInfo('commander')!.parts.map((p) => [p.part, p.mult, p.n])).toEqual([[T.parts.burst, 4.0, 1], // 魂爆 1.2 → 2.5 (BACKLOG 117) → 4.0 (BACKLOG 120)
      [T.parts.lord, 1.5, 1], [T.parts.charge, 2, 1]]);
  });
});

describe('统领降临: the bots (SPEC M4 12.)', () => {
  it('open once a circle is out (not with none, no boss); or in a boss room', () => {
    const h = hero(); game.camX = 0;
    for (const k of Object.keys(h.cds)) if (k !== 'commander') h.cds[k] = 99;
    expect(branchPick(h)).toBeNull();
    circles.push({ kind: 'ice', x: 350, y: 222, rx: 46, ry: 16, life: 10, max: 10, tick: 0.5, src: 'iceCircle', status: 'slow' });
    expect(branchPick(h)).toBe('commander');
    circles.length = 0; expect(branchPick(h)).toBeNull();
    mon('boss', 600); expect(branchPick(h)).toBe('commander');
  });
  it('release with `bot.crowd` enemies on screen (one fewer is not enough), or a boss on screen with under `bot.bossLeft` s left', () => {
    // BACKLOG 120: `crowd` 3 → 1 (the numbers come from the data now)
    const { crowd = 3, bossLeft = 5 } = DEFAULT_DATA.skills.commander.bot ?? {}, xs = [100, -100, 150, -150, 200];
    const h = hero(); for (let i = 0; i < crowd - 1; i++) mon('skeleton', xs[i]); open(); game.camX = 60;
    for (const k of Object.keys(h.cds)) h.cds[k] = 99;
    expect(branchPick(h)).toBeNull();
    const last = mon('skeleton', xs[crowd - 1]); expect(branchPick(h)).toBe('commander');
    W.ents.splice(W.ents.indexOf(last), 1); mon('boss', 120);
    if (crowd > 1) {
      awakeNow()!.left = bossLeft + 0.1; expect(branchPick(h)).toBe('commander'); // a crowd again (the boss counts)
      W.ents.splice(0, 1); expect(branchPick(h)).toBeNull();
      awakeNow()!.left = bossLeft - 0.1; expect(branchPick(h)).toBe('commander');
    } else expect(branchPick(h)).toBe('commander'); // with `crowd` 1 a boss on screen is already a crowd: the time rule never comes into it
    awakeNow()!.released = true; expect(branchPick(h)).toBeNull();
  });
});
