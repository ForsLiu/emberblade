// BACKLOG 90 (SPEC M3.6 7.): 暴走 — pays 5 % of max HP, roars (enemies within 130 px ahead or behind are dragged to 20 px
// in front, at most 50 px; an elite half as far, a boss not at all; a 0.5 × hit), in armor the whole move; then for 20 s
// HP runs out 0.6 % every 0.5 s (1.2 % a second, down to 1), defense −30 %, "deal more" +20 % (added to 血怒's), the three
// speeds +15 %. Cooldown 30 s. 信仰 by docs/GROWTH.md (time longer, gains bigger; the drain and the defense cut only last longer).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { setAttrs } from '../../src/logic/dojo';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf, moveArmor } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { heroStats } from '../../src/logic/heroStats';
import { heroUp, monTerms } from '../../src/logic/damage';
import { cdOf, heroSpeeds } from '../../src/logic/pace';
import { rageUp } from '../../src/logic/blood';
import { frenzyBuff, frenzyOf } from '../../src/logic/frenzy';
import { branchPick } from '../../src/logic/branchBot';
import { tidyBar, keyLabel } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: 'blood', cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(90); resetRun(); tidyBar(); game.wave = 99; game.cleared = true;
  W.hero!.x = 300; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); game.dojo = null; });

const hero = () => W.hero!;
const S = () => W.D.skills.frenzy!;
const P = () => S().pull!;
const B = () => S().buff!;
function mon(kind: MonKind, x: number, y = 222, state = 'idle'): Mon {
  const m = makeMon(kind, x, y, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, state); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
/** Casts 暴走 and steps until the roar has gone off (the buff is on); at most 1 s. */
function roar(): void { cast(); for (let i = 0; i < 60 && !frenzyBuff(); i++) tick(STEP); expect(frenzyBuff()).not.toBeNull(); }
function steps(n: number): void { for (let i = 0; i < n; i++) tick(STEP); }
const at = (s: number): number => Math.round(s / STEP);
function cast(): void { const h = hero(); h.mp = h.maxMp; h.cds.frenzy = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press('frenzy'); }
/** Sets the hero's 信仰 to `fai` (class base, nothing per level or from the branch). */
/** The hero's physical defense against a monster hit, with 400 of it lent for the moment (the 修炼场's attribute changes). */
function heroDef(): number {
  game.dojo = { attrs: { pdef: 400 } } as never; const d = monTerms({ team: 1, atk: 10, lv: 1 }, 1, W.hero).def; game.dojo = null; return d;
}
function faith(fai: number): void { const C = W.D.growth.cls[save.cls]; C.base.fai = fai; C.perLv.fai = 0; for (const b of Object.values(C.branch)) b.fai = 0; }

describe('暴走: paying and the roar', () => {
  it('pays 5 % of max HP on the cast; cooldown 30 s', () => {
    const h = hero(); h.hp = h.maxHp;
    cast(); tick(STEP);
    expect(h.mkey).toBe('frenzy');
    expect(h.maxHp - h.hp).toBe(Math.round(h.maxHp * 0.05));
    expect(h.cds.frenzy).toBeCloseTo(cdOf(30), 6); // set on the cast, counting down from the next step
    expect(S().cd).toBe(30);
  });

  it('drags a mob to 20 px in front (at most 50 px), an elite half as far, a boss not at all; each takes a 0.5 × hit', () => {
    const h = hero();
    const near = mon('skeleton', 340), far = mon('skeleton', 420), behind = mon('skeleton', 240), elite = mon('golem', 200, 236), out = mon('skeleton', 470);
    const boss = mon('boss', 210, 222);
    // where they stand on the step before the roar (they walk up meanwhile)
    let x0 = { far: 0, behind: 0, elite: 0, boss: 0 };
    cast(); for (let i = 0; i < 60 && !frenzyBuff(); i++) { x0 = { far: far.x, behind: behind.x, elite: elite.x, boss: boss.x }; tick(STEP); }
    const bossAt = boss.x; // a boss is not dragged (and not held: it goes on afterwards)
    expect(Math.abs(far.x - x0.far)).toBeLessThan(25); // on the roar's step it has only started to slide in (docs/ART.md 跟着往里滑)
    steps(at(P().slide + 0.1)); // the slide, plus the hit-stop the roar's hits put in
    // within 1 px: the rest of the step (bodies pushing apart) may nudge them
    const near1 = (a: number, b: number) => expect(Math.abs(a - b), `${a} vs ${b}`).toBeLessThan(1);
    near1(near.x, h.x + 20); // 40 px away: pulled the 20 px it needs
    near1(far.x, x0.far - 50); // 120 px away: only 50
    near1(behind.x, x0.behind + 50); // behind the hero: pulled toward the front, at most 50
    near1(elite.x, x0.elite + 25); // an elite: half
    near1(bossAt, x0.boss); // a boss stays
    expect(out.hp).toBe(out.maxHp); // 170 px away at the start: out of reach, not hit
    for (const m of [near, far, behind, elite, boss]) expect(m.hp, m.kind).toBeLessThan(m.maxHp);
    expect(runStats().moves.frenzy.name).toBe('暴走');
    expect(P().mult).toBe(0.5); expect([P().range, P().depth, P().dist, P().stop, P().elite, P().boss]).toEqual([130, 40, 50, 20, 0.5, 0]);
  });

  it('a boss is not held in place while the others slide (review 90: its charge goes on as it would)', () => {
    const boss = mon('boss', 330); mon('skeleton', 360);
    roar();
    boss.x += 6; const x = boss.x; tick(STEP); // something else moves it (its own charge): nothing puts it back
    expect(Math.abs(boss.x - x)).toBeLessThan(3);
  });

  it('skill range +100 % doubles the reach (前后 and 纵深), not the drag: a skeleton 200 px off is pulled 50 px and hit', () => {
    startDojo('town'); save.branch = 'blood'; save.lv = 20; tidyBar(); setAttrs({ range: 1 }); // the 修炼场's attribute change
    W.ents = W.ents.filter((e) => e.kind !== 'post');
    const h = hero(); h.y = 222; const m = mon('skeleton', h.x + 200, 222 + 60); let x0 = 0; // 60 px off the row: inside 40 × 2
    cast(); for (let i = 0; i < 60 && !frenzyBuff(); i++) { x0 = m.x; tick(STEP); }
    expect(frenzyBuff()).not.toBeNull();
    steps(at(P().slide + 0.1));
    expect(m.hp).toBeLessThan(m.maxHp);
    expect(Math.abs(m.x - (x0 - 50))).toBeLessThan(1);
  });

  it('is in armor the whole move, and statusOf says so every step', () => {
    const h = hero(); h.inv = 0;
    cast(); tick(STEP);
    let n = 0;
    while (h.mkey === 'frenzy') { expect(statusOf(h)).toBe(moveArmor(S().armor, h.mt) ? 'armor' : null); expect(statusOf(h)).toBe('armor'); n++; tick(STEP); }
    expect(n).toBeGreaterThan(20);
    expect(S().armor).toBe(true);
  });
});

describe('暴走: the buff', () => {
  it('HP runs out 1.2 % a second (0.6 % each 0.5 s), stops at 1; counted as 代价', () => {
    const h = hero(); h.hp = h.maxHp;
    roar();
    const hp0 = h.hp, spent0 = runStats().branch.hpSpent;
    steps(at(5));
    const per = Math.round(h.maxHp * 0.006);
    expect(hp0 - h.hp).toBeCloseTo(10 * per, 6); // 10 ticks in 5 s
    expect(runStats().branch.hpSpent - spent0).toBeCloseTo(10 * per, 6);
    h.hp = 3; steps(at(3));
    expect(h.hp).toBe(1); // never below 1
    expect(runStats().branch.frenzyT).toBeCloseTo(8 + STEP, 1);
  });

  it('defense −30 %, "deal more" +20 % added to 血怒 (not multiplied), the three speeds +15 %; after 20 s all back', () => {
    faith(0); const h = hero();
    h.hp = h.maxHp * 0.4; expect(rageUp()).toBeCloseTo(0.25, 9);
    const def0 = heroDef(), sp0 = heroSpeeds('atk1'), m = mon('skeleton', 600);
    const up0 = heroUp(m, 'cleave');
    roar(); h.hp = h.maxHp * 0.4;
    expect(frenzyBuff()?.left).toBeGreaterThan(19.9);
    expect(heroDef()).toBeCloseTo(def0 * 0.7, 9); expect(def0).toBe(400);
    expect(heroUp(m, 'cleave')).toBeCloseTo(up0 + 0.2, 9); // 1 + 0.25 + 0.2, not 1.25 × 1.2
    const sp = heroSpeeds('atk1');
    expect([sp.aspd - sp0.aspd, sp.cspd - sp0.cspd, sp.ms - sp0.ms].map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0.15, 0.15, 0.15]);
    steps(at(20)); h.hp = h.maxHp * 0.4;
    expect(frenzyBuff()).toBeNull();
    expect(heroDef()).toBeCloseTo(def0, 9);
    expect(heroUp(m, 'cleave')).toBeCloseTo(up0, 9);
    expect(heroSpeeds('atk1')).toEqual(sp0);
  });

  it('another branch\'s skills take it too (a buff, not a passive: SPEC M3.6 6.)', () => {
    faith(0); const m = mon('skeleton', 600);
    const up0 = heroUp(m, 'draw');
    roar();
    expect(heroUp(m, 'draw')).toBeCloseTo(up0 + 0.2, 9);
  });

  for (const fai of [0, 200]) {
    it(`信仰 ${fai}: time × (1 + 0.1 % × 信仰), gains × (1 + 0.05 % × 信仰), drain and defense cut as they are`, () => {
      faith(fai); expect(heroStats().fai).toBe(fai);
      const F = W.D.growth.faith;
      roar();
      const b = frenzyBuff()!;
      expect(b.time).toBeCloseTo(B().time * (1 + F.time * fai), 9);
      expect(b.dmg).toBeCloseTo(B().dmg! * (1 + F.power * fai), 9);
      expect(b.aspd).toBeCloseTo(B().aspd! * (1 + F.power * fai), 9);
      expect(b.def).toBe(0.3); expect(b.drain).toBe(0.006);
      if (fai === 200) { expect(b.time).toBeCloseTo(24, 9); expect(b.dmg).toBeCloseTo(0.22, 9); }
      expect(frenzyOf(S())).toEqual({ time: b.time, dmg: b.dmg, aspd: b.aspd, cspd: b.cspd, ms: b.ms, def: b.def, drain: b.drain, tick: b.tick });
    });
  }
});

describe('暴走 on the bar, in the info and for the bot', () => {
  it('after 拜师 血刃 the 整理 puts 暴走 on Q', () => {
    save.branch = 'blood'; tidyBar();
    expect(save.bar[6]).toBe('frenzy'); expect(keyLabel('frenzy')).toBe('Q');
    expect(W.D.branches.blood.sig).toBe('frenzy');
    expect(W.D.skills.bloodRush.from).toEqual({ core: 'reynard' }); expect(save.bar).not.toContain('bloodRush');
  });

  it('the skill info: 怒吼, the buff lines, the HP cost and 霸体 for the whole move', () => {
    faith(0); const t = skillInfo('frenzy')!.lines.map((l) => l.text);
    expect(t).toContain('20 秒内伤害 +20%。');
    expect(t).toContain('攻击、施放、移动速度 +15%。');
    expect(t).toContain('每秒流失 1.2% 生命，防御降低 30%。');
    expect(t).toContain('最多流到剩 1 点。');
    expect(t).toContain('霸体：整个动作');
    expect(t.some((l) => l.startsWith('怒吼：50%'))).toBe(true);
    expect(t.some((l) => l.startsWith('消耗生命：最大生命的 5%'))).toBe(true);
  });

  it('the bot: above half HP, in a boss room or with 3 enemies within 130 px (either side); not below half', () => {
    const h = hero(); h.face = 1; h.cds.cleave = 99; h.cds.drain = 99;
    mon('skeleton', 360); mon('skeleton', 250);
    expect(branchPick(h)).toBeNull();
    mon('skeleton', 200, 230); expect(branchPick(h)).toBe('frenzy');
    h.hp = h.maxHp * 0.45; expect(branchPick(h)).toBeNull();
    fresh(); const h2 = hero(); h2.face = 1; h2.cds.cleave = 99; h2.cds.drain = 99; mon('boss', 900);
    expect(branchPick(h2)).toBe('frenzy');
  });
});
