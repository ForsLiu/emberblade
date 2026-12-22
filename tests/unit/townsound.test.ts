// BACKLOG 35: 落星镇 ambience layers (one per person lit) and 皮普的本子 (people lit, things forgotten, from the save).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { setFlags } from '../../src/logic/flags';
import { PEOPLE } from '../../src/logic/story';
import { TXT } from '../../src/logic/text';
import { TownPlayer, townLayers, townSoundOn, type Voice } from '../../src/logic/townSound';
import { bookView } from '../../src/logic/book';
import { townView } from '../../src/logic/town';

/** The eight people lit in chapter one, in the order the chapter lights them. */
const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby'];
const light = (ids: string[]): void => { for (const id of ids) setFlags({ rescued: { [id]: true } }); };

/** A voice that only counts what it was asked to create. */
function fakeVoice() {
  const v = { begins: 0, ends: 0, notes: [] as [number, number, number][] };
  const voice: Voice = { begin: () => { v.begins++; }, end: () => { v.ends++; }, note: (l, t, b) => { v.notes.push([l, t, b]); } };
  return { v, voice };
}

beforeEach(() => { fixSeed(5); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); for (const k in inp.held) inp.held[k] = false; });
afterEach(() => { fixSeed(null); });

describe('townLayers: one layer per person lit', () => {
  it('layer count equals the number of people lit, from 0 to 8', () => {
    expect(townLayers(save.flags)).toEqual([]);
    EIGHT.forEach((id, i) => {
      light([id]);
      expect(townLayers(save.flags)).toHaveLength(i + 1);
      expect(townLayers(save.flags).length).toBe(townView(save).lit);
    });
  });
  it('the eight layers are 1 to 8 as written in people.json town.sound (docs/STORY.md 镇上多出的声音 order)', () => {
    EIGHT.forEach((id, i) => expect(PEOPLE[id].town?.sound).toBe(i + 1));
    light(EIGHT);
    expect(townLayers(save.flags)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('every layer in people.json has a sound in town.json, with the voice for that person', () => {
    const S = DEFAULT_DATA.town.sounds;
    const voices: Record<string, string> = { hock: 'block', bruno: 'anvil', tilly: 'bell', harold: 'gear', finn: 'lute', lyra: 'hand', grin: 'tin', toby: 'drum', amy: 'page', mag: 'hum', king: 'chant', selene: 'snore' }; // 艾米 翻书 (BACKLOG 109); 玛格 哼歌, 国王 祷词 (BACKLOG 111); 赛琳娜的龙 打呼噜 (BACKLOG 118)
    for (const [id, p] of Object.entries(PEOPLE)) if (p.town?.sound) expect(S[String(p.town.sound)]?.voice, id).toBe(voices[id]);
  });
  it('a beat outside its cycle or an unknown voice is a data error', () => {
    const d = clone(DEFAULT_DATA); d.town.sounds['1'].beats = [0, 99];
    expect(dataIssues(d).join()).toContain('town');
    const e = clone(DEFAULT_DATA); (e.town.sounds['2'] as { voice: string }).voice = 'choir';
    expect(dataIssues(e).join()).toContain('town');
  });
});

describe('TownPlayer: plays only in 落星镇 and never when muted', () => {
  it('only the 落星镇 picture plays: not the title demo, the sky, a dungeon, or muted', () => {
    expect(townSoundOn('title', 'town', false)).toBe(true);
    expect(townSoundOn('title', 'town', true)).toBe(false);
    expect(townSoundOn('title', 'demo', false)).toBe(false);
    expect(townSoundOn('title', 'sky', false)).toBe(false);
    expect(townSoundOn('play', 'town', false)).toBe(false);
    expect(townSoundOn('pause', 'town', false)).toBe(false);
  });
  it('muted: the player creates no sound at all, for a whole minute with eight layers', () => {
    light(EIGHT);
    const { v, voice } = fakeVoice(), p = new TownPlayer(voice);
    for (let t = 0; t < 60; t += STEP) p.tick(t, townSoundOn('title', 'town', true), townLayers(save.flags));
    expect(v.begins).toBe(0); expect(v.notes).toHaveLength(0); expect(p.playing).toBe(false);
  });
  it('no audio clock yet (before the first input) or nobody lit: nothing is created', () => {
    const { v, voice } = fakeVoice(), p = new TownPlayer(voice);
    for (let t = 0; t < 10; t += STEP) p.tick(null, true, [1, 2]);
    for (let t = 0; t < 10; t += STEP) p.tick(t, true, []);
    expect(v.begins + v.notes.length).toBe(0);
  });
  it('unmuted in town: each layer plays its beats every cycle; layers that are not lit never play', () => {
    light(EIGHT.slice(0, 3));
    const { v, voice } = fakeVoice(), p = new TownPlayer(voice), S = W.D.town.sounds;
    for (let t = 0; t < 30; t += STEP) p.tick(t, true, townLayers(save.flags));
    expect(v.begins).toBe(1);
    expect(new Set(v.notes.map((n) => n[0]))).toEqual(new Set([1, 2, 3]));
    for (const id of [1, 2, 3]) {
      const s = S[String(id)], times = v.notes.filter((n) => n[0] === id).map((n) => n[1]);
      expect(times[0]).toBeCloseTo(s.at, 1);
      expect(times[s.beats.length] - times[0]).toBeCloseTo(s.every, 5);
      expect(times.length).toBeGreaterThanOrEqual(Math.floor((30 - s.at) / s.every) * s.beats.length);
    }
    // notes are scheduled only a little ahead of the clock
    expect(Math.max(...v.notes.map((n) => n[1]))).toBeLessThan(30 + 0.25 + Math.max(...[1, 2, 3].map((id) => S[String(id)].every)));
  });
  it('leaving town or muting ends the output once, and coming back starts again', () => {
    const { v, voice } = fakeVoice(), p = new TownPlayer(voice);
    for (let t = 0; t < 5; t += STEP) p.tick(t, true, [1]);
    const n = v.notes.length;
    for (let t = 5; t < 15; t += STEP) p.tick(t, townSoundOn('play', 'town', false), [1]);
    expect(v.ends).toBe(1); expect(v.notes.length).toBe(n); expect(p.playing).toBe(false);
    for (let t = 15; t < 20; t += STEP) p.tick(t, true, [1]);
    expect(v.begins).toBe(2); expect(v.notes.length).toBeGreaterThan(n);
    expect(v.notes.filter((x) => x[1] > 5 && x[1] < 15)).toHaveLength(0);
  });
  it('a stalled clock does not play the missed cycles all at once', () => {
    const { v, voice } = fakeVoice(), p = new TownPlayer(voice);
    p.tick(0, true, [4]); const n = v.notes.length;
    p.tick(600, true, [4]);
    expect(v.notes.length - n).toBeLessThanOrEqual(W.D.town.sounds['4'].beats.length);
  });
});

/** Kills the hero and steps until the run ends (陨落 picks a forgotten thing). */
function fall(): void {
  resetRun();
  hitTarget({ team: 1, atk: 999999 }, W.hero!, { mult: 1, knock: 100, lift: 200, stun: 1 }, W.hero!.x - 10);
  for (let i = 0; i < 600 && game.mode === 'play'; i++) tick(STEP);
}

describe('皮普的本子', () => {
  it('empty at the start of a new game', () => {
    expect(bookView(save)).toEqual({ lit: [], forgot: [], ends: [], shards: null });
    expect(save.forgotLog).toEqual([]);
  });
  it('点亮的人: names in the order they were lit, the same as the save', () => {
    light(['tilly', 'hock', 'harold']);
    expect(bookView(save).lit).toEqual(['蒂莉', '老霍克', '哈罗德']);
    expect(bookView(save).lit).toHaveLength(Object.keys(save.flags.rescued).length);
  });
  it('你忘了的: every fall adds its thing in order, the same as the 陨落 panel showed', () => {
    const shown: string[] = [];
    for (let i = 0; i < 4; i++) { fall(); expect(game.mode).toBe('over'); shown.push(TXT.forgotten[save.forgot[save.forgot.length - 1]]); }
    expect(save.forgotLog).toHaveLength(4);
    expect(bookView(save).forgot).toEqual(shown);
  });
  it('keeps every fall even after the no-repeat cycle starts over', () => {
    const n = TXT.forgotten.length;
    for (let i = 0; i < n + 2; i++) fall();
    expect(save.forgotLog).toHaveLength(n + 2);
    expect(bookView(save).forgot).toHaveLength(n + 2);
  });
  it('a new game clears it; a saved log survives loading, bad entries dropped; an old save without one gets an empty one', () => {
    fall(); fall();
    const kept = [...save.forgotLog];
    Object.assign(save, JSON.parse(JSON.stringify(save))); fixSave();
    expect(save.forgotLog).toEqual(kept);
    save.forgotLog = [kept[0], -1, 999, 1.5, 'x' as unknown as number, kept[1]]; fixSave();
    expect(save.forgotLog).toEqual(kept);
    delete (save as { forgotLog?: unknown }).forgotLog; fixSave();
    expect(save.forgotLog).toEqual([]);
    fall(); Object.assign(save, newSave());
    expect(bookView(save)).toEqual({ lit: [], forgot: [], ends: [], shards: null });
  });
});
