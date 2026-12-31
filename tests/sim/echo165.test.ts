// BACKLOG 165 (SPEC M6 6., 影子放出来的招): the skills 你的影子 takes from the hero — counting casts, taking the three used
// most — its 19 copied moves (what each hits, that it is what is drawn), and 慢半拍: the same again 0.6 s after the first
// is over, from where it began, × 0.6, one at a time, its warning never gone in between.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA, type BossAttack, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { bossWarning, sunk } from '../../src/logic/boss';
import { echoWarning } from '../../src/logic/echo';
import { directDmg, monTerms } from '../../src/logic/damage';
import { breakable, go, hitTarget, makeMon } from '../../src/logic/combat';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { foes, spawnFoe } from '../../src/logic/dojoFoes';
import { inp, keys, press } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { countUse, pickCopies, relearn, shadowInfo } from '../../src/logic/shadowCopy';
import { linkMove, linkNow } from '../../src/logic/bloodLink';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import type { Mon } from '../../src/logic/types';

const HOLE = 10, S = DEFAULT_DATA.bosses.shadow, C = S.copies!, ALL = Object.keys(C), ECHO = S.echo!;
const THROWN = ['orb', 'roller', 'chain'];
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };

beforeEach(() => {
  fixSeed(165); W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' });
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, lake: null, gate: null, well: null, diff: 'normal', dungeon: HOLE });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  resetRun(); game.dungeon = HOLE;
});
afterEach(() => { fixSeed(null); game.dojo = null; W.D = clone(DEFAULT_DATA); });

/** The shadow at x 520 facing left, about to do `mv` and nothing after it; the hero `at` px ahead of it with 1e6 HP. */
function duel(mv: string, o: { rage?: boolean; at?: number; dy?: number } = {}): Mon {
  resetRun(); game.dungeon = HOLE; game.wave = 99; game.talk = []; W.projs = []; W.D.hero.eyed.after = 1e9; // (the hero is held in place all the while: 被看准 would add to the second blow, BACKLOG 312)
  const b = makeMon('boss', 520, 222, 'shadow'), h = W.hero!; Object.assign(b, { state: 'idle', st: 1, inv: 0, cd: 0, face: -1, phase: o.rage ? 2 : 1, copies: [mv] });
  if (o.rage) b.hp = b.maxHp * 0.4;
  h.hp = h.maxHp = 1e6; Object.assign(h, { x: 520 - (o.at ?? 100), y: 222 + (o.dy ?? 0) }); W.ents.push(b); game.boss = b;
  // only the copied skill can be picked
  for (const k of ['mow', 'whip']) W.D.bosses.shadow.attacks[k].reach = 0;
  return b;
}
/** Where the hero stands to be in reach of `mv`. */
const near = (A: BossAttack): number => Math.max(70, (A.minReach ?? 0) + 20);
const pin = (x: number, y = 222): void => { Object.assign(W.hero!, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle', inv: 0 }); };

describe('counting the hero\'s casts (save.uses)', () => {
  const cast = (k: SkillKey): void => { const h = W.hero!; h.cds[k] = 0; h.mp = h.maxMp; h.state = 'idle'; h.move = null; h.z = 0; press(k); run(0.05); };
  beforeEach(() => { save.bar = save.bar!.map((_, i) => (['rise', 'arc'] as (SkillKey | null)[])[i] ?? null); });

  it('each cast in a dungeon counts one, with real presses; one refused (cooling down) none', () => {
    game.dungeon = 0; cast('rise'); expect(save.uses).toEqual({ rise: 1 });
    run(1); const h = W.hero!; h.state = 'idle'; h.move = null; expect(h.cds.rise).toBeGreaterThan(0); press('rise'); run(0.05); expect(save.uses).toEqual({ rise: 1 });
    run(1); cast('arc'); run(1.5); cast('rise'); expect(save.uses).toEqual({ rise: 2, arc: 1 });
  });
  it('down 百星井 too; not in the 修炼场, the 训练场, the 镜湖, the gate scene', () => {
    const set = (o: object): void => { Object.assign(game, { dojo: null, train: null, lake: null, gate: null, well: null }, o); };
    set({ well: {} }); countUse('rise'); expect(save.uses.rise).toBe(1);
    for (const k of ['dojo', 'train', 'lake', 'gate']) { set({ [k]: {} }); countUse('rise'); }
    set({}); expect(save.uses.rise).toBe(1);
    startDojo('town'); cast('rise'); expect(save.uses.rise ?? 0).toBeLessThanOrEqual(1);
  });
  it('剑气斩 pressed into the sheath of a 拔刀术 being charged counts', () => {
    save.branch = 'saint'; save.lv = 42; save.bar = save.bar!.map((_, i) => (['draw', 'slash'] as (SkillKey | null)[])[i] ?? null); resetRun(); game.dungeon = 0;
    inp.held.draw = true; cast('draw'); expect(W.hero!.state).toBe('charge'); press('slash'); run(0.05); inp.held.draw = false;
    expect(save.uses).toEqual({ draw: 1, slash: 1 });
  });
});

describe('the three it takes', () => {
  const take = (uses: Record<string, number>, branch: 'blood' | 'rune' | 'saint' | null = 'blood'): string[] => { save.uses = uses; save.branch = branch; return pickCopies(S); };

  it('the three used most; tied, the one learned later first', () => {
    expect(take({ rise: 9, arc: 5, spin: 7, meteor: 6 })).toEqual(['rise', 'spin', 'meteor']);
    // 弧光斩 and 挑天斩 from the start, 坠星斩 from 老霍克, 旋刃 from 巴克, 裂骨斩 at Lv 3
    expect(take({ rise: 4, meteor: 4, spin: 4, cleave: 4 })).toEqual(['spin', 'cleave', 'meteor']);
    expect(take({ guillotine: 1, frenzy: 1, bloodRush: 1, rise: 1 })).toEqual(['guillotine', 'bloodRush', 'frenzy']);
  });
  it('降灵, 换剑, 鲜血链接, 格挡 and the 觉醒技 are not among them', () => {
    expect(take({ possess: 99, swap: 98, bloodLink: 97, guard: 96, bloodStar: 95, commander: 94, swordField: 93, rise: 1, arc: 2, spin: 3 })).toEqual(['spin', 'arc', 'rise']);
    for (const k of ['possess', 'swap', 'bloodLink', 'guard', 'bloodStar', 'commander', 'swordField']) expect(ALL).not.toContain(k);
  });
  it('fewer than three counted: the branch\'s own fill up, none twice', () => {
    expect(take({})).toEqual(['cleave', 'drain', 'rise']); expect(take({}, 'rune')).toEqual(['iceCircle', 'fireCircle', 'requiem']); expect(take({}, 'saint')).toEqual(['draw', 'slash', 'flurry']);
    expect(take({ rise: 3 })).toEqual(['rise', 'cleave', 'drain']); expect(take({ slash: 2, wheel: 5 }, 'saint')).toEqual(['wheel', 'slash', 'draw']);
  });
  it('taken as it comes into its room, kept through the fight; state() tells them; a 修炼场 one takes them again when set', () => {
    save.uses = { spin: 9, arc: 8, meteor: 7 }; const b = makeMon('boss', 520, 222, 'shadow'); W.ents.push(b);
    save.uses = { rise: 99 }; expect(b.copies).toEqual(['spin', 'arc', 'meteor']); expect(shadowInfo()).toMatchObject({ copies: ['spin', 'arc', 'meteor'], echo: null });
    expect(makeMon('boss', 500, 222, 'selene').copies).toBeUndefined();
    startDojo('town'); save.uses = { wheel: 5, rift: 4, slash: 3 }; spawnFoe('shadow'); expect(foes()[0].copies).toEqual(['wheel', 'rift', 'slash']);
    save.uses = { spin: 5, rift: 4, slash: 3 }; relearn(); expect(foes()[0].copies).toEqual(['spin', 'rift', 'slash']);
  });
  it('it does all three, 大横斩 and 烟鞭 between them; the skill\'s name comes up over its head', () => {
    resetRun(); game.dungeon = HOLE; game.wave = 99; const b = makeMon('boss', 520, 222, 'shadow'), h = W.hero!; Object.assign(b, { state: 'idle', inv: 0, copies: ['cleave', 'drain', 'rise'] }); W.ents.push(b); game.boss = b;
    const n: Record<string, number> = {}; h.maxHp = 1e6;
    for (let i = 0; i < 120; i++) { W.nums = []; Object.assign(h, { x: b.x - 80, y: b.y, hp: 1e6, state: 'idle' }); b.cd = 0; go(b, 'idle'); tick(STEP); n[b.mv] = (n[b.mv] ?? 0) + 1; const names = W.nums.filter((q) => q.kind === 'copy').map((q) => q.v); expect(names).toEqual(C[b.mv] ? [DEFAULT_DATA.skills[b.mv].name] : []); }
    expect(Object.keys(n).sort()).toEqual(['cleave', 'drain', 'mow', 'rise', 'whip']); for (const k of ['cleave', 'drain', 'rise']) expect(n[k]).toBeGreaterThan(n.whip);
  });
});

describe('the data against SPEC\'s table', () => {
  const spec = fs.readFileSync('SPEC.md', 'utf8'), table = (title: string, end: string): string => { const from = spec.indexOf(title); return spec.slice(from, spec.indexOf(end, from)); };
  // the 剑士's 19 (M6), the 枪手's 18 (M8, BACKLOG 225) and the 魔法师's 16 (M9, BACKLOG 270) and the 刺客's 17 (M10, BACKLOG 304), the same columns
  const rows = Object.fromEntries([table('**影子放出来的招**', '\n\n- '), table('**影子放枪手的招**', '\n\n`copyDefault`'), table('**影子放魔法师的招**', '\n\n`copyDefault`'), table('**影子放刺客的招**（', '\n\n`copyDefault`')].flatMap((t) => t.split('\n').filter((l) => /^\| [^-]/.test(l)).slice(1).map((l) => l.split('|').map((c) => c.trim()).slice(1))).map((c) => [c[0], c]));
  it('a row for every one of them, its wind-up (in rage), its multiplier; each three is a branch\'s own', () => {
    expect(Object.keys(rows).sort()).toEqual(ALL.map((k) => DEFAULT_DATA.skills[k].name).sort());
    for (const k of ALL) { const A = C[k], r = rows[DEFAULT_DATA.skills[k].name]; expect([r[2], +r[4].split('（')[0], +(/（([\d.]+)/.exec(r[4])?.[1] ?? r[4]), +/×([\d.]+)/.exec(r[7])![1], r[5]], k).toEqual([A.part, A.wind, A.rageWind, A.hit.mult, A.delay ? expect.stringMatching(new RegExp(`^${A.delay}`)) : r[5]]); expect(r[3]).toContain(A.do); }
  });
  for (const k of ALL) it(`${DEFAULT_DATA.skills[k].name}: its reach`, () => {
    const A = C[k], range = rows[DEFAULT_DATA.skills[k].name][6], n = (re: RegExp): number => +(re.exec(range)?.[1] ?? NaN);
    if (A.do === 'box') {
      const [lo, hi, d] = A.box!;
      if (/前后各/.test(range)) expect([-lo, hi]).toEqual([n(/前后各 (\d+)/), n(/前后各 (\d+)/)]); else { expect(hi).toBe(n(/身前 (\d+)/)); expect(-lo).toBe(/身后/.test(range) ? n(/身后 (\d+)/) : -0); }
      expect(d).toBe(n(/纵深 (\d+)/)); if (/秒里一直有/.test(range)) expect([A.hold, A.active]).toEqual([true, n(/([\d.]+) 秒里/)]); else expect(A.hold).toBeUndefined();
    } else if (A.do === 'dash') expect([A.time, A.box![2]]).toEqual([n(/([\d.]+) 秒，纵深/), n(/纵深 (\d+)/)]);
    else if (A.do === 'roller') expect(A.box![2]).toBe(n(/纵深 (\d+)/));
    else if (A.do === 'beam') expect([A.half, A.range]).toEqual([n(/半宽 (\d+)/), ROOM.w]);
    else if (A.do === 'orb') expect([A.radius, A.reach]).toEqual([n(/半径 (\d+)/), n(/射程 (\d+)/)]);
    else if (A.do === 'chain') expect([A.reach, A.half, A.pullTo]).toEqual([n(/^(\d+)/), n(/半宽 (\d+)/), n(/身前 (\d+)/)]);
    else if (A.do === 'pull') expect([A.drag!.time, A.drag!.max, A.box![1]]).toEqual([k === 'gravity' ? +rows[DEFAULT_DATA.skills[k].name][5] : 0.6, n(/最多 (\d+)/), n(/身前 (\d+)/)]);
    else expect(A.do).toBe('marks');
  });
  it('the circles: where each goes, and when', () => {
    const at = (k: string) => [C[k].from, C[k].marks!.map((m) => m[0]), C[k].stagger ?? 0];
    expect(at('meteor')).toEqual(['hero', [0, -70, 70], 0.15]); expect(at('guillotine')).toEqual(['hero', [0], 0]); expect(at('iceCircle')).toEqual(['hero', [0], 0]);
    expect(at('fireCircle')).toEqual(['self', [80, 170, 260], 0.25]); expect(at('plagueCircle')).toEqual(['hero', [-60, 60], 0]); expect(at('requiem')).toEqual(['hero', [0, -110, 110], 0]);
    expect(at('grenade')).toEqual(['hero', [0, -70, 70], 0.15]); expect(at('mortar')).toEqual(['hero', [0, -84, 84, -168, 168], 0.15]); expect(at('turret')).toEqual(['self', [80, 170, 260], 0.25]); expect(at('overload')).toEqual(['hero', [0, -110, 110], 0]); expect(at('hover')).toEqual(['hero', [0, -70, 70], 0.15]);
    expect(at('starcall')).toEqual(['hero', [0, -75, 75], 0.15]); expect(at('strike')).toEqual(['hero', [0, 0, 0], 0.35]); expect(C.strike.follow).toBe(true); expect(at('iceWall')).toEqual(['self', [90, 170, 250, 330], 0.12]); expect(at('stormCloud')).toEqual(['hero', [-168, -84, 0, 84, 168], 0.15]); expect(at('fireRain')).toEqual(['hero', [0, -105, 105], 0]); expect(at('thunderbird')).toEqual(['hero', [0, 0], 0.5]); expect(at('stoneGolem')).toEqual(['self', [80, 190], 0.4]);
    expect(at('knifeFan')).toEqual(['self', [70, 150, 230], 0]); expect(at('slipBehind')).toEqual(['hero', [0], 0]); expect(C.slipBehind.sink).toEqual({ down: 0.3, up: 0.22 }); expect(at('shadowKill')).toEqual(['hero', [0, 0, 0], 0.35]); expect(C.shadowKill.follow).toBe(true); expect(at('acid')).toEqual(['hero', [0, -80, 80], 0.15]);
    expect(at('beartrap')).toEqual(['self', [80, 160, 240], 0.2]); expect(at('arrowRain')).toEqual(['hero', [0, -84, 84, -168, 168], 0.12]); expect(at('blastTrap')).toEqual(['hero', [0], 0]); expect([C.fang.speed, C.brand.speed, C.brand.box!.slice(3)]).toEqual([420, 420, [20, 44]]);
    expect(C.gravity.drag).toEqual({ time: 1.1, max: 120, stop: 56, reach: [150, 40] }); expect(C.gravity.box!.slice(0, 3)).toEqual([30, 130, 20]);
    expect([C.meteor.land, C.hover.land, C.guillotine.land].every((v) => !!v)).toBe(true);
  });
  it('wrong data is told: `land` with the first spot elsewhere, `hold` on no swing, a copy named as an own move', () => {
    const bad = (f: (b: typeof S) => void): string => { const D = clone(DEFAULT_DATA); f(D.bosses.shadow); return dataIssues(D).join(); };
    expect(bad((b) => { b.copies!.plagueCircle.land = 90; })).toMatch(/land 只给/); expect(bad((b) => { b.copies!.slash.hold = true; })).toMatch(/hold 只给 do box/);
    expect(bad((b) => { b.copies!.fireRain.follow = true; })).toMatch(/follow 只给/); expect(bad((b) => { b.copies!.iceWall.follow = true; })).toMatch(/follow 只给/);
    expect(bad((b) => { b.copies!.knifeFan.sink = { down: 0.3, up: 0.22 }; })).toMatch(/sink 只给/); expect(bad((b) => { b.copies!.meteor.sink = { down: 0.3, up: 0.22 }; })).toMatch(/sink 只给/); expect(bad((b) => { b.copies!.slipBehind.delay = 0.52; })).toMatch(/down 加 up/);
    expect(bad((b) => { b.attacks.rise = clone(b.copies!.rise); })).toMatch(/重名/);
  });
});

/** Runs `mv` once with the hero held at (dx ahead of the shadow, dy off its row) — a circle laid under the hero at the start stays where it was laid; whether it was hit. */
function tryAt(mv: string, dx: number, dy: number, rage = false): { hit: boolean } {
  const A = C[mv], b = duel(mv, { rage, at: near(A) }), h = W.hero!; tick(STEP); expect(b.mv).toBe(mv); expect(b.state).toBe('wind');
  const hp = h.hp, x0 = b.x, hero = A.from === 'hero'; let over = 0;
  const x = hero ? x0 - near(A) + dx : x0 - dx, y = 222 + dy;
  const t = run(8, () => { b.cd = 99; pin(x, y); if (b.state !== 'wind' && b.state !== 'act' && !W.projs.length) over++; return over > 2; });
  expect(t, mv).toBeLessThan(8); return { hit: h.hp < hp };
}

describe('the 70 copied moves: what is warned of (or drawn) is what hits', () => {
  for (const mv of ALL) {
    const A = C[mv], name = DEFAULT_DATA.skills[mv].name, w = 16 / 2;
    it(`${name}: just inside its reach (0.97) hits, just outside (1.03) does not`, () => {
      const pts: [number, number, boolean][] = [];
      if (A.do === 'box') { const [lo, hi, d] = A.box!; pts.push([hi * 0.97 + w, 0, true], [hi * 1.03 + w, 0, false], [40, d * 0.97, true], [40, d * 1.03, false]); if (lo < 0) pts.push([lo * 0.97 - w, 0, true], [lo * 1.03 - w, 0, false]); else pts.push([-w - 4, 0, false]); }
      else if (A.do === 'pull' || A.follow) return; // its drag moves the hero: below
      else if (A.do === 'marks') { const r = A.radius!, d = A.hitDepth!, m = A.marks![A.marks!.length - 1][0]; pts.push([m + r * 0.97, 0, true], [m + r * 1.03, 0, false], [m, d * 0.97, true], [m, d * 1.03, false]); }
      else { const d = A.do === 'dash' || A.do === 'roller' ? A.box![2] : A.half ?? A.radius!; pts.push([100, d * 0.97, true], [100, d * 1.03, false], [100, -d * 0.97, true], [100, -d * 1.03, false]); if (A.do === 'chain') pts.push([A.reach! * 0.97, 0, true], [A.reach! * 1.03, 0, false]); if (A.do === 'orb') pts.push([A.reach! * 0.97, 0, true], [(A.reach! + A.radius! + w) * 1.03, 0, false]); }
      for (const [dx, dy, hit] of pts) if (222 + dy <= ROOM.bot) expect(tryAt(mv, dx, dy).hit, `${mv} at ${dx.toFixed(0)}, ${dy.toFixed(1)}`).toBe(hit);
    });
    it(`${name}: super armor through its wind-up and attack only, never invincible; a heavy hit in the wind-up stops it`, () => {
      const b = duel(mv, { at: near(A) }), h = W.hero!; tick(STEP); let states = '';
      run(6, () => { pin(20); if (!states.includes(b.state)) states += ` ${b.state}`; if (b.state === 'wind' || b.state === 'act') expect(statusOf(b)).toBe('armor'); else expect(statusOf(b)).toBeNull(); return b.state === 'idle'; });
      expect(states).toContain('recover');
      const c = duel(mv, { rage: true, at: near(A) }); tick(STEP); run(0.2); expect(c.echo).toBeTruthy(); expect(breakable(c)).toBe(true);
      hitTarget(h === W.hero ? h : W.hero!, c, { ...W.D.moves.atk3.hits![0], mult: 0.0001 }, W.hero!.x); expect(c.state).toBe('interrupted');
      run(0.2); expect(c.echo, 'no second for a first that never came').toBeUndefined(); expect(W.projs).toEqual([]);
    });
  }

  it('流光连斩: whoever walks in while it lasts is hit, once', () => {
    const b = duel('flurry', { at: 80 }), h = W.hero!; tick(STEP); const hp = h.hp; let hits = 0, last = hp;
    run(4, () => { pin(b.state === 'act' && b.st > 0.5 ? b.x - 60 : b.x - 200); if (h.hp < last) { hits++; last = h.hp; expect(b.st).toBeGreaterThan(0.45); } return b.state === 'recover'; });
    expect(hits).toBe(1);
  });
  it('暴走 drags the hero in, at most 160 px, then blasts; in the air it drags nobody', () => {
    const b = duel('frenzy', { at: 200 }), h = W.hero!; tick(STEP); run(2.2, () => b.state === 'recover');
    expect(h.x).toBeGreaterThan(320 + 100); expect(h.x).toBeLessThanOrEqual(320 + 160 + 1);
    const c = duel('frenzy', { at: 200 }), g = W.hero!; run(2.5, () => { g.z = 30; g.vz = 0; g.state = 'jump'; return c.state === 'recover'; }); expect(g.x).toBeCloseTo(320, 0);
  });
  it('炎魂阵: between two of its circles nobody is hit; 瘟魂阵: standing still is safe', () => {
    expect(tryAt('fireCircle', 125, 0).hit).toBe(false); expect(tryAt('fireCircle', 170, 0).hit).toBe(true); expect(tryAt('plagueCircle', 0, 0).hit).toBe(false);
  });
  it('坠星斩 and 断头台: it comes down on the first circle as that goes off, and stays there', () => {
    for (const mv of ['meteor', 'guillotine', 'hover']) {
      const b = duel(mv, { at: 200 }); tick(STEP); let top = 0, down = false;
      run(4, () => { pin(60); top = Math.max(top, b.z); if (b.mk[0].done && !down) { down = true; expect([b.x, b.y, b.z]).toEqual([320, 222, 0]); } return b.state === 'recover'; });
      expect(top).toBeGreaterThan(80); expect(down).toBe(true); expect(b.x).toBeCloseTo(320, 0);
    }
  });
});

/** Plays `mv` in rage: the times (s from the first frame of the wind-up) the first one ended and the second took effect, both hits' damage, and that the pale shadow (and any warning) never went out in between. */
function beat(mv: string): { over: number; at: number; first: number; second: number; gapless: boolean; b: Mon } {
  const A = C[mv], b = duel(mv, { rage: true, at: near(A) }), h = W.hero!; tick(STEP);
  const x0 = b.x, spot = A.do === 'marks' && A.from === 'self' ? x0 - 80 : mv === 'plagueCircle' ? x0 - near(A) + 60 : x0 - near(A); let t = STEP, over = -1, at = -1, first = 0, second = 0, gapless = true, hp = h.hp, shot = false;
  const g = b.echo!.g; expect([g.x, g.y, g.face]).toEqual([x0, 222, -1]);
  const warned = !!echoWarning(b);
  let held = false; // (a hit-stop stands still: game time only)
  run(12, () => {
    if (!held) t += STEP; held = game.freeze > 0; b.cd = 99;
    if (h.hp < hp) { if (over < 0 || (over >= 0 && first === 0)) first = first || hp - h.hp; else { second = hp - h.hp; if (at < 0) at = t; } hp = h.hp; }
    if (b.echo) {
      if (over < 0 && b.echo.t >= 0) over = t;
      if (b.echo.on && b.echo.shot) shot = true;
      if (warned && !shot && b.echo.g.state !== 'recover' && !echoWarning(b)) gapless = false;
      pin(spot);
    }
    return !b.echo;
  });
  return { over, at, first, second, gapless, b };
}

describe('慢半拍', () => {
  for (const mv of ALL) it(`${DEFAULT_DATA.skills[mv].name}: again ${ECHO.gap} s after the first is over, same place, × ${ECHO.mult}, the warning never gone`, () => {
    const A = C[mv], r = beat(mv), FLOOR: Record<string, number> = { sweep: 0.6, projectile: 0.5, line: 0.8, area: 0.9, screen: 1.2 };
    expect(r.first, 'the first hits').toBeGreaterThan(0); expect(r.second, 'the second hits').toBeGreaterThan(0);
    // (what flies or drags takes its time to arrive after that)
    // (雷云 comes from the left: the circle under the hero is the third)
    const wait = r.at - r.over, slack = 0.05 + (A.from === 'hero' ? Math.max(0, A.marks!.findIndex((m) => m[0] === 0)) * (A.stagger ?? 0) : 0) + (THROWN.includes(A.do) ? 0.6 : A.do === 'dash' ? 0.5 : A.do === 'pull' ? A.drag!.time + 0.05 : 0);
    expect(wait).toBeGreaterThan(ECHO.gap - 0.03); expect(wait).toBeLessThan(ECHO.gap + slack);
    // the damage formula once, on the weaker multiplier; the warning (the pale shadow) stood longer than the floor and than the move's own wind-up
    expect(r.second).toBe(directDmg(monTerms({ team: 1, atk: r.b.atk, lv: r.b.lv }, (A.hit.mult ?? 1) * ECHO.mult)));
    expect(r.first).toBe(directDmg(monTerms({ team: 1, atk: r.b.atk, lv: r.b.lv }, A.hit.mult ?? 1)));
    expect(r.at).toBeGreaterThan(Math.max(FLOOR[A.kind], A.wind)); expect(r.gapless).toBe(true);
    expect(runStats().shadow[mv]).toMatchObject({ starts: 1, echoHits: mv === 'strike' || mv === 'shadowKill' ? 3 : mv === 'thunderbird' ? 2 : 1 }); // (these come down on the same spot again, and the hero is held on it)
  });
  for (const mv of ['strike', 'shadowKill']) it(`${DEFAULT_DATA.skills[mv].name}: each circle is laid where the hero stands then, 0.35 s apart, warned of as long as the first, and stays there; walking on is safe, standing still is not; the 慢半拍 strikes the same three`, () => {
    const A = C[mv], b = duel(mv, { rage: true, at: 100 }), h = W.hero!; tick(STEP); const laid: number[] = [0], hits: number[] = []; let t = STEP, last = h.hp;
    run(6, () => { t += STEP; b.cd = 99; pin(420 - 172 * Math.min(t, 1.6)); if (b.mk.length > laid.length) laid.push(t); b.mk.forEach((m, i) => { if (m.done && hits[i] === undefined) hits[i] = t; }); if (h.hp < last) { last = h.hp; throw new Error('hit while walking on'); } return b.state === 'recover'; });
    laid.forEach((l, i) => { expect(l).toBeCloseTo(i * 0.35, 1); expect(hits[i] - l).toBeCloseTo(A.rageWind! + A.delay!, 1); }); expect(laid).toHaveLength(3);
    const xs = b.mk.map((m) => m.x); expect(xs[0] - xs[1]).toBeGreaterThan(2 * A.radius!); expect(xs[1] - xs[2]).toBeGreaterThan(2 * A.radius!); expect(b.echo!.g.mk.map((m) => m.x)).toEqual(xs);
  });
  for (const mv of ['strike', 'shadowKill']) it(`${DEFAULT_DATA.skills[mv].name}: just inside a circle once it is laid (0.97) hits, just outside (1.03) does not`, () => {
    const A = C[mv], r = A.radius!, d = A.hitDepth!;
    for (const [dx, dy, hit] of [[r * 0.97, 0, true], [r * 1.03, 0, false], [0, d * 0.97, true], [0, d * 1.03, false]] as const) {
      const b = duel(mv, { at: 100 }), h = W.hero!; tick(STEP); const hp = h.hp; run(4, () => { b.cd = 99; pin(b.mk.length < 3 ? 100 : 420 + dx, b.mk.length < 3 ? 222 : 222 + dy); return !!b.mk[0]?.done; }); expect(h.hp < hp, `${dx} ${dy}`).toBe(hit);
    }
  });
  it('影步: it goes down where it stood, comes up on the circle as that goes off, facing the hero, and stays there; the second too', () => {
    const b = duel('slipBehind', { rage: true, at: 200 }); tick(STEP); let deep = 0, up = false; const g = b.echo!.g; expect(sunk(b)).toBe(0);
    run(6, () => { pin(b.mk[0]?.done || (b.state === 'act' && b.st > 0.5) ? 420 : 200); b.cd = 99; deep = Math.max(deep, sunk(b)); if (b.state === 'act' && b.st < 0.3) expect(b.x).toBe(520); if (b.mk[0]?.done && !up) { up = true; expect([b.x, b.y, b.z, b.face, sunk(b)]).toEqual([320, 222, 0, 1, 0]); expect(b.dive).toBeUndefined(); } return up && !b.echo; });
    expect(deep).toBe(1); expect(up).toBe(true); expect(b.x).toBeCloseTo(320, 0); expect(runStats().shadow.slipBehind.starts).toBe(1); expect([g.mk[0].done, Math.round(g.x)]).toEqual([true, 320]);
  });
  it('影步, the 慢半拍: the pale shadow goes down too, from where it stood, and gets there bit by bit, never all at once', () => {
    const b = duel('slipBehind', { rage: true, at: 200 }); tick(STEP); const g = b.echo!.g; let x = g.x, d = 0, first = true, deep = 0;
    run(6, () => { pin(200); b.cd = 99; if (g.state === 'act' && !g.mk[0].done) { if (first) { first = false; expect([g.x, sunk(g)]).toEqual([520, 0]); } expect(Math.abs(g.x - x)).toBeLessThan(16); expect(Math.abs(sunk(g) - d)).toBeLessThan(0.15); if (g.x !== 520 && Math.abs(g.x - 320) > 1) expect(sunk(g)).toBeGreaterThan(0.9); deep = Math.max(deep, sunk(g)); } x = g.x; d = sunk(g); return !b.echo; });
    expect(first).toBe(false); expect(deep).toBeGreaterThan(0.95);
  });
  it('影步 broken off in the wind-up: it never went down', () => { const b = duel('slipBehind', { at: 100 }); tick(STEP); run(0.3); hitTarget(W.hero!, b, { ...W.D.moves.atk3.hits![0], mult: 0.0001 }, W.hero!.x); expect([b.state, sunk(b), b.dive]).toEqual(['interrupted', 0, undefined]); });
  it('引力井: nobody outside its rings is dragged; inside, a hero who runs from the first gets out, one who stands is dragged in and hit when it shuts; pressed against the shadow he is missed', () => {
    const go1 = (at: number, each?: (h: NonNullable<typeof W.hero>) => void): { x: number; hit: boolean } => { const b = duel('gravity', { at }), h = W.hero!; tick(STEP); expect(b.mv).toBe('gravity'); const hp = h.hp; run(4, () => { b.cd = 99; each?.(h); return b.state === 'recover'; }); return { x: b.x - h.x, hit: h.hp < hp }; };
    const far = go1(229.9, (h) => { h.y = 222; h.state = 'idle'; }); expect(far.x).toBeLessThan(229); expect(far.hit).toBe(true); // (its spot is 80 px ahead: the rings reach 230)
    const b = duel('gravity', { at: 229 }), h = W.hero!; tick(STEP); h.x = b.x - 232; const x = h.x; run(4, () => { b.cd = 99; return b.state === 'recover'; }); expect(h.x).toBe(x);
    const w = duel('gravity', { at: 150 }); tick(STEP); W.hero!.x = w.x - 232; const a = bossWarning(w)!; expect('pull' in a && [a.pull.reach!.x, a.pull.reach!.rx, a.pull.reach!.ry, a.pull.from]).toEqual([w.x - 80, 150, 40, null]);
    expect(go1(120, (h) => { h.x -= W.D.hero.run * STEP; }).hit).toBe(false); expect(go1(150).hit).toBe(true);
  });

  it('引力井: the walking bot runs out of its rings, not only off the strip it goes off on (BACKLOG 274)', () => {
    let hit = 0; for (let n = 0; n < 40; n++) { fixSeed(n + 1); const b = duel('gravity', { at: 110 }), h = W.hero!, hp = h.hp; setBot(true, 'walk'); tick(STEP); expect(b.mv).toBe('gravity'); run(4, () => { b.cd = 99; return b.state === 'recover'; }); setBot(false); if (h.hp < hp) hit++; }
    expect(hit).toBeLessThanOrEqual(4); // (24 of the 40 before)
  });

  it('only in rage; not for 大横斩 and 烟鞭', () => {
    const b = duel('rise', { at: 70 }); tick(STEP); expect([b.mv, b.echo]).toEqual(['rise', undefined]);
    const c = duel('rise', { rage: true, at: 70 }); W.D = clone(DEFAULT_DATA); c.copies = []; tick(STEP); expect(['mow', 'whip']).toContain(c.mv); expect(c.echo).toBeUndefined();
  });

  it('the warnings of the second are the first\'s, on the same ground', () => {
    for (const mv of ALL) {
      const A = C[mv], b = duel(mv, { rage: true, at: near(A) }); tick(STEP);
      const a = bossWarning(b), c = echoWarning(b); if (A.do === 'box') { const [lo, hi, d] = A.box!; expect([a, c]).toEqual([null, { lane: { x0: b.x - hi, x1: b.x - lo, y: b.y, depth: d }, k: 0 }]); continue; } // a swing's strip: only the second needs it
      expect(!!a, mv).toBe(!!c);
      const flat = (w: typeof a): unknown => (!w ? null : 'lane' in w ? w.lane : 'marks' in w ? w.marks.map((m) => m.z) : 'pull' in w ? w.pull.box : w);
      expect(flat(c), mv).toEqual(flat(a));
    }
  });

  it('one at a time: while it is up the boss walks and does its own two, no copied skill; a move pushed or walked off does not take it along', () => {
    const b = duel('requiem', { rage: true, at: 80 }), h = W.hero!; tick(STEP); W.D = clone(DEFAULT_DATA);
    const g = b.echo!.g, own = new Set<string>(); let ups = 0;
    run(40, () => { h.hp = 1e6; pin(b.x - 90); if (b.echo?.g === g) { expect([g.x, g.y]).toEqual([520, 222]); if (b.mv !== 'requiem') own.add(b.mv); if (b.echo.t >= 0) { b.cd = 0; if (b.state === 'recover') go(b, 'idle'); if (b.state === 'wind' && b.st === 0) expect(b.mv).not.toBe('requiem'); } } else if (b.echo) ups++; return ups > 0; });
    expect(ups).toBe(1);
  });

  it('nothing hits or interrupts the pale shadow, it shows no outline; the boss interrupted or hit meanwhile, it still comes', () => {
    const b = duel('cleave', { rage: true, at: 80 }); tick(STEP); run(3, () => (b.echo?.t ?? -1) >= 0); const g = b.echo!.g;
    expect(W.ents).not.toContain(g); expect([statusOf(g), breakable(g)]).toEqual([null, false]);
    go(b, 'wind'); b.mv = 'mow'; b.brkCd = 0; hitTarget(W.hero!, b, { ...W.D.moves.atk3.hits![0], mult: 0.0001 }, 0); expect(b.state).toBe('interrupted');
    const hp = W.hero!.hp; run(1.2, () => { pin(440); return !b.echo; }); expect(W.hero!.hp).toBeLessThan(hp);
  });

  it('the boss falling takes it along: no second blow', () => {
    for (const mv of ['cleave', 'requiem', 'drain']) {
      const b = duel(mv, { rage: true, at: 100 }), h = W.hero!; tick(STEP); run(5, () => { pin(420, ROOM.top); return (b.echo?.t ?? -1) >= 0; }); expect(b.echo).toBeTruthy();
      b.hp = 1; hitTarget(h, b, { mult: 1 }, h.x); expect([b.dead, b.echo]).toEqual([true, undefined]); const hp = h.hp; run(2, () => { pin(420); }); expect(h.hp).toBe(hp);
    }
  });

  it('the blow that kills it through 鲜血链接 (its own hit on the hero, shared back): it falls and stays fallen, whichever of the two it was', () => {
    for (const mv of ['guillotine', 'frenzy', 'cleave', 'flurry', 'requiem', 'iceCircle']) for (const second of [false, true]) {
      const b = duel(mv, { rage: true, at: near(C[mv]) }), h = W.hero!, spot = h.x; tick(STEP);
      if (second) { run(6, () => { pin(20, ROOM.top); return (b.echo?.t ?? -1) >= 0; }); expect(b.echo, mv).toBeTruthy(); }
      Object.assign(h, { x: b.x - 40, y: b.y, face: 1, mkey: 'bloodLink', cast: h.cast + 1 }); linkMove(h, 99); h.mkey = null; pin(spot); expect(linkNow()?.e, mv).toBe(b); b.hp = 1; b.cd = 99;
      run(4, () => { if (!b.dead) pin(spot); return !!b.dead; }); expect(b.dead, `${mv}, ${second ? 'second' : 'first'}`).toBe(true);
      const took = game.stats.dmgTaken; run(3, () => { pin(b.x - 60); if (!b.remove) expect(b.state, mv).toBe('dead'); }); expect(game.stats.dmgTaken, mv).toBe(took); // (its EXP may fill the hero's HP: a level up)
    }
  });
});
