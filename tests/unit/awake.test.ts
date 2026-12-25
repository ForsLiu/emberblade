// BACKLOG 113 (SPEC M4 10., 验收 “觉醒” and “霸体和无敌一致”): the shared frame of the three 觉醒技. Pressed outside the
// state: the 0.6 s open, invincible all along (statusOf and a hit agree), the cooldown from that moment, the state for
// `awaken.time` s lengthened by 信仰. Pressed in the state: the 解放 (its own 霸体, statusOf and a hit agree), once; it does
// not end the state; a second press does nothing. With the cooldown ready while the state is still on, the press is the
// 解放. The bar cell writes the 解放's short name in the state; the skill info has the common lines. At +50 % speed too.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, resetDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { barName, setBranch } from '../../src/logic/branch';
import { statusOf } from '../../src/logic/status';
import { awakeInfo, awakeKey, awakeStats, awakeTime } from '../../src/logic/awake';
import { cdOf } from '../../src/logic/pace';
import { skillInfo } from '../../src/logic/skillInfo';
import { fill, TXT } from '../../src/logic/text';
import { learned } from '../../src/logic/absorb';
import { heroStats, type Stats } from '../../src/logic/heroStats';

const S = DEFAULT_DATA.skills;
const AWAKE: Record<string, SkillKey> = { blood: 'bloodStar', rune: 'commander', saint: 'swordField' };
const hero = () => W.hero!;

function fresh(b: BranchId, attrs: Partial<Stats> = {}): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 35 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(100); startDojo('town', true); setBranch(b);
  W.ents = [];
  setHeroLv(40); setHeroSw({ learnAll: true, infMp: true }); setAttrs(attrs);
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6;
  for (const k in h.cds) h.cds[k] = 0;
}
beforeEach(() => overrideRandom(() => 0.5));
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

const run = (sec: number) => { for (let i = 0; i < Math.round(sec / STEP); i++) tick(STEP); };
/** A plain monster hit now: what statusOf said, whether it landed, whether the move was broken. */
function struck(): { st: ReturnType<typeof statusOf>; landed: boolean; broke: boolean } {
  const h = hero(), st = statusOf(h), k = h.mkey;
  const landed = hitTarget({ team: 1, atk: 10, lv: 1 }, h, { mult: 1, knock: 60, stun: 0.3 }, h.x - 10);
  return { st, landed, broke: h.state !== 'move' || h.mkey !== k };
}

describe('觉醒技 data (BACKLOG 113)', () => {
  it('three, one per branch: from the 镜湖, Lv 35, 60 s cooldown (血星 45: BACKLOG 117), the open invincible all along, the 解放 霸体 all along and not invincible', () => {
    for (const [b, k] of Object.entries(AWAKE)) {
      const s = S[k]!;
      expect(s.school).toBe(b); expect(s.from).toEqual({ awaken: true }); expect(s.lv).toBe(35); expect(s.cd).toBe(b === 'blood' ? 45 : 60); expect(s.cat).toBe('other');
      expect(s.inv).toEqual([0, 0.6]); expect(s.armor).toBe(false); expect(s.dur).toBeGreaterThan(0.6 + 0.03); // the open's 0.6 s and its lingering frame
      expect(s.unleash!.armor).toEqual([0, s.unleash!.dur]); expect(s.unleash!.inv).toBeNull();
      expect(awakeKey(b)).toBe(k);
    }
    expect([S.bloodStar!.awaken!.time, S.commander!.awaken!.time, S.swordField!.awaken!.time]).toEqual([30, 25, 25]); // BACKLOG 117 balance (SPEC draft 20, 25, 20)
    expect([S.bloodStar!.hp, S.commander!.mp, S.swordField!.mp]).toEqual([0.1, 100, 100]);
    expect([S.bloodStar!.unleash!.name, S.commander!.unleash!.name, S.swordField!.unleash!.name]).toEqual(['血星坠', '全军冲锋', '万剑齐发']);
    expect([S.bloodStar!.unleash!.abbr, S.commander!.unleash!.abbr, S.swordField!.unleash!.abbr]).toEqual(['星坠', '全军', '万剑']);
    // the skill bar's order: each after its branch's last skill (SPEC M4 数据改动)
    const o = DEFAULT_DATA.skillbar.order;
    expect(o.indexOf('bloodStar')).toBe(o.indexOf('guillotine') + 1); expect(o.indexOf('commander')).toBe(o.indexOf('plagueCircle') + 1); expect(o.indexOf('swordField')).toBe(o.indexOf('wheel') + 1);
    // every skill with `awaken` has `unleash` and the other way round (天降重装's 解放 comes with BACKLOG 218)
    for (const [k, s] of Object.entries(S)) if (k !== 'exosuit') expect(!!s.awaken, k).toBe(!!s.unleash);
  });
});

for (const [label, attrs] of [['at base speed', {}], ['at +50 % attack and cast speed', { aspd: 0.5, cspd: 0.5 }]] as const) {
  describe(`the shared frame, ${label}`, () => {
    for (const [b, k] of Object.entries(AWAKE) as [BranchId, SkillKey][]) {
      it(`${k}: open invincible 0–0.6 s, cooldown from the open; 解放 once with 霸体; the state runs on to its time`, () => {
        fresh(b, attrs); const h = hero(), s = S[k]!, T = awakeTime(W.D.skills[k]!);
        expect(learned(k)).toBe(true);
        press(k); tick(STEP);
        expect(h.mkey).toBe(k); expect(h.cds[k]).toBeCloseTo(cdOf(s.cd), 5);
        // 血星's price goes straight into its star (BACKLOG 114, SPEC M4 11.); the others start from 0
        expect(awakeInfo()).toMatchObject({ id: k, released: false, store: S[k]!.awaken!.star ? Math.round(h.maxHp * S[k]!.hp!) : 0 });
        expect(awakeInfo()!.left).toBeCloseTo(T - STEP, 5);
        // inside the open: invincible, a hit misses
        while (h.mt < 0.3) tick(STEP);
        let r = struck(); expect(r).toEqual({ st: 'inv', landed: false, broke: false });
        // after it (and its lingering frame): nothing, a hit lands and staggers
        while (h.mkey === k) tick(STEP);
        run(0.05); expect(statusOf(h)).toBeNull();
        // the bar cell writes the 解放's short name in the state
        expect(barName(k)).toBe(s.unleash!.abbr);
        // the 解放: 霸体 the whole move, not invincible; a hit lands and the move goes on
        h.state = 'idle'; h.move = null; h.mkey = null;
        const before = awakeInfo()!.left;
        press(k); tick(STEP);
        expect(h.mkey).toBe(k); expect(h.move!.dur).toBe(s.unleash!.dur);
        expect(awakeInfo()!.released).toBe(true);
        while (h.mt < s.unleash!.dur / 2) tick(STEP);
        r = struck(); expect(r).toEqual({ st: 'armor', landed: true, broke: false });
        while (h.mkey === k) tick(STEP);
        // after the 解放 is over (BACKLOG 121): nothing, a hit lands and staggers
        run(0.05); expect(statusOf(h)).toBeNull();
        r = struck(); expect(r).toMatchObject({ st: null, landed: true });
        h.state = 'idle'; h.move = null; h.mkey = null;
        // the state was not cut short: its seconds kept running from where they were
        const spent = before - awakeInfo()!.left; expect(spent).toBeGreaterThan(0); expect(awakeInfo()!.left).toBeGreaterThan(0);
        // a second 解放: nothing at all (no move, no note)
        h.state = 'idle'; run(0.1);
        const notes = game.msgs.length; press(k); tick(STEP);
        expect(h.mkey).toBeNull(); expect(game.msgs.length).toBe(notes); expect(awakeInfo()!.released).toBe(true);
        // the state ends at its time, not before
        run(awakeInfo()!.left - 0.1); expect(awakeInfo()).not.toBeNull();
        run(0.2); expect(awakeInfo()).toBeNull();
        expect(barName(k)).toBe(s.name.slice(0, 2));
        const st = awakeStats(); expect(st.opens).toBe(1); expect(st.releases).toBe(1); expect(st.time).toBeCloseTo(T, 1);
      });
    }
  });
}

describe('after the 解放 the reactions go on (SPEC M4 验收“觉醒”: 解放以后反应照有, BACKLOG 121)', () => {
  for (const [b, k] of Object.entries(AWAKE) as [BranchId, SkillKey][]) {
    it(`${k}: after 解放, the branch's skills still react in the state`, () => {
      fresh(b); const h = hero();
      const post = makeMon('skeleton', h.x + 40, h.y); post.maxHp = post.hp = 1e9; post.cd = 99; W.ents.push(post);
      press(k); tick(STEP); while (h.mkey === k) tick(STEP);
      h.state = 'idle'; h.move = null; h.mkey = null;
      press(k); tick(STEP); expect(awakeInfo()!.released).toBe(true);
      while (h.mkey === k) tick(STEP);
      const sum = () => Object.values(awakeStats().reacts).reduce((a, n) => a + n, 0), r0 = sum();
      const mine = (Object.keys(S) as SkillKey[]).filter((x) => S[x]!.school === b && !S[x]!.awaken);
      for (const x of mine) {
        if (!awakeInfo()) break;
        Object.assign(h, { state: 'idle', move: null, mkey: null, x: post.x - 40, y: post.y, face: 1 }); h.cds[x] = 0;
        press(x); tick(STEP);
        for (let i = 0; i < 240 && h.mkey; i++) tick(STEP);
      }
      expect(awakeInfo(), `${k}: still in the state`).not.toBeNull();
      expect(sum(), `${k}: reactions after 解放`).toBeGreaterThan(r0);
    });
  }
});

describe('the shared frame: cooldown and 信仰', () => {
  it('the cooldown ready while the state is still on: the press is the 解放, not a new open', () => {
    fresh('rune'); const h = hero();
    press('commander'); tick(STEP); while (h.mkey === 'commander') tick(STEP);
    h.cds.commander = 0; // a big cooldown cut
    press('commander'); tick(STEP);
    expect(awakeInfo()!.released).toBe(true); expect(awakeStats().opens).toBe(1); expect(h.move!.dur).toBe(S.commander!.unleash!.dur);
  });
  it('信仰 200 lengthens the state by 0.1 % each (time × 1.2), and only the time', () => {
    const T0 = S.swordField!.awaken!.time; // 25 s after BACKLOG 117
    fresh('saint', { fai: 200 }); const h = hero(), fai = heroStats().fai;
    expect(awakeTime(W.D.skills.swordField!, 200)).toBeCloseTo(T0 * 1.2, 6); // 信仰 200 alone: the time × 1.2
    expect(fai).toBeGreaterThanOrEqual(200); // the hero's own 信仰 plus the 200 set
    const want = T0 * (1 + W.D.growth.faith.time * fai);
    press('swordField'); tick(STEP);
    expect(awakeInfo()!.left).toBeCloseTo(want - STEP, 5);
    expect(h.mkey).toBe('swordField');
  });
  it('the skill info has the common lines with the state time this hero gets', () => {
    fresh('blood', { fai: 100 });
    const lines = skillInfo('bloodStar')!.lines.map((l) => l.text), secs = S.bloodStar!.awaken!.time * (1 + W.D.growth.faith.time * heroStats().fai);
    expect(lines).toContain(fill(TXT.tip.awakeTime, { 秒: String(Math.round(secs * 10) / 10) }));
    expect(lines).toContain(fill(TXT.tip.awakeUnleash, { 解放名: '血星坠' }));
    expect(lines).toContain(TXT.tip.awakeKeep); expect(lines).toContain(TXT.tip.awakeOnce);
    expect(lines).toContain(TXT.tip.fromLake);
  });
  it('一键复位 in the 修炼场 ends the state: the next press opens it again (review 113)', () => {
    fresh('blood'); const h = hero();
    press('bloodStar'); tick(STEP); while (h.mkey === 'bloodStar') tick(STEP);
    expect(awakeInfo()).not.toBeNull();
    resetDojo(); expect(awakeInfo()).toBeNull();
    press('bloodStar'); tick(STEP);
    expect(awakeStats().opens).toBe(2); expect(awakeInfo()!.released).toBe(false);
  });
  it('another branch\'s 觉醒技 is never learned', () => {
    fresh('blood');
    expect(learned('bloodStar')).toBe(true); expect(learned('commander')).toBe(false); expect(learned('swordField')).toBe(false);
  });
});
