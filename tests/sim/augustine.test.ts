// BACKLOG 119 (SPEC M4 15.): 观星台 and 大主教奥古斯丁. His moves: 杖击, 晨光 (`marks`), 摘星 (`pull`, his signature: through
// the 1.2 s wind-up an aim band from the hero to the cage orb and the blast box in front of him are drawn; then the hero
// is dragged up to 180 px toward the spot 30 px in front of his body for 0.6 s, not in the air or while invincible, the
// hero keeping the controls; then the box goes off), 晨曦 in rage (`marks` from the floor with two gaps). His three
// questions at 3/4, 1/2 and 1/4 of his HP: 3 s each, no moves, no super armor, the weak spot dark; each held back through
// adds one to `augustine_heard`; one blow through two shares asks them one after another. Beaten on a first clear he holds
// out the 摘星杖 with the line picked by the questions heard; it drops at his feet; walking onto it takes it (d10.take);
// once that line is over the dungeon counts as cleared, the save is `beat` and the chapter ends (hooks.staffDone). No
// star core, no skill, the hero never locked.
import { describe, it, expect, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { breakable, go, heroFoe, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { statusOf } from '../../src/logic/status';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { guideKey } from '../../src/logic/town';
import { cardLines } from '../../src/logic/roster';
import { pluckBox, pluckSpot } from '../../src/logic/pluck';
import { staffOnFloor, holdStaff } from '../../src/logic/staff';
import { knightMove, knightNow } from '../../src/logic/knight';
import type { Mon } from '../../src/logic/types';

const OBS = 9;
function fresh(cleared = OBS, invitation: 'cut' | 'kept' = 'cut'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, branch: 'saint', lv: 38, finished: true, started: true });
  Object.assign(save.flags, { awakened: true, invitation });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: OBS, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(119); resetRun(); game.dungeon = OBS;
}
afterEach(() => { hooks.staffDone = () => {}; setBot(false); });
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const A = () => W.D.bosses.augustine;
const said = (): string[] => game.talk.map((t) => t.key);

/** The boss room as on a visit: he has landed. */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}
/** 奥古斯丁 standing at (x, y), idle, cooldown held, the room's waves done (not a first clear: no questions). */
function augustine(x = 560, y = 222, face = -1, cleared = OBS + 1): Mon {
  fresh(cleared); resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'augustine'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; W.hero!.inv = 0; return b;
}
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }
/** The hero strikes him once with a move of their own (a new Hero.cast: only that counts in a question). */
const strike = (b: Mon, mult = 0.01): boolean => { W.hero!.cast++; return hitTarget(W.hero!, b, { mult }, W.hero!.x); };
/** Drops his HP to just under share `k` of the most with one hit. */
const hitTo = (b: Mon, k: number): void => { b.hp = b.maxHp * k + 1; strike(b, 0); b.hp = b.maxHp * k - 1; };

describe('the data (SPEC M4 敌人总表, 数据改动)', () => {
  it('观星台 after 星阶, Lv38; 奥古斯丁 Lv40 52000 / 195 (BACKLOG 120), end staff, no skill, nobody lit', () => {
    const d = DEFAULT_DATA.dungeons[OBS];
    expect([d.name, d.chapter, d.boss, d.lv, d.firstExp, d.drops?.tiers]).toEqual(['观星台', 2, 'augustine', 38, 0, [40]]);
    const B = DEFAULT_DATA.bosses.augustine;
    expect([B.lv, B.hp, B.atk, B.end, B.rescues, B.skill, B.brkStun, B.brkCd]).toEqual([40, 52000, 195, 'staff', null, null, 0.6, 5]);
    expect(Object.keys(B.attacks)).toEqual(['strike', 'rays', 'pluck', 'dawn']);
    expect(B.attacks.pluck).toMatchObject({ do: 'pull', sig: true, wind: 1.2, rageWind: 1.2, drag: { time: 0.6, max: 180, stop: 30 }, box: [0, 64, 20, 0, 60] });
    expect(B.pauses!.map((p) => [p.at, p.time, p.line, p.count])).toEqual([[0.75, 3, 'd10.q1', 'augustine_heard'], [0.5, 3, 'd10.q2', 'augustine_heard'], [0.25, 3, 'd10.q3', 'augustine_heard']]);
  });
  it('a pull move without drag, an end staff without its lines, a pause with neither flag nor count: data errors', () => {
    const a = clone(DEFAULT_DATA); delete a.bosses.augustine.attacks.pluck.drag; expect(dataIssues(a).length).toBeGreaterThan(0);
    const b = clone(DEFAULT_DATA); delete b.bosses.augustine.takeLine; expect(dataIssues(b).length).toBeGreaterThan(0);
    const c = clone(DEFAULT_DATA); delete c.bosses.augustine.pauses![0].count; expect(dataIssues(c).length).toBeGreaterThan(0);
  });
  it('entering the boss room on a first clear: d10.cut or d10.kept by the invitation, then d10.look', () => {
    for (const inv of ['cut', 'kept'] as const) { fresh(OBS, inv); bossRoom(); expect(said().slice(0, 2)).toEqual([`d10.${inv}`, 'd10.look']); }
  });
});

describe('摘星 (pull)', () => {
  it('the band from the hero to the orb and the blast box from the first frame of the wind-up; weak spot breakable', () => {
    const b = augustine(), h = W.hero!; h.x = 380; h.y = 222; b.hp = b.maxHp = 1e6; b.brkCd = 0;
    start(b, 'pluck'); run(STEP);
    const w = bossWarning(b); expect(w && 'pull' in w).toBe(true);
    if (!w || !('pull' in w)) return;
    expect(w.pull.from).toEqual({ x: h.x, y: h.y });
    expect(w.pull.box).toEqual(pluckBox(b, A().attacks.pluck));
    expect(w.pull.box.x1 - w.pull.box.x0).toBe(64);
  });
  it('after the 1.2 s wind-up it drags the hero up to 180 px toward 30 px in front of his body over 0.6 s, then the blast hits', () => {
    const b = augustine(), h = W.hero!; h.x = 330; h.y = 222; b.hp = b.maxHp = 1e6;
    start(b, 'pluck');
    const t = run(2, () => b.state === 'act'); expect(t).toBeGreaterThanOrEqual(1.2 - STEP);
    const x0 = h.x, hp0 = h.hp;
    const t2 = run(0.8, () => (b.drug ?? 0) >= 180 - 1e-6);
    expect(t2).toBeLessThanOrEqual(0.6 + STEP); expect(h.x - x0).toBeCloseTo(180, 3); // dragged the most (from 230 px off), within 0.6 s
    run(0.5, () => b.state === 'recover');
    expect(h.hp).toBeLessThan(hp0); // 180 px left the hero 50 px from his middle: inside the 0–64 box
  });
  it('close by it stops at the spot 30 px in front of his body; inside the box the blast hits, just outside it misses (0.97 / 1.03)', () => {
    for (const [k, hit] of [[0.97, true], [1.03, false]] as const) {
      const b = augustine(), h = W.hero!; h.x = 450; h.y = 222; b.hp = b.maxHp = 1e6;
      start(b, 'pluck'); run(2, () => b.state === 'act'); run(1, () => b.st + STEP > 0.6 + 1e-6); // the drag over, the blast next frame
      expect(b.state).toBe('act');
      expect(h.x).toBeCloseTo(pluckSpot(b, A().attacks.pluck.drag!).x, 3);
      expect(pluckSpot(b, A().attacks.pluck.drag!).x).toBe(b.x - b.w / 2 - 30);
      // put the hero's near edge at k × the box's reach
      h.x = b.x - 64 * k - h.w / 2; const hp0 = h.hp;
      run(0.3, () => b.state === 'recover');
      expect(h.hp < hp0, `k ${k}`).toBe(hit);
    }
  });
  it('in the air, or invincible (a back-step, a roll), the hero is not dragged; and the hero keeps the controls while dragged', () => {
    for (const how of ['jump', 'back', 'roll'] as const) {
      const b = augustine(), h = W.hero!; h.x = 300; h.y = 222; b.hp = b.maxHp = 1e6; game.god = true;
      start(b, 'pluck'); run(2, () => b.state === 'act');
      press(how); run(STEP * 2);
      expect(h.z > 0 || statusOf(h) === 'inv', how).toBe(true);
      run(0.1);
      // dragging would be 30 px in 0.1 s: only the frame before the jump or the invincibility counts
      expect(b.drug ?? 0, how).toBeLessThan(15);
    }
    const b = augustine(), h = W.hero!; h.x = 300; h.y = 222; b.hp = b.maxHp = 1e6; game.god = true;
    start(b, 'pluck'); run(2, () => b.state === 'act'); run(0.1);
    press('atk'); run(STEP * 2);
    expect(h.state).toBe('move'); // an attack starts while dragged
  });
  it('interrupted by a heavy hit in the wind-up: no drag, no blast', () => {
    const b = augustine(), h = W.hero!; h.x = b.x - 40; h.y = 222; b.hp = b.maxHp = 1e6; b.brkCd = 0;
    start(b, 'pluck'); run(0.3);
    hitTarget(h, b, W.D.moves.atk3.hits![0], h.x);
    expect(b.state).toBe('interrupted');
    const x0 = h.x; run(0.8); expect(h.x).toBe(x0); expect(b.drug ?? 0).toBe(0);
  });
});

describe('the three questions (pauses)', () => {
  it('at 3/4: stops 3 s, says d10.q1, no moves, no super armor (statusOf null), the weak spot not breakable', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 160; h.y = b.y; b.cd = 0;
    hitTo(b, 0.75); run(0.5, () => b.state === 'pause');
    expect(b.state).toBe('pause'); expect(said()).toContain('d10.q1');
    expect(statusOf(b)).toBeNull(); expect(breakable(b)).toBe(false);
    let moved = false; const t = run(3.5, () => { if (b.state === 'wind') moved = true; return b.state !== 'pause'; });
    expect(moved).toBe(false); expect(t).toBeGreaterThan(2.9); expect(t).toBeLessThan(3.1);
    expect(save.flags.augustine_heard).toBe(1);
  });
  it('struck during a question it is not counted; held back through, it is: 0, 1, 2, 3', () => {
    for (const waits of [[false, false, false], [true, false, false], [true, false, true], [true, true, true]]) {
      fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 160; h.y = b.y;
      for (const [i, k] of [0.75, 0.5, 0.25].entries()) {
        hitTo(b, k); run(1, () => b.state === 'pause'); expect(b.state, `${k}`).toBe('pause');
        run(1); if (!waits[i]) strike(b, 0);
        run(3, () => b.state !== 'pause');
      }
      expect(save.flags.augustine_heard, waits.join()).toBe(waits.filter(Boolean).length);
    }
  });
  it('a first clear tried again after a fall counts afresh: all three waited, then all three struck → 0 and d10.give0', () => {
    for (const [i, wait] of [true, false].entries()) {
      fresh(); if (i) save.flags.augustine_heard = 3; const b = bossRoom(), h = W.hero!; h.x = b.x - 160; h.y = b.y;
      for (const k of [0.75, 0.5, 0.25]) { hitTo(b, k); run(1, () => b.state === 'pause'); run(1); if (!wait) strike(b, 0); run(3, () => b.state !== 'pause'); }
      expect(save.flags.augustine_heard).toBe(wait ? 3 : 0);
    }
    const b = game.boss!; b.hp = 1; game.talk = []; strike(b); expect(said()).toEqual(['d10.give0']);
  });
  it('one blow through two shares: the two questions one after another', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 160; h.y = b.y;
    b.hp = b.maxHp * 0.5 - 1; strike(b, 0);
    const lines: string[] = [];
    run(8, () => { for (const k of said()) if (!lines.includes(k) && k.startsWith('d10.q')) lines.push(k); return lines.length >= 2 && b.state !== 'pause'; });
    expect(lines).toEqual(['d10.q1', 'd10.q2']);
    expect(save.flags.augustine_heard).toBe(2);
  });
  it('no question is skipped: a blow through the last share and all the HP leaves him at 1 until the third question is over', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 160; h.y = b.y;
    hitTo(b, 0.75); run(1, () => b.state === 'pause'); run(3.5, () => b.state !== 'pause');
    hitTo(b, 0.5); run(1, () => b.state === 'pause'); run(3.5, () => b.state !== 'pause');
    b.hp = 300; strike(b, 50);
    expect([!!b.dead, b.hp]).toEqual([false, 1]);
    run(1, () => b.state === 'pause'); expect(said()).toContain('d10.q3');
    run(3.5, () => b.state !== 'pause'); expect(save.flags.augustine_heard).toBe(3);
    strike(b); expect(b.dead).toBe(true);
  });
  it('a hit not from a move started in the question (a knight, a circle already out) is not striking (CI 119)', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 160; h.y = b.y;
    hitTo(b, 0.75); run(1, () => b.state === 'pause'); run(1);
    hitTarget(h, b, { mult: 0 }, h.x); // the same Hero.cast as when the question began
    run(3, () => b.state !== 'pause');
    expect(save.flags.augustine_heard).toBe(1);
  });
  it('a knight summoned before the question keeps its summoning move: a roll in the question does not make its hits count (review 119)', () => {
    fresh(); save.branch = 'rune'; const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y;
    h.cast++; h.mkey = 'deathKnight'; knightMove(h, 99); h.mkey = null; heroFoe.m = b; // summoned before the question
    expect(knightNow()).not.toBeNull();
    hitTo(b, 0.75); run(1, () => b.state === 'pause'); expect(b.state).toBe('pause');
    run(0.6); h.cast++; // a roll (a move of the hero's own) in the question, not at him
    const hp0 = b.hp; run(3, () => b.state !== 'pause');
    expect(b.hp, 'the knight struck him in the question').toBeLessThan(hp0);
    expect(save.flags.augustine_heard).toBe(1);
  });
  it('a replay (a star shade) and the 修炼场 ask nothing', () => {
    fresh(OBS + 1); const b = bossRoom(); expect(b.shade).toBe(true);
    hitTo(b, 0.7); run(1); expect(b.state).not.toBe('pause');
  });
});

describe('the staff (end staff)', () => {
  for (const [heard, line] of [[0, 'd10.give0'], [1, 'd10.give'], [2, 'd10.give'], [3, 'd10.give3']] as const) {
    it(`${heard} questions heard: ${line}`, () => {
      fresh(); const b = bossRoom(); save.flags.augustine_heard = heard; b.pn = 3; game.talk = [];
      b.hp = 1; strike(b); expect(b.dead).toBe(true);
      expect(b.end).toBe('give'); expect(said()).toEqual([line]);
    });
  }
  it('it drops at his feet; nothing happens until the hero walks onto it; then d10.take, then the chapter ends: cleared, beat, first-clear EXP; no star core, never locked', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 150; h.y = b.y; b.pn = 3;
    let ended = 0; hooks.staffDone = () => { ended++; };
    const lv0 = save.lv, exp0 = save.exp;
    b.hp = 1; strike(b);
    run(10);
    const st = staffOnFloor()!; expect(st).toBeTruthy();
    expect(Math.abs(st.x - b.x)).toBeLessThan(60);
    expect(game.doorOpen).toBe(false); expect(save.beat).toBe(false); expect(ended).toBe(0); expect(game.absorb).toBeFalsy();
    // walking along the room with real keys onto it
    keys[st.x > h.x ? 'ArrowRight' : 'ArrowLeft'] = true;
    run(10, () => game.staff !== null); keys.ArrowRight = false; keys.ArrowLeft = false;
    expect(game.staff).toBe('taken'); expect(said()).toContain('d10.take');
    expect(save.beat).toBe(false);
    run(8, () => ended > 0);
    expect(ended).toBe(1); expect(save.beat).toBe(true); expect(save.cleared).toBe(OBS + 1);
    expect(save.lv > lv0 || save.exp > exp0).toBe(true);
    run(1); expect(ended).toBe(1); // once
    expect(runStats().maxLock).toBe(0);
    expect(game.mode).not.toBe('result');
  });
  it('a hero standing still where it drops takes nothing; one step onto it does', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 150; h.y = b.y; b.pn = 3;
    b.hp = 1; strike(b); run(5, () => !!staffOnFloor());
    const st = staffOnFloor()!; h.x = st.x; h.y = st.y; h.vx = 0; h.vy = 0;
    run(2); expect(game.staff).toBeNull();
    keys.ArrowLeft = true; run(0.2); keys.ArrowLeft = false;
    expect(game.staff).toBe('taken');
  });
  it('the step it drops takes nothing, even with the hero sliding over the spot: it is on the floor for the test hook to stop at, and taken on the next (CI 178)', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y; b.pn = 3; b.hp = 1; strike(b); // the staff will lie on the hero's side
    let was = false; holdStaff.on = true;
    for (let i = 0; i < 300 && !game.frozen; i++) { Object.assign(h, { x: b.x - 60, y: b.y, z: 0, vx: 30, state: 'hurt', stun: 1 }); tick(STEP); was = was || !!staffOnFloor(); }
    expect(game.frozen).toBe(true); expect(game.staff).toBeNull(); expect(was).toBe(true);
    game.frozen = false; Object.assign(h, { x: b.x - 60, vx: 30, state: 'hurt', stun: 1 }); tick(STEP); expect(game.staff).toBe('taken');
  });
  it('the door never opens while the staff waits', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 150; h.y = b.y; b.pn = 3;
    b.hp = 1; strike(b);
    h.x = 40; run(20); expect(game.doorOpen).toBe(false); expect(game.mode).toBe('play');
  });
  it('a replay is a star shade: it shatters, no staff, the result as usual', () => {
    fresh(OBS + 1); save.beat = true; const b = bossRoom(); expect(b.shade).toBe(true);
    b.hp = 1; strike(b); expect(b.end).toBe('shatter'); run(2); expect(staffOnFloor()).toBeUndefined();
  });
  it('the bots wait for his line, then walk onto the staff', () => {
    for (const style of ['fast', 'walk'] as const) {
      fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 150; h.y = b.y; b.pn = 3; game.god = true;
      let ended = 0; hooks.staffDone = () => { ended++; };
      b.hp = 1; strike(b); setBot(true, style);
      run(30, () => ended > 0); setBot(false);
      expect(ended, style).toBe(1);
    }
  });
  it('a bot already standing on the staff when it drops still takes it (BACKLOG 120: the walking bot waited there for good)', () => {
    for (const style of ['fast', 'walk'] as const) {
      fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 150; h.y = b.y; b.pn = 3; game.god = true;
      let ended = 0; hooks.staffDone = () => { ended++; };
      b.hp = 1; strike(b); run(5, () => !!staffOnFloor());
      const st = staffOnFloor()!; h.x = st.x; h.y = st.y; h.vx = 0; h.vy = 0; h.state = 'idle';
      setBot(true, style); run(30, () => ended > 0); setBot(false);
      expect(ended, style).toBe(1);
    }
  });
});

describe('the bots and the questions', () => {
  it('bot.story on: the bot holds back through a question; off: it strikes on', () => {
    for (const story of [true, false]) {
      fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y; game.god = true; b.hp = b.maxHp = 1e6;
      bot.story = story; setBot(true, 'fast');
      hitTo(b, 0.75); run(1, () => b.state === 'pause'); expect(b.state).toBe('pause');
      run(3.5, () => b.state !== 'pause');
      setBot(false); bot.story = true;
      expect(save.flags.augustine_heard, `story ${story}`).toBe(story ? 1 : 0);
    }
  });
});

describe('bot.asks (the e2e runs pick their questions)', () => {
  it('asks [true, false, true]: holds back at the first and third, strikes at the second → 2', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y; game.god = true;
    bot.asks = [true, false, true]; setBot(true, 'fast');
    const got: number[] = [];
    for (const k of [0.75, 0.5, 0.25]) { hitTo(b, k); run(5, () => b.state === 'pause'); expect(b.state).toBe('pause'); run(3.5, () => b.state !== 'pause'); got.push(save.flags.augustine_heard); }
    setBot(false); bot.asks = null;
    expect(got).toEqual([1, 1, 2]);
  });
});

describe('after 观星台 (SPEC M4 15.)', () => {
  it('落星镇 sends the hero to 天洞 (`town.holeLv` below Lv 40, `town.hole` from it), then town.done; the card says 终幕《天洞》, then 已通关 (BACKLOG 167)', () => {
    fresh(OBS + 1); save.beat = true;
    save.lv = 39; expect(guideKey(save)).toBe('town.holeLv'); save.lv = 40; expect(guideKey(save)).toBe('town.hole');
    expect(cardLines(save, 0).progress).toBe('终幕《天洞》');
    save.over = true; expect(guideKey(save)).toBe('town.done'); expect(cardLines(save, 0).progress).toBe('已通关');
  });
  it('the door after 观星台 on a replay takes the hero to the result', () => {
    fresh(OBS + 1); save.beat = true; const b = bossRoom(), h = W.hero!;
    b.hp = 1; strike(b); run(3);
    h.x = ROOM.w - 70; keys.ArrowRight = true;
    run(10, () => game.mode !== 'play'); keys.ArrowRight = false;
    expect(game.mode).toBe('result');
  });
});
