// BACKLOG 164 (SPEC M6 5., 你的影子的招式, 影子放出来的招): 你的影子 in 天洞's boss room — its data (the 19 copied skills too,
// played from 165 on), 大横斩 and 烟鞭, the interrupt, its lines, rage, and that it falls like the others for now.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { bossWarning } from '../../src/logic/boss';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { foes, spawnFoe } from '../../src/logic/dojoFoes';
import { inp, keys } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import type { Mon } from '../../src/logic/types';

const HOLE = 10, S = DEFAULT_DATA.bosses.shadow;
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };

beforeEach(() => {
  fixSeed(164); W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' });
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, diff: 'normal', dungeon: HOLE });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  resetRun(); game.dungeon = HOLE;
});
afterEach(() => { fixSeed(null); game.dojo = null; W.D = clone(DEFAULT_DATA); });

/** The shadow at x 520 facing left, its cooldown held, the hero 1e6 HP. */
function duel(rage = false): Mon {
  resetRun(); game.dungeon = HOLE; game.wave = 99; game.talk = [];
  const b = makeMon('boss', 520, 222, 'shadow'), h = W.hero!; Object.assign(b, { state: 'idle', st: 1, inv: 0, cd: 99, face: -1, phase: rage ? 2 : 1 });
  if (rage) b.hp = b.maxHp * 0.4;
  h.hp = h.maxHp = 1e6; W.ents.push(b); game.boss = b; return b;
}
const start = (b: Mon, mv: string): void => { go(b, 'wind'); b.mv = mv; b.cdir = b.face; };
const heavy = () => W.D.moves.atk3.hits![0];
const strike = (b: Mon, h = {}): boolean => hitTarget(W.hero!, b, { mult: 0.0001, ...h }, W.hero!.x);

describe('the data', () => {
  it('天洞\'s boss, Lv 42, drawn from its card; the data check takes it', () => {
    expect(DEFAULT_DATA.dungeons[HOLE].boss).toBe('shadow'); expect(dataIssues(DEFAULT_DATA)).toEqual([]);
    expect([S.lv, S.name, S.card, S.end, S.brkStun, S.brkCd, S.armor, S.rescues, S.skill]).toEqual([42, '你的影子', true, 'choice', 1.2, 5, ['wind', 'act'], null, null]);
    expect([S.echo, S.tide]).toEqual([{ gap: 0.6, mult: 0.6 }, { first: 10, every: [12, 15], open: 1.5, lampOpen: 0.1, guard: 60 }]);
  });

  it('`copies` is SPEC\'s table 影子放出来的招: the same 19 skills, parts, wind-ups, delays, damage', () => {
    const spec = fs.readFileSync('SPEC.md', 'utf8'), from = spec.indexOf('**影子放出来的招**'), rows = spec.slice(from, spec.indexOf('\n\n- ', from)).split('\n').filter((l) => /^\| [^-]/.test(l)).slice(1).map((l) => l.split('|').map((c) => c.trim()).slice(1));
    expect(rows).toHaveLength(19); expect(Object.keys(S.copies!).filter((k) => !['gunner', 'mage', 'assassin'].includes(DEFAULT_DATA.skills[k].cls ?? ''))).toHaveLength(19); // the 枪手's 18: echo165.test.ts, gunner225.test.ts; the 魔法师's 16: mage270rules.test.ts; the 刺客's 17: knife304rules.test.ts
    const id = Object.fromEntries(Object.entries(DEFAULT_DATA.skills).map(([k, s]) => [s.name, k]));
    for (const [name, , part, how, wind, delay, range, dmg] of rows) {
      const A = S.copies![id[name]]; expect(A, name).toBeTruthy();
      const w = /^([\d.]+)(?:（([\d.]+)）)?$/.exec(wind)!;
      expect([A.part, A.do, A.wind, A.rageWind], name).toEqual([part, how.split(' ')[0], +w[1], +(w[2] ?? w[1])]);
      if (A.do === 'marks') { expect(A.delay, name).toBe(+delay); expect(range, name).toContain(`半径 ${A.radius}`); }
      if (A.speed && A.do !== 'chain') expect(range, name).toContain(`每秒 ${A.speed}`);
      expect(dmg, name).toContain(`×${(A.hit.mult ?? 1).toFixed(1)}`);
    }
  });

  it('wrong data is told: a copy of no skill, a default that is no copy, weight 0 on a move that is not `timed`', () => {
    const bad = (f: (b: typeof S) => void): string => { const D = clone(DEFAULT_DATA); f(D.bosses.shadow); return dataIssues(D).join(); };
    expect(bad((b) => { b.copies!.nope = clone(b.copies!.rise); })).toMatch(/copies\.nope 不是 skills 里的技能/);
    expect(bad((b) => { b.copyDefault!.rune![1] = 'possess'; })).toMatch(/copyDefault\.rune\[1\] 里的 "possess" 不在 copies 里/);
    expect(bad((b) => { b.attacks.mow.weight = 0; })).toMatch(/mow\.weight 只有 timed 的招式写 0/);
    expect(bad((b) => { delete b.copies; })).toMatch(/end choice 要写 copies/);
  });
});

describe('大横斩 and 烟鞭', () => {
  for (const rage of [false, true]) for (const mv of ['mow', 'whip'] as const) {
    const A = S.attacks[mv], wind = rage ? A.rageWind! : A.wind;
    it(`${mv}${rage ? ' in rage' : ''}: hits just inside its box (0.97) and not just outside (1.03), ahead, behind and in depth, no sooner than its wind-up`, () => {
      const [back, front, depth] = A.box!, D = depth + 0; // (a hero in the row `depth` px off is the last one hit)
      for (const [dx, dy, hit] of [[front * 0.97, 0, true], [front * 1.03, 0, false], [back * 0.97, 0, true], [back * 1.03, 0, false], [40, D * 0.97, true], [40, D * 1.03, false], [40, -D * 0.97, true], [40, -D * 1.03, false]] as const) {
        const b = duel(rage), h = W.hero!, hp = h.hp; start(b, mv);
        // dx ahead of it (it faces left); the hero's near edge at that distance
        const x = b.x - (dx + Math.sign(dx) * h.w / 2 * (dy ? 0 : 1)), y = b.y + dy; let at = -1;
        const t = run(3, () => { if (h.hp < hp && at < 0) at = b.state === 'act' ? wind + b.st : 0; Object.assign(h, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' }); return b.state === 'recover'; });
        expect(t).toBeLessThan(3); expect(h.hp < hp, `${dx.toFixed(0)}, ${dy.toFixed(1)}`).toBe(hit);
        if (hit) expect(at).toBeGreaterThanOrEqual(wind);
      }
    });
  }

  it('super armor through each wind-up and attack only, and never invincible', () => {
    for (const mv of ['mow', 'whip', 'tide']) {
      const b = duel(); W.hero!.x = 100; start(b, mv); const seen = new Set<string>();
      run(6, () => { const s = statusOf(b); seen.add(b.state); expect(s, `${mv} ${b.state}`).toBe(['wind', 'act'].includes(b.state) ? 'armor' : null); return b.state === 'idle'; });
      expect(seen).toContain('wind'); expect(seen).toContain('recover');
    }
    const b = duel(); for (const s of ['idle', 'walk', 'flinch', 'interrupted']) { b.state = s; expect(statusOf(b)).toBeNull(); }
  });

  it('picked near and far with nothing learned: only these two (夜潮 keeps its own time, BACKLOG 166; the copied skills: echo165); out of reach it walks up, never away', () => {
    const b = duel(), h = W.hero!, n: Record<string, number> = {}; b.cd = 0; b.copies = [];
    for (let i = 0; i < 60; i++) { Object.assign(h, { x: b.x - 60, y: b.y, hp: h.maxHp, state: 'idle' }); b.cd = 0; go(b, 'idle'); tick(STEP); n[b.mv] = (n[b.mv] ?? 0) + 1; }
    expect(Object.keys(n).sort()).toEqual(['mow', 'whip']); expect(n.mow).toBeGreaterThan(n.whip);
    const c = duel(); c.cd = 0; c.copies = []; h.x = 100; let last = Infinity;
    const g = W.hero!; g.x = 100; run(1.5, () => { g.x = 100; g.y = 222; const d = c.x - g.x; expect(d).toBeLessThanOrEqual(last); last = d; }); expect(last).toBeLessThan(420);
  });

  it('an interrupt: a heavy hit in any wind-up stops it 1.2 s, then none for 5 s; a light hit or one in the attack does not', () => {
    for (const mv of ['mow', 'whip', 'tide']) {
      const b = duel(), h = W.hero!; h.x = b.x - 300; start(b, mv);
      run(0.3); strike(b); expect(b.state).toBe('wind');
      strike(b, heavy()); expect(b.state).toBe('interrupted'); expect(b.brkCd).toBe(5);
      const t = run(3, () => b.state !== 'interrupted'); expect(t).toBeGreaterThanOrEqual(1.2 - STEP); expect(t).toBeLessThan(1.5); // (a moment longer: the hit-stop)
      expect(W.projs).toEqual([]);
      start(b, mv); run(0.1); strike(b, heavy()); expect(b.state, 'the interrupt is cooling down').toBe('wind');
      run(5); h.x = b.x - 300; start(b, mv); strike(b, heavy()); expect(b.state, 'and is back after 5 s').toBe('interrupted');
      b.brkCd = 0; go(b, 'act'); b.mv = mv; strike(b, heavy()); expect(b.state).toBe('act');
    }
  });
});

describe('in 天洞', () => {
  const lines = (): string[] => game.talk.map((b) => b.key);
  const enter = (): Mon => { resetRun(); game.dungeon = HOLE; skipToRoom(2); const b = game.boss!; run(5, () => b.state !== 'spawn'); return b; };

  it('comes down as itself, no 星影; says 不。 and the hero answers; nothing locks; once', () => {
    const b = enter(); expect([b.bid, b.shade, b.lv]).toEqual(['shadow', false, 42]);
    expect(lines()).toEqual(['hole.no', 'hole.reply']); expect(game.talk.map((t) => t.who)).toEqual(['shadow', 'hero']);
    const x = W.hero!.x; keys.ArrowRight = true; run(0.3); keys.ArrowRight = false; expect(W.hero!.x).toBeGreaterThan(x);
    enter(); expect(lines()).toEqual([]);
  });

  it('at half its HP: rage, 不！ the first time; quicker wind-ups', () => {
    const b = enter(); game.talk = []; b.hp = Math.floor(b.maxHp / 2) - 1; run(0.1);
    expect(b.phase).toBe(2); expect(lines()).toEqual(['hole.half']);
    const c = enter(); game.talk = []; c.hp = Math.floor(c.maxHp / 2) - 1; run(0.1); expect([c.phase, lines()]).toEqual([2, []]);
    for (const k of ['mow', 'whip', 'tide']) expect(S.attacks[k].rageWind!).toBeLessThan(S.attacks[k].wind);
  });

  it('after 终幕 (`over`) it is still there, solid, and says nothing', () => {
    save.over = true; const b = enter(); b.hp = b.maxHp * 0.4; run(0.2);
    expect([b.shade, b.phase, lines(), save.flags.seen.filter((k) => k.startsWith('hole.') && k !== 'hole.in')]).toEqual([false, 2, [], []]);
  });

  it('beaten: gold and loot at once; it kneels and stays, the door shut, `over` untouched (the last blow: tests/sim/choice166b.test.ts)', () => {
    const b = enter(); game.talk = []; b.hp = 1; strike(b, { mult: 1 });
    expect([b.dead, b.end]).toEqual([true, 'choice']); expect(W.items.length).toBeGreaterThan(0);
    run(15); expect([game.doorOpen, !!b.remove, save.over, save.endings, lines()]).toEqual([false, false, false, [], []]);
  });

  it('in 百星井 it would be a 星影: the end `choice` is only 天洞\'s', () => {
    game.well = { floor: { rooms: [{}] } } as unknown as typeof game.well;
    try { const b = makeMon('boss', 500, 222, 'shadow'); expect(b.shade).toBe(true); } finally { game.well = null; }
    expect(makeMon('boss', 500, 222, 'shadow').shade).toBe(false);
  });
});

describe('in the 修炼场', () => {
  it('can be put down, repeats 夜潮 when told (the ring over the whole floor, drawn as wide), and breaks when it falls', () => {
    startDojo('town'); expect(spawnFoe('shadow', { repeat: 'tide' })).toBeGreaterThan(0);
    const e = foes()[0]; expect(e.bid).toBe('shadow'); e.cd = 0;
    run(3, () => e.state === 'wind'); expect(e.mv).toBe('tide');
    const w = bossWarning(e); expect(w && 'ring' in w && w.ring.rx).toBeGreaterThanOrEqual(ROOM.w);
    run(3, () => W.projs.some((p) => p.k === 'ring')); expect(W.projs.some((p) => p.k === 'ring')).toBe(true);
    e.brkCd = 0; e.hp = 1; strike(e, { mult: 1 }); expect(e.end).toBe('shatter'); expect(game.talk).toEqual([]);
  });
});
