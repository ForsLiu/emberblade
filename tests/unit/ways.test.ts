// BACKLOG 68 (SPEC M3.5 4., docs/GROWTH.md 不做元素): the four ways a hero takes HP off. Damage over time is worked out
// as it goes on and fixed after (attack, main-stat bonus, "deal more", DoT power, faith; no defense, no crit); 百分比掉血
// takes a share of current HP (no defense, no crit, no "deal more"; capped on elites and bosses); 代价 never takes the
// hero below 1; 转嫁 is a fixed number. Every skill's `ways` matches its fields; stats().ways adds up to the damage dealt;
// one function picks how each number looks.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { heroStats } from '../../src/logic/heroStats';
import { runStats } from '../../src/logic/stats';
import { afflict } from '../../src/logic/afflict';
import { dotDmg, faithPower, faithTime, heroAtkOf, heroMain, pctDmg } from '../../src/logic/damage';
import { deal, payCost, pctHit, transfer } from '../../src/logic/ways';
import { payHp } from '../../src/logic/blood';
import { turnMarks } from '../../src/logic/wheel';
import { numLook } from '../../src/render/numLook';
import type { MonKind } from '../../src/logic/consts';
import type { Mon, NumKind } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(68);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99;
  W.hero!.x = 100; W.hero!.y = 222;
});
afterEach(() => { fixSeed(null); });

function run(sec: number): void { for (let t = 0; t < sec; t += STEP) tick(STEP); }
function mon(kind: MonKind, x = 800): Mon {
  const m = makeMon(kind, x, 222, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e6;
  W.ents.push(m); if (kind === 'boss') game.boss = m; return m;
}
const base = () => W.D.growth.cls.swordsman.base;
const S = () => W.D.status;
/** One tick by SPEC M3.5 4. from the hero as they are now. */
const perNow = (k: 'bleed' | 'burn' | 'poison', up = 0): number => {
  const s = heroStats(), F = W.D.growth.faith;
  return Math.max(1, Math.round(S()[k].mult * s.patk * (1 + s.str / W.D.growth.dmg.mainDiv) * (1 + up) * (1 + s.dotUp + F.power * s.fai)));
};

describe('damage over time', () => {
  it('each tick is fixed as it goes on: changing attack, "deal more", defense and crit afterwards does not change it', () => {
    const m = mon('skeleton'), c = S().bleed, per = perNow('bleed');
    afflict(m, 'bleed', 'Q');
    expect(m.fx!.bleed!.per).toBe(per);
    // afterwards: much more strength and crit for sure, the target gets break and armour
    base().str += 500; W.D.growth.derive.crit.base = 1; m.pdef = 99999;
    afflict(m, 'break', 'Q');
    expect(perNow('bleed')).toBeGreaterThan(per);
    run(c.time * 2);
    const ticks = Math.floor((faithTime(c.time, heroStats().fai) + 1e-6) / c.tick);
    expect(1e6 - m.hp).toBe(ticks * per);
    expect(runStats().ways.dot).toBe(ticks * per);
    expect(runStats().ways.direct).toBe(0);
  });

  it('poison already on the target counts as "deal more" when it goes on; break does not (it cuts defense, BACKLOG 86)', () => {
    const m = mon('skeleton'); afflict(m, 'break', 'Q');
    afflict(m, 'burn', 'Q');
    expect(m.fx!.burn!.per).toBe(perNow('burn'));
    const p = mon('skeleton'); afflict(p, 'poison', 'Q'); afflict(p, 'burn', 'Q');
    expect(p.fx!.burn!.per).toBe(perNow('burn', (S().poison.vuln ?? 0) * faithPower(heroStats().fai)));
  });

  it('faith 0 and 200, DoT power 0 and 50 %: each tick and the time follow the formula', () => {
    for (const fai of [0, 200]) for (const dotUp of [0, 0.5]) {
      base().fai = fai;
      const atk = heroAtkOf(), main = heroMain();
      for (const k of ['bleed', 'burn', 'poison'] as const) {
        const c = S()[k], want = Math.max(1, Math.round(c.mult * atk * main * (1 + dotUp + 0.0005 * fai)));
        expect(dotDmg(c.mult, atk, main, 0, dotUp, fai), `${k} faith ${fai} power ${dotUp}`).toBe(want);
        expect(faithTime(c.time, fai)).toBeCloseTo(c.time * (1 + 0.001 * fai), 9);
      }
      // in play: the hero's faith now
      const m = mon('skeleton'); afflict(m, 'bleed', 'Q');
      expect(m.fx!.bleed!.time).toBeCloseTo(S().bleed.time * (1 + 0.001 * fai), 9);
      if (dotUp === 0) expect(m.fx!.bleed!.per).toBe(Math.max(1, Math.round(S().bleed.mult * atk * main * (1 + 0.0005 * fai))));
      W.ents = [];
    }
    // 200 faith: bleed 4 s → 4.8 s, 9 ticks instead of 8; each tick 10 % more
    base().fai = 200; const m = mon('skeleton'); afflict(m, 'bleed', 'Q'); const per = m.fx!.bleed!.per;
    run(6); expect(1e6 - m.hp).toBe(9 * per);
  });

  it('an elite or boss: the time multipliers stay as they were (no DoT multiplier in data: the same time)', () => {
    const t = (k: MonKind): number => { const m = mon(k); afflict(m, 'bleed', 'Q'); return m.fx!.bleed!.time; };
    expect(t('golem')).toBeCloseTo(t('skeleton'), 9);
    expect(t('boss')).toBeCloseTo(t('skeleton'), 9);
  });
});

describe('百分比掉血', () => {
  it('takes that share of current HP, rounded, at least 1; defense, crit and "deal more" change nothing', () => {
    const m = mon('skeleton'); m.hp = 12345;
    pctHit(m, 0.02, 'F'); expect(m.hp).toBe(12345 - 247);
    m.pdef = 99999; W.D.growth.derive.crit.base = 1; afflict(m, 'break', 'Q');
    const before = m.hp; pctHit(m, 0.02, 'F'); expect(before - m.hp).toBe(Math.round(before * 0.02));
    m.hp = 10; pctHit(m, 0.02, 'F'); expect(m.hp).toBe(9);
    expect(pctDmg(0, 0.5)).toBe(1);
  });

  it('on an elite or a boss one takes at most attack × main-stat bonus × pctCap', () => {
    const cap = Math.round(heroAtkOf() * heroMain() * W.D.growth.dmg.pctCap);
    for (const k of ['golem', 'boss'] as MonKind[]) {
      const m = mon(k); pctHit(m, 0.5, 'F'); expect(1e6 - m.hp, k).toBe(cap);
    }
    const s = mon('skeleton'); pctHit(s, 0.5, 'F'); expect(1e6 - s.hp).toBe(5e5);
  });

  it('a hit with `pct` deals its direct damage, then the share of what is left; both counted under the move by way', () => {
    const m = mon('skeleton'), h = W.hero!; h.cast++; h.mkey = 'F';
    hitTarget(h, m, { mult: 1, pct: 0.1 } as never, h.x);
    const st = runStats(), direct = st.ways.direct;
    expect(direct).toBeGreaterThan(0);
    expect(st.ways.pct).toBe(Math.round((1e6 - direct) * 0.1));
    expect(1e6 - m.hp).toBe(direct + st.ways.pct);
    expect(st.moves.F.dmg).toBe(1e6 - m.hp);
    expect(W.nums.some((n) => n.kind === 'pct')).toBe(true);
  });
});

describe('代价 and 转嫁', () => {
  it('代价 never takes the hero below 1; at 1 HP nothing is paid; ways.cost is what was paid', () => {
    const h = W.hero!; h.hp = 30;
    expect(payCost(h, 100)).toBe(29); expect(h.hp).toBe(1);
    expect(payCost(h, 100)).toBe(0); expect(h.hp).toBe(1);
    expect(runStats().ways.cost).toBe(29);
    expect(W.nums.filter((n) => n.kind === 'cost').map((n) => n.v)).toEqual(['-29']);
  });

  it('裂骨斩 pays its `hp` share as 代价, the same number in ways.cost and branch.hpSpent', () => {
    save.branch = 'blood'; resetRun(); const h = W.hero!;
    payHp(h, 'cleave');
    const st = runStats(); expect(st.ways.cost).toBe(Math.round(h.maxHp * W.D.skills.cleave.hp!)); expect(st.branch.hpSpent).toBe(st.ways.cost);
  });

  it('转嫁: a fixed number, no defense, no crit, no "deal more"', () => {
    save.branch = 'blood'; resetRun(); W.hero!.hp = 1; // 血怒 at its strongest
    const m = mon('skeleton'); m.pdef = 99999; W.D.growth.derive.crit.base = 1; afflict(m, 'break', 'Q');
    transfer(m, 50, 'Q'); expect(1e6 - m.hp).toBe(50);
    expect(runStats().ways.transfer).toBe(50);
    expect(W.nums.some((n) => n.kind === 'transfer' && n.v === '50')).toBe(true);
  });
});

describe('stats().ways and __game.deal', () => {
  it('direct + dot + pct + transfer = the damage dealt; cost apart', () => {
    const m = mon('skeleton'), h = W.hero!;
    h.cast++; h.mkey = 'A'; hitTarget(h, m, { mult: 1, pct: 0.01 } as never, h.x);
    afflict(m, 'burn', 'A'); run(3);
    deal(m, 'transfer', 40); deal(m, 'direct', 7); deal(m, 'pct', 0.01); deal(m, 'cost', 5);
    const w = runStats().ways;
    for (const k of ['direct', 'dot', 'pct', 'transfer', 'cost'] as const) expect(w[k], k).toBeGreaterThan(0);
    expect(w.direct + w.dot + w.pct + w.transfer).toBe(runStats().dmgDealt);
    expect(w.cost).toBe(5);
  });
});

describe('the data: `ways` matches the fields (SPEC M3.5 4.)', () => {
  type S = { name: string; dur?: number; hp?: number; ways?: string[]; hits?: { mult?: number; pct?: number }[]; multi?: { mult?: number; pct?: number; status?: string }; wave?: { mult?: number; pct?: number }; shots?: { mult?: number; pct?: number }[];
    slam?: { mult: number }; circle?: { status: string; erupt: { mult?: number; pct?: number } }; detonate?: { mult?: number; pct?: number }; cut?: { mult?: number; pct?: number };
    turns?: { weapon: 'great' | 'tachi' | 'dual' | 'light'; mult?: number }[]; link?: unknown; machine?: { kind: string; mult?: number; blast?: { mult?: number }; grab?: { hit: { mult?: number } } }; overload?: { blast: { mult?: number } }; ball?: { blast: { mult?: number; status?: string } }; darts?: { mult?: number }; strike?: { mult?: number; status?: string }; trade?: { mult?: number }; portal?: { back: { hit: { mult?: number } } }; turn?: { mult?: number }; chord?: { mult?: number }; halt?: { more: number }; spirit?: { hit: { mult?: number; pct?: number; status?: string }; land?: { mult?: number } }; wall?: { hit: { mult?: number }; burst: { mult?: number } }; cloud?: { hit: { mult?: number; status?: string } }; rain?: { hit: { mult?: number; status?: string } } };
  const all = (): S[] => [
    ...Object.values(W.D.moves as unknown as Record<string, S>).filter((m) => m.name), ...Object.values(W.D.moves.gunner as unknown as Record<string, S>).filter((m) => m.name), ...Object.values(W.D.skills as Record<string, S>),
  ];
  // 轮斩's turns (BACKLOG 96) carry their weapon's marks: 光剑 → pct, 太刀 → a crit bleeds (dot)
  const turnHits = (s: S) => (s.turns ?? []).map((u) => ({ ...u, ...turnMarks(u.weapon) }));
  const hitsOf = (s: S) => [...(s.hits ?? []), ...(s.shots ?? []), s.multi, s.wave, s.slam, s.circle?.erupt, s.detonate, s.cut, ...(s.machine ? [s.machine.blast ?? s.machine.grab?.hit ?? s.machine] : []), s.overload?.blast, s.ball?.blast, s.darts, s.strike, s.trade, s.portal?.back.hit, s.turn, s.chord, s.spirit?.land, s.halt && { mult: s.halt.more }, s.spirit?.hit, s.wall?.hit, s.wall?.burst, s.cloud?.hit, s.rain?.hit /* BACKLOG 259 */, ...turnHits(s)].filter((x): x is { mult?: number; pct?: number } => !!x);

  it('every move and skill writes `ways`', () => { for (const s of all()) expect(s.ways, s.name).toBeDefined(); });
  it('鲜血链接 is the one skill that 转嫁 (SPEC M3.6)', () => {
    expect(Object.entries(W.D.skills).filter(([, s]) => s.ways.includes('transfer')).map(([k]) => k)).toEqual(['bloodLink']);
    expect(all().filter((s) => s.link).map((s) => s.name)).toEqual(['鲜血链接']);
  });
  it('hp ⇔ cost; a hit with pct ⇔ pct; bleed, burn or poison ⇔ dot; a hit with a multiplier ⇔ direct; link ⇔ transfer', () => {
    for (const s of all()) {
      const w = new Set(s.ways), hits = hitsOf(s);
      // 鲜血链接 (BACKLOG 94, SPEC M3.6 数据改动: `link` 就有 `transfer`): the only way to 转嫁, a skill with no hit of its own
      expect(w.has('transfer'), s.name).toBe(!!s.link);
      if (!hits.length) continue; // 夺血, 剑气斩: their effect fields come in BACKLOG 87, 88
      expect(w.has('cost'), s.name).toBe(!!s.hp);
      expect(w.has('pct'), s.name).toBe(hits.some((h) => !!h.pct) || s.strike?.status === 'shock' || s.cloud?.hit.status === 'shock' /* 感电 takes a share (BACKLOG 252) */);
      const sts = [s.ball?.blast.status, s.rain?.hit.status, s.spirit?.hit.status, s.circle?.status, s.multi?.status, ...(s.hits ?? []).map((h) => (h as { status?: string }).status), ...turnHits(s).map((h) => h.critStatus)]; // 裂骨斩's hit bleeds (BACKLOG 86)
      expect(w.has('dot'), s.name).toBe(sts.some((x) => ['bleed', 'burn', 'poison'].includes(x ?? '')));
      expect(w.has('direct'), s.name).toBe(hits.some((h) => (h.mult ?? 0) > 0));
    }
  });
});

describe('how the numbers look (docs/ART.md 伤害数字的四种样子)', () => {
  it('one function picks colour, size and mark by kind', () => {
    const dmg = numLook('dmg');
    for (const k of ['bleed', 'burn', 'poison'] as NumKind[]) { expect(numLook(k).size).toBeLessThan(dmg.size); expect(numLook(k).col).not.toBe(dmg.col); }
    expect(numLook('crit').size).toBeGreaterThan(dmg.size);
    expect(numLook('pct')).toEqual({ col: '#efe3c8', size: dmg.size, mark: 'diamond' });
    // BACKLOG 99 (docs/ART.md 代价和转嫁, M3.6): the brighter blood red over a deep-indigo shadow
    expect(numLook('transfer')).toEqual({ col: '#e04a52', size: dmg.size, shade: '#232a4a' });
    expect(numLook('cost').col).toBe('#e04a52'); expect(numLook('cost').shade).toBe('#232a4a'); expect(numLook('cost').size).toBeLessThan(dmg.size);
    // 闪避 (docs/ART.md, M3.6): as large as direct damage, 10 px left
    expect(numLook('dodge').size).toBe(dmg.size); expect(numLook('dodge').dx).toBe(-10);
    // none of the new ways wears a status-outline colour
    for (const k of ['bleed', 'burn', 'poison', 'pct', 'cost', 'transfer', 'dodge'] as NumKind[])
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE]) for (const v of [numLook(k).col, numLook(k).shade]) if (v) expect(v.toLowerCase(), k).not.toBe(c.toLowerCase());
  });
});
