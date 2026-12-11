// BACKLOG 37: 镇门「请帖」. Outside 落星镇's gate, no monsters: 雷纳德 speaks on stepping out (gate.reynard); walking up to
// the banner pole the letter speaks (gate.letter); with 5 or more lit 玛格 speaks up (gate.mag) and 布鲁诺 too if lit
// (gate.bruno), with fewer half the townsfolk turn their backs, silent; then 皮普 owns up (gate.pip). Three hits on the pole
// = cut (gate.cut), touching the letter in a jump = kept (gate.kept); only the first counts; neither just waits. Then
// gate.bye, the paladins walk off right, the save is finished and the chapter end plays ({人数} = people lit).
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startGate, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { STORY, storyLine } from '../../src/logic/story';
import { chapterEndLines, gateData, gateFolk, gateLook, letterWobble, litCount } from '../../src/logic/gate';
import type { Mon } from '../../src/logic/types';

const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby'];
function fresh(lit: string[] = EIGHT): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared: 5, started: true });
  for (const w of lit) save.flags.rescued[w] = true;
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 4 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); startGate();
}
const run = (sec: number, each?: () => boolean | void): void => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } };
const prop = (k: string): Mon => W.ents.find((e) => e.prop?.kind === k)!;
/** Every line key said so far, in order (the queue keeps growing, played lines drop off the front). */
const heard: string[] = [];
function listen(sec: number, each?: () => boolean | void): void {
  run(sec, () => { const k = game.talk[0]?.key; if (k && heard[heard.length - 1] !== k) heard.push(k); return each?.(); });
}
/** The hero's answer comes right after the line on screen (after the letter if it is still waiting), gate.bye is last (BACKLOG 54). */
function answered(key: string): boolean {
  const ks = game.talk.map((b) => b.key), letter = ks.indexOf('gate.letter');
  return ks.indexOf(key) === Math.max(1, letter + 1) && ks[ks.length - 1] === 'gate.bye';
}
/** Stands the hero in front of the pole (inside the `near` range, at the pole's depth). */
function atPole(): void { const h = W.hero!, p = prop('pole'); h.x = p.x - 20; h.y = p.y; h.face = 1; }
/** One hero attack touching the pole: a new move number each time. */
function strike(): void { const h = W.hero!; h.cast++; hitTarget(h, prop('pole'), { mult: 1 } as never, h.x); }
/** Puts the hero up in the air under the letter, rising. */
function jumpAtLetter(): void { const h = W.hero!, l = prop('letter'); h.x = l.x; h.y = l.y; h.z = 12; h.vz = 120; h.state = 'jump'; }

beforeEach(() => { heard.length = 0; fresh(); });

describe('the gate scene', () => {
  it('is a room with no monsters, no waves and no door; 雷纳德 speaks on stepping out', () => {
    expect(game.gate).toBeTruthy(); expect(game.cleared).toBe(true); expect(game.doorOpen).toBe(false);
    expect(game.talk[0].key).toBe('gate.reynard');
    expect(game.talk[0].ent).toBe(W.ents.find((e) => e.prop?.who === 'reynard'));
    run(5);
    expect(W.ents.filter((e) => e.kind !== 'prop')).toEqual([]);
    expect(game.stats.t).toBe(0);
  });

  it('places the cast from story.json gate: pole, letter on it, 雷纳德 and four paladins, the townsfolk inside the gate', () => {
    const G = gateData();
    expect(prop('pole').x).toBe(G.pole.x); expect(prop('letter').z).toBe(G.letter.z);
    expect(W.ents.filter((e) => e.prop?.who === 'paladin').map((e) => [e.x, e.y])).toEqual(G.paladins);
    expect(W.ents.filter((e) => e.prop?.kind === 'folk' && e.prop.who !== 'paladin' && e.prop.who !== 'reynard').map((e) => e.prop!.who).sort())
      .toEqual(['mag', 'pip', ...EIGHT].sort());
    for (const e of W.ents.filter((x) => x.prop?.kind === 'folk')) expect(e.x < G.pole.x === (e.prop!.who !== 'reynard' && e.prop!.who !== 'paladin')).toBe(true);
  });

  it('the hero cannot walk past the paladins', () => {
    const h = W.hero!; run(4, () => { h.x += 6; }); tick(STEP);
    expect(h.x).toBeLessThanOrEqual(gateData().reynard.x - gateData().stop);
  });

  it('doing neither just waits: no countdown, nothing chosen', () => {
    listen(90);
    expect(game.gate!.choice).toBe(null); expect(game.gate!.done).toBe(false); expect(save.flags.invitation).toBe(null);
    expect(game.mode).toBe('play'); expect(save.finished).toBe(false);
  });
});

describe('who speaks (docs/STORY.md 章末「请帖」)', () => {
  it('8 lit: letter → 玛格 → 布鲁诺 → 皮普 once near the pole, everyone facing out', () => {
    listen(3); expect(heard).toEqual(['gate.reynard']);
    atPole(); listen(30);
    expect(heard).toEqual(['gate.reynard', 'gate.letter', 'gate.mag', 'gate.bruno', 'gate.pip']);
    expect(gateFolk().every((f) => f.face === 1)).toBe(true);
    expect(storyLine('gate.mag')!.text).toBe('诺瓦的事，诺瓦自己定。');
  });

  it('the letter speaks over the letter, 玛格 over 玛格, 皮普 over 皮普', () => {
    atPole(); run(0.1);
    const who = game.talk.map((b) => [b.key, (b.ent as Mon).prop?.who ?? b.ent.kind]);
    expect(who).toEqual([['gate.reynard', 'reynard'], ['gate.letter', 'letter'], ['gate.mag', 'mag'], ['gate.bruno', 'bruno'], ['gate.pip', 'pip']]);
  });

  it('the camera turns to whoever in the town is speaking, then back to the hero (playtest 37)', () => {
    atPole(); expect(gateLook()).toBe(null); // 雷纳德 is on screen anyway
    run(30, () => game.talk[0]?.key === 'gate.mag');
    const mag = W.ents.find((e) => e.prop?.who === 'mag')!;
    expect(gateLook()).toBe(mag.x);
    run(1); expect(mag.x - game.camX).toBeGreaterThan(20);
    run(30, () => game.talk.length === 0); expect(gateLook()).toBe(null);
  });

  it('5 lit without 布鲁诺: 玛格 speaks, 布鲁诺 does not', () => {
    fresh(['hock', 'tilly', 'harold', 'finn', 'lyra']); heard.length = 0;
    atPole(); listen(30);
    expect(heard).toEqual(['gate.reynard', 'gate.letter', 'gate.mag', 'gate.pip']);
  });

  it('4 lit: no gate.mag, no gate.bruno; half of the townsfolk turn their backs (never 皮普)', () => {
    fresh(['hock', 'bruno', 'tilly', 'harold']); heard.length = 0;
    expect(litCount()).toBe(4);
    atPole(); listen(30);
    expect(heard).toEqual(['gate.reynard', 'gate.letter', 'gate.pip']);
    const f = gateFolk();
    expect(f).toHaveLength(6); expect(f.filter((x) => x.face === -1)).toHaveLength(3);
    expect(f.find((x) => x.who === 'pip')!.face).toBe(1);
    expect(W.ents.filter((e) => e.prop?.kind === 'folk' && e.face === -1 && e.prop.who !== 'reynard' && e.prop.who !== 'paladin')).toHaveLength(3);
  });

  it('5 lit: gate.mag (and gate.bruno with 布鲁诺)', () => {
    fresh(['hock', 'bruno', 'tilly', 'harold', 'finn']); heard.length = 0;
    atPole(); listen(30);
    expect(heard).toEqual(['gate.reynard', 'gate.letter', 'gate.mag', 'gate.bruno', 'gate.pip']);
    expect(gateFolk().every((f) => f.face === 1)).toBe(true);
  });
});

describe('the choice', () => {
  it('three hits on the pole (one per move) cut the letter down: invitation cut, gate.cut, then gate.bye', () => {
    atPole(); run(0.1);
    strike(); strike(); expect(prop('pole').state).toBe('idle');
    const h = W.hero!; hitTarget(h, prop('pole'), { mult: 1 } as never, h.x); // the same move again does not count
    expect(prop('pole').prop!.hits).toBe(2);
    strike(); run(0.2);
    expect(prop('pole').state).toBe('broken'); expect(save.flags.invitation).toBe('cut'); expect(game.gate!.choice).toBe('cut');
    expect(answered('gate.cut')).toBe(true);
    run(1); expect(prop('letter').z).toBe(0); expect(prop('letter').state).toBe('fall');
  });

  it('touching the letter in a jump keeps it: invitation kept, gate.kept, then gate.bye', () => {
    atPole(); run(0.1);
    jumpAtLetter(); run(0.03);
    expect(save.flags.invitation).toBe('kept'); expect(prop('letter').state).toBe('kept');
    expect(answered('gate.kept')).toBe(true);
  });

  it('standing under the letter (not off the ground) does not take it; jumping out of reach does not either', () => {
    const h = W.hero!, l = prop('letter');
    run(2, () => { h.x = l.x; h.y = l.y; });
    expect(game.gate!.choice).toBe(null);
    run(0.5, () => { h.x = l.x + 30; h.y = l.y; if (h.z <= 0) { h.z = 20; h.vz = 100; } });
    expect(game.gate!.choice).toBe(null);
    run(0.5, () => { h.x = l.x; h.y = l.y + 20; if (h.z <= 0) { h.z = 20; h.vz = 100; } });
    expect(game.gate!.choice).toBe(null);
  });

  it('only the first one counts: cut, then a jump at the letter stays cut', () => {
    atPole(); strike(); strike(); strike(); run(0.2);
    run(0.2, () => { const h = W.hero!; if (h.z <= 0) jumpAtLetter(); });
    expect(save.flags.invitation).toBe('cut');
    expect(game.talk.filter((b) => b.key === 'gate.kept')).toEqual([]);
  });

  it('only the first one counts: kept, then three hits stay kept', () => {
    atPole(); jumpAtLetter(); run(0.03);
    W.hero!.z = 0; strike(); strike(); strike(); run(0.2);
    expect(save.flags.invitation).toBe('kept'); expect(game.gate!.choice).toBe('kept');
    expect(game.talk.filter((b) => b.key === 'gate.cut')).toEqual([]);
  });

  it('cutting from afar before the letter spoke: the letter first, then the hero, then the town (BACKLOG 54)', () => {
    strike(); strike(); strike(); run(0.2);
    expect(game.talk.map((b) => b.key)).toEqual(['gate.reynard', 'gate.letter', 'gate.cut', 'gate.mag', 'gate.bruno', 'gate.pip', 'gate.bye']);
  });

  it('choosing while 玛格 speaks: the hero speaks next, then the townsfolk lines not yet said, gate.bye last (BACKLOG 54)', () => {
    atPole();
    listen(30, () => game.talk[0]?.key === 'gate.mag');
    strike(); strike(); strike();
    listen(60, () => game.gate!.done);
    expect(heard).toEqual(['gate.reynard', 'gate.letter', 'gate.mag', 'gate.cut', 'gate.bruno', 'gate.pip', 'gate.bye']);
  });
});

describe('the end of the chapter', () => {
  it('after gate.bye the paladins walk off right; then the save is finished and gateDone fires once; maxLock 0', () => {
    let done = 0; const was = hooks.gateDone; hooks.gateDone = () => { done++; };
    try {
      atPole(); strike(); strike(); strike();
      const knights = W.ents.filter((e) => e.prop?.who === 'reynard' || e.prop?.who === 'paladin'), x0 = knights.map((k) => k.x);
      listen(60, () => game.gate!.done);
      expect(heard).toEqual(['gate.reynard', 'gate.letter', 'gate.cut', 'gate.mag', 'gate.bruno', 'gate.pip', 'gate.bye']);
      expect(done).toBe(1); expect(save.finished).toBe(true); expect(save.flags.invitation).toBe('cut');
      knights.forEach((k, i) => { expect(k.remove).toBe(true); expect(k.face).toBe(1); expect(k.x).toBeGreaterThan(x0[i]); });
      run(3); expect(done).toBe(1);
      expect(runStats().maxLock).toBe(0);
    } finally { hooks.gateDone = was; }
  });

  it('the paladins start walking only once gate.bye is on screen', () => {
    atPole(); strike(); strike(); strike();
    const k = W.ents.find((e) => e.prop?.who === 'paladin')!, x0 = k.x;
    run(1); expect(k.x).toBe(x0); expect(k.state).toBe('idle');
    run(60, () => game.talk[0]?.key === 'gate.bye'); run(0.5);
    expect(k.state).toBe('leave'); expect(k.x).toBeGreaterThan(x0);
  });

  it('a kept letter ends the same way; the hero is never locked', () => {
    atPole(); jumpAtLetter();
    run(60, () => game.gate!.done);
    expect(game.gate!.done).toBe(true); expect(save.flags.invitation).toBe('kept'); expect(save.finished).toBe(true);
    expect(runStats().maxLock).toBe(0);
  });

  it('第一章结尾: two lines from STORY, {人数} is the number of people lit', () => {
    expect(STORY.chapterEnd).toEqual(['那一夜，落星镇亮起了{人数}盏灯。', '第一章《落星边境》· 完']);
    expect(chapterEndLines()).toEqual(['那一夜，落星镇亮起了8盏灯。', '第一章《落星边境》· 完']);
    fresh(['hock', 'bruno', 'tilly']);
    expect(chapterEndLines()[0]).toBe('那一夜，落星镇亮起了3盏灯。');
  });
});

describe('the letter hint (BACKLOG 54)', () => {
  it('within near of the pole the letter shakes once every wobble.every s; away, or once chosen, it is still', () => {
    const { every, dur } = gateData().letter.wobble;
    const shook = (sec: number): number[] => { const ts: number[] = []; run(sec, () => { if (letterWobble() !== 0) ts.push(game.atime); }); return ts; };
    W.hero!.x = gateData().pole.x - gateData().near - 10; expect(shook(3)).toEqual([]);
    atPole(); const ts = shook(4.6);
    const starts = ts.filter((t, i) => i === 0 || t - ts[i - 1] > dur);
    expect(starts.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeCloseTo(every, 1);
    strike(); strike(); strike(); run(0.2); expect(game.gate!.choice).toBe('cut'); expect(shook(3)).toEqual([]);
  });
});
