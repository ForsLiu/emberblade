// BACKLOG 28: 老霍克 on a first clear kneels, is lit up (rescued.hock, stats().lit), says d1.lit, the hero answers d1.reply,
// the star core follows, then he walks out to the right; a replay is a star shade that shatters, says nothing and lights
// nobody. The grey on him follows his HP.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM, inert } from '../../src/logic/consts';
import { withM1 } from './m1boss';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { greyShare } from '../../src/logic/bossEnd';
import { storyLine } from '../../src/logic/story';
import type { Mon } from '../../src/logic/types';

function fresh(cleared = 0, dungeon = 0): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); resetRun();
}
/** Boss room, boss knocked out with one hit, the rest of the room too. */
function beatBoss(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  for (const m of W.ents) {
    if (inert(m.kind)) continue; // not the story props (灰烬林's lock pillar)
    for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP);
    if (m === b) { W.hero!.x = b.x - 40; W.hero!.y = b.y; }
    m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
  }
  expect(b.dead).toBe(true);
  return b;
}
/** Steps up to `sec` s, calling `each` every step. */
const run = (sec: number, each?: () => void): void => { for (let i = 0; i < Math.round(sec * 60); i++) { tick(STEP); each?.(); } };

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); });

describe('老霍克: first clear lights him up', () => {
  it('a class he teaches nothing (BACKLOG 201): no star core, and the door waits until he and the hero have spoken', () => {
    save.cls = 'gunner'; W.D.bosses.hawk.skill = { swordsman: 'meteor' }; beatBoss(); expect(game.absorb).toBeNull();
    const said = new Set<string>(); let open = -1;
    run(14, () => { if (open >= 0) return; for (const b of game.talk.slice(0, 1)) said.add(b.key); if (game.doorOpen) open = game.talk.length; });
    expect(open).toBe(0); expect(said).toContain('d1.lit'); expect(said).toContain('d1.reply');
  });
  it('kneels, lights up (rescued.hock, stats().lit = 1), says d1.lit then the hero says d1.reply, then the star core, then he walks out right', () => {
    const b = beatBoss(), said: string[] = [], who: string[] = [];
    // the star core starts at his lamp, which sinks with him as he kneels
    expect(game.absorb?.z0).toBe(b.z + W.D.bosses.hawk.weak[1] - W.D.props.kneelDrop);
    expect(save.flags.rescued.hock).toBeUndefined();
    let litAt = -1, coreAt = -1, leaveAt = -1, t = 0;
    run(14, () => {
      t += STEP;
      const q = game.talk[0]; if (q && said[said.length - 1] !== q.key) { said.push(q.key); who.push(q.ent === W.hero ? 'hero' : q.ent === b ? 'boss' : '?'); }
      if (litAt < 0 && b.end === 'lit') litAt = t;
      if (coreAt < 0 && game.absorb?.on) coreAt = t;
      if (leaveAt < 0 && b.end === 'leave') leaveAt = t;
    });
    expect(litAt).toBeGreaterThan(0);
    expect(save.flags.rescued.hock).toBe(true);
    expect(runStats().lit).toBe(1); expect(runStats().litWho).toEqual(['hock']);
    // his entrance line may still be on while he kneels; it gives way to the end lines
    expect(said.slice(-2)).toEqual(['d1.lit', 'd1.reply']); expect(said.slice(0, -2).every((k) => k === 'd1.patrol')).toBe(true);
    expect(who.slice(-2)).toEqual(['boss', 'hero']);
    expect(coreAt).toBeGreaterThan(litAt); // the core comes after the lines
    expect(leaveAt).toBeGreaterThan(coreAt);
    expect(game.card?.key ?? game.learned).toBe('meteor');
    const x0 = b.x; run(1); expect(b.x).toBeGreaterThan(x0); // walking right
    run(30, () => { if (!W.ents.includes(b)) return; expect(b.end).toBe('leave'); });
    expect(W.ents.includes(b)).toBe(false); // out of the room and gone
    expect(b.x).toBeGreaterThan(ROOM.w);
    expect(runStats().maxLock).toBeGreaterThan(1.5);
    expect(runStats().maxLock).toBeLessThanOrEqual(3);
  });

  it('the hero can move all through it except the star core', () => {
    beatBoss();
    const h = W.hero!; let moved = 0, locked = 0;
    run(10, () => { const x = h.x; keys.ArrowLeft = true; tick(0); if (game.absorb?.on) locked++; else if (h.x !== x || h.state === 'walk') moved++; });
    keys.ArrowLeft = false;
    expect(moved).toBeGreaterThan(0);
    expect(locked / 60).toBeLessThanOrEqual(1.7);
  });

  it('the grey follows his HP: all of him at full, less as he is hit, a quarter at the fall, none once lit', () => {
    skipToRoom(rooms().length - 1);
    const b = game.boss!;
    expect(greyShare(b)).toBe(1);
    b.hp = b.maxHp / 2; expect(greyShare(b)).toBeCloseTo(0.625, 9);
    b.hp = 0; expect(greyShare(b)).toBeCloseTo(0.25, 9);
    b.end = 'lit'; expect(greyShare(b)).toBe(0);
  });

  it('his end lines are in story.json, said by him and then by the hero', () => {
    const k = DEFAULT_DATA.bosses.hawk.endLines!;
    expect(k).toEqual(['d1.lit', 'd1.reply']);
    expect(k.map((x) => storyLine(x)?.who)).toEqual(['hock', 'hero']);
    for (const B of Object.values(DEFAULT_DATA.bosses)) for (const x of B.endLines ?? []) expect(storyLine(x), x).toBeTruthy();
  });
});

describe('replay: a star shade', () => {
  it('is a shade, shatters when it falls, says nothing, lights nobody, gives no core', () => {
    fresh(1, 0); save.flags.rescued = {};
    const b = beatBoss();
    expect(b.shade).toBe(true);
    expect(b.end).toBe('shatter');
    run(3);
    expect(W.ents.includes(b)).toBe(false);
    expect(save.flags.rescued.hock).toBeUndefined();
    expect(runStats().lit).toBe(0);
    expect(game.talk.length).toBe(0); expect(save.flags.seen).not.toContain('d1.lit');
    expect(game.absorb).toBeNull(); expect(game.card).toBeNull();
  });

  it('has the same moves; a boss not yet drawn from its card is never a shade and keeps the old fall', () => {
    // every real boss is drawn from its card since BACKLOG 30: the fixture boss keeps the M1 drawing (tests/unit/m1boss.ts)
    fresh(3, 2); W.D = withM1(W.D); resetRun();
    const b = beatBoss();
    expect([b.bid, b.shade, b.end]).toEqual(['m1', false, '']);
    fresh(1, 0); skipToRoom(rooms().length - 1);
    expect(game.boss!.shade).toBe(true);
    expect(Object.keys(W.D.bosses[game.boss!.bid].attacks)).toEqual(['sweep', 'thrust', 'spin', 'fog']);
  });
});
