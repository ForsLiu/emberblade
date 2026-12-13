// BACKLOG 86 (SPEC M3.6 4., data/status.json): 裂骨斩's hit bleeds; 冰魂阵 stacks slow layers (8 % each, each lasting 3 s on its
// own) and five freeze (1.5 s, an elite 0.75 s, not while armored; a boss only clears them); 炎魂阵 burns, and every 6th burn
// tick on one monster puts on break, which halves its defense. Anyone can lay a circle.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf, moveArmor } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { afflict, clockK, defLeft, fxLeft, has, slowLayers } from '../../src/logic/afflict';
import { heroStats } from '../../src/logic/heroStats';
import { defFactor, mainK } from '../../src/logic/damage';
import { circles } from '../../src/logic/rune';
import { resetDojo, selPost } from '../../src/logic/dojo';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'rune' | 'blood' | 'saint' | null = null): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(86); resetRun(); game.wave = 99; game.cleared = true;
  W.hero!.x = 100; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const S = () => W.D.status;
const faithK = (): number => 1 + W.D.growth.faith.time * heroStats().fai;
const powK = (): number => 1 + W.D.growth.faith.power * heroStats().fai;
/** One tick of `k` by docs/GROWTH.md: mult × attack × main-stat bonus × (1 + DoT power + faith). */
const perTick = (k: 'bleed' | 'burn'): number => {
  const s = heroStats();
  return Math.max(1, Math.round(S()[k].mult * s.patk * mainK(s.str) * (1 + s.dotUp + W.D.growth.faith.power * s.fai)));
};
function mon(kind: MonKind, x: number, y = 222, state = 'idle'): Mon {
  const m = makeMon(kind, x, y, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, state); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
function steps(n: number, each: () => void = () => {}): void { for (let i = 0; i < n; i++) { each(); tick(STEP); } }
/** Presses skill `k` from a standing start (full MP, no cooldown). */
function start(k: SkillKey): void {
  const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k);
}
/** Lays circle `k` and returns it once it is down (its 起阵 done), the hero out of harm's way. */
function lay(k: SkillKey) {
  const h = hero(); h.inv = 99; start(k); const n = circles.length; steps(60, () => {}); expect(circles.length).toBe(n + 1);
  return circles[circles.length - 1];
}
/** Keeps `m` standing in circle `c` for `sec` s (no knockback out of it), calling `each` every step. */
function holdIn(m: Mon, c: { x: number; y: number }, sec: number, each: () => boolean | void = () => {}): void {
  for (let t = 0; t < sec; t += STEP) { m.x = c.x; m.y = c.y; m.vx = 0; m.vy = 0; if (each()) return; tick(STEP); }
}

describe('裂骨斩 bleeds', () => {
  it('a hit puts on bleed: 8 ticks of 0.15 × attack × main-stat bonus, counted under 裂骨斩 as damage over time', () => {
    const m = mon('slime', 140); m.cd = 99;
    start('cleave'); steps(30);
    expect(has(m, 'bleed')).toBe(true);
    expect(fxLeft(m).bleed).toBeLessThanOrEqual(S().bleed.time * faithK());
    steps(60 * 5);
    const ticks = Math.floor((S().bleed.time * faithK() + 1e-6) / S().bleed.tick);
    expect(ticks).toBe(8);
    expect(runStats().ways.dot).toBe(ticks * perTick('bleed'));
    expect(runStats().moves.cleave.dmg).toBe(runStats().ways.direct + runStats().ways.dot);
    expect(has(m, 'bleed')).toBe(false);
  });
});

describe('冰魂阵 slow layers', () => {
  it('a small monster in it gains a layer every 0.5 s; the 5th freezes it for 1.5 s and clears the layers', () => {
    const c = lay('iceCircle'), m = mon('skeleton', c.x, c.y); m.cd = 99;
    const seen: number[] = []; let froze = -1, t = 0;
    holdIn(m, c, 3, () => {
      if (has(m, 'freeze')) { froze = t; return true; }
      const n = slowLayers(m); if (n !== seen[seen.length - 1]) seen.push(n);
      t += STEP;
    });
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    expect(froze).toBeGreaterThan(0);
    expect(slowLayers(m)).toBe(0); expect(has(m, 'slow')).toBe(false);
    expect(fxLeft(m).freeze).toBeCloseTo(+(S().freeze.time * faithK()).toFixed(2), 1);
    expect(clockK(m)).toBe(0);
  });

  it('an elite freezes for 0.75 s, not at all while armored (layers clear anyway); a boss never freezes, five only clear, its slow is half', () => {
    const five = (m: Mon): void => { for (let i = 0; i < S().slow.freezeAt; i++) afflict(m, 'slow', 'iceCircle'); };
    const golem = mon('golem', 400); five(golem);
    expect(fxLeft(golem).freeze).toBeCloseTo(+(S().freeze.time * (S().freeze.elite ?? 1) * faithK()).toFixed(2), 6);
    expect(S().freeze.time * (S().freeze.elite ?? 1)).toBeCloseTo(0.75, 9);
    const armored = mon('golem', 450, 222, 'wind'); expect(statusOf(armored)).toBe('armor');
    five(armored); expect(has(armored, 'freeze')).toBe(false); expect(slowLayers(armored)).toBe(0);
    const boss = mon('boss', 700);
    for (let i = 0; i < 4; i++) afflict(boss, 'slow', 'iceCircle');
    expect(slowLayers(boss)).toBe(4);
    expect(clockK(boss)).toBeCloseTo(1 - 4 * S().slow.amt * powK() * (S().slow.boss ?? 1), 9);
    afflict(boss, 'slow', 'iceCircle');
    expect(has(boss, 'freeze')).toBe(false); expect(slowLayers(boss)).toBe(0); expect(clockK(boss)).toBe(1);
  });

  it('each layer drops 3 s after it came, on its own', () => {
    const m = mon('skeleton', 600); const life = S().slow.life * faithK();
    afflict(m, 'slow', 'iceCircle'); steps(60);
    afflict(m, 'slow', 'iceCircle'); expect(slowLayers(m)).toBe(2);
    expect(clockK(m)).toBeCloseTo(1 - 2 * S().slow.amt * powK(), 9);
    steps(Math.round((life - 1) * 60) + 2); expect(slowLayers(m)).toBe(1);
    expect(clockK(m)).toBeCloseTo(1 - S().slow.amt * powK(), 9);
    steps(60); expect(slowLayers(m)).toBe(0); expect(has(m, 'slow')).toBe(false); expect(clockK(m)).toBe(1);
  });

  it('the data: 冰魂阵 has no freeze chance; no `linger` on slow', () => {
    expect(Object.keys(DEFAULT_DATA.skills.iceCircle.circle!)).not.toContain('freeze');
    expect(JSON.stringify(JSON.parse(fs.readFileSync('data/skills.json', 'utf8')).iceCircle)).not.toContain('freeze');
    expect(Object.keys(DEFAULT_DATA.status.slow)).not.toContain('linger');
  });
});

describe('炎魂阵 burn and break', () => {
  it('burns by the formula; the 6th burn tick on one monster puts on break and the count starts over', () => {
    const c = lay('fireCircle'), m = mon('skeleton', c.x, c.y); m.cd = 99;
    const dot0 = runStats().ways.dot; let at = -1;
    holdIn(m, c, 6, () => { if (has(m, 'break')) { at = runStats().ways.dot - dot0; return true; } });
    expect(at).toBe(S().burn.breakAt * perTick('burn'));
    expect(S().burn.breakAt).toBe(6);
    expect(m.burns).toBe(0);
    expect(fxLeft(m).break).toBeCloseTo(+(S().break.time * faithK()).toFixed(2), 1);
    expect(defLeft(m)).toBeCloseTo(Math.max(0, 1 - 0.5 * powK()), 9);
  });

  it('break: the same hit on a monster with defense deals more, by the defense formula', () => {
    const hitOn = (broken: boolean): number => {
      fresh(); overrideRandom(() => 0.5);
      const m = mon('skeleton', 140); m.pdef = 400; if (broken) afflict(m, 'break', 'fireCircle');
      const h = hero(); h.cast++; hitTarget(h, m, { mult: 100 }, h.x, 'fireCircle', h.cast); return 1e7 - m.hp;
    };
    const a = hitOn(false), b = hitOn(true);
    expect(b).toBeGreaterThan(a);
    expect(b / a).toBeCloseTo(defFactor(400 * (1 - 0.5 * powK()), save.lv) / defFactor(400, save.lv), 3);
  });

  it('一键复位 clears the burn count: the next burn needs all 6 ticks again', () => {
    startDojo('town'); const p = selPost()!;
    afflict(p, 'burn', 'fireCircle'); steps(Math.round(S().burn.tick * 3 * 60) + 2);
    expect(p.burns).toBe(3);
    resetDojo(); const q = selPost()!; expect(q.burns ?? 0).toBe(0); expect(q.fx).toEqual({});
    for (let i = 0; i < 5; i++) { afflict(q, 'burn', 'fireCircle'); steps(Math.round(S().burn.tick * 60) + 1); }
    expect(q.burns).toBe(5); expect(has(q, 'break')).toBe(false);
    steps(Math.round(S().burn.tick * 60) + 1); expect(has(q, 'break')).toBe(true); expect(q.burns).toBe(0);
  });

  it('burn keeps ticking while the monster stands in the circle and 2 s after it steps out', () => {
    const c = lay('fireCircle'), m = mon('skeleton', c.x, c.y); m.cd = 99;
    holdIn(m, c, 1.6);
    const n0 = m.fx!.burn!.n; expect(n0).toBeGreaterThanOrEqual(2);
    m.x = c.x + 300; steps(60 * 3);
    expect(has(m, 'burn')).toBe(false);
    expect(runStats().ways.dot).toBe((n0 + Math.floor(S().burn.time * faithK() / S().burn.tick)) * perTick('burn'));
  });
});

describe('circles for everyone; 霸体 and 无敌 by statusOf', () => {
  for (const b of [null, 'blood', 'saint'] as const) it(`${b ?? '转职前'}: 冰魂阵 and 炎魂阵 lay circles`, () => {
    fresh(b); overrideRandom(() => 0.5);
    // after 转职 the bar holds the branch's own skills: put the other branch's two on it (BACKLOG 84's drag does the same)
    save.bar[12] = 'iceCircle'; save.bar[13] = 'fireCircle';
    lay('iceCircle'); lay('fireCircle'); expect(circles.map((c) => c.kind)).toEqual(['ice', 'fire']);
  });

  it('裂骨斩, 冰魂阵 and 炎魂阵: statusOf follows the data `armor` and `inv` every step', () => {
    for (const k of ['cleave', 'iceCircle', 'fireCircle'] as const) {
      fresh(); overrideRandom(() => 0.5); const h = hero(), sp = W.D.skills[k];
      expect(sp.inv).toBeNull();
      start(k); let n = 0;
      for (let i = 0; i < 120 && (i === 0 || h.state === 'move'); i++) {
        tick(STEP); if (h.state !== 'move') break;
        n++; expect(statusOf(h), `${k} ${h.mt}`).toBe(moveArmor(sp.armor, h.mt) ? 'armor' : null);
      }
      expect(n, k).toBeGreaterThan(5);
    }
  });

  it('the skill info shows the slow layers, the burn and break, the bleed', () => {
    const t = (k: SkillKey) => skillInfo(k)!.lines.map((l) => l.text);
    expect(t('iceCircle')).toEqual(expect.arrayContaining(['阵里的敌人每 0.5 秒叠一层减速。', '叠满 5 层就冻住，首领冻不住。']));
    expect(t('iceCircle').some((l) => l.startsWith('每层减速 '))).toBe(true);
    expect(t('fireCircle').find((l) => l.startsWith('灼烧：'))).toBe(`灼烧：每跳 ${perTick('burn')}，跳 ${Math.floor(S().burn.time * faithK() / S().burn.tick)} 次`);
    expect(t('fireCircle').some((l) => l.startsWith('同一个敌人烧到第 6 跳，防御降低 '))).toBe(true);
    expect(t('cleave').find((l) => l.startsWith('流血：'))).toBe(`流血：每跳 ${perTick('bleed')}，跳 8 次`);
  });
});
