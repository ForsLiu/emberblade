// BACKLOG 44: the branch framework — data/branches.json, save.branch, the keys Q W E R T G and when each is known.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { STEP, inert } from '../../src/logic/consts';
import { BRANCH_IDS, BRANCH_KEYS, clone, DEFAULT_DATA, dataIssues, type GameData, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press, KEYMAP } from '../../src/logic/input';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { knownSkills, knows } from '../../src/logic/absorb';
import { branchName, setBranch, skillSpec } from '../../src/logic/branch';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { fixSave } from '../../src/logic/gear';
import { statusOf } from '../../src/logic/status';
import people from '../../data/people.json';
import type { Mon } from '../../src/logic/types';

const CLASS_MD = readFileSync(new URL('../../docs/CLASS.md', import.meta.url), 'utf8');

/** Test data: every branch skill gets a simple effect (弧光斩's move under its own name), as later tasks will fill in. */
function withEffects(d: GameData): GameData {
  for (const b of BRANCH_IDS) for (const k of BRANCH_KEYS) {
    const s = d.branches[b].skills[k];
    d.branches[b].skills[k] = { ...clone(d.skills.F), name: s.name, from: s.from, armor: false, inv: null };
  }
  return d;
}
/** Test data: every branch skill without its effect fields (only `name`, `lv` and `from`), as before BACKLOG 46–58 filled them in. */
function noEffects(d: GameData): GameData {
  for (const b of BRANCH_IDS) for (const k of BRANCH_KEYS) { const s = d.branches[b].skills[k]; d.branches[b].skills[k] = { name: s.name, lv: s.lv, from: s.from }; }
  return d;
}
function fresh(o: { cleared?: number; dungeon?: number; effects?: boolean; branch?: 'blood' | 'rune' | 'saint' | null } = {}): void {
  endDojo();
  W.D = o.effects === false ? noEffects(clone(DEFAULT_DATA)) : withEffects(clone(DEFAULT_DATA));
  Object.assign(save, newSave(), { cleared: o.cleared ?? 0, branch: o.branch ?? null, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: o.dungeon ?? 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(44); resetRun();
}
/** Presses skill `k` with full MP and no cooldown; returns the move the hero is in one step later. */
function cast(k: SkillKey): string | null {
  const h = W.hero!; h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null;
  press(k); tick(STEP); return h.mkey;
}
function finish(m: Mon): void {
  for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP);
  m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
}
/** Knocks the boss of the current dungeon and everything else out, then lets the room settle. */
function beatBoss(): void {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  W.hero!.x = b.x - 40; W.hero!.y = b.y; W.hero!.inv = 99;
  finish(b);
  for (const m of W.ents) if (!m.dead && !inert(m.kind)) finish(m);
  for (let i = 0; i < 60; i++) tick(STEP);
}

beforeEach(() => fresh());
afterEach(() => { endDojo(); fixSeed(null); });

describe('data/branches.json', () => {
  it('three branches, each with exactly Q W E R T G learned class, class, foreman, baul, ch2, ch2', () => {
    const B = DEFAULT_DATA.branches;
    expect(Object.keys(B)).toEqual([...BRANCH_IDS]);
    for (const b of BRANCH_IDS) {
      expect(Object.keys(B[b].skills)).toEqual(['Q', 'W', 'E', 'R', 'T', 'G']);
      expect(BRANCH_KEYS.map((k) => B[b].skills[k].from)).toEqual(['class', 'class', 'foreman', 'baul', 'ch2', 'ch2']);
    }
  });

  it('branch names, master names and skill names are all in docs/CLASS.md; masters are people', () => {
    const P = people as Record<string, { name: string }>;
    for (const b of Object.values(DEFAULT_DATA.branches)) {
      expect(CLASS_MD).toContain(b.name);
      expect(P[b.master], b.master).toBeTruthy();
      expect(CLASS_MD).toContain(P[b.master].name);
      for (const k of BRANCH_KEYS) expect(CLASS_MD, b.skills[k].name).toContain(b.skills[k].name);
    }
    expect([P.ulf.name, P.morgan.name, P.katherine.name]).toEqual(['乌尔夫', '莫甘', '凯瑟琳']);
  });

  it('大工头 teaches E and 鲍尔 R (names and effects by branch)', () => {
    expect([DEFAULT_DATA.bosses.foreman.skill, DEFAULT_DATA.bosses.baul.skill]).toEqual(['E', 'R']);
  });

  it('a skill may lack its effect for now, but one with an effect must write cancel, mp, cd, armor and inv', () => {
    expect(dataIssues(clone(DEFAULT_DATA))).toEqual([]);
    expect(dataIssues(withEffects(clone(DEFAULT_DATA)))).toEqual([]);
    const d = withEffects(clone(DEFAULT_DATA)) as unknown as { branches: { blood: { skills: { Q: Record<string, unknown> } } } };
    delete d.branches.blood.skills.Q.armor; delete d.branches.blood.skills.Q.inv;
    const issues = dataIssues(d).join('\n');
    expect(issues).toContain('branches.blood.skills.Q.armor');
    expect(issues).toContain('branches.blood.skills.Q.inv');
    const bad = clone(DEFAULT_DATA) as unknown as { branches: { rune: { skills: { W: { from: string } } } } };
    bad.branches.rune.skills.W.from = 'later';
    expect(dataIssues(bad).join('\n')).toContain('branches.rune.skills.W.from');
  });

  it('KeyQ KeyW KeyE KeyR KeyT KeyG press Q–G', () => {
    for (const k of BRANCH_KEYS) expect(KEYMAP['Key' + k]).toBe(k);
  });
});

describe('save.branch', () => {
  it('a new save has none; an old save without cls and branch gets swordsman and null; junk becomes null', () => {
    expect(newSave().branch).toBeNull();
    const old = JSON.parse(JSON.stringify(newSave())) as Record<string, unknown>; delete old.cls; delete old.branch;
    Object.assign(save, newSave()); delete (save as { cls?: string }).cls; delete (save as { branch?: unknown }).branch; Object.assign(save, old);
    fixSave(); expect([save.cls, save.branch]).toEqual(['swordsman', null]);
    (save as { branch: unknown }).branch = 'pirate'; fixSave(); expect(save.branch).toBeNull();
    save.branch = 'rune'; fixSave(); expect(save.branch).toBe('rune');
  });

  it('the HUD name tag: 剑士 before changing class, then the branch', () => {
    expect(branchName()).toBe('剑士');
    for (const [b, n] of [['blood', '血刃'], ['rune', '灵阵师'], ['saint', '剑圣']] as const) { setBranch(b); expect(branchName()).toBe(n); }
  });
});

describe('Q W E R T G', () => {
  it('a new save: Q to G do nothing', () => {
    expect(knownSkills()).toEqual(['A', 'F']);
    for (const k of BRANCH_KEYS) { const mp = W.hero!.mp; expect(cast(k), k).toBeNull(); expect(W.hero!.mp).toBe(mp); }
  });

  it('with a branch and effects: Q and W cast at once; E, R, T, G do not yet', () => {
    for (const b of BRANCH_IDS) {
      fresh({ branch: b });
      expect(knownSkills()).toEqual(['A', 'F', 'Q', 'W']);
      expect(cast('Q')).toBe('Q'); expect(cast('W')).toBe('W');
      expect(W.hero!.cds.W).toBe(skillSpec('W')!.cd); // the cast takes the branch's own data
      for (const k of ['E', 'R', 'T', 'G'] as const) expect(cast(k), k).toBeNull();
      expect(skillSpec('Q')!.name).toBe(DEFAULT_DATA.branches[b].skills.Q.name);
    }
  });

  it('E after the first clear of 发条矿场, R after 黄铜大厅; T and G never in a dungeon', () => {
    fresh({ branch: 'blood', cleared: 3 }); expect(cast('E')).toBeNull();
    fresh({ branch: 'blood', cleared: 4 }); expect(cast('E')).toBe('E'); expect(cast('R')).toBeNull();
    fresh({ branch: 'blood', cleared: 5 }); expect(cast('R')).toBe('R');
    expect(knownSkills()).toEqual(['A', 'S', 'D', 'F', 'Q', 'W', 'E', 'R']);
    for (const k of ['T', 'G'] as const) expect(cast(k), k).toBeNull();
  });

  it('an old save (all five cleared) that picks a branch knows Q, W, E and R at once', () => {
    fresh({ cleared: 5 });
    expect(knownSkills()).toEqual(['A', 'S', 'D', 'F']);
    setBranch('saint');
    expect(knownSkills()).toEqual(['A', 'S', 'D', 'F', 'Q', 'W', 'E', 'R']);
  });

  it('T and G only with 学会全部技能 in the 修炼场', () => {
    fresh({ branch: 'rune', cleared: 5 });
    fixSeed(44); startDojo('title');
    expect(knows('T')).toBe(false);
    setHeroSw({ learnAll: true });
    expect(knownSkills()).toEqual(['A', 'S', 'D', 'F', 'Q', 'W', 'E', 'R', 'T', 'G']);
    expect(cast('T')).toBe('T'); expect(cast('G')).toBe('G');
    // not changed class: 学会全部技能 is the four base skills only
    setBranch(null); expect(knownSkills()).toEqual(['A', 'S', 'D', 'F']);
  });

  it('a skill without its effect fields does nothing, even with 学会全部技能', () => {
    fresh({ branch: 'blood', cleared: 5, effects: false });
    for (const k of BRANCH_KEYS) expect(cast(k), k).toBeNull();
    startDojo('title'); setHeroSw({ learnAll: true });
    expect(knownSkills()).toEqual(['A', 'S', 'D', 'F']);
    for (const k of BRANCH_KEYS) expect(cast(k), k).toBeNull();
  });
});

describe('absorbing a branch skill', () => {
  it('the first clear of 发条矿场 plays no star core scene while E has no effect (or before changing class)', () => {
    fresh({ branch: 'blood', cleared: 3, dungeon: 3, effects: false });
    beatBoss(); expect(game.absorb).toBeNull();
    fresh({ branch: null, cleared: 3, dungeon: 3 });
    beatBoss(); expect(game.absorb).toBeNull();
  });

  it('with the effect, the first clear of 发条矿场 queues E (the branch skill)', () => {
    fresh({ branch: 'saint', cleared: 3, dungeon: 3 });
    beatBoss(); expect(game.absorb?.key).toBe('E');
  });
});

describe('a branch skill with an armor window', () => {
  it('statusOf follows [start, end]', () => {
    fresh({ branch: 'blood' });
    const q = W.D.branches.blood.skills.Q; q.armor = [0.05, 0.15]; q.dur = 0.4;
    const h = W.hero!; h.mp = h.maxMp; press('Q');
    const seen: [number, string | null][] = [];
    for (let i = 0; i < 20; i++) { tick(STEP); if (h.mkey === 'Q') seen.push([h.mt, statusOf(h)]); }
    expect(seen.length).toBeGreaterThan(10);
    for (const [t, s] of seen) expect(s, `t=${t.toFixed(3)}`).toBe(t >= 0.05 && t <= 0.15 ? 'armor' : null);
  });
});

