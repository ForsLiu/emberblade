// BACKLOG 55: 修炼场 放怪. Any monster or boss put down in front of the hero; 行动 off: it stands and takes hits, never
// moves or attacks; a boss can 反复放 one move (every time its cooldown is up, in reach or not); a spawned boss has no
// story (no lighting, no star core, no lines) and shatters like a star shade; nothing drops; interrupts count.
import { heroLv, monCurve, monDef } from '../../src/logic/level';
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { clearPosts, dojoInfo, endDojo, resetDojo, setHeroSw } from '../../src/logic/dojo';
import { clearFoes, foeKinds, foes, setFoes, spawnFoe } from '../../src/logic/dojoFoes';
import { dojoStats } from '../../src/logic/dojoStats';
import { statusOf } from '../../src/logic/status';
import type { Mon } from '../../src/logic/types';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, gold: 123 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 3 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  hooks.writeSave = () => {};
  fixSeed(55); startDojo('town'); clearPosts(); tick(STEP);
}
const run = (sec: number, each?: () => boolean | void): void => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } };
const foe = (): Mon => foes()[0];
/** One hero hit on `e` (a new move each time). */
function strike(e: Mon, heavy = false): boolean { const hero = W.hero!; hero.cast++; return hitTarget(hero, e, { mult: 1, heavy } as never, hero.x); }

beforeEach(fresh);

describe('put down (BACKLOG 55)', () => {
  it('lists every monster and boss; puts one down in front of the hero at the hero\'s level, up to the limit', () => {
    expect(foeKinds()).toEqual([...Object.keys(W.D.monsters), ...Object.keys(W.D.bosses)]);
    expect(spawnFoe('nobody')).toBe(-1);
    expect(spawnFoe('skeleton')).toBeGreaterThan(0);
    const e = foe();
    expect(e.x - W.hero!.x).toBe(W.D.dojo.foes.at);
    expect(e.y).toBe(W.hero!.y);
    const c = monCurve(W.D.monsters.skeleton, heroLv()); // the hero's level, not the last dungeon's (BACKLOG 64)
    expect([e.lv, e.maxHp, e.atk, e.pdef]).toEqual([heroLv(), c.hp, c.atk, monDef(heroLv())]);
    for (let i = 0; i < 10; i++) spawnFoe('slime');
    expect(foes()).toHaveLength(W.D.dojo.foes.max);
    const xs = foes().map((m) => m.x); expect(new Set(xs).size).toBe(xs.length);
    expect(spawnFoe('slime')).toBe(-1);
    clearFoes(); run(STEP);
    expect(foes()).toHaveLength(0); expect(dojoInfo()!.foes).toHaveLength(0);
  });

  it('a boss put down gets the big HP bar; 反复放 only keeps a move the boss has', () => {
    spawnFoe('hawk', { repeat: 'keg' });
    expect(foe().foe!.repeat).toBeNull();
    expect(game.boss).toBe(foe());
    spawnFoe('buck', { repeat: 'keg' });
    expect(foes()[1].foe!.repeat).toBe('keg');
    setFoes({ repeat: 'fog' }); // hawk has it, buck does not
    expect(foes().map((m) => m.foe!.repeat)).toEqual(['fog', 'keg']);
  });
});

describe('行动 off (BACKLOG 55)', () => {
  for (const kind of ['skeleton', 'gunner', 'golem', 'hawk', 'baul']) {
    it(`${kind}: no attack and not a step in 10 s, though the hero stands right by it`, () => {
      spawnFoe(kind, { act: false });
      const e = foe(); run(1); // past the spawn
      const x = e.x, y = e.y, hp = W.hero!.hp, seen = new Set<string>();
      W.hero!.x = e.x - 40;
      run(10, () => { seen.add(e.state); });
      expect([...seen].filter((s) => !['idle', 'spawn'].includes(s))).toEqual([]);
      expect([e.x, e.y]).toEqual([x, y]);
      expect(W.hero!.hp).toBe(hp);
      expect(W.projs).toHaveLength(0);
    });
  }

  it('still takes hits and flinches; turned back on, it fights', () => {
    spawnFoe('skeleton', { act: false }); const e = foe(); run(1);
    W.hero!.x = e.x - 30; strike(e);
    expect(e.state).toBe('hurt'); expect(e.hp).toBeLessThan(e.maxHp);
    setFoes({ act: true });
    let swung = false; run(8, () => { swung ||= e.state === 'wind'; return swung; });
    expect(swung).toBe(true);
  });
});

describe('行动 switched off mid-move (review 55)', () => {
  it('an elite in its wind-up drops the move: no armor, a hit makes it flinch', () => {
    setHeroSw({ inv: true });
    spawnFoe('golem'); const g = foe(); W.hero!.x = g.x - 50;
    run(10, () => g.state === 'wind');
    expect(statusOf(g)).toBe('armor');
    setFoes({ act: false }); tick(STEP);
    expect(g.state).toBe('idle'); expect(statusOf(g)).toBeNull();
    run(3); expect(g.state).toBe('idle');
    strike(g); expect(g.state).toBe('hurt');
  });

  it('a gunner taking aim drops the shot', () => {
    setHeroSw({ inv: true });
    spawnFoe('gunner'); const e = foe(); W.hero!.x = e.x - 150;
    let from = ''; run(15, () => { if (!['idle', 'walk', 'spawn'].includes(e.state)) { from = e.state; return true; } });
    expect(from).not.toBe('');
    setFoes({ act: false }); tick(STEP);
    expect(e.state).toBe('idle');
    const n = W.projs.length; run(5);
    expect(e.state).toBe('idle'); expect(W.projs.length).toBeLessThanOrEqual(n);
  });
});

describe('反复放 (BACKLOG 55)', () => {
  it('hawk.fog: every move started in 30 s is 夜雾, out of reach and out of rage', () => {
    setHeroSw({ inv: true });
    spawnFoe('hawk', { repeat: 'fog' }); const e = foe();
    W.hero!.x = 40; // far off: fog has no reach limit anyway, the walk-up never comes
    const started: string[] = []; let prev = e.state;
    run(30, () => { if (e.state === 'wind' && prev !== 'wind') started.push(e.mv); prev = e.state; });
    expect(started.length).toBeGreaterThanOrEqual(5);
    expect(new Set(started)).toEqual(new Set(['fog']));
    expect(e.phase).toBe(1);
  });

  it('baul.barrage too, and its warning shows (marks) during the wind-up', () => {
    const mv = Object.keys(W.D.bosses.baul.attacks).find((k) => W.D.bosses.baul.attacks[k].do === 'marks')!;
    setHeroSw({ inv: true });
    spawnFoe('baul', { repeat: mv }); const e = foe();
    const started: string[] = []; let prev = e.state, marked = false;
    run(20, () => { if (e.state === 'wind' && prev !== 'wind') started.push(e.mv); if (e.state === 'wind' && e.mk.length) marked = true; prev = e.state; });
    expect(started.length).toBeGreaterThanOrEqual(2);
    expect(new Set(started)).toEqual(new Set([mv]));
    expect(marked).toBe(true);
  });
});

describe('no story, no drops (BACKLOG 55)', () => {
  it('老霍克 put down and beaten: shatters, does not light 霍克, no star core, no lines, nothing drops, no gold', () => {
    spawnFoe('hawk', { act: false }); const e = foe(); run(1);
    W.hero!.x = e.x - 30;
    e.hp = 5; strike(e);
    expect(e.dead).toBe(true); expect(e.end).toBe('shatter');
    run(3);
    expect(foes()).toHaveLength(0);
    expect(save.flags.rescued.hock).toBeFalsy();
    expect(game.absorb).toBeNull(); expect(game.card).toBeNull();
    expect(game.talk).toHaveLength(0);
    expect(W.items).toHaveLength(0); expect(save.gold).toBe(123);
    const back = endDojo(); expect(back).toBe('town');
    expect(save.flags.rescued.hock).toBeFalsy();
  });

  it('巴克 and 鲍尔 do not give up or run off: they shatter too', () => {
    for (const kind of ['buck', 'baul']) {
      spawnFoe(kind, { act: false }); const e = foes().at(-1)!; run(1);
      W.hero!.x = e.x - 30; e.hp = 1; strike(e);
      expect(e.end).toBe('shatter');
    }
    run(3); expect(foes()).toHaveLength(0); expect(save.flags.rescued.toby).toBeFalsy();
  });

  it('一键复位 stands every foe put down back on its spot with full HP, the beaten ones too', () => {
    spawnFoe('skeleton', { act: false }); spawnFoe('hawk', { act: false }); run(1);
    const [a, b] = foes(), ax = a.x;
    a.hp = 3; strike(a); b.hp = 300; run(3);
    expect(foes()).toHaveLength(1);
    resetDojo(); run(STEP);
    const now = foes(); expect(now.map((m) => m.foe!.kind)).toEqual(['skeleton', 'hawk']);
    expect(now[0].x).toBe(ax); expect(now.every((m) => m.hp === m.maxHp && !m.dead)).toBe(true);
    expect(game.boss).toBe(now[1]);
  });
});

describe('interrupts count (BACKLOG 55)', () => {
  it('a heavy hit on an elite and on a boss wind-up counts in the 修炼场 stats', () => {
    setHeroSw({ inv: true });
    spawnFoe('golem'); const g = foe(); W.hero!.x = g.x - 50;
    run(10, () => g.state === 'wind' && g.st > 0.1);
    expect(g.state).toBe('wind');
    const n0 = dojoStats().interrupts; strike(g, true);
    expect(g.state).toBe('interrupted'); expect(dojoStats().interrupts).toBe(n0 + 1);
    clearFoes(); run(STEP);
    spawnFoe('hawk', { repeat: 'sweep' }); const b = foe(); W.hero!.x = b.x - 50;
    run(10, () => b.state === 'wind' && b.st > 0.1);
    expect(b.state).toBe('wind');
    strike(b, true);
    expect(b.state).toBe('interrupted'); expect(dojoStats().interrupts).toBe(n0 + 2);
  });
});

describe('the five chapter 2 bosses (SPEC M4 验收“修炼场”, BACKLOG 121) and 你的影子 (164)', () => {
  const NEW = ['reynard', 'cyrus', 'victor', 'selene', 'augustine', 'shadow'];
  for (const k of NEW) {
    it(`${k}: puts down and acts; no 伸手 or 问话 (no pause, no line, no flag) down to its last HP`, () => {
      expect(W.D.bosses[k], k).toBeTruthy();
      const flags0 = JSON.stringify(save.flags);
      expect(spawnFoe(k)).toBeGreaterThan(0);
      const e = foe();
      expect(game.boss).toBe(e);
      run(3); // it acts as usual
      // down through every pause share, a blow at a time
      for (const p of W.D.bosses[k].pauses ?? []) {
        e.hp = Math.ceil(e.maxHp * p.at) + 1; strike(e);
        run(0.5, () => e.state === 'pause');
        expect(e.state, `${k}: no pause at ${p.at}`).not.toBe('pause');
      }
      e.hp = 2; strike(e); strike(e); run(1);
      expect(e.state).not.toBe('pause');
      expect(game.talk, `${k}: no line`).toEqual([]);
      expect(JSON.stringify(save.flags)).toBe(flags0);
    });
  }
});
