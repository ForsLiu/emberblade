// BACKLOG 88 (SPEC M3.6 4.): 夺血 grabs the nearest enemy in front; caught, three mouthfuls of 0.5 × each heal 3 % of max HP,
// the hero is invincible from the catch to the throw, then strength is up 15 % for 12 s (信仰 by docs/GROWTH.md). A boss
// is not lifted and keeps going but is drained all the same; nobody caught: 0.35 s and a 2 s cooldown, no heal, no buff.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { heroStats } from '../../src/logic/heroStats';
import { heroMain, mainK } from '../../src/logic/damage';
import { cdOf } from '../../src/logic/pace';
import { buffOf, drainBuff, grabNow } from '../../src/logic/drain';
import { skillInfo } from '../../src/logic/skillInfo';
import { fill, TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: null, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(88); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const G = () => W.D.skills.drain!.grab!;
const BUFF = () => W.D.skills.drain!.buff!;
function mon(kind: MonKind, x: number, state = 'idle'): Mon {
  const m = makeMon(kind, x, 222, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, state); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
function steps(n: number, each: () => void = () => {}): void { for (let i = 0; i < n; i++) { each(); tick(STEP); } }
/** Seconds of game time as whole steps. */
const at = (s: number): number => Math.round(s / STEP);
/** One mouthful by docs/GROWTH.md: 0.5 × attack × main-stat bonus (no defense, no crit, nothing "deal more"). */
const sip = (): number => { const s = heroStats(); return Math.max(1, Math.round(G().mult * s.patk * mainK(s.str))); };
function cast(): void { const h = hero(); h.mp = h.maxMp; h.cds.drain = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press('drain'); }

describe('夺血 on a small monster', () => {
  it('lifts it, three mouthfuls by the formula each heal 3 % of max HP, then strength +15 % for 12 s', () => {
    const h = hero(), m = mon('skeleton', 124), hp0 = m.hp, per = sip();
    h.hp = Math.round(h.maxHp * 0.5); const hHp = h.hp;
    cast(); steps(at(0.2));
    expect(grabNow()?.m).toBe(m); expect(grabNow()?.lifted).toBe(true); expect(m.held).toBe(G().lift);
    steps(at(1.0));
    expect(hp0 - m.hp).toBe(3 * per);
    expect(h.hp - hHp).toBeCloseTo(3 * h.maxHp * G().heal, 6);
    expect(runStats().moves.drain.dmg).toBe(3 * per);
    steps(at(0.3));
    // let go: thrown forward, no longer held; the buff is on
    expect(m.held).toBe(0); expect(m.vx).toBeGreaterThan(0);
    const b = drainBuff()!; expect(b.str).toBeCloseTo(BUFF().str! * (1 + W.D.growth.faith.power * heroStats().fai), 9);
    expect(b.time).toBeCloseTo(BUFF().time * (1 + W.D.growth.faith.time * heroStats().fai), 9);
    expect(heroMain()).toBeCloseTo(mainK(heroStats().str * (1 + b.str)), 9);
    steps(at(b.time - 1.4));
    expect(drainBuff()).not.toBeNull();
    steps(at(1.5));
    expect(drainBuff()).toBeNull(); expect(heroMain()).toBeCloseTo(mainK(heroStats().str), 9);
    expect(runStats().branch.drains).toBe(1);
  });

  it('while held the hero cannot be hit (statusOf is 无敌); after letting go hits land again', () => {
    const h = hero(), m = mon('skeleton', 124), foe = mon('slime', 80); foe.atk = 10;
    const strike = () => hitTarget(foe, h, { mult: 1, knock: 0, stun: 0.01 }, foe.x);
    cast(); steps(at(0.1));
    expect(statusOf(h)).toBeNull();
    steps(at(0.15)); // 0.25 s in: caught
    expect(grabNow()?.m).toBe(m);
    for (const s of [0.3, 0.6, 0.9]) {
      while (hero().mt < s) tick(STEP);
      expect(statusOf(h)).toBe('inv'); const hp = h.hp; expect(strike()).toBe(false); expect(h.hp).toBe(hp);
    }
    steps(at(0.5)); // past the throw and the end of the move
    expect(h.state).not.toBe('move'); h.inv = 0;
    expect(statusOf(h)).toBeNull(); const hp = h.hp; expect(strike()).toBe(true); expect(h.hp).toBeLessThan(hp);
  });
});

describe('夺血 on a boss', () => {
  it('is not lifted or held in hit-stun, but is drained and heals the hero all the same', () => {
    const h = hero(), b = mon('boss', 126); const hp0 = b.hp, per = sip();
    h.hp = Math.round(h.maxHp * 0.5); const hHp = h.hp;
    cast(); steps(at(0.2));
    expect(grabNow()?.m).toBe(b); expect(grabNow()?.lifted).toBe(false); expect(b.held ?? 0).toBe(0);
    const seen = new Set<string>(); steps(at(1.0), () => seen.add(b.state));
    expect(seen.has('hurt')).toBe(false); // free to act: never held in hit-stun (a hit only makes it flinch, as any hit does)
    expect(hp0 - b.hp).toBe(3 * per);
    expect(h.hp - hHp).toBeCloseTo(3 * h.maxHp * G().heal, 6);
  });
});

describe('夺血 on what cannot be lifted', () => {
  it('an elite in its armored wind-up is not lifted but is drained all the same', () => {
    const h = hero(), e = mon('golem', 128, 'wind'); e.st = -99; const hp0 = e.hp, per = sip();
    expect(statusOf(e)).toBe('armor');
    h.hp = Math.round(h.maxHp * 0.5); const hHp = h.hp;
    cast(); steps(at(0.2));
    expect(grabNow()?.m).toBe(e); expect(grabNow()?.lifted).toBe(false); expect(e.held ?? 0).toBe(0);
    steps(at(1.0));
    expect(hp0 - e.hp).toBe(3 * per); expect(h.hp - hHp).toBeCloseTo(3 * h.maxHp * G().heal, 6);
  });
  it('the trial post after a star core (BACKLOG 85) is caught, not lifted, and the hero heals', () => {
    const h = hero(), d = makeMon('dummy', 124, 222); d.inv = 0; W.ents.push(d);
    h.hp = Math.round(h.maxHp * 0.5); const hHp = h.hp;
    cast(); steps(at(0.2));
    expect(grabNow()?.m).toBe(d); expect(grabNow()?.lifted).toBe(false);
    steps(at(1.2));
    expect(h.hp - hHp).toBeCloseTo(3 * h.maxHp * G().heal, 6); expect(drainBuff()).not.toBeNull();
  });
});

describe('夺血 that catches nobody', () => {
  it('stops at 0.35 s with a 2 s cooldown: no heal, no buff', () => {
    const h = hero(); h.hp = Math.round(h.maxHp * 0.5); const hHp = h.hp;
    cast(); steps(at(0.2));
    expect(h.cds.drain).toBeCloseTo(cdOf(G().whiff.cd), 1);
    steps(at(0.2));
    expect(h.state).not.toBe('move');
    expect(h.hp).toBe(hHp); expect(drainBuff()).toBeNull();
    expect(h.cds.drain).toBeLessThanOrEqual(G().whiff.cd);
  });
});

describe('夺血 just learned (playtest 88)', () => {
  it('a first cast that catches nobody keeps it in fresh and the slow motion for a real catch', () => {
    save.fresh = ['drain'];
    cast(); steps(at(0.5)); // slowed to 0.4 while it is the first try: the reach comes later
    expect(save.fresh).toContain('drain'); expect(game.trialSlow).toBeNull();
    steps(at(2.5)); mon('skeleton', 124); cast(); steps(at(0.5));
    expect(grabNow()).not.toBeNull(); expect(save.fresh).not.toContain('drain'); expect(game.trialSlow).toBe('drain');
  });
});

describe('信仰 and the buff', () => {
  for (const fai of [0, 200]) {
    it(`信仰 ${fai}: time × (1 + 0.1 % × 信仰), strength × (1 + 0.05 % × 信仰)`, () => {
      const C = W.D.growth.cls[save.cls]; C.base.fai = fai; C.perLv.fai = 0; for (const b of Object.values(C.branch)) b.fai = 0;
      expect(heroStats().fai).toBe(fai);
      mon('skeleton', 124); cast(); steps(at(1.4));
      const b = drainBuff()!, F = W.D.growth.faith;
      expect(b.time).toBeCloseTo(BUFF().time * (1 + F.time * fai), 9);
      expect(b.str).toBeCloseTo(BUFF().str! * (1 + F.power * fai), 9);
      if (fai === 200) { expect(b.time).toBeCloseTo(14.4, 9); expect(b.str).toBeCloseTo(0.165, 9); }
    });
  }
});

describe('夺血 skill info (docs/STORY.md M3.6 技能信息)', () => {
  it('shows 抽血 × 3, the heal per mouthful, the buff, bosses, the whiff cooldown and 无敌 from catch to throw', () => {
    const h = hero(), T = TXT.tip, info = skillInfo('drain')!;
    expect(info.parts).toEqual([{ part: T.parts.drain, mult: G().mult, n: G().ticks.length, dmg: sip() }]);
    const lines = info.lines.map((l) => l.text);
    expect(lines).toContain(fill(T.drainHeal, { 数字: Math.round(h.maxHp * G().heal) }));
    const bf = buffOf(W.D.skills.drain!), n1 = (v: number) => String(Number(v.toFixed(1)));
    expect(lines).toContain(fill(T.drainStr, { 百分比: n1(bf.str * 100), 秒: n1(bf.time) }));
    expect(lines).toContain(T.drainBoss);
    expect(lines).toContain(fill(T.drainWhiff, { 秒: 2 }));
    expect(lines).toContain(T.invGrab);
    expect(info.inv![0]).toBeCloseTo(G().inv[0], 6); expect(info.inv![1]).toBeCloseTo(G().inv[1], 6);
  });
  it('its lines are written in docs/STORY.md “M3.6 用的文案”', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at36 = story.indexOf('## M3.6 用的文案');
    const m36 = story.slice(at36, story.indexOf('\n## ', at36 + 5)), T = TXT.tip;
    for (const k of ['drainHeal', 'drainStr', 'drainBoss', 'drainWhiff', 'invGrab'] as const) expect(m36.includes(T[k]), k).toBe(true);
    expect(m36.includes(T.parts.drain)).toBe(true);
  });
});
