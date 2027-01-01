// BACKLOG 44, 83: the branch framework — data/branches.json, save.branch, the branch skills by id and when each is known.
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { chargeNow } from '../../src/logic/draw';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { STEP, inert } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA, dataIssues, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { actOf } from '../../src/logic/keys';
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
/** 拜师 needs this level (data/story.json `train.pick.lv`, SPEC M3.6 5.): the masters' skills need it too. */
const STORY_PICK_LV = (JSON.parse(readFileSync(new URL('../../data/story.json', import.meta.url), 'utf8')) as { train: { pick: { lv: number } } }).train.pick.lv;
/** SPEC M4 2.: the entry levels of 王道关, 星塔 and 审判庭地牢, whose bosses' star cores teach the branch skills. */
const CH2_CORE_LV: Record<string, number> = { reynard: 20, cyrus: 25, victor: 30 };

function fresh(o: { cleared?: number; dungeon?: number; branch?: 'blood' | 'rune' | 'saint' | null } = {}): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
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
  press(k); tick(STEP); return h.mkey ?? chargeNow()?.k ?? (swapOpen() ? 'swap' : null); // 拔刀术 charges first (BACKLOG 87); 换剑 opens its panel (BACKLOG 92)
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
  it('three branches, each with its master, the skill the master teaches (`sig`, a skill of its own) and its passives', () => {
    const B = DEFAULT_DATA.branches;
    expect(Object.keys(B)).toEqual([...BRANCH_IDS]);
    for (const b of BRANCH_IDS) {
      const sig = DEFAULT_DATA.skills[B[b].sig];
      expect(sig, B[b].sig).toBeTruthy();
      expect(sig.school).toBe(b);
      if (b === 'judge') { expect(sig.from).toEqual({ core: 'foreman' }); expect(DEFAULT_DATA.skills).not.toHaveProperty('avatar'); } /* (till 化身 is there: BACKLOG 323) */ else expect(sig.from).toEqual({ master: B[b].master });
      expect(B[b].passives.length).toBeGreaterThan(0);
      expect((B[b] as Record<string, unknown>).skills, 'skills moved to data/skills.json').toBeUndefined();
    }
  });

  it('branch names, master names, passive names and skill names are all in docs/CLASS.md; masters are people', () => {
    const P = people as Record<string, { name: string }>;
    for (const b of Object.values(DEFAULT_DATA.branches)) {
      expect(CLASS_MD).toContain(b.name);
      expect(P[b.master], b.master).toBeTruthy();
      expect(CLASS_MD).toContain(P[b.master].name);
      for (const n of b.passives) expect(CLASS_MD, n).toContain(n);
    }
    for (const s of Object.values(DEFAULT_DATA.skills)) expect(CLASS_MD, s.name).toContain(s.name);
    expect([P.ulf.name, P.morgan.name, P.katherine.name]).toEqual(['乌尔夫', '莫甘', '凯瑟琳']);
  });

  it('star cores teach by skill id: 老霍克 坠星斩, 巴克 旋刃, 哈罗德 夺血, 大工头 炎魂阵, 鲍尔 剑气斩 (BACKLOG 85)', () => {
    const B = DEFAULT_DATA.bosses;
    expect([B.hawk.skill, B.buck.skill, B.harold.skill, B.foreman.skill, B.baul.skill]).toEqual([{ swordsman: 'meteor', gunner: 'grenade', mage: 'starcall', assassin: 'knifeFan', knight: 'maul' }, { swordsman: 'spin', gunner: 'fanfire', mage: 'ray', assassin: 'jabs', knight: 'swath' }, { swordsman: 'drain', gunner: 'flamer', mage: 'icicle', assassin: 'hookChain', knight: 'revive' }, { swordsman: 'fireCircle', gunner: 'turret', mage: 'iceWolf', assassin: 'sand', knight: 'chains' }, { swordsman: 'slash', gunner: 'hover', mage: 'slit', assassin: 'arrowRain', knight: 'dragonRush' }]); // by class (BACKLOG 201); the 枪手's 手雷, 快枪, 滞空射击 (BACKLOG 204), 火焰喷射器, 哨戒炮台 (BACKLOG 205); the 魔法师's 引星, 扫光, 空间切割 (BACKLOG 249), 冰锥, 冰狼 (250); the 刺客's 甩刀, 乱刺, 锁链钩 (284); the 骑士's 重锤, 横扫, 复苏 (318), 审讯锁链, 龙突 (319)
    for (const [k, b] of Object.entries(B)) for (const s of typeof b.skill === 'string' ? [b.skill] : Object.values(b.skill ?? {})) expect(DEFAULT_DATA.skills[s].from, k).toEqual({ core: k });
  });

  it('every skill writes school, cat, from, cancel, mp, cd, armor and inv; a wrong school, from or boss skill is reported', () => {
    expect(dataIssues(clone(DEFAULT_DATA))).toEqual([]);
    const d = clone(DEFAULT_DATA) as unknown as { skills: Record<string, Record<string, unknown>>; bosses: Record<string, { skill: unknown }> };
    delete d.skills.cleave.cancel; delete d.skills.cleave.armor; delete d.skills.cleave.inv; d.skills.iceCircle.school = 'pirate'; d.skills.rift.from = 'class';
    const issues = dataIssues(d).join('\n');
    for (const p of ['skills.cleave.cancel', 'skills.cleave.armor', 'skills.cleave.inv', 'skills.iceCircle.school', 'skills.rift.from']) expect(issues).toContain(p);
    // the cross checks run on data that is otherwise fine
    const e = clone(DEFAULT_DATA) as unknown as { bosses: Record<string, { skill: unknown }> }; e.bosses.hawk.skill = 'S';
    expect(dataIssues(e).join('\n')).toContain('bosses.hawk.skill');
  });

  it('every skill writes `lv` (SPEC M3.6 数据改动): a level skill\'s is that level, a star core\'s no higher than its dungeon\'s entry level, a master\'s the 拜师 level', () => {
    const raw = JSON.parse(readFileSync(new URL('../../data/skills.json', import.meta.url), 'utf8')) as Record<string, Record<string, unknown>>;
    const S = (raw.skills ?? raw) as Record<string, { lv?: unknown; from: Record<string, unknown> }>, D = DEFAULT_DATA;
    expect(Object.values(S).filter((s) => !['gunner', 'mage', 'assassin', 'knight'].includes((s as { cls?: string }).cls!))).toHaveLength(26); // BACKLOG 112: 格挡; BACKLOG 113: 血星, 统领降临, 剑域
    const sword = { level: 0, core: 0, master: 0, lake: 0 }, gun = { level: 0, core: 0, master: 0, lake: 0 }, wand = { ...gun }, knife = { ...gun }, shield = { ...gun };
    for (const [k, s] of Object.entries(S)) {
      expect(Number.isInteger(s.lv) && (s.lv as number) >= 1, `${k}.lv written in data/skills.json`).toBe(true);
      const lv = s.lv as number, f = s.from, cls = (s as { cls?: string }).cls, seen = cls === 'gunner' ? gun : cls === 'mage' ? wand : cls === 'assassin' ? knife : cls === 'knight' ? shield : sword;
      if ('level' in f) { expect(lv, k).toBe(f.level); seen.level++; }
      if ('core' in f) {
        const g = D.dungeons.find((d) => d.boss === f.core);
        // SPEC M4 2.: the chapter 2 cores' bosses come with their dungeons (BACKLOG 107, 109, 111); until then their levels are SPEC's
        if (!g) expect(lv, `${k}: ${String(f.core)} is a dungeon's boss or a chapter 2 one to come`).toBe(CH2_CORE_LV[String(f.core)]);
        else expect(lv, `${k} (${g.name} Lv ${g.lv})`).toBeLessThanOrEqual(g.lv);
        seen.core++;
      }
      if ('master' in f) { expect(lv, k).toBe(STORY_PICK_LV); seen.master++; }
      if ('lake' in f) { expect(lv, `${k}: 镜湖 is Lv 35 (SPEC M4 8.)`).toBe(35); seen.lake++; }
    }
    expect(shield).toEqual({ level: 3, core: 5, master: 1 /* 祈祷 (BACKLOG 321) */, lake: 0 }); /* 审判之锤; 重锤, 横扫, 复苏 (BACKLOG 318); 破甲斩, 龙息; 审讯锁链, 龙突 (319) */ expect(knife).toEqual({ level: 3, core: 14, master: 3, lake: 0 }); expect(Object.entries(S).filter(([, s]) => (s as { cls?: string }).cls === 'assassin').map(([k, s]) => [k, s.lv, s.from])).toEqual([['sweep', 1, { start: true }], ['smoke', 1, { start: true }], ['knifeFan', 1, { core: 'hawk' }], ['jabs', 5, { core: 'buck' }], ['slipBehind', 3, { level: 3 }], ['hookChain', 9, { core: 'harold' }], ['imprint', 20, { master: 'corva' }], ['linkChain', 20, { core: 'reynard' }], ['decoy', 25, { core: 'cyrus' }], ['shadowKill', 30, { core: 'victor' }], ['twinShade', 35, { awaken: true }], ['detonate', 20, { master: 'dorothy' }], ['acid', 20, { core: 'reynard' }], ['numbDart', 25, { core: 'cyrus' }], ['rend', 30, { core: 'victor' }], ['nest', 35, { awaken: true }], ['brand', 20, { master: 'ivy' }], ['fang', 6, { level: 6 }], ['beartrap', 9, { level: 9 }], ['sand', 13, { core: 'foreman' }], ['arrowRain', 17, { core: 'baul' }], ['blastTrap', 20, { core: 'reynard' }], ['campfire', 25, { core: 'cyrus' }], ['fullDraw', 30, { core: 'victor' }], ['hunt', 35, { awaken: true }]]); // the 刺客's (BACKLOG 282, 284, 285)
    expect(gun).toEqual({ level: 3, core: 14, master: 3, lake: 0 }); // the 枪手's (BACKLOG 204, 205; three of chapter two for each branch, 214–216); 排热冲击 (207), 齐射 (208), 换弹 (209)
    expect(wand).toEqual({ level: 3, core: 14, master: 3, lake: 0 }); // the 魔法师's (three of chapter two for the 元素师: 259, the 召唤师: 260, the 奇术师: 261; BACKLOG 249, 250; 雷击 252, 替身 253, 时停 254)
    expect(sword).toEqual({ level: 3, core: 14, master: 3, lake: 1 }); // BACKLOG 112: 格挡 from the 镜湖 // M4: the nine branch skills come from chapter 2 star cores
  });

  it('the skill keys are not fixed keys any more: each one is a slot of the bar', () => {
    for (const c of ['KeyA', 'KeyS', 'KeyQ', 'KeyW', 'KeyT', 'KeyH', 'ControlLeft', 'AltLeft']) expect(actOf(c), c).toMatch(/^slot\d+$/);
    expect(actOf('KeyX')).toBe('atk');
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

/** The two skills each branch's master teaches now (BACKLOG 83: still the M3 pair; 85 and 90–92 change the sources). */
const PAIR = { blood: ['cleave', 'frenzy'], rune: ['iceCircle', 'possess'], saint: ['draw', 'swap'] } as const; // 降灵 (BACKLOG 91) after 冰魂阵 has laid a circle; 换剑 (BACKLOG 92) is 凯瑟琳's
/** BACKLOG 85: what the levels teach (3, 6, 9) whatever the branch, and what the masters still teach. */
const LV = ['cleave', 'iceCircle', 'draw'], MASTER = ['frenzy', 'possess', 'swap'];

describe('branch skills by id', () => {
  it('a new Lv1 save: only 挑天斩 and 弧光斩; the branch skills do nothing', () => {
    save.lv = 1; resetRun();
    expect(knownSkills()).toEqual(['rise', 'arc']);
    for (const k of Object.values(PAIR).flat()) { const mp = W.hero!.mp; expect(cast(k), k).toBeNull(); expect(W.hero!.mp).toBe(mp); }
  });

  it('Lv20 before 转职: the three basic skills the levels teach cast (BACKLOG 85), the masters\' do not', () => {
    expect(knownSkills()).toEqual(['rise', 'arc', ...LV]);
    for (const k of LV) expect(cast(k), k).toBe(k);
    for (const k of MASTER) expect(cast(k), k).toBeNull();
  });

  it('with a branch: its two skills cast at once; the other branches\' are known but off the bar and do not cast', () => {
    for (const b of (['blood', 'rune', 'saint'] as const)) {
      fresh({ branch: b });
      expect(knownSkills().sort()).toEqual(['rise', 'arc', ...LV, PAIR[b][1]].sort());
      // 降灵 takes a circle in (BACKLOG 91): 冰魂阵's move is played out first so its circle is on the ground
      for (const k of PAIR[b]) { if (k === 'possess') for (let i = 0; i < 30; i++) tick(STEP); expect(cast(k)).toBe(k); if (k === 'swap') pickWeapon('tachi'); expect(W.hero!.cds[k]).toBe(skillSpec(k)!.cd); } // 换剑's cooldown starts with the pick
      for (const o of (['blood', 'rune', 'saint'] as const)) if (o !== b) for (const k of PAIR[o]) expect(cast(k), k).toBeNull();
    }
  });

  it('an old save (all five cleared) that picks a branch knows its master\'s skill at once', () => {
    fresh({ cleared: 5 });
    expect(knownSkills()).toEqual(['rise', 'meteor', 'spin', 'arc', ...LV, 'drain', 'fireCircle', 'slash']); // 夺血, 炎魂阵, 剑气斩 from 灰烬林's, 发条矿场's and 黄铜大厅's star cores (BACKLOG 86–88)
    setBranch('saint');
    expect(knownSkills().sort()).toEqual(['rise', 'meteor', 'spin', 'arc', ...LV, 'drain', 'fireCircle', 'slash', 'swap'].sort());
  });

  it('学会全部技能 in the 修炼场: the common four, the basic ones with an effect, and the branch\'s own', () => {
    fresh({ branch: 'rune' }); save.lv = 1;
    fixSeed(44); startDojo('title');
    expect(knows('meteor')).toBe(false);
    setHeroSw({ learnAll: true });
    expect(knownSkills().sort()).toEqual(['rise', 'meteor', 'spin', 'arc', ...LV, 'drain', 'fireCircle', 'slash', 'possess', 'requiem', 'deathKnight', 'plagueCircle', 'guard', 'commander'].sort()); // 格挡 (BACKLOG 112); this branch's 觉醒技 (BACKLOG 113); 镇魂斩 from 王道关 since BACKLOG 91: 修炼场 only; 亡骑召唤, 瘟魂阵 (BACKLOG 95)
    expect(cast('meteor')).toBe('meteor');
    // not changed class: 学会全部技能 is the four common skills and the basic ones
    setBranch(null); expect(knownSkills()).toEqual(['rise', 'meteor', 'spin', 'arc', ...LV, 'drain', 'fireCircle', 'slash', 'guard']); // 夺血 since BACKLOG 88; 格挡 (BACKLOG 112)
  });
});

describe('star cores', () => {
  it('the first clear of 发条矿场 teaches 炎魂阵 (BACKLOG 86), 黄铜大厅 剑气斩 (BACKLOG 87)', () => {
    fresh({ branch: 'blood', cleared: 3, dungeon: 3 });
    beatBoss(); expect(game.absorb?.key ?? game.learned).toBe('fireCircle');
    fresh({ branch: 'saint', cleared: 4, dungeon: 4 });
    beatBoss(); expect(game.absorb?.key ?? game.learned).toBe('slash');
  });

  it('the first clear of 黑泥洼 queues 坠星斩 by id', () => {
    fresh({ cleared: 0, dungeon: 0 });
    beatBoss(); expect(game.absorb?.key).toBe('meteor');
  });
});

describe('a branch skill with an armor window', () => {
  it('statusOf follows [start, end]', () => {
    fresh({ branch: 'blood' });
    const q = W.D.skills.cleave; q.armor = [0.05, 0.15]; q.dur = 0.4;
    const h = W.hero!; h.mp = h.maxMp; press('cleave');
    const seen: [number, string | null][] = [];
    for (let i = 0; i < 20; i++) { tick(STEP); if (h.mkey === 'cleave') seen.push([h.mt, statusOf(h)]); }
    expect(seen.length).toBeGreaterThan(10);
    for (const [t, s] of seen) expect(s, `t=${t.toFixed(3)}`).toBe(t >= 0.05 && t <= 0.15 ? 'armor' : null);
  });
});

