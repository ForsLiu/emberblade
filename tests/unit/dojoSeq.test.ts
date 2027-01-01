// BACKLOG 98 (SPEC M3.6 12.): the three branches' fixed 修炼场 sequences in data/dojo.json. Every step parses; every skill
// it names is this branch's or a common one and is learned by `seqLv`; the sequence bot stands in a skill's own `bot.near`–
// `bot.reach` window before pressing it (断头台 leaps: pressed from the usual 24 px it lands past the post and misses).
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { isSkillKey, setBranch, skillSpec } from '../../src/logic/branch';
import { setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { parseStep, startRun } from '../../src/logic/dojoRun';
import type { DojoStats } from '../../src/logic/dojoStats';
import { heroShape } from '../../src/logic/shapes';
import { awakeStats } from '../../src/logic/awake';

const seqOf = (b: string, awake = false): string[] => (DEFAULT_DATA.dojo[awake ? 'seqAwake' : 'seq'] as Record<string, string>)[b].split(',').map((s) => s.trim());

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  hooks.writeSave = () => {};
  fixSeed(1); startDojo('town', true);
}
beforeEach(fresh);

describe('the branches\' 修炼场 sequences (BACKLOG 98)', () => {
  it('every step parses; the skills are this branch\'s or common, learned by seqLv; each branch uses its signature skill', () => {
    for (const b of BRANCH_IDS) {
      const seq = seqOf(b), skills = seq.map((s) => s.split(':')[0]).filter(isSkillKey);
      for (const s of seq) expect(() => parseStep(s), `${b}: ${s}`).not.toThrow();
      for (const k of skills) {
        const S = skillSpec(k)!;
        expect(['common', b], `${b}: ${k}`).toContain(S.school);
        expect(S.lv, `${b}: ${k} learned by seqLv`).toBeLessThanOrEqual(DEFAULT_DATA.dojo.seqLv);
      }
      expect(skills).toContain(DEFAULT_DATA.branches[b].sig);
      // every skill of this branch (two base, the signature and three 第二章 ones) is in it
      // (the 觉醒技 has its own sequence, `seqAwake`: SPEC M4 17., BACKLOG 117)
      const own = Object.keys(DEFAULT_DATA.skills).filter((k) => DEFAULT_DATA.skills[k].school === b && !DEFAULT_DATA.skills[k].awaken);
      // 传送门 (BACKLOG 261) strikes only with what enemies shoot into it: against a post it would be time standing still
      expect(own.filter((k) => !skills.includes(k) && k !== 'portal' && !DEFAULT_DATA.skills[k].teaches /* (had through 换形, BACKLOG 332) */ && k !== 'revive' /* nor does 复苏 strike at all (BACKLOG 321) */), `${b}: every own skill in the sequence`).toEqual([]);
    }
  });

  it('a 龙骑士 goes through all five shapes in one round of his (BACKLOG 333)', () => {
    setClass('knight'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('dragon'); setHeroSw({ learnAll: true }); const seen: string[] = []; let out: DojoStats | null = null;
    startRun({ seq: seqOf('dragon'), seconds: 45, post: 'boss' }, (r) => { out = r; }); for (let i = 0; i < 3000 && !out; i++) { tick(STEP); const s = heroShape()!; if (seen.at(-1) !== s) seen.push(s); } expect(seen.slice(0, 6)).toEqual(['free', 'drill', 'wing', 'mount', 'ward', 'free']);
  });

  it('断头台 is pressed from inside its bot window and hits the post (the bot stands back first)', () => {
    setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('blood');
    const B = skillSpec('guillotine')!.bot!;
    let out: DojoStats | null = null, at = NaN;
    startRun({ seq: ['guillotine', 'wait:2'], seconds: 3, post: 'boss' }, (r) => { out = r; });
    for (let i = 0; i < 600 && !out; i++) {
      const h = W.hero!; tick(STEP);
      if (Number.isNaN(at) && h.mkey === 'guillotine') at = Math.abs(W.ents.find((e) => e.post)!.x - h.x);
    }
    expect(at).toBeGreaterThanOrEqual(B.near - 4); // the cast frame already moved a step
    expect(at).toBeLessThanOrEqual(B.reach);
    expect(out!.moves.guillotine?.dmg ?? 0).toBeGreaterThan(0);
  });

  // BACKLOG 117 (SPEC M4 17.): `seqAwake` at `seqAwakeLv`: open the 觉醒技, a round in its state, the 解放
  it('seqAwake: every step parses; this branch\'s or common skills learned by seqAwakeLv; every own skill and the 觉醒技 twice (open, 解放)', () => {
    const none = BRANCH_IDS.filter((b) => !Object.values(DEFAULT_DATA.skills).some((s) => s.school === b && s.awaken && s.unleash)); expect(none).toEqual(['paladin', 'judge', 'dragon' /* BACKLOG 335 to 337 */]); // (the 刺客's: BACKLOG 297 to 299)
    for (const b of BRANCH_IDS) if (!none.includes(b)) {
      const seq = seqOf(b, true), skills = seq.map((x) => x.split(':')[0]).filter(isSkillKey);
      for (const x of seq) expect(() => parseStep(x), `${b}: ${x}`).not.toThrow();
      for (const k of skills) { expect(['common', b], `${b}: ${k}`).toContain(skillSpec(k)!.school); expect(skillSpec(k)!.lv).toBeLessThanOrEqual(DEFAULT_DATA.dojo.seqAwakeLv); }
      const own = Object.keys(DEFAULT_DATA.skills).filter((k) => DEFAULT_DATA.skills[k].school === b);
      expect(own.filter((k) => !skills.includes(k) && k !== 'portal' /* as above: it takes him off the post */), `${b}: every own skill`).toEqual([]);
      const ak = own.find((k) => DEFAULT_DATA.skills[k].awaken)!;
      expect(seq.filter((x) => x === ak).length, `${b}: ${ak} opened and let go`).toBe(2);
    }
  });
  it('the sequence bot opens a 觉醒技 and presses it again for the 解放 (its cooldown runs; no cost); a third press is skipped', () => {
    setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setBranch('saint');
    let out: DojoStats | null = null;
    startRun({ seq: ['swordField', 'atk', 'swordField', 'swordField', 'wait:1'], seconds: 6, post: 'boss' }, (r) => { out = r; });
    for (let i = 0; i < 6 * 60 + 60 && !out; i++) tick(STEP);
    expect(out).not.toBeNull();
    expect(awakeStats()).toMatchObject({ opens: 1, releases: 1 });
    expect(out!.skipped).toBeGreaterThan(0);
  });
});
