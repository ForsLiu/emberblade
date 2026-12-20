// BACKLOG 135 (SPEC M5 8., 套装总表, 史诗总表): 血刃's own gear. 血誓部 (暴走: a shorter cooldown and casting again in it →
// layers → the tied enemies' defense down with the hero's), 狼牙 (鲜血链接: a sip every second → three lines, the share
// split, one line alone 60 %), 饮血者 (every third heal a hit brings, a ring of blood) and 饿狼 (夺血 catches three). Each
// count works and one piece fewer does not; the two "who wins" rules (狼牙 3 件's 60 % and 血星's are not added; 血誓部 2
// 件 without 3 件 only starts the time over); only 血刃 can wear them.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { epicNow, setsNow, skillCd } from '../../src/logic/sets';
import { frenzyBuff, frenzyOf, frenzyStacks, frenzyTickHp, layerTime, linkDefCut } from '../../src/logic/frenzy';
import { linkedAll, linkShare, shareNow } from '../../src/logic/bloodLink';
import { drainBuff, buffOf, grabNow } from '../../src/logic/drain';
import { healHero } from '../../src/logic/blood';
import { drinkerNow } from '../../src/logic/drinker';
import { payCost } from '../../src/logic/ways';
import { awakeInfo } from '../../src/logic/awake';
import { branchPick, drainNear, rangedPick } from '../../src/logic/branchBot';
import { heroTerms } from '../../src/logic/damage';
import { runStats } from '../../src/logic/stats';
import { gearSkillLines } from '../../src/logic/gearInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { resetDojo } from '../../src/logic/dojo';
import { dropItem, pickup } from '../../src/logic/loot';
import { gainExp } from '../../src/logic/level';
import { TXT, fill } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

const OATH = ['血誓部的熊皮甲', '血誓部的毛皮裤', '血誓部的骨盔', '血誓部的雪地靴', '血誓部的缠血绷带'];
const FANG = ['狼牙手串', '头狼的牙坠', '狼牙骨戒'];
const MAX = 1e6;
const hero = () => W.hero!;
const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function put(...names: string[]): void {
  for (const n of names) { save.bag.push({ id: id(n), lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id(n)].slot] = save.bag.length - 1; }
}
function fresh(b: BranchId | null = 'blood'): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(135); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp = 1e5;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); fresh(); }); // no crit, no dodge
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

const steps = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** A still monster `dx` px in front of the hero with 1e7 HP and no defense (or `def`). */
function mon(kind: MonKind, dx: number, dy = 0, def = 0): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = def; m.km = 0; m.lm = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
/** Holds the monsters still. */
const still = (): void => { for (const m of W.ents) { m.vx = 0; m.vy = 0; m.cd = 99; if (m.state !== 'hurt') m.state = 'idle'; } };
/** Presses skill `k` standing, facing right, and steps until its move has started. */
function start(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
}
/** Casts skill `k` and steps until its move is over. */
function cast(k: SkillKey): void { start(k); for (let i = 0; i < 300 && hero().mkey === k; i++) { still(); tick(STEP); } }
/** Casts 暴走 again (its cooldown cleared: the test is about what a cast does, not when one can). */
const frenzy = (): void => cast('frenzy');
const base = () => frenzyOf(W.D.skills.frenzy)!;

describe('血誓部 (暴走)', () => {
  it('2 件: the cooldown 30 → 11 s (BACKLOG 144; in the fight and the skill info); 1 件 none', () => {
    put(OATH[0]); expect(setsNow().bloodOath).toEqual({ n: 1, on: 0 });
    expect(skillCd('frenzy', 30)).toBeCloseTo(skillCd('cleave', 30), 9); // just the cooldown cut, like any skill
    put(OATH[1]); expect(setsNow().bloodOath.on).toBe(2);
    expect(W.D.sets.bloodOath.bonus['2']!.cd).toBe(11);
    expect(skillCd('frenzy', 30)).toBeCloseTo(skillCd('cleave', 11), 9);
    mon('skeleton', 40); frenzy();
    expect(hero().cds.frenzy).toBeGreaterThan(skillCd('frenzy', 30) - 1);
    expect(skillInfo('frenzy')!.cd).toBeCloseTo(skillCd('frenzy', 30), 9);
    expect(skillCd('frenzy', 30)).toBeLessThan(base().time); // shorter than the buff: it can be cast again in it
  });
  it('2 件 without 3 件: casting again in 暴走 only starts the time over (no layer)', () => {
    put(...OATH.slice(0, 2)); mon('skeleton', 40);
    frenzy(); steps(5); const left = frenzyBuff()!.left;
    expect(left).toBeLessThan(base().time - 4);
    frenzy();
    expect(frenzyStacks()).toBe(1);
    expect(frenzyBuff()!.left).toBeGreaterThan(left + 4);
    expect(frenzyBuff()!.dmg).toBeCloseTo(base().dmg, 9);
  });
  it('3 件: each cast in 暴走 one more layer; three layers: 增伤 0.2 × 1.4, the speeds, drain and defense cut too; each layer 24 s', () => {
    put(...OATH.slice(0, 3)); mon('skeleton', 40);
    const b = base();
    frenzy(); expect(frenzyStacks()).toBe(1); expect(frenzyBuff()!.dmg).toBeCloseTo(b.dmg, 9);
    expect(frenzyBuff()!.left).toBeGreaterThan(b.time * 1.2 - 1); expect(layerTime(b.time)).toBeCloseTo(b.time * 1.2, 9);
    frenzy(); expect(frenzyStacks()).toBe(2); expect(frenzyBuff()!.dmg).toBeCloseTo(b.dmg * 1.2, 9);
    frenzy(); expect(frenzyStacks()).toBe(3);
    const f = frenzyBuff()!;
    expect(f.dmg).toBeCloseTo(b.dmg * 1.4, 9); expect(f.aspd).toBeCloseTo(b.aspd * 1.4, 9); expect(f.ms).toBeCloseTo(b.ms * 1.4, 9);
    expect(f.def).toBeCloseTo(b.def * 1.4, 9); expect(f.drain).toBeCloseTo(b.drain * 1.4, 9);
    expect(frenzyTickHp(hero(), f)).toBeCloseTo(MAX * b.drain * 1.4, 6);
    if (b.dmg === 0.2) expect(f.dmg).toBeCloseTo(0.28, 9);
    // the skill info writes one layer's time (the fight's function) and one layer's gains
    expect(skillInfo('frenzy')!.lines.map((l) => l.text).join('\n')).toContain(fill(TXT.tip.frenzyDmg, { 秒: String(Number(layerTime(b.time).toFixed(1))), 百分比: String(Number((b.dmg * 100).toFixed(1))) }));
  });
  it('3 件 (BACKLOG 144): cast again each time the 11 s cooldown is up (the cooldown really waited), three layers stand at once', () => {
    put(...OATH.slice(0, 3)); mon('skeleton', 40); const h = hero();
    for (let n = 1; n <= 3; n++) {
      if (n > 1) { for (let i = 0; i < 60 * 30 && (h.cds.frenzy ?? 0) > 0; i++) { still(); tick(STEP); } }
      start('frenzy'); expect(h.cds.frenzy).toBeGreaterThan(10); for (let i = 0; i < 300 && h.mkey === 'frenzy'; i++) { still(); tick(STEP); }
      expect(frenzyStacks(), `cast ${n}`).toBe(n);
    }
    expect(skillCd('frenzy', 30) * 2).toBeLessThan(layerTime(base().time)); // two cooldowns fit in one layer's 24 s
  });
  it('3 件: a layer whose time is up falls off and the effect goes down with it; the last one ends 暴走', () => {
    put(...OATH.slice(0, 3)); mon('skeleton', 40);
    const b = base(), life = layerTime(b.time);
    frenzy(); const t0 = game.time; steps(4); frenzy(); expect(frenzyStacks()).toBe(2);
    steps(life - (game.time - t0) + 0.1); // the first layer is out
    expect(frenzyStacks()).toBe(1); expect(frenzyBuff()!.dmg).toBeCloseTo(b.dmg, 9);
    steps(4.2);
    expect(frenzyBuff()).toBeNull();
  });
  it('5 件: in 暴走 the tied enemy\'s defense goes down as much as the hero\'s (layers counted); untied ones and after the snap not', () => {
    const m = mon('skeleton', 60, 0, 100), far = mon('skeleton', -150, 0, 100);
    for (const n of [4, 5]) {
      fresh(); put(...OATH.slice(0, n));
      const a = mon('skeleton', 60, 0, 100), o = mon('skeleton', -150, 0, 100);
      frenzy(); cast('bloodLink');
      expect(linkedAll()).toEqual([a]);
      const cut = frenzyBuff()!.def;
      expect(linkDefCut(a)).toBeCloseTo(n === 5 ? cut : 0, 9);
      expect(linkDefCut(o)).toBe(0);
      if (n === 5) {
        const t = heroTerms(a, 1, 'cleave'), u = heroTerms(o, 1, 'cleave');
        expect(t.def).toBeCloseTo(100 * (1 - cut), 6); expect(u.def).toBeCloseTo(100, 6);
        a.hp = 0; a.dead = true; tick(STEP);
        expect(linkDefCut(a)).toBe(0);
      }
    }
    void m; void far;
  });
});

describe('狼牙 (鲜血链接)', () => {
  it('2 件: tied, every second the enemy loses 1 % of the hero\'s max HP and the hero gets it back; a boss too; untied it stops', () => {
    for (const kind of ['skeleton', 'boss'] as const) {
      fresh(); put(...FANG.slice(0, 2));
      const m = mon(kind, 60); cast('bloodLink'); expect(linkedAll()).toEqual([m]);
      const hp0 = m.hp; hero().hp = MAX / 2; const h0 = hero().hp;
      steps(1.02);
      expect(hp0 - m.hp).toBeCloseTo(MAX * 0.01, 0);
      expect(hero().hp - h0).toBeCloseTo(MAX * 0.01, 0);
      steps(1);
      expect(hp0 - m.hp).toBeCloseTo(MAX * 0.02, 0);
      expect(runStats().gear['狼牙'].dmg).toBeCloseTo(MAX * 0.02, 0);
      steps(20); const after = m.hp; steps(2); expect(m.hp).toBe(after); // the 15 s are over: no more sips
    }
  });
  it('the enemies taken out of the room (修炼场 全部清掉): the lines snap, no more sips', () => {
    put(...FANG); mon('skeleton', 40); mon('skeleton', 80);
    cast('bloodLink'); expect(linkedAll()).toHaveLength(2);
    for (const m of W.ents) m.remove = true; // what 全部清掉 (dojoFoes.clearFoes) does to the ones it put down
    tick(STEP);
    expect(linkedAll()).toEqual([]);
    const g = runStats().gear['狼牙']?.n ?? 0, h0 = hero().hp; steps(2.05);
    expect(runStats().gear['狼牙']?.n ?? 0).toBe(g); expect(hero().hp).toBeLessThanOrEqual(h0);
    expect(linkShare(1000)).toBe(0);
  });
  it('the skill info\'s share: 40 % with 3 件 (three lines), 60 % shown on the set\'s line', () => {
    put(...FANG);
    const want = fill(TXT.tip.linkShare, { 百分比: String(W.D.skills.bloodLink!.link!.share * 100) });
    expect(skillInfo('bloodLink')!.lines.map((l) => l.text).join('\n')).toContain(want);
  });
  it('1 件: no sip', () => {
    put(FANG[0]); const m = mon('skeleton', 60); cast('bloodLink');
    const hp0 = m.hp; steps(2.05); expect(m.hp).toBe(hp0);
  });
  it('3 件: one cast ties the nearest 3 in reach; a loss is split three ways (40 % in all); one tied alone 60 %', () => {
    put(...FANG); const p = W.D.skills.bloodLink!.link!;
    const ms = [mon('skeleton', 40), mon('skeleton', 80), mon('skeleton', 120), mon('skeleton', 160)];
    cast('bloodLink');
    expect(linkedAll()).toEqual(ms.slice(0, 3));
    const hp0 = ms.map((m) => m.hp);
    payCost(hero(), 3000);
    for (let i = 0; i < 3; i++) expect(hp0[i] - ms[i].hp).toBe(Math.round(3000 * p.share / 3));
    expect(ms[3].hp).toBe(hp0[3]);
    expect(shareNow(p, 3)).toBeCloseTo(p.share, 9);
    // two of them fall: the one left takes 60 %
    ms[0].hp = 0; ms[0].dead = true; ms[1].hp = 0; ms[1].dead = true; tick(STEP);
    expect(linkedAll()).toEqual([ms[2]]);
    const h2 = ms[2].hp; expect(linkShare(1000)).toBe(600); expect(h2 - ms[2].hp).toBe(600);
  });
  it('2 件 without 3 件: one line, 40 %', () => {
    put(...FANG.slice(0, 2)); const ms = [mon('skeleton', 40), mon('skeleton', 80)];
    cast('bloodLink'); expect(linkedAll()).toEqual([ms[0]]);
    expect(linkShare(1000)).toBe(400);
  });
  it('3 件 in 血星: one line alone is 60 %, not 60 % + 血星\'s 60 %', () => {
    put(...FANG); const m = mon('skeleton', 60);
    cast('bloodStar'); expect(awakeInfo()?.id).toBe('bloodStar');
    cast('bloodLink'); expect(linkedAll()).toEqual([m]);
    const st = W.D.skills.bloodStar!.awaken!.star!.linkShare;
    expect(shareNow(W.D.skills.bloodLink!.link!, 1)).toBeCloseTo(Math.max(0.6, st), 9);
    expect(linkShare(1000)).toBe(Math.round(1000 * Math.max(0.6, st)));
  });
});

describe('饮血者', () => {
  beforeEach(() => put('饮血者'));
  it('the third heal a hit brings bursts a ring of blood (90 px); the second does not; it strikes in, not out', () => {
    expect(epicNow()).toBe('bloodDrinker');
    const r = W.D.epics.bloodDrinker.r, inn = mon('skeleton', r * 0.97), out = mon('skeleton', r * 1.03), h = hero();
    h.hp = MAX / 2;
    healHero(h, 10); healHero(h, 10);
    expect(drinkerNow().bursts).toBe(0); expect(runStats().gear['饮血者']).toBeUndefined();
    healHero(h, 10);
    expect(drinkerNow().bursts).toBe(1);
    expect(inn.hp).toBeLessThan(inn.maxHp); expect(out.hp).toBe(out.maxHp);
    expect(runStats().gear['饮血者'].n).toBe(1);
    healHero(h, 10); healHero(h, 10); healHero(h, 10);
    expect(drinkerNow().bursts).toBe(2);
  });
  it('the heals of hits count: 夺血\'s three mouthfuls and the 饮血 of each (six heals) make two rings', () => {
    mon('skeleton', 20); hero().hp = MAX / 2;
    cast('drain');
    expect(drinkerNow().n).toBe(6); expect(drinkerNow().bursts).toBe(2);
  });
  it('狼牙\'s sips, a potion-like heal (hit = false) and a level up do not count', () => {
    fresh(); put('饮血者', ...FANG.slice(0, 2)); const h = hero(); h.hp = MAX / 2;
    mon('skeleton', 60); cast('bloodLink'); steps(3.05);
    expect(h.hp).toBeGreaterThan(MAX / 2);
    expect(drinkerNow().n).toBe(0);
    healHero(h, 10, false); expect(drinkerNow().n).toBe(0);
  });
  it('a potion and a level up do not count; 一键复位 starts the count over', () => {
    const h = hero(); h.hp = MAX / 2;
    healHero(h, 10); healHero(h, 10); expect(drinkerNow().n).toBe(2);
    dropItem('hp', 0, h); pickup(W.items[W.items.length - 1]);
    gainExp(1e7, 'kill');
    expect(drinkerNow().n).toBe(2);
    resetDojo(); expect(drinkerNow().n).toBe(0);
    healHero(hero(), 10); healHero(hero(), 10); expect(drinkerNow().bursts).toBe(0);
  });
  it('another weapon: no count', () => {
    fresh(); const h = hero(); healHero(h, 10); healHero(h, 10); healHero(h, 10);
    expect(drinkerNow()).toMatchObject({ n: 0, bursts: 0 });
  });
});

describe('饿狼 (夺血)', () => {
  beforeEach(() => put('饿狼'));
  /** Grabs with `n` enemies in front (one deeper than the box's own depth); returns what one mouthful healed in all. */
  function grab(n: number): { heal: number; str: number } {
    fresh(); put('饿狼');
    (W.D.branches.blood.core as { leech?: number }).leech = 0; // only the mouthfuls' own heals
    const g = W.D.skills.drain!.grab!, d = g.box[2];
    const at: [number, number][] = [[20, 0], [24, d * 1.5], [28, -d * 1.5]];
    for (let i = 0; i < n; i++) mon('skeleton', at[i][0], at[i][1]);
    const h = hero(); h.hp = MAX / 2; const h0 = h.hp;
    start('drain'); for (let i = 0; i < 200 && hero().mkey === 'drain'; i++) { still(); tick(STEP); }
    return { heal: (h.hp - h0) / g.ticks.length, str: drainBuff()?.str ?? 0 };
  }
  it('catches the nearest 3 (its box twice as deep); each mouthful heals for each; strength × the number caught', () => {
    const g = W.D.skills.drain!.grab!, one = buffOf(W.D.skills.drain!).str;
    for (const n of [1, 2, 3]) {
      const r = grab(n);
      expect(r.heal).toBeCloseTo(MAX * g.heal * n, 0);
      expect(r.str).toBeCloseTo(one * n, 9);
    }
  });
  it('grabNow has one hand per enemy caught', () => {
    const d = W.D.skills.drain!.grab!.box[2];
    mon('skeleton', 20); mon('skeleton', 24, d * 1.5); mon('skeleton', 28, -d * 1.5); mon('skeleton', 30);
    start('drain'); for (let i = 0; i < 30 && !grabNow(); i++) tick(STEP);
    expect(grabNow()!.ms).toHaveLength(3);
  });
  it('without 饿狼: one, and not one past the box\'s own depth', () => {
    fresh(); const d = W.D.skills.drain!.grab!.box[2];
    mon('skeleton', 24, d * 1.5); mon('skeleton', 20);
    start('drain'); for (let i = 0; i < 30 && !grabNow(); i++) tick(STEP);
    expect(grabNow()!.ms).toHaveLength(1);
  });
  it('in 血星 each mouthful still heals × 2 for each one caught', () => {
    const g = W.D.skills.drain!.grab!, d = g.box[2];
    cast('bloodStar'); expect(awakeInfo()?.id).toBe('bloodStar');
    mon('skeleton', 20); mon('skeleton', 24, d * 1.5);
    const h = hero(); h.hp = MAX / 2; const h0 = h.hp, c0 = hero().hp;
    start('drain'); const paid = c0 - hero().hp; // 血星: the mana cost is paid in HP
    for (let i = 0; i < 200 && hero().mkey === 'drain'; i++) { still(); tick(STEP); }
    const mul = W.D.skills.bloodStar!.awaken!.star!.drainHeal;
    expect(h.hp - h0 + paid).toBeGreaterThanOrEqual(MAX * g.heal * 2 * mul * g.ticks.length - 1);
  });
  it('the skill info carries the 饿狼 line', () => {
    expect(gearSkillLines('drain').join('')).toContain('饿狼');
  });
});

describe('only 血刃 wears them', () => {
  it('in another branch the sets do not count and the 史诗 does nothing', () => {
    fresh('saint'); put(...OATH, ...FANG);
    expect(setsNow().bloodOath).toBeUndefined(); expect(setsNow().wolfFang).toBeUndefined();
    fresh('rune'); put('饮血者'); expect(epicNow()).toBeNull();
    fresh(null); put('饿狼'); expect(epicNow()).toBeNull();
  });
});

describe('the bot', () => {
  it('血誓部 2 件: in 暴走, casts it again as soon as it is ready with an enemy around, whatever the HP', () => {
    put(...OATH.slice(0, 2)); mon('skeleton', 40);
    const ready = (): void => { const h = hero(); h.hp = MAX * 0.2; for (const k in h.cds) h.cds[k] = 99; h.cds.frenzy = 0; h.state = 'idle'; };
    frenzy(); ready();
    expect(branchPick(hero())).toBe('frenzy');
    fresh(); mon('skeleton', 40); frenzy(); ready();
    expect(branchPick(hero())).not.toBe('frenzy');
  });
  it('鲜血链接 (BACKLOG 144): in 暴走 with 2 or more in front, or 1 while a boss is in the room; 1 mob alone or out of 暴走 not', () => {
    const lk = W.D.skills.bloodLink.bot!;
    expect(lk.frenzy).toBe(2); expect(lk.boss).toBe(1);
    const ready = (): void => { const h = hero(); for (const k in h.cds) h.cds[k] = 99; h.cds.bloodLink = 0; h.state = 'idle'; h.face = 1; };
    mon('skeleton', 60); frenzy(); ready();
    expect(branchPick(hero())).not.toBe('bloodLink');
    mon('skeleton', 120); ready(); expect(branchPick(hero())).toBe('bloodLink');
    fresh(); mon('skeleton', 60); mon('boss', -300); frenzy(); ready(); // the boss behind, out of the line's reach
    expect(branchPick(hero())).toBe('bloodLink');
    fresh(); mon('skeleton', 60); mon('skeleton', 120); ready(); // not in 暴走
    expect(branchPick(hero())).not.toBe('bloodLink');
    // on the way in (the walking bot's rangedPick) only with 狼牙 3 件: the chapter's levels stay as they were without it
    frenzy(); ready(); expect(rangedPick(hero())).toBeNull();
    put(...FANG); ready(); expect(rangedPick(hero())).toBe('bloodLink');
  });
  it('饿狼: 夺血 only with 2 or more in front', () => {
    put('饿狼'); const h = hero(); h.hp = MAX * 0.1;
    mon('skeleton', 20); expect(drainNear(h)).toBe(false);
    mon('skeleton', 24); expect(drainNear(h)).toBe(true);
  });
});
