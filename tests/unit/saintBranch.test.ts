// BACKLOG 96 (SPEC M3.6 10.): 剑圣's branch skills after 转职, 修炼场 only in M3.6. 裂空波 as it was (no weapon change).
// 流光连斩: walks and cuts for about a second (the arrow keys move it either way), no 霸体, the whole move on attack speed.
// 轮斩: 巨剑, 太刀, 双刀, 光剑 strike in turn, each with its weapon's mark (巨剑 heavy, 太刀's crit bleeds, 双刀 many cuts, 光剑
// 百分比掉血); each turn counts as a different skill (four 连斩心得 stacks); the weapon in hand stays as it was.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setAttrs } from '../../src/logic/dojo';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf, moveArmor, inSpan } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { has } from '../../src/logic/afflict';
import { chainStacks, heroWeapon, lastSkill, setWeapon } from '../../src/logic/saint';
import { turnStart, wheelWeapon } from '../../src/logic/wheel';
import { knows } from '../../src/logic/absorb';
import { branchPick } from '../../src/logic/branchBot';
import { tidyBar } from '../../src/logic/skillbar';
import { skillInfo, multiHits } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { SkillKey, WeaponId } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

function fresh(dojo = true): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch: 'saint', cleared: 5, lv: 30 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  fixSeed(96);
  if (dojo) { startDojo('town', true); W.ents = W.ents.filter((e) => e.kind !== 'post'); } else { resetRun(); tidyBar(); }
  game.wave = 99; game.cleared = true;
  W.hero!.x = 300; W.hero!.y = 222; W.hero!.face = 1; W.hero!.inv = 0;
  setWeapon('great');
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.dojo = null; });

const hero = () => W.hero!;
const SK = () => W.D.skills;
/** A monster that does not fly off (knockback and launch off) with plenty of HP. */
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  if (kind === 'boss') game.boss = m;
  return m;
}
const at = (s: number): number => Math.round(s / STEP);
function cast(k: SkillKey): void { const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k); }
/** Steps through the move running, calling `each` after every step; returns the steps taken. */
function through(k: SkillKey, each?: () => void): number {
  let n = 0; tick(STEP); each?.();
  while (hero().mkey === k && n < 400) { tick(STEP); each?.(); n++; }
  return n;
}
/** Steps until `done` (at most 400 steps), calling `each` after every step. */
function until(done: () => boolean, each?: () => void): void { for (let i = 0; i < 400 && !done(); i++) { tick(STEP); each?.(); } }
/** The game-time moments (move time) at which `m` lost HP during skill `k`. */
function hitTimes(k: SkillKey, m: Mon): number[] {
  const out: number[] = []; let hp = m.hp;
  cast(k); through(k, () => { if (m.hp < hp) out.push(hero().mt); hp = m.hp; m.state = m.state === 'dead' ? 'dead' : 'idle'; m.stun = 0; });
  return out;
}

describe('轮斩', () => {
  it('four turns strike in order: 巨剑 once, 太刀 once, 双刀 five cuts, 光剑 once; the hand shows each turn\'s weapon', () => {
    const m = mon('skeleton', 330), T = SK().wheel!.turns!, seen = new Set<WeaponId>();
    const times: number[] = []; let hp = m.hp;
    cast('wheel'); through('wheel', () => { const w = wheelWeapon(hero()); if (w) seen.add(w); if (m.hp < hp) times.push(hero().mt); hp = m.hp; m.stun = 0; });
    expect(T.map((u) => u.weapon)).toEqual(['great', 'tachi', 'dual', 'light']);
    expect(multiHits({ from: T[2].from!, to: T[2].to!, every: T[2].every! })).toBe(5);
    expect(times.length).toBe(8);
    expect(times.filter((t) => t >= turnStart(T[2]) && t < turnStart(T[3])).length).toBe(5);
    expect([...seen]).toEqual(['great', 'tachi', 'dual', 'light']);
    expect(heroWeapon()).toBe('great');
  });
  it('one cast adds four 连斩心得 stacks; the weapon in hand afterwards is the one before', () => {
    mon('skeleton', 330);
    setWeapon('tachi'); expect(chainStacks()).toBe(0);
    cast('wheel'); through('wheel');
    expect(chainStacks()).toBe(4); expect(heroWeapon()).toBe('tachi');
    // each later turn hits harder by the stacks so far: the 光剑 turn's direct hit is the strongest per multiplier
  });
  it('the 巨剑 turn interrupts a boss wind-up', () => {
    const b = mon('boss', 340); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0];
    cast('wheel');
    for (let i = 0; i < at(turnStart(SK().wheel!.turns![0]) + 0.05) && b.state !== 'interrupted'; i++) { b.st = 0; if (b.state !== 'interrupted') b.state = 'wind'; tick(STEP); }
    expect(b.state).toBe('interrupted');
  });
  it('a crit with the 太刀 turn bleeds; the 巨剑 turn\'s crit does not, even with 太刀 in hand; no crit, no bleed', () => {
    overrideRandom(() => 0); // every hit crits
    setWeapon('tachi'); const m = mon('skeleton', 330), T = SK().wheel!.turns!;
    cast('wheel');
    until(() => hero().mt >= turnStart(T[1]) - 0.03); // hit-stop holds the move clock: go by move time
    expect(m.hp).toBeLessThan(m.maxHp); expect(has(m, 'bleed')).toBe(false); // the 巨剑 turn struck
    until(() => hero().mt >= turnStart(T[1]) + 0.02);
    expect(has(m, 'bleed')).toBe(true);
    fresh(); overrideRandom(() => 0.5);
    const n = mon('skeleton', 330); cast('wheel'); through('wheel'); expect(has(n, 'bleed')).toBe(false);
  });
  it('the 光剑 turn carries 百分比掉血 (2 % of current HP); none before it; with any weapon in hand', () => {
    const m = mon('skeleton', 330), T = SK().wheel!.turns!;
    cast('wheel');
    until(() => hero().mt >= turnStart(T[3]) - 0.03, () => { m.stun = 0; });
    expect(runStats().ways.pct).toBe(0);
    const before = m.hp; through('wheel');
    const pct = runStats().ways.pct;
    expect(pct).toBeGreaterThan(0);
    expect(pct).toBe(Math.round((before - (before - m.hp - pct)) * W.D.branches.saint.core!.weapons!.light.pct!));
  });
  it('with cast speed, the info\'s 霸体 end is when the fight\'s 霸体 ends (the turns count as 出手)', () => {
    mon('skeleton', 600); setAttrs({ cspd: 0.5 });
    const h = hero(), info = skillInfo('wheel')!.armor!;
    cast('wheel'); let t = 0, end = 0;
    through('wheel', () => { t += STEP; if (statusOf(h) === 'armor') end = t; });
    expect(info[0]).toBe(0); expect(info[1]).toBeLessThan(1);
    expect(Math.abs(end - info[1])).toBeLessThanOrEqual(STEP * 2);
  });
  it('the bot\'s "not the same skill twice" sees 轮斩 as one skill', () => {
    mon('skeleton', 340); cast('wheel'); through('wheel');
    const h = hero(); h.mp = h.maxMp; for (const k in h.cds) (h.cds as Record<string, number>)[k] = 0; h.cds.wheel = 0; h.state = 'idle';
    expect(lastSkill()).toBe('wheel');
    h.cds.swap = 99; expect(branchPick(h)).not.toBe('wheel');
  });
  it('霸体 0–1.0 s agrees with statusOf every step; no 无敌', () => {
    mon('skeleton', 600);
    const h = hero(), s = SK().wheel!;
    expect(s.armor).toEqual([0, 1.0]); expect(s.inv).toBeNull();
    cast('wheel'); tick(STEP); let n = 0;
    while (h.mkey === 'wheel' && n < 200) {
      const want = inSpan(s.inv, h.mt) ? 'inv' : moveArmor(s.armor, h.mt) ? 'armor' : null;
      if (h.inv <= 0.03) expect(statusOf(h), String(h.mt)).toBe(want);
      n++; tick(STEP);
    }
    expect(n).toBeGreaterThan(30);
  });
});

describe('流光连斩', () => {
  it('walks with the arrow keys either way as it cuts; no 霸体 at any step', () => {
    mon('skeleton', 700);
    const h = hero(), x0 = h.x;
    keys.ArrowRight = true; cast('flurry');
    through('flurry', () => expect(statusOf(h)).toBe(null));
    keys.ArrowRight = false;
    expect(h.x).toBeGreaterThan(x0 + 40);
    const x1 = h.x; cast('flurry'); keys.ArrowLeft = true; through('flurry'); keys.ArrowLeft = false;
    expect(h.x).toBeLessThan(x1 - 20);
  });
  it('(BACKLOG 103) held backward it backs off at half the walk, still facing the way it was cast', () => {
    const h = hero();
    cast('flurry'); tick(STEP); const xa = h.x; keys.ArrowRight = true; through('flurry'); keys.ArrowRight = false; // the keys held once it runs
    const fwd = h.x - xa, x1 = h.x;
    cast('flurry'); tick(STEP); keys.ArrowLeft = true; through('flurry', () => { if (hero().mkey === 'flurry') expect(h.face).toBe(1); }); keys.ArrowLeft = false;
    expect(fwd).toBeGreaterThan(40);
    expect(x1 - h.x).toBeCloseTo(fwd * SK().flurry!.backSpeed!, 0);
    expect(SK().flurry!.lockFace).toBe(true);
  });
  it('(BACKLOG 103) walking forward stops with an enemy within 30 px in front; one 60 px away it walks up to', () => {
    const h = hero(), near = mon('dummy', h.x + 25), x0 = h.x;
    let xs = 0; // where the move began (the frame it is pressed, the held key still walks the hero one frame)
    keys.ArrowRight = true; cast('flurry'); through('flurry', () => { if (!xs) xs = h.x; }); keys.ArrowRight = false;
    expect(xs - x0).toBeLessThan(2); expect(h.x).toBe(xs);
    W.ents = W.ents.filter((e) => e !== near);
    h.x = 300; const far = mon('dummy', 360);
    keys.ArrowRight = true; cast('flurry'); through('flurry'); keys.ArrowRight = false;
    expect(h.x).toBeGreaterThan(300 + 5);
    expect(far.x - far.w / 2 - h.x).toBeLessThanOrEqual(SK().flurry!.stopNear! + 0.5);
    expect(far.x - far.w / 2 - h.x).toBeGreaterThan(SK().flurry!.stopNear! - 3); // stops there, not walking through
  });
  it('cuts, then a harder 收尾; +50 % attack speed runs its clock 1.5× as fast, so the gap between cuts is 1 / 1.5 as long', () => {
    const m = mon('skeleton', 330);
    const slow = hitTimes('flurry', m), M = SK().flurry!.multi!;
    expect(slow.length).toBe(multiHits(M) + 1); // the cuts and the 收尾 (cuts every `every` s of move time)
    expect(slow[slow.length - 1]).toBeGreaterThanOrEqual(SK().flurry!.hits![0].t);
    /** The move clock's advance per unfrozen step (the hit-stop holds it; the most common step). */
    const rate = (): number => {
      const ds: number[] = []; let mt = 0; cast('flurry');
      through('flurry', () => { const d = hero().mt - mt; mt = hero().mt; if (d > 0) ds.push(Math.round((d / STEP) * 100) / 100); });
      const c = new Map<number, number>(); for (const d of ds) c.set(d, (c.get(d) ?? 0) + 1);
      return [...c].sort((a, b) => b[1] - a[1])[0][0];
    };
    expect(rate()).toBe(1);
    setAttrs({ aspd: 0.5 }); expect(rate()).toBe(1.5);
    expect(SK().flurry!.aspd).toBe(true);
  });
});

describe('裂空波', () => {
  it('passes through each enemy once', () => {
    setWeapon('tachi'); // 裂空波 no longer puts a sword in hand (SPEC M3.6 10.)
    const ms = [mon('skeleton', 360), mon('skeleton', 420), mon('skeleton', 480)], got = ms.map(() => 0), hp = ms.map((m) => m.hp);
    cast('rift');
    for (let i = 0; i < 120; i++) { tick(STEP); ms.forEach((m, j) => { if (m.hp < hp[j]) got[j]++; hp[j] = m.hp; m.stun = 0; }); }
    expect(got).toEqual([1, 1, 1]);
    expect(heroWeapon()).toBe('tachi');
  });
  it('interrupts a boss wind-up', () => {
    const b = mon('boss', 420); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0];
    cast('rift');
    for (let i = 0; i < 90 && b.state !== 'interrupted'; i++) { b.st = 0; b.state = 'wind'; tick(STEP); }
    expect(b.state).toBe('interrupted');
  });
});

describe('learning, the info and the bot', () => {
  it('only the 修炼场\'s 学会全部技能 teaches them; normal play never does', () => {
    for (const k of ['rift', 'flurry', 'wheel'] as SkillKey[]) expect(knows(k), k).toBe(true);
    endDojo(); game.dojo = null; fresh(false);
    for (const k of ['rift', 'flurry', 'wheel'] as SkillKey[]) expect(knows(k), k).toBe(false);
  });
  it('the info: 轮斩 by weapon, 双刀\'s cuts, its two lines, the bleed and 百分比掉血; 流光连斩\'s cuts, 收尾, walking, attack speed', () => {
    const w = skillInfo('wheel')!.lines.map((l) => l.text).join('\n');
    expect(w).toContain('剑圣 · 剑术 · 物理');
    for (const p of ['巨剑：160%', '太刀：140%', '双刀：35% × 5 段', '光剑：140%']) expect(w).toContain(p);
    expect(w).toContain('每一下都算一个不同的技能。'); expect(w).toContain('斩完手里还是原来的兵器。');
    expect(w).toContain('流血：每跳'); expect(w).toContain('另带敌人当前生命 2% 的掉血。'); expect(w).toContain('精英和首领每段最多掉');
    expect(w).toContain('霸体：0–1 秒');
    const f = skillInfo('flurry')!.lines.map((l) => l.text).join('\n');
    expect(f).toContain(`斩击：55% × ${multiHits(SK().flurry!.multi!)} 段`); expect(f).toContain('收尾：120%');
    expect(f).toContain('能用方向键往前后走。'); expect(f).toContain('整招跟着攻击速度变快。');
    expect(f).not.toContain('霸体');
  });
  it('the bot: 轮斩 when ready with an enemy in reach; 流光连斩 into two within 60 px', () => {
    const h = hero(); h.mp = h.maxMp;
    for (const k in h.cds) (h.cds as Record<string, number>)[k] = 99;
    h.cds.wheel = 0; mon('skeleton', 340); h.state = 'idle';
    expect(branchPick(h)).toBe('wheel');
    h.cds.wheel = 99; h.cds.flurry = 0;
    expect(branchPick(h)).toBe(null); // one enemy only
    mon('skeleton', 350); expect(branchPick(h)).toBe('flurry');
  });
});
