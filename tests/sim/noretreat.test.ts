// BACKLOG 18 / docs/PILLARS.md 怪物不逃跑: no monster or boss moves away from a hero who just stands there.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, MON_KINDS, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import type { Mon } from '../../src/logic/types';
import { bossMove } from '../../src/logic/boss';

/** Reactions to the hero's hits; movement in them is not the monster's own choice. */
const PUSHED = new Set(['spawn', 'hurt', 'air', 'down', 'getup', 'dead', 'flinch', 'interrupted']);
/**
 * Dashing attacks: the direction is locked toward the hero when the attack starts (checked below), and the dash may carry
 * the monster past a hero who does not dodge. That follow-through is part of the attack, not running away.
 */
const dashing = (m: Mon, s: string): boolean => s === 'lunge' || (m.kind === 'boss' && s === 'act' && bossMove(m)?.do === 'dash');

beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, bot: false });
  for (const k in inp.held) inp.held[k] = false;
});
afterEach(() => { fixSeed(null); });

/**
 * Runs 20 s with one monster and an idle, unkillable hero. Returns the largest stretch by which the monster's own movement
 * widened the horizontal gap to the hero (a running sum that drops back to 0 whenever it closes in again).
 */
function worstRetreat(kind: MonKind, offset: number, seed: number, bid?: string): { worst: number; badDash: number } {
  fixSeed(seed); resetRun();
  const h = W.hero!; h.x = 520; h.y = 222;
  const m: Mon = makeMon(kind, h.x + offset, h.y + (offset > 0 ? 8 : -8), bid); W.ents.push(m);
  game.wave = 99; // keep nextWave() from adding monsters when this one is down
  let run = 0, worst = 0, badDash = 0, dashSeen = false;
  for (let i = 0; i < 20 * 60; i++) {
    const x0 = m.x, s0 = m.state, kb0 = m.kb;
    tick(STEP);
    if (m.remove || m.dead) break;
    const s1 = m.state;
    // a dash must set off toward the hero, unless they overlap (within half the hero's width) and any direction is fair
    if (!dashing(m, s1)) dashSeen = false;
    else if (!dashSeen && m.vx !== 0) { dashSeen = true; if (Math.abs(h.x - x0) > h.w / 2 && Math.sign(m.vx) !== Math.sign(h.x - x0)) badDash++; }
    if (PUSHED.has(s0) || PUSHED.has(s1) || dashing(m, s0) || dashing(m, s1) || kb0 !== 0 || m.kb !== 0) continue;
    const own = Math.abs(h.x - m.x) - Math.abs(h.x - x0);
    run = Math.max(0, run + own); worst = Math.max(worst, run);
  }
  return { worst, badDash };
}

describe('monsters never run away (BACKLOG 18)', () => {
  // every small monster kind, and every boss in data/bosses.json (BACKLOG 22)
  const who: [MonKind, string | undefined][] = [...MON_KINDS.filter((k) => k !== 'boss').map((k): [MonKind, undefined] => [k, undefined]),
    ...Object.keys(DEFAULT_DATA.bosses).map((id): [MonKind, string] => ['boss', id])];
  for (const [kind, bid] of who) {
    const name = bid ?? kind;
    it(`${name}: its own movement never widens the gap by more than 10 px`, () => {
      for (const offset of [-260, -120, -60, -30, 0, 30, 60, 120, 260]) for (const seed of [1, 2, 3]) {
        const r = worstRetreat(kind, offset, seed, bid);
        expect({ name, offset, seed, ...r }).toEqual({ name, offset, seed, worst: expect.any(Number), badDash: 0 });
        expect(r.worst, `${name} start ${offset} seed ${seed}`).toBeLessThanOrEqual(10);
      }
    });
  }

  it('the imp slams a bomb in front of itself when the hero is close, and it goes off at least 0.9 s after the wind-up starts', () => {
    fixSeed(5); resetRun();
    const h = W.hero!; h.x = 520; h.y = 222;
    const S = W.D.monsters.imp.attacks.smash;
    expect(S.wind + (S.delay ?? 0)).toBeGreaterThanOrEqual(0.9);
    const m = makeMon('imp', h.x + 40, h.y); m.state = 'idle'; m.inv = 0; m.cd = 0; W.ents.push(m); game.wave = 99;
    tick(STEP);
    expect(m.state).toBe('smash');
    let t = 0, bomb = false, boomAt = -1; const hp0 = h.hp; game.god = false;
    for (let i = 0; i < 120 && boomAt < 0; i++) {
      tick(STEP); t += STEP;
      const b = W.projs.find((p) => p.k === 'bomb');
      if (b && b.k === 'bomb') { bomb = true; expect(b.fuse).toBe(true); expect(b.tx).toBe(m.x - (S.dist ?? 0)); expect(b.z).toBe(0); }
      if (bomb && !b) boomAt = t;
    }
    expect(boomAt).toBeGreaterThanOrEqual(0.9 - STEP);
    expect(h.hp).toBeLessThan(hp0); // the hero stood 24 px from the blast center, inside its 30 px radius
  });

  it('a close imp off in depth steps over to line up and still slams (no idle dead zone)', () => {
    for (const dy of [-16, -15, 14, 15, 16, 20]) {
      fixSeed(6); resetRun();
      const h = W.hero!; h.x = 520; h.y = 222;
      const m = makeMon('imp', h.x + 40, h.y + dy); m.state = 'idle'; m.inv = 0; m.cd = 0; W.ents.push(m); game.wave = 99;
      let slammed = false;
      for (let i = 0; i < 3 * 60 && !slammed; i++) { tick(STEP); slammed = m.state === 'smash'; }
      expect(slammed, `dy ${dy}`).toBe(true);
    }
  });
});
