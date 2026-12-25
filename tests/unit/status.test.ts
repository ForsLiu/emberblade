// BACKLOG 40: statusOf is the single source for super armor / invincibility (docs/PILLARS.md 状态提示), and what it reports
// is exactly what a hit does.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, type MobKind, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun } from '../../src/logic/flow';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { startMove, updateHero } from '../../src/logic/hero';
import { updateMon } from '../../src/logic/monsters';
import { statusOf, type Status } from '../../src/logic/status';
import { overrideRandom } from '../../src/logic/rng';
import type { Actor, Hero, Mon } from '../../src/logic/types';

beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, showBoxes: false });
  for (const k in inp.held) inp.held[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  resetRun();
  overrideRandom(() => 0.5);
});
afterEach(() => { overrideRandom(null); });

const hero = (): Hero => W.hero!;
function mon(kind: MonKind, state = 'idle'): Mon {
  const m = makeMon(kind, hero().x + 30, hero().y); m.state = state; m.st = 0; m.inv = 0; W.ents.push(m); return m;
}
/** Advances the hero's move until `t` seconds into it. */
function heroUntil(t: number): void { const h = hero(); while (h.mt < t - 1e-9 && h.state === 'move') updateHero(h, STEP); }

describe('statusOf', () => {
  it('hero back-step: invincible at 0.1 s, nothing at 0.3 s (data/moves.json back.inv)', () => {
    const h = hero(); startMove(h, W.D.moves.back, 'back');
    heroUntil(0.1); expect(statusOf(h)).toBe('inv');
    heroUntil(0.3); expect(statusOf(h)).toBe(null);
  });

  it('hero getting up is invincible for hero.getupInv', () => {
    const h = hero(); h.state = 'down'; h.st = 0.61; updateHero(h, STEP);
    expect([h.state, statusOf(h)]).toEqual(['getup', 'inv']);
    expect(h.inv).toBeCloseTo(W.D.hero.getupInv, 9);
  });

  it('every monster getting up: outlined and not hit for 0.2 s, hit after it, before it is even on its feet (BACKLOG 232); a boss never outlined', () => {
    for (const k of Object.keys(W.D.monsters) as MobKind[]) {
      expect(W.D.monsters[k].getupInv, k).toBe(0.2);
      const hitAt = (t: number): boolean => { const m = mon(k, 'down'); m.st = 0.8; updateMon(m, STEP); expect(m.state, k).toBe('getup'); m.hp = m.maxHp = 1e6; for (let i = 0; i < Math.round(t / STEP); i++) updateMon(m, STEP); expect(m.state, k).toBe('getup'); const s = statusOf(m), hit = hitTarget(hero(), m, { mult: 1 }, hero().x); expect(s === 'inv', k).toBe(!hit); W.ents = W.ents.filter((e) => e !== m); return hit; };
      expect([hitAt(0.18), hitAt(0.22)], k).toEqual([false, true]);
    }
    const b = mon('boss', 'down'); b.st = 0.8; updateMon(b, STEP); expect([b.state, statusOf(b)]).toEqual(['getup', null]);
  });

  it('坠星斩 and 旋刃 have super armor; 挑天斩 does not', () => {
    const h = hero();
    for (const k of ['meteor', 'spin'] as const) { startMove(h, W.D.skills[k], k); expect(statusOf(h), k).toBe('armor'); }
    startMove(h, W.D.skills.rise, 'rise'); expect(statusOf(h)).toBe(null);
  });

  it('boss: wind-ups and attacks have super armor (data armor), recovery does not, for every boss', () => {
    for (const id of Object.keys(W.D.bosses)) {
      const b = makeMon('boss', 300, 222, id); b.inv = 0; W.ents.push(b);
      for (const mv of Object.keys(W.D.bosses[id].attacks)) for (const [s, want] of [['wind', 'armor'], ['act', 'armor'], ['recover', null], ['idle', null], ['walk', null], ['flinch', null], ['interrupted', null]] as const) {
        b.state = s; b.mv = mv; expect(statusOf(b), `${id} ${mv} ${s}`).toBe(want);
      }
    }
    W.D.bosses.hawk.armor = ['act']; const b = makeMon('boss', 300, 222, 'hawk'); b.inv = 0; b.state = 'wind';
    expect(statusOf(b)).toBe(null);
  });

  it('monsters: spawning and getting up are invincible; standing is nothing; dead is nothing', () => {
    for (const kind of ['slime', 'skeleton', 'imp'] as const) {
      const m = makeMon(kind, 300, 222); W.ents.push(m);
      expect(statusOf(m), kind).toBe('inv');
      m.state = 'idle'; m.inv = 0; expect(statusOf(m), kind).toBe(null);
      m.state = 'down'; m.st = 0.8; updateMon(m, STEP);
      expect([m.state, statusOf(m)], kind).toEqual(['getup', 'inv']);
      m.dead = true; m.state = 'dead'; expect(statusOf(m), kind).toBe(null);
    }
    expect(statusOf(makeMon('boss', 300, 222))).toBe('inv');
    const h = hero(); h.dead = true; h.inv = 99; expect(statusOf(h)).toBe(null);
  });

  it('invincible and super armor at once is invincible', () => {
    const h = hero(); startMove(h, W.D.skills.meteor, 'meteor'); h.inv = 0.5;
    expect(statusOf(h)).toBe('inv');
    const b = mon('boss', 'wind'); b.mv = 'swing'; b.inv = 0.5;
    expect(statusOf(b)).toBe('inv');
  });
});

/** Puts `a` into `want` the way the game does (small monsters get super armor through their data list). */
function setStatus(a: Actor, want: Status): void {
  if (want === 'inv') { a.inv = 0.5; return; }
  if (a.kind === 'hero') { if (want === 'armor') startMove(a, W.D.skills.meteor, 'meteor'); return; }
  if (want === 'armor') { if (a.kind === 'boss') { a.state = 'wind'; a.mv = 'swing'; } else W.D.monsters[a.kind as MobKind].armor = ['idle']; }
}

describe('what is shown is what happens', () => {
  for (const who of ['hero', 'slime', 'skeleton', 'imp', 'boss'] as const) {
    for (const want of ['inv', 'armor', null] as const) {
      it(`${who} ${String(want)}: a plain hit behaves as the status says`, () => {
        const a: Actor = who === 'hero' ? hero() : mon(who), foe: Actor = who === 'hero' ? mon('skeleton') : hero();
        setStatus(a, want);
        expect(statusOf(a)).toBe(want);
        const hp = a.hp, state = a.state, z = a.z, vz = a.vz, landed = hitTarget(foe, a, { mult: 1, knock: 60, stun: 0.3 }, foe.x);
        if (want === 'inv') { expect([landed, a.hp, a.state]).toEqual([false, hp, state]); return; }
        expect(landed).toBe(true); expect(a.hp).toBeLessThan(hp);
        if (want === 'armor') {
          // no hit-stun, no launch, no knockdown, no boss flinch; the status stays
          expect([a.state, a.z, a.vz, statusOf(a)]).toEqual([state, z, vz, 'armor']);
        } else {
          expect(a.state).toBe(who === 'boss' ? 'flinch' : 'hurt');
        }
      });
    }
  }
});
