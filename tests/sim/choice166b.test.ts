// BACKLOG 166b (SPEC M6 8., 验收 “三个结局”): 你的影子 beaten kneels; only a hero who lets go for half a second lights the three
// spots, and only a blow of the hero's own hand begun after that decides: the starlight 《归天》, a heavy one on the hollow
// 《斩影》, three knocks on the open hand 《新月》.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { ENDING_IDS, game, W, save, newSave, hooks } from '../../src/logic/state';
import { bot, setBot } from '../../src/logic/bot';
import { cam } from '../../src/logic/camera';
import { choiceInfo, choiceSpan, strikeSpots, type LastEnding, type SpotId } from '../../src/logic/choice';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { resetRun, settleChoice, skipToRoom, startWell, tick } from '../../src/logic/flow';
import { ENDINGS, EndingsSchema } from '../../src/logic/endings';
import { inp, keys, press } from '../../src/logic/input';
import { circles } from '../../src/logic/rune';
import { fixSeed } from '../../src/logic/rng';
import { spawnWaveP } from '../../src/logic/projectiles';
import { runStats } from '../../src/logic/stats';
import { fanWaves } from '../../src/logic/setForms';
import { slashWaves } from '../../src/logic/blade';
import { setFxOf } from '../../src/logic/setMoves';
import { clearWorld } from '../../src/logic/title';
import { startMove } from '../../src/logic/hero';
import type { MoveSpec } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const HOLE = 10, C = ENDINGS.choice;
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const five = ['buck', 'harold', 'foreman', 'baul', 'reynard'];
const phase = (): string | undefined => game.choice?.phase;
const at = (id: SpotId) => choiceInfo()!.spots[id];
const id = (name: string): number => W.D.equipment.findIndex((q) => q.name === name);
const hero = () => W.hero!;

let writes = 0;
beforeEach(() => {
  fixSeed(1662); W.D = clone(DEFAULT_DATA); writes = 0; hooks.writeSave = () => { writes++; };
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' }); save.flags.awakened = true; save.flags.seen = []; save.flags.shards = [...five];
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, choice: null, diff: 'normal' });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  bot.ending = null; setBot(false);
});
afterEach(() => { fixSeed(null); hooks.writeSave = () => {}; bot.ending = null; setBot(false); game.dojo = null; game.well = null; game.choice = null; W.D = clone(DEFAULT_DATA); });

/** You beat it at `x`, the hero `dx` px off it. */
function beat(x = 400, dx = -34): Mon {
  resetRun(); game.dungeon = HOLE; skipToRoom(2); const b = game.boss!; run(5, () => b.state !== 'spawn');
  Object.assign(b, { x, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(hero(), { x: x + dx, y: 222, z: 0, face: dx < 0 ? 1 : -1, state: 'idle', move: null, mkey: null }); game.talk = [];
  hitTarget(hero(), b, { mult: 1 }, hero().x); expect(b.dead).toBe(true); return b;
}
function lit(x = 400, dx = -34): Mon { const b = beat(x, dx); run(4, () => phase() === 'lit'); expect(phase()).toBe('lit'); run(C.come + 0.05); return b; }
/** Puts the hero by a spot on the side of the shadow (for the hollow: in front of it), facing the spot. */
function stand(sp: SpotId, off = 30): void { const s = at(sp), f = game.choice!.e.face * (sp === 'hollow' ? 1 : -1); Object.assign(hero(), { x: s.x + f * off, y: s.y, z: 0, face: -f, state: 'idle', vx: 0, move: null, mkey: null }); }
/** Presses X `n` times a second for `sec` s. */
const mash = (sec: number, n: number, pin: () => void, bad: () => boolean): void => { let c = 0; run(sec, () => { pin(); if ((c += STEP) >= 1 / n) { c = 0; press('atk'); } return bad(); }); };
/** One real move `k` from where the hero stands, to its end. */
const cast = (k: string, rest = 1.2): void => { startMove(hero(), ({ ...W.D.moves, ...W.D.skills } as unknown as Record<string, MoveSpec>)[k], k); run(3, () => hero().state !== 'move'); run(rest); };

describe('it kneels', () => {
  it('to the wider side, its own shots gone; loot, EXP and 保底 are kept at once; nothing hurts the hero; one line, once', () => {
    save.pity.normal = 3; const b = beat(700);
    expect([b.end, b.face, game.cleared, game.doorOpen]).toEqual(['choice', -1, true, false]); expect(W.items.length).toBeGreaterThan(0);
    expect(save.pity.normal === 0 || save.pity.normal === 4).toBe(true); expect(writes).toBeGreaterThan(0); expect(game.talk).toEqual([]);
    run(3, () => { if (phase() === 'still') expect(game.talk).toEqual([]); return phase() === 'wait'; }); expect(game.talk.map((t) => t.key)).toEqual(['hole.still']); // once it kneels (BACKLOG 171)
    const hp = hero().hp; run(20); expect(hero().hp).toBeGreaterThanOrEqual(hp); expect([game.mode, game.doorOpen, save.over]).toEqual(['play', false, false]);
    expect(at('hand').x).toBe(b.x - C.hand.dx); expect(at('star').x).toBe(b.x - C.star.dx);
    beat(300); run(1.5); expect(game.talk).toEqual([]); expect(game.choice!.e.face).toBe(1); // said once; to the right from the left half
    save.over = true; save.flags.seen = []; beat(); run(1.5); expect(game.talk).toEqual([]);
  });

  it('from there on no line comes up over it; what is picked up is still the hero\'s and the result\'s (BACKLOG 171)', () => {
    const b = beat(), h = hero(), gear = W.items.filter((i) => i.k === 'eq').length, bag = save.bag.length; expect(gear).toBeGreaterThan(0); expect(game.msgs).toEqual([]);
    run(6, () => { h.x = b.x; h.y = b.y; expect(game.msgs).toEqual([]); return false; });
    expect(save.bag.length).toBe(bag + gear); expect(game.loot.length).toBeGreaterThanOrEqual(gear);
  });

  it('wherever it falls all three are inside the room', () => {
    for (const x of [60, 300, 519, 521, 800, 980]) { beat(x); for (const s of ['hand', 'star'] as const) { expect(at(s).x).toBeGreaterThan(40); expect(at(s).x).toBeLessThan(ROOM.w - 40); } }
  });

  it('lights up `quiet` s after the hero lets go, not before', () => {
    beat(); let n = 0; run(10, () => { if (phase() === 'wait') n += STEP; return phase() === 'lit'; }); expect(n).toBeGreaterThan(C.quiet - 0.03); expect(n).toBeLessThan(C.quiet + 0.05); expect(game.choice!.age).toBeLessThan(C.still + C.quiet + 0.1);
  });

  it('leaving by the pause menu: what lies on the floor is kept, no ending', () => {
    beat(); const eq = W.items.filter((i) => i.k === 'eq').length, bag = save.bag.length; settleChoice(); expect(save.bag.length).toBe(bag + eq); expect([save.over, save.endings]).toEqual([false, []]);
    const n = writes; settleChoice(); expect(writes).toBeGreaterThan(n); // the gold picked up before that too
    const p = save.pity.normal; resetRun(); expect(game.choice).toBeNull(); expect(save.pity.normal).toBe(p);
  });
});

describe('pressing on decides nothing', () => {
  it('X four to eight times a second for ten seconds, by the shadow and by where its hand will be; then half a second of rest', () => {
    for (const n of [4, 8]) for (const dx of [34, C.hand.dx - 30, C.star.dx]) {
      const b = beat(400, dx); mash(10, n, () => { Object.assign(hero(), { x: b.x + dx, y: 222 }); }, () => phase() === 'lit' || phase() === 'show');
      expect(phase(), `${n}/s at ${dx}`).toBe('wait'); expect(save.over).toBe(false);
      run(0.3); inp.buf = null; const t = run(3, () => phase() === 'lit'); expect(t).toBeLessThan(1.2);
    }
  });
  it('nor does the attack key, or a skill key, held down; walking, running, jumping and evading do not hold it up', () => {
    for (const k of ['atk', 'spin', 'guard']) { beat(); inp.held[k] = true; run(8); expect(phase(), k).toBe('wait'); inp.held[k] = false; run(2.5, () => phase() === 'lit'); expect(phase()).toBe('lit'); }
    beat(); keys.ArrowRight = true; let i = 0; run(C.still + C.quiet + 1.2, () => { if (i++ % 50 === 0) press(i % 100 ? 'jump' : 'roll'); return phase() === 'lit'; }); keys.ArrowRight = false; expect(phase()).toBe('lit');
  });
  it('a press left over from before is not the last blow', () => {
    const b = beat(); run(4, () => phase() === 'wait' && game.choice!.quiet > C.quiet - 0.03); press('atk'); run(0.02); inp.held.atk = false; run(1.5); expect(phase()).not.toBe('show'); expect(b.end).toBe('choice');
  });
});

describe('what counts', () => {
  it('the star: any blow that gets up there, not the chain on the ground (however far it reaches)', () => {
    for (const k of ['atk1', 'atk2', 'atk3', 'dash', 'spin', 'slash', 'meteor']) { lit(); stand('star', 14); cast(k); expect(choiceInfo()!.end, k).toBeNull(); }
    expect(strikeSpots((s) => s.id === 'star', { cast: 1e9, key: 'atk3' })).toBe(false); // even in reach
    for (const k of ['rise', 'rift', 'cleave']) { lit(); stand('star', 20); cast(k); expect(save.endings.at(-1), k).toBe('star'); expect(phase()).toBe('show'); save.endings = []; }
    lit(); stand('star', 14); press('jump'); run(0.15); press('atk'); run(1); expect(save.endings).toEqual(['star']);
  });

  it('the hollow: a heavy blow; a light one flashes', () => {
    lit(); stand('hollow'); cast('atk1'); expect([choiceInfo()!.end, game.choice!.flash < 3]).toEqual([null, true]); cast('atk2'); expect(phase()).toBe('lit');
    stand('hollow'); cast('atk3'); expect(save.endings).toEqual(['cut']);
    lit(); stand('hollow'); inp.held.atk = true; run(3, () => phase() === 'show'); expect(choiceInfo()!.end).toBe('cut'); // the chain's third blow, by the key
  });

  it('the chain swings on the spot: knocking slowly on the hollow from behind never ends up at the hand (playtest 171)', () => {
    for (const br of ['blood', 'rune', 'saint'] as const) for (const gap of [0.7, 1.2]) {
      save.branch = br; save.endings = []; const b = lit(400, 40), h = hero(); Object.assign(h, { x: b.x - b.face * 35, y: b.y, face: b.face, state: 'idle', vx: 0, move: null, mkey: null }); const x = h.x;
      for (let i = 0; i < 20; i++) { press('atk'); run(gap); }
      expect([save.endings, game.choice!.hits, phase()], `${br} ${gap}`).toEqual([[], 0, 'lit']); expect(Math.abs(h.x - x)).toBeLessThan(1);
      press('atk'); run(0.2); press('atk'); run(0.25); press('atk'); run(1); expect(save.endings, br).toEqual(['cut']); // and a quick chain from there still decides
    }
    resetRun(); const h = hero(), x = h.x; press('atk'); run(0.6); expect(Math.abs(h.x - x)).toBeGreaterThan(3); // in a fight it steps in as ever
  });

  it('巨剑 makes every swing heavy, but on the hollow only the move\'s own weight counts; nothing begun while they come down does', () => {
    save.branch = 'saint'; lit(); for (const k of ['atk1', 'atk2', 'dash', 'air']) { stand('hollow'); cast(k); expect(phase(), k).toBe('lit'); } stand('hollow'); cast('atk3'); expect(choiceInfo()!.end).toBe('cut');
    beat(); run(4, () => phase() === 'lit'); stand('hollow'); cast('atk3', 0.1); expect(phase()).toBe('lit'); run(0.5); stand('hollow'); cast('atk3'); expect(phase()).toBe('show');
  });
  it('the chain under the star makes it sway', () => { lit(); stand('star', 14); cast('atk1', 0); expect(game.choice!.sway).toBeLessThan(1); expect(phase()).toBe('lit'); });

  it('the hand: open with five 影子碎片, three moves; shut with four, never', () => {
    lit(); stand('hand'); cast('atk1'); expect(choiceInfo()!.hits).toBe(1); stand('hand'); cast('spin'); expect(choiceInfo()!.hits).toBe(2); stand('hand'); cast('atk3'); expect(save.endings).toEqual(['moon']);
    save.endings = []; save.over = false; save.flags.shards = five.slice(1); lit(); expect(choiceInfo()!.open).toBe(false);
    for (let i = 0; i < 5; i++) { stand('hand'); cast('atk3'); } expect([choiceInfo()!.hits, choiceInfo()!.end, save.over]).toEqual([0, null, false]);
  });

  it('one blow touching two: the nearer to the hero; as near, hand, hollow, star; a move spent on the hand takes nothing else', () => {
    const hit = (ids: SpotId[], x: number, cast = 1e6): void => { hero().x = x; strikeSpots((s) => ids.includes(s.id), { heavy: true, cast }); };
    lit(400); hit(['hand', 'hollow'], 470); expect([choiceInfo()!.hits, choiceInfo()!.end]).toEqual([1, null]); // 50 px to the hand, 70 to the hollow
    hit(['hollow', 'star'], 420); expect(choiceInfo()!.end).toBeNull(); hit(['hollow', 'star'], 420, 1e6 + 1); expect(choiceInfo()!.end).toBe('cut'); // the same move, then another
    lit(400); hit(['hand', 'hollow'], 460); expect(choiceInfo()!.hits).toBe(1); // as near: 60 and 60
    lit(400); hit(['hollow', 'star'], 520); expect(choiceInfo()!.end).toBe('cut'); lit(400); hit(['hand', 'star'], 580); expect(choiceInfo()!.hits).toBe(1);
    lit(400); hit(['hollow', 'star'], 560); expect(choiceInfo()!.end).toBe('star');
  });

  it('a sword light let go before they lit up only knocks off ink; one from after counts', () => {
    const rift = W.D.skills.rift!.wave!;
    lit(); stand('hollow', 80); spawnWaveP(hero(), rift, undefined, 'rift'); run(1); expect(choiceInfo()!.end).toBeNull(); // its move is the last one before
    stand('hollow', 80); cast('rift'); expect(choiceInfo()!.end).toBe('cut');
  });

  it('nor do the light a set, a 史诗, a 残光 or the 统领 sends beside the hero\'s', () => {
    const rift = W.D.skills.rift!.wave!;
    for (const o of [{ extra: true as const }, { merge: 'lord' }, { boon: '剑鸣' }]) { lit(); stand('hollow', 80); hero().cast++; spawnWaveP(hero(), rift, undefined, 'rift', o); run(1); expect(choiceInfo()!.end, JSON.stringify(o)).toBeNull(); }
    lit(); strikeSpots(() => true, { heavy: true, cast: 1e6, key: '千刃' }); expect(choiceInfo()!.hits).toBe(0);
    // 千刃: three where the skill sends one, the middle one its own
    save.bag.push({ id: id('千刃'), lv: 0, fails: 0, new: false, lock: false }); save.branch = 'saint'; save.worn.weapon = save.bag.length - 1;
    const ws = slashWaves('rift', rift); expect(ws.map((w) => !!w.extra)).toEqual([true, false, true]); expect(fanWaves('arc', W.D.skills.arc!.wave!)).toBeNull();
  });

  it('left alone for twenty seconds with a knight, the 统领, 剑域, 血星, circles, 流星雨 at work: nothing is struck', () => {
    const all: [string, string[]][] = [['rune', ['deathKnight', 'iceCircle', 'fireCircle', 'plagueCircle', 'commander']], ['saint', ['swordField', 'slash']], ['blood', ['bloodStar', 'cleave', 'frenzy']]];
    for (const [br, ks] of all) {
      save.branch = br as 'rune'; save.endings = []; save.over = false; if (br === 'saint') { save.bag.push({ id: id('流星雨'), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
      const b = beat(400, C.hand.dx - 26); hero().face = 1; for (const k of ks) { cast(k, 0.1); expect(phase()).not.toBe('lit'); hero().x = b.x + C.hand.dx - 26; }
      if (br === 'rune') expect(circles.length).toBeGreaterThan(0);
      run(5, () => phase() === 'lit'); expect(phase(), br).toBe('lit'); expect([choiceInfo()!.hits]).toEqual([0]);
      run(20, () => { expect([phase(), choiceInfo()!.hits], br).toEqual(['lit', 0]); });
    }
  });

  it('镇魂斩 blows up a circle laid before in vain (its own blade still counts); one laid since is the hero\'s', () => {
    const [cx] = [ENDINGS.choice.hand.dx]; save.branch = 'rune';
    beat(400, cx - 60); hero().face = 1; cast('iceCircle'); run(4, () => phase() === 'lit'); expect(circles).toHaveLength(1); circles[0].x = at('hand').x; Object.assign(hero(), { x: 200, face: -1 }); cast('requiem'); expect(choiceInfo()!.hits).toBe(0);
    cast('iceCircle'); circles[0].x = at('hand').x; cast('requiem'); expect(choiceInfo()!.hits).toBe(1);
  });

  it('灰烬 5 件\'s finisher comes by itself: one 旋刃 is one knock, and it never takes the star', () => {
    for (const q of W.D.equipment.filter((e) => e.set === 'ash')) { save.bag.push({ id: W.D.equipment.indexOf(q), lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; }
    let fin = false; const spin = (): void => { startMove(hero(), W.D.skills.spin, 'spin'); run(4, () => { fin ||= setFxOf(hero().move)?.kind === 'finish'; return hero().state !== 'move'; }); };
    lit(); stand('hand'); spin(); expect([fin, choiceInfo()!.hits]).toEqual([true, 1]); lit(); stand('star', 14); spin(); expect(phase()).toBe('lit');
  });
  it('拔刀术\'s cut, 暴走\'s roar, 夺血\'s hand: each skill of the hero can be the one', () => {
    save.branch = 'saint'; lit(); stand('hand', 60); press('draw'); inp.held.draw = true; run(0.5); inp.held.draw = false; run(1.5); expect(choiceInfo()!.hits).toBe(1);
    save.branch = 'blood'; lit(); stand('hand', 60); cast('frenzy'); expect(choiceInfo()!.hits).toBe(1); stand('hand', 30); cast('drain'); expect(choiceInfo()!.hits).toBe(2);
    stand('hand', 60); cast('guillotine'); expect(choiceInfo()!.end).toBe('moon');
  });
});

describe('the show', () => {
  it('each at most 8 s, locked throughout and nothing else locks; the ending and `over` saved at the blow; then the result', () => {
    for (const e of ['star', 'cut', 'moon'] as const) {
      save.over = false; save.endings = []; lit(); expect(runStats().maxLock).toBeLessThanOrEqual(0.05); const n = writes;
      stand(e === 'star' ? 'star' : e === 'cut' ? 'hollow' : 'hand', 24); setBot(true, 'fast'); bot.ending = e; run(8, () => phase() === 'show'); setBot(false); bot.ending = null;
      expect([choiceInfo()!.end, save.over, save.endings, writes > n, game.talk.map((t) => t.key)]).toEqual([e, true, [e], true, ['end.' + e]]);
      const x = hero().x; keys.ArrowLeft = true; const t = run(12, () => { if (phase() === 'show') expect(hero().x).toBe(x); return game.mode !== 'play'; }); keys.ArrowLeft = false;
      expect(game.mode).toBe('result'); expect(t).toBeLessThan(ENDINGS.show[e] + 0.3); expect(runStats().maxLock).toBeLessThanOrEqual(8.05); expect(runStats().maxLock).toBeGreaterThan(ENDINGS.show[e] - 0.1);
    }
  });
  it('back on the title nothing of it is left, struck or not', () => {
    lit(); settleChoice(); clearWorld(); expect(game.choice).toBeNull(); lit(); stand('hollow'); cast('atk3'); run(10, () => game.mode !== 'play'); expect(phase()).toBe('done'); clearWorld(); expect(game.choice).toBeNull();
  });
  it('seen again it is not kept twice; its line is said again', () => {
    save.over = true; save.endings = ['cut']; lit(); stand('hollow'); cast('atk3'); expect(save.endings).toEqual(['cut']); expect(ENDING_IDS).toContain('cut');
  });
  it('data: at most 8 s each; the lines are docs/STORY.md\'s', () => {
    expect(EndingsSchema.safeParse(ENDINGS).success).toBe(true); expect(EndingsSchema.safeParse({ ...ENDINGS, show: { ...ENDINGS.show, moon: 8.1 } }).success).toBe(false);
    const doc = fs.readFileSync('docs/STORY.md', 'utf8'); for (const k of ['star', 'cut', 'moon'] as LastEnding[]) expect(doc).toContain(`| end.${k} |`);
  });
});

describe('camera, bots, 百星井', () => {
  it('shows from the shadow to the star as they light up, on a 320 px view too; back with the hero at the first step', () => {
    for (const vw of [480, 320]) for (const x of [300, 760]) {
      cam.viewW = vw; lit(x, x < 520 ? -40 : 40); run(1); const [l, r] = choiceSpan()!, left = vw === 480 ? game.camX : Math.max(0, Math.min(ROOM.w - vw, hero().x - vw / 2)) + cam.shift;
      expect(left).toBeLessThanOrEqual(l - 14); expect(left + vw).toBeGreaterThanOrEqual(r + 14);
      keys.ArrowRight = true; run(0.1); keys.ArrowRight = false; expect(choiceSpan()).toBeNull(); run(1.5); expect(cam.shift).toBe(0); cam.viewW = 480;
    }
  });
  it('the walking bot strikes the one asked for; with none asked, or a fist, it waits', () => {
    for (const e of ['star', 'cut', 'moon'] as const) { save.endings = []; lit(); setBot(true, 'walk'); bot.ending = e; run(25, () => phase() === 'show'); expect(choiceInfo()!.end).toBe(e); setBot(false); }
    lit(); setBot(true, 'fast'); bot.ending = null; run(10); expect(phase()).toBe('lit'); save.flags.shards = []; lit(); setBot(true, 'fast'); bot.ending = 'moon'; run(10); expect(phase()).toBe('lit');
  });
  it('in 百星井 the 星影 shatters: no choice, no lamps, `over` untouched', () => {
    save.cleared = 11; resetRun(); startWell('rogue', 5); const well = game.well!; W.ents = []; game.boss = null; const b = makeMon('boss', 500, 222, 'shadow'); W.ents.push(b);
    expect([b.shade, b.tide!.lamps]).toEqual([true, []]); Object.assign(b, { state: 'idle', inv: 0, hp: 1 }); hitTarget(hero(), b, { mult: 1 }, hero().x); expect([b.dead, b.end, game.choice, save.over]).toEqual([true, 'shatter', null, false]);
    run(3); expect([!!b.remove, game.well]).toEqual([true, well]);
  });
});
