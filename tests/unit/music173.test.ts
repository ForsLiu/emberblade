// BACKLOG 173 (SPEC M6 13., 验收“音乐”, docs/ART.md 声音): eleven loops that close on themselves, in the key written, no more
// than four parts; which one plays where; lowered under a signature wind-up and a pause; the player hands every note over once.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { go, hitTarget } from '../../src/logic/combat';
import { resetRun, skipToRoom, startDojo, startGate, startLake, startTrain, startWell, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { inp, keys } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { rooms } from '../../src/logic/rooms';
import { musicDuck, MusicPlayer, musicNow, notesIn, trackSecs, type MusicNote } from '../../src/logic/music';
import { BAR, inScale, pitchOf, TRACKS, type TrackId } from '../../src/logic/musicSchema';

const M = DEFAULT_DATA.music, T = M.tracks;

describe('data/music.json', () => {
  it('eleven loops, 30 to 60 s, at most four parts and drums, every note in the key written', () => {
    expect(Object.keys(T).sort()).toEqual([...TRACKS].sort()); expect(TRACKS).toHaveLength(11);
    for (const k of TRACKS) {
      const t = T[k]; expect(trackSecs(t), k).toBeGreaterThanOrEqual(30); expect(trackSecs(t), k).toBeLessThanOrEqual(60); expect(t.parts.length, k).toBeLessThanOrEqual(4);
      for (const p of t.parts) for (const [, n] of p.notes) expect(inScale(n, t.scale), `${k} ${n}`).toBe(true);
    }
    expect(pitchOf('A4')).toBe(69); expect(inScale('F#4', 'D dorian')).toBe(false);
  });
  it('closes on itself: something begins on the first beat, something sounds up to the last, nothing hangs over', () => {
    for (const k of TRACKS) {
      const end = T[k].bars * BAR, all = T[k].parts.filter((p) => !p.tier).flatMap((p) => p.notes);
      expect(all.some(([b]) => b === 0), k).toBe(true); expect(Math.max(...all.map(([b, , d]) => b + d)), k).toBeCloseTo(end, 9);
      // no hole anywhere longer than a beat
      const s = [...all].sort((a, b) => a[0] - b[0]); let to = 0; for (const [b, , d] of s) { expect(b - to, `${k} ${to}`).toBeLessThanOrEqual(1); to = Math.max(to, b + d); }
    }
  });
  it('no part strikes the same note again while it still sounds', () => {
    for (const k of TRACKS) for (const p of T[k].parts) { const busy: Record<string, number> = {}; for (const [b, n, d] of [...p.notes].sort((a, c) => a[0] - c[0])) { expect(b, `${k} ${n}`).toBeGreaterThanOrEqual(busy[n] ?? 0); busy[n] = b + d; } }
  });
  it('as docs/ART.md says: 天洞 is the town tune backwards at half speed, the endings the whole of it, 你的影子 the boss tune with every line again half a beat late', () => {
    const tune = T.town.parts[0].notes, half = (T.hole.bars * BAR), key = (n: (number | string)[]): string => n.join(' ');
    expect(T.hole.bpm).toBe(T.town.bpm / 2);
    expect(T.hole.parts[0].notes.map(key).sort()).toEqual(tune.filter(([b]) => b < half).map(([b, n, d]) => key([half - b - d, n, d])).sort());
    for (const k of ['star', 'cut', 'moon'] as const) { expect(T[k].parts[0].notes).toEqual(tune); expect(T[k].bars).toBe(T.town.bars); }
    expect([T.star, T.cut, T.moon].map((t) => t.parts[0].voice)).toEqual(['bell', 'harpsichord', 'hum']); expect(T.moon.parts[1].voice).toBe('organ');
    expect(T.boss.bpm).toBe(T.town.bpm * 2);
    expect(T.shadow.parts.slice(0, 3)).toEqual(T.boss.parts); expect(T.shadow.parts[3].notes).toEqual(T.boss.parts[0].notes.map(([b, n, d]) => [b + 0.5, n, d]));
  });
  it('a note out of key, past the end or no note at all is a data error', () => {
    for (const n of [[0, 'F#4', 1], [63, 'D4', 2], [0, 'H4', 1]] as [number, string, number][]) { const d = clone(DEFAULT_DATA); d.music.tracks.town.parts[0].notes[0] = n; expect(dataIssues(d).join(), n.join()).toContain('music.tracks.town'); }
  });
});

describe('notesIn', () => {
  it('the same stretch gives the same notes; cut in pieces, every note once, over the seam too', () => {
    for (const k of TRACKS) {
      const len = trackSecs(T[k]), all = notesIn(T[k], 0, len * 2, 2); expect(notesIn(T[k], 0, len * 2, 2)).toEqual(all);
      const bits: MusicNote[] = []; for (let i = 0; i < 400; i++) bits.push(...notesIn(T[k], (i * len) / 200, ((i + 1) * len) / 200, 2)); expect(bits.length, k).toBe(all.length);
      const n = T[k].parts.reduce((s, p) => s + p.notes.length, T[k].drums?.length ?? 0); expect(all).toHaveLength(2 * n);
    }
  });
  it('tiers: 落星镇 and the deep well gain a part each', () => {
    for (const k of ['town', 'deep'] as const) { const n = [0, 1, 2].map((t) => notesIn(T[k], 0, 50, t).length); expect(n[1]).toBeGreaterThan(n[0]); expect(n[2]).toBeGreaterThan(n[1]); }
  });
});

const run = (sec: number, until?: () => boolean): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { if (until?.()) return; tick(STEP); } };
beforeEach(() => {
  fixSeed(173); W.D = clone(DEFAULT_DATA); Object.assign(W.D.growth.dodge, { min: 1, max: 1 });
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' }); save.flags.awakened = true; save.well.open = true; fixSave();
  Object.assign(game, { mode: 'title', backdrop: 'demo', skyEnd: null, god: false, slowmo: false, frozen: false, dojo: null, train: null, gate: null, lake: null, well: null, choice: null, boss: null, dungeon: 0, diff: 'normal' });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false; setBot(false);
});
afterEach(() => { fixSeed(null); Object.assign(game, { mode: 'title', backdrop: 'demo', skyEnd: null, dojo: null, train: null, gate: null, lake: null, well: null, choice: null, boss: null }); W.D = clone(DEFAULT_DATA); });
const now = (): TrackId | null => musicNow().track;

describe('which one plays', () => {
  it('menus: the title, 落星镇 by its window light, the ending over its words', () => {
    expect(now()).toBe('title'); game.backdrop = 'sky'; expect(now()).toBe('title'); game.skyEnd = 'moon'; expect(now()).toBe('moon'); game.skyEnd = null;
    game.backdrop = 'town'; expect(musicNow()).toMatchObject({ track: 'town', tier: 0 });
    const ids = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby', 'amy']; for (const id of ids.slice(0, 4)) save.flags.rescued[id] = true; expect(musicNow().tier).toBe(1); for (const id of ids) save.flags.rescued[id] = true; expect(musicNow().tier).toBe(2);
  });
  it('each dungeon by its chapter, its boss room the boss\'s, dying away in 2 s once it is down', () => {
    W.D.dungeons.forEach((d, i) => {
      resetRun(); game.dungeon = i; skipToRoom(0); expect(now(), d.name).toBe(['', 'ch1', 'ch2', 'hole'][d.chapter]);
      skipToRoom(rooms().length - 1); expect(now(), d.name).toBe(d.boss === 'shadow' ? 'shadow' : 'boss');
      if (d.boss === 'shadow') return;
      game.boss!.dead = true; expect(musicNow()).toEqual({ track: null, tier: 0, out: 2 });
    });
  });
  it('百星井: 巡井 as chapter one, 捞星 and 探底 the deep one, thicker further down; its bosses', () => {
    startWell('rogue', 5, 1, false); expect(now()).toBe('ch1');
    for (const m of ['dig', 'abyss'] as const) { startWell(m, 5, 1, false); expect(musicNow()).toMatchObject({ track: 'deep', tier: 0 }); game.well!.d = 4; expect(musicNow().tier).toBe(1); game.well!.d = 30; expect(musicNow().tier).toBe(2); }
  });
  it('镇门 and the 镜湖 as chapter two, 训练场 and 修炼场 as chapter one', () => {
    startGate(); expect(now()).toBe('ch2'); game.gate = null; startLake(); expect(now()).toBe('ch2'); game.lake = null;
    startTrain(); expect(now()).toBe('ch1'); game.train = null; startDojo('title'); expect(now()).toBe('ch1');
  });
  it('the result of a run: nothing', () => { resetRun(); skipToRoom(0); expect(now()).toBe('ch1'); game.mode = 'result'; expect(musicNow()).toEqual({ track: null, tier: 0, out: M.fade }); });
  it('the fall cuts it', () => { resetRun(); skipToRoom(0); W.hero!.dead = true; expect(musicNow()).toEqual({ track: null, tier: 0, out: M.stop }); });
  it('你的影子: silent from its fall through the three lights (the long note is a sound of its own), then the ending\'s', () => {
    resetRun(); game.dungeon = 10; skipToRoom(2); const b = game.boss!, h = W.hero!; run(5, () => b.state !== 'spawn');
    Object.assign(b, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222, z: 0, face: 1 }); hitTarget(h, b, { mult: 1 }, h.x);
    expect(musicNow()).toMatchObject({ track: null, out: 2 }); run(5, () => game.choice?.phase === 'lit'); expect(game.choice?.phase).toBe('lit'); expect(now()).toBeNull();
    game.choice!.end = 'cut'; expect(now()).toBe('cut'); game.mode = 'result'; expect(now()).toBe('cut'); game.mode = 'title'; game.backdrop = 'sky'; game.skyEnd = 'cut'; expect(now()).toBe('cut'); // the words, the result and the credits over the same sky
  });
});

describe('lowered', () => {
  it('6 dB through a boss\'s signature wind-up and only then; half while paused', () => {
    resetRun(); game.dungeon = 0; skipToRoom(rooms().length - 1); const b = game.boss!; run(5, () => b.state !== 'spawn'); go(b, 'idle'); expect(musicDuck()).toBe(1);
    const A = W.D.bosses[b.bid].attacks, sig = Object.keys(A).find((k) => A[k].sig)!, other = Object.keys(A).find((k) => !A[k].sig)!;
    go(b, 'wind'); b.mv = other; expect(musicDuck()).toBe(1); b.mv = sig; expect(20 * Math.log10(musicDuck())).toBeCloseTo(-6, 9);
    go(b, 'act'); expect(musicDuck()).toBe(1); game.mode = 'pause'; expect(musicDuck()).toBe(0.5); expect(now()).toBe('boss');
  });
});

describe('MusicPlayer', () => {
  const rig = () => { const log: string[] = [], at: number[] = [], p = new MusicPlayer({ start: (k) => { log.push('+' + k); }, end: (o) => { log.push('-' + o); }, note: (_n, t) => { at.push(t); }, duck: (k) => { log.push('x' + k); } }); return { log, at, p }; };
  const want = (track: TrackId | null, out = 1): { track: TrackId | null; tier: number; out: number } => ({ track, tier: 2, out });
  it('every note once, a little ahead; changes over; nothing without a clock or when silent', () => {
    const { log, at, p } = rig(); p.tick(null, true, want('town'), 1); p.tick(3, false, want('town'), 1); expect(log).toEqual([]);
    for (let t = 5; t < 65; t += STEP) p.tick(t, true, want('town'), 1);
    expect(log).toEqual(['+town']); expect(p.notes).toBe(notesIn(T.town, 0, 65 - STEP + 0.3 - 5.05, 2).length); expect(new Set(at).size).toBeGreaterThanOrEqual(50);
    p.tick(65, true, want('boss'), 0.5); p.tick(66, true, want(null, 2), 0.5); expect(log).toEqual(['+town', '-1', '+boss', 'x0.5', '-2']);
  });
  it('after the page was hidden for ten minutes the missed notes are not played', () => {
    const { at, p } = rig(); p.tick(0, true, want('boss'), 1); const n = at.length; p.tick(600, true, want('boss'), 1); expect(at.length - n).toBeLessThan(12); expect(Math.min(...at.slice(n))).toBeGreaterThanOrEqual(600);
  });
});
