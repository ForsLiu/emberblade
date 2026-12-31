// BACKLOG 162 (SPEC M6 3., 终幕的怪): 天洞, hidden from players while its data said `soon`, open since BACKLOG 167, its small monster 墨影, and the
// 终幕 fields of the save.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { dbg, game, W, save, newSave, type Save } from '../../src/logic/state';
import { chapterDungeons, guide2Key, lockNote, readyDungeons, unmetNeed } from '../../src/logic/chapter';
import { diffOpenAll } from '../../src/logic/difficulty';
import { shown, unlocked } from '../../src/logic/rooms';
import { dungeonTop } from '../../src/logic/loot';
import { wellPool } from '../../src/logic/wellGen';
import { wellOpen } from '../../src/logic/well';
import { lvFromCleared } from '../../src/logic/level';
import { cardLines, newInSlot, readRoster, roster, useSlot } from '../../src/logic/roster';
import { metKind } from '../../src/logic/dojoFoes';
import { nextWave, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { leapPath } from '../../src/logic/zones';
import { leapFrom } from '../../src/logic/mobs7';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

const HOLE = DEFAULT_DATA.dungeons.findIndex((d) => d.name === '天洞'), M = DEFAULT_DATA.monsters.inkshade;
const LEAP = M.attacks.leap, CUT = M.attacks.double;
/** A character who has just beaten 观星台. */
const beat = (o: Partial<Save> = {}): Partial<Save> => ({ started: true, finished: true, beat: true, cleared: 10, lv: 40, branch: 'blood', ...o });

beforeEach(() => {
  fixSeed(162); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); dbg.dev = false;
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, dungeon: 0, diff: 'normal' });
});
afterEach(() => { fixSeed(null); setBot(false); dbg.dev = false; W.D = clone(DEFAULT_DATA); });

/** The data as it was before BACKLOG 167: 天洞 still being built. */
const soonData = (): typeof DEFAULT_DATA => { const D = clone(DEFAULT_DATA); D.dungeons[HOLE].soon = true; return D; };

describe('天洞', () => {
  it('is the last dungeon, 终幕, Lv 40, after 观星台; `soon` may only stand at the end of the list', () => {
    const d = DEFAULT_DATA.dungeons[HOLE];
    expect([HOLE, DEFAULT_DATA.dungeons.length, d.chapter, d.lv, d.soon]).toEqual([10, 11, 3, 40, undefined]);
    expect([d.need, d.drops]).toEqual([{ beat: true }, { tiers: [40, 45] }]);
    expect(TXT.select.groups[2]).toBe('终幕《天洞》');
    const D = clone(DEFAULT_DATA); D.dungeons[3].soon = true;
    expect(dataIssues(D).join()).toMatch(/不能排在还没做完（soon）的地下城后面/);
  });

  it('open to a player who beat 观星台 at Lv 40; the drops, the well\'s pool, the difficulties and the levels count it (BACKLOG 167)', () => {
    Object.assign(save, beat());
    expect([shown(HOLE), unlocked(HOLE), metKind('inkshade')]).toEqual([true, true, true]);
    save.lv = 39; expect([unlocked(HOLE), lockNote(HOLE)]).toEqual([false, '需要 Lv 40']); save.lv = 40;
    expect(dungeonTop(DEFAULT_DATA)).toBe(45); expect([readyDungeons(DEFAULT_DATA).length, diffOpenAll().length]).toEqual([11, 11]);
    expect(wellPool({ cleared: 10 }, DEFAULT_DATA).mobs).not.toContain('inkshade');
    const P = wellPool({ cleared: 11 }, DEFAULT_DATA); expect(P.mobs).toContain('inkshade'); expect(P.rooms.filter((r) => r.dg === HOLE)).toHaveLength(2); expect(P.bosses.map((b) => b.id)).toContain('shadow');
    expect(guide2Key(save)).toBe('town.hole'); expect(cardLines(save, 0).progress).toBe('终幕《天洞》');
  });

  it('with `soon`, a player who beat 观星台 cannot see or enter it; the drops, the well\'s pool, the difficulties and the levels do not count it', () => {
    W.D = soonData(); Object.assign(save, beat());
    expect([shown(HOLE), unlocked(HOLE)]).toEqual([false, false]);
    expect(chapterDungeons(3)).toEqual([HOLE]);
    expect(dungeonTop(W.D)).toBe(40);
    expect([readyDungeons(W.D).length, diffOpenAll().length]).toEqual([10, 10]);
    for (const n of [10, 11]) { // even a save that somehow says 11
      const P = wellPool({ cleared: n }, W.D);
      expect(P.mobs).not.toContain('inkshade'); expect(P.rooms.some((r) => r.dg === HOLE)).toBe(false); expect(P.bosses).toHaveLength(10);
    }
    expect(lvFromCleared(10)).toBe(40);
    // the 修炼场's 放怪 list does not name 墨影 yet; the bosses and monsters already met stay on it
    expect([metKind('inkshade'), metKind('selene'), metKind('bat')]).toEqual([false, true, true]);
  });

  it('`soon` with ?dev: it shows and opens, once 观星台 is beaten and at Lv 40', () => {
    W.D = soonData(); dbg.dev = true; Object.assign(save, beat());
    expect([shown(HOLE), unlocked(HOLE), metKind('inkshade')]).toEqual([true, true, true]);
    save.lv = 39; expect(unlocked(HOLE)).toBe(false); expect(lockNote(HOLE)).toBe('需要 Lv 40');
    save.lv = 40; save.beat = false; expect(unmetNeed(HOLE)).toBe('beat'); expect(unlocked(HOLE)).toBe(false); expect(lockNote(HOLE)).toBe(TXT.ui.locked);
  });

  it('fought through: hole.in once in the first room, 你的影子 itself (no 星影) with its lines, first-cleared at the last blow with its EXP (BACKLOG 167)', () => {
    Object.assign(save, beat({ bag: W.D.equipment.map((_, id) => ({ id, lv: 0, fails: 0 })) }));
    resetRun(); game.dungeon = HOLE; nextWave();
    expect(game.talk.map((b) => b.key)).toEqual(['hole.in']); expect(save.flags.seen).toContain('hole.in');
    save.flags.seen.push('boss.eyed'); // (the bot may be marked for a moment and say so: no line of this place's, BACKLOG 312)
    const kinds = new Set<string>(); let shade: boolean | null = null; const said = new Set<string>(), exp0 = [save.lv, save.exp];
    game.god = true; setBot(true); bot.ending = 'cut'; // 166b: it ends by the last blow, not by a door
    for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) {
      tick(STEP); for (const b of game.talk) said.add(b.key);
      for (const e of W.ents) { kinds.add(e.kind); if (e.kind === 'boss') { shade = e.shade; e.hp = Math.min(e.hp, 2000); } }
    }
    bot.ending = null; expect(game.mode).toBe('result');
    expect(['inkshade', 'bat', 'wraith', 'boss'].every((k) => kinds.has(k))).toBe(true);
    expect([shade, [...said], save.cleared, game.first]).toEqual([false, ['hole.in', 'hole.no', 'hole.reply', 'hole.half', 'hole.still', 'end.cut'], 11, true]);
    expect(save.lv).toBeGreaterThan(exp0[0]); expect([runStats().expGain.first, W.nums.some((n) => n.kind === 'lvup')]).toEqual([DEFAULT_DATA.dungeons[HOLE].firstExp, false]);
    for (const id of game.loot) expect([40, 45]).toContain(W.D.equipment[id].lv);
    // again: the line is not said twice; nor ever once 终幕 is over
    save.over = false; game.talk = []; resetRun(); game.dungeon = HOLE; nextWave(); expect(game.talk).toEqual([]);
    save.flags.seen = []; save.over = true; resetRun(); game.dungeon = HOLE; nextWave(); expect(game.talk).toEqual([]);
  }, 60_000);
});

describe('墨影', () => {
  /** 墨影 at `x` with the hero at (520, 222), ready to act. */
  function duel(x: number, y = 222): Mon {
    resetRun(); game.wave = 99;
    const h = W.hero!; h.x = 520; h.y = 222; h.hp = h.maxHp = 1e6;
    const m = makeMon('inkshade', x, y); Object.assign(m, { state: 'idle', st: 1, inv: 0, cd: 0 }); W.ents.push(m); return m;
  }
  const run = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };

  it('连斩: two cuts, the second 0.4 s after the first, the first no sooner than its wind-up', () => {
    const m = duel(520 - 40), hits: number[] = []; const h = W.hero!; let hp = h.hp;
    run(2, () => { if (h.hp < hp) { hits.push(game.atime); hp = h.hp; } h.x = 520; h.y = 222; h.state = 'idle'; });
    expect(m.mv).toBe('double'); expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(hits[0]).toBeGreaterThanOrEqual(CUT.wind); expect(hits[1] - hits[0]).toBeGreaterThan(CUT.again! - 2 * STEP); expect(hits[1] - hits[0]).toBeLessThan(CUT.again! + 3 * STEP);
  });

  it('连斩 cut short: launched or staggered between the cuts, the second never comes', () => {
    const m = duel(480), h = W.hero!; go(m, 'double'); m.mv = 'double'; m.rec = 1; m.st = 0.1; h.inv = 0;
    hitTarget(h, m, { mult: 0.01, stun: 1 }, h.x, 'atk1', 1); const hp = h.hp; run(0.8); expect(h.hp).toBe(hp);
  });

  it('影跃: from 60 px on, through a hero who stands still, ending clear behind; turns round, never backs off', () => {
    for (const side of [-1, 1]) for (const d of [61, 100, 150]) {
      const m = duel(520 + side * d), h = W.hero!, hp = h.hp;
      let warned = 0, end: number | null = null;
      run(0.85 + 1.4, () => { if (m.state === 'wind') warned += STEP; if (m.state === 'recover' && end === null) end = m.x; });
      expect(warned, `${d}`).toBeGreaterThanOrEqual(LEAP.wind - STEP);
      expect(end! * -side, `${d}: past the hero`).toBeGreaterThan(520 * -side);
      expect(Math.abs(end! - 520)).toBeGreaterThanOrEqual(m.w / 2); expect(h.hp, `${d}: hit`).toBeLessThan(hp);
    }
    const m = duel(520 - 100), h = W.hero!; h.inv = 99; run(0.85 + 170 / 320 + 0.1); expect(m.state).toBe('recover'); const at = m.x;
    run(0.5); expect(m.face).toBe(-1); expect(m.x).toBe(at); // it stands where it stopped, facing the hero
  });

  it('影跃 starts only where the run carries it past the hero, and not closer than 60 px', () => {
    const m = duel(400); expect(leapFrom(m, LEAP)).toBe(170 - (m.w + W.hero!.w) / 2);
    const far = duel(520 - leapFrom(m, LEAP) - 1); tick(STEP); expect(far.state).toBe('walk');
    const near = duel(520 - 55); tick(STEP); expect(near.mv).not.toBe('leap');
  });

  it('the aim band is where it hits: just inside (0.97) yes, just outside (1.03) no, along and across; a jump clears it', () => {
    const strike = (dx: number, dy: number, z = 0): boolean => {
      const m = duel(300), h = W.hero!; go(m, 'wind'); Object.assign(m, { mv: 'leap', cdir: 1, cx: 300, face: 1, st: LEAP.wind });
      const hp = h.hp; let hit = false;
      for (let i = 0; i < 60 && !hit; i++) { Object.assign(h, { x: 300 + dx, y: 222 + dy, z, vz: 0, state: 'idle', inv: 0 }); tick(STEP); hit = h.hp < hp; }
      return hit;
    };
    const m = duel(300); Object.assign(m, { cdir: 1, cx: 300 }); const L = leapPath(m, LEAP).lane, len = L.x1 - 300;
    expect([len, L.depth]).toEqual([170 + m.w / 2, 8]);
    expect([strike(len * 0.97, 0), strike(len * 1.03, 0), strike(80, 8 * 0.97), strike(80, 8 * 1.03), strike(80, -8 * 0.97), strike(80, -8 * 1.03)]).toEqual([true, false, true, false, true, false]);
    expect(strike(80, 0, LEAP.top! + 1)).toBe(false);
  });

  it('a real jump clears it, and where it has already passed is safe: a hero landing or stepping back in behind it is not hit', () => {
    let real = 0;
    for (const d of [62, 80, 120]) for (const at of [0.6, 0.65, 0.7, 0.75, 0.8, 0.85]) {
      const m = duel(520 - d), h = W.hero!, hp = h.hp; let t = 0, jumped = false, air = 0, over = false;
      // in the air when its body goes by → no hit then, nor after
      run(1.8, () => { t += STEP; if (!jumped && t >= at) { jumped = true; h.state = 'jump'; h.vz = W.D.hero.jump; } air = h.z; if (m.state === 'lunge' && Math.abs(m.x - h.x) < (m.w + h.w) / 2 && air < LEAP.top!) over = true; });
      if (!over) { real++; expect(h.hp, `${d} px, jump at ${at}`).toBe(hp); }
    }
    expect(real).toBeGreaterThanOrEqual(6);
    const m = duel(420), h = W.hero!, hp = h.hp; let passed = false;
    run(1.8, () => { if (m.state === 'lunge' && m.x > 520 + (m.w + h.w) / 2) passed = true; h.y = passed ? 222 : 245; if (m.state === 'idle') m.cd = 9; });
    expect([passed, h.hp]).toEqual([true, hp]);
  });

  it('stops short of the wall, and has no armor or invincibility in either move', () => {
    const m = duel(ROOM.w - 60); Object.assign(m, { cdir: 1, cx: ROOM.w - 60 }); expect(leapPath(m, LEAP).end).toBeLessThan(ROOM.w);
    for (const [mv, states] of [['double', ['wind', 'double', 'recover']], ['leap', ['wind', 'lunge', 'recover']]] as const) for (const s of states) { m.mv = mv; m.state = s; m.inv = 0; expect(statusOf(m), `${mv} ${s}`).toBeNull(); }
  });

  it('beaten it comes apart into ink, not embers', () => {
    const m = duel(480), h = W.hero!; hitTarget(h, m, { mult: 1e6 }, h.x, 'atk1', 1); expect(m.dead).toBe(true);
    let ember = false, ring = false; run(3, () => { for (const p of W.parts) { if (p.t === 'ember') ember = true; if (p.t === 'ringfx') ring = true; } });
    expect([W.ents.includes(m), ember, ring]).toEqual([false, false, true]);
  });

  it('a room of them can be put up: 天洞\'s waves are all kinds the game has', () => {
    Object.assign(save, beat()); resetRun(); game.dungeon = HOLE; skipToRoom(1);
    expect(W.ents.filter((e) => e.kind === 'inkshade').map((e) => e.lv)).toEqual([41, 41]);
  });
});

describe('the 终幕 fields of the save (SPEC M6 3.)', () => {
  const load = (s: unknown): void => { roster.data = readRoster({ slots: [s], at: [1], last: 0 }); useSlot(0); };
  const M55 = (o: object = {}): Record<string, unknown> => { const s = JSON.parse(JSON.stringify({ ...newSave(), ...beat(), ...o })); delete s.well.open; delete s.over; delete s.endings; delete s.uses; delete s.flags.shards; delete s.flags.breaks; return s; };

  it('a new character has none; an M5.5 save gets the defaults, 《招牌》 seen when it sat in the seat', () => {
    newInSlot(0); expect([save.over, save.endings, save.uses, save.flags.shards, save.flags.breaks]).toEqual([false, [], {}, [], 0]);
    load(M55()); expect([save.over, save.endings, save.uses, save.flags.shards, save.flags.breaks, save.beat, save.cleared]).toEqual([false, [], {}, [], 0, true, 10]);
    load(M55({ flags: { ...newSave().flags, sat_down: true } })); expect(save.endings).toEqual(['sign']);
    expect(save.well.open).toBe(true); // and 捞星, 探底 stay open to them (BACKLOG 167)
    expect([wellOpen('rogue'), wellOpen('dig'), wellOpen('abyss')]).toEqual([true, true, true]);
  });

  it('kept over a reload; bad values are cleaned', () => {
    load({ ...M55(), over: true, endings: ['cut', 'moon'], uses: { rise: 40, cleave: 2 }, flags: { ...newSave().flags, shards: ['buck', 'cyrus'], breaks: 7 } });
    expect([save.over, save.endings, save.uses, save.flags.shards, save.flags.breaks]).toEqual([true, ['cut', 'moon'], { rise: 40, cleave: 2 }, ['buck', 'cyrus'], 7]);
    load({ ...M55(), over: 1, endings: ['cut', 'cut', 'nope', 3], uses: { rise: -1, nope: 4, cleave: 'x', spin: 2.7 }, flags: { ...newSave().flags, shards: ['buck', 'buck', 'nobody', 3], breaks: -2 } });
    expect([save.over, save.endings, save.uses, save.flags.shards, save.flags.breaks]).toEqual([false, ['cut'], { spin: 2 }, ['buck'], 0]);
    load({ ...M55(), cleared: 12 }); expect(save.cleared).toBe(11);
  });

  it('the fixtures at the end of chapters one and two read in', () => {
    for (const f of ['ch1end', 'ch2end']) {
      const raw = JSON.parse(fs.readFileSync(`tests/fixtures/${f}.json`, 'utf8')), s = raw.slots ? raw.slots.find(Boolean) : raw.save ?? raw;
      load(s); expect([save.cleared, save.beat, save.over], f).toEqual([s.cleared, !!s.beat, false]);
      expect(save.lv).toBe(s.lv);
    }
  });
});
