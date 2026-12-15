// BACKLOG 41: 修炼场 (dev mode). A room with no waves, no door, no clock; one small-size post with unlimited HP 120 px in
// front of the hero. Posts: unlimited HP never drops, a set HP topples at 0 and stands up again on 一键复位; 霸体 is
// statusOf's 'armor'; the boss-size post's arm sweep wind-up is interrupted by a heavy hit (then not for 5 s), the swing
// itself is not. Nothing drops; the save is a copy that is put back on leaving; the hero never falls.
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { hitTarget, START_X } from '../../src/logic/combat';
import { statusOf } from '../../src/logic/status';
import { fixSeed } from '../../src/logic/rng';
import { knownSkills } from '../../src/logic/absorb';
import {weaponLv } from '../../src/logic/gear';
import { addPost, clearPosts, dojoInfo, endDojo, posts, removePost, resetDojo, selPost, setGear, setHeroSw, setLv, setPost } from '../../src/logic/dojo';
import type { Mon } from '../../src/logic/types';
import { heroStats } from '../../src/logic/heroStats';

let writes = 0;
function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, gold: 123 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  writes = 0; hooks.writeSave = () => { writes++; };
  fixSeed(41); startDojo('town');
}
const run = (sec: number, each?: () => boolean | void): void => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } };
const post = (): Mon => selPost()!;
const LIGHT = { mult: 1 }, HEAVY = { mult: 1, heavy: true };
/** One hero hit on `e` (a new move each time). */
function strike(e: Mon, h: object = LIGHT): boolean { const hero = W.hero!; hero.cast++; return hitTarget(hero, e, h as never, hero.x); }

beforeEach(fresh);

describe('the room (BACKLOG 41)', () => {
  it('has no waves, no door, no clock and one small post with unlimited HP 120 px in front of the hero', () => {
    expect(game.dojo).not.toBeNull();
    const ps = posts(); expect(ps).toHaveLength(1);
    const p = ps[0];
    expect(p.post).toMatchObject({ size: 'mob', hp: null, armor: false, juggle: false, hitBack: false });
    expect(p.x - W.hero!.x).toBe(W.D.dojo.start);
    expect([p.w, p.h]).toEqual(W.D.dojo.sizes.mob);
    run(5);
    expect(game.wave).toBe(-1); expect(game.doorOpen).toBe(false); expect(game.stats.t).toBe(0);
    W.hero!.x = 1100; run(0.1);
    expect(W.hero!.x).toBeLessThan(1040 - 50); // no door to walk through
    expect(game.mode).toBe('play');
  });

  it('adds posts in a row up to the limit, removes the selected one, clears them all', () => {
    for (let i = 0; i < 10; i++) addPost();
    const ps = posts(); expect(ps).toHaveLength(W.D.dojo.maxPosts);
    const xs = ps.map((e) => e.x).sort((a, b) => a - b);
    xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBe(W.D.dojo.gap));
    expect(addPost()).toBe(-1);
    const sel = game.dojo!.sel; removePost(); run(STEP);
    expect(posts()).toHaveLength(W.D.dojo.maxPosts - 1); expect(posts().some((e) => e.post!.id === sel)).toBe(false);
    clearPosts(); run(STEP); expect(posts()).toHaveLength(0);
    expect(addPost({ size: 'boss' })).toBeGreaterThan(0); expect(post().post!.size).toBe('boss'); expect([post().w, post().h]).toEqual(W.D.dojo.sizes.boss);
  });
});

describe('posts', () => {
  it('unlimited HP never drops; the damage still lands', () => {
    const p = post(), hp = p.hp;
    for (let i = 0; i < 20; i++) { expect(strike(p)).toBe(true); run(0.2); }
    expect(p.hp).toBe(hp); expect(p.dead).toBeFalsy();
  });

  it('a set HP topples at 0 (no loot, no gold) and stands up again on 一键复位', () => {
    setPost({ hp: 50 });
    const p = post(); expect(p.hp).toBe(50); expect(p.maxHp).toBe(50);
    let n = 0; while (!p.dead && n++ < 50) { strike(p); run(0.15); }
    expect(p.dead).toBe(true); expect(p.state).toBe('fallen'); expect(p.hp).toBe(0);
    expect(strike(p)).toBe(false); // lying: nothing hits it
    run(2);
    expect(W.items).toHaveLength(0); expect(save.gold).toBe(123); expect(p.remove).toBeFalsy();
    resetDojo();
    expect(p.dead).toBe(false); expect(p.state).toBe('idle'); expect(p.hp).toBe(50); expect(p.x).toBe(p.post!.hx);
  });

  it('霸体 is statusOf "armor" the whole time: hits land, no hit-stun', () => {
    const p = post(); expect(statusOf(p)).toBe(null);
    setPost({ armor: true }); expect(statusOf(p)).toBe('armor');
    strike(p); expect(p.state).toBe('idle');
    setPost({ armor: false, hp: 1000 }); strike(p); expect(p.state).toBe('hurt');
    run(1); expect(p.state).toBe('idle'); expect(p.x).toBe(p.post!.hx); // the flinch ends where it stood
  });

  it('浮空倒地: off it stays put, on it is launched and knocked down, then walks back home', () => {
    const p = post(), x0 = p.x, launch = { mult: 1, lift: 300, knock: 120 };
    strike(p, launch); run(0.5); expect(p.z).toBe(0); expect(p.x).toBe(x0);
    setPost({ juggle: true }); strike(p, launch); run(0.1);
    expect(p.state).toBe('air'); expect(p.z).toBeGreaterThan(0);
    let down = false; run(3, () => { if (p.state === 'down') down = true; });
    expect(down).toBe(true);
    run(4); expect(p.state).toBe('idle'); expect(p.x).toBe(x0); expect(p.y).toBe(p.post!.hy);
  });

  it('还手: with the hero within 60 px it sweeps every 2.5 s and hits; never with the hero far off or the switch off', () => {
    const p = post(), h = W.hero!;
    h.x = p.x - 30; h.y = p.y; run(3); expect(h.hp).toBe(h.maxHp); // switch off
    setPost({ hitBack: true });
    run(1.5); expect(h.hp).toBeLessThan(h.maxHp); // the first sweep lands
    setHeroSw({ inv: true }); resetDojo();
    const winds: number[] = []; let t = 0;
    run(8, () => { t += STEP; h.x = p.x - 30; h.y = p.y; if (p.state === 'wind' && p.st === 0) winds.push(t); });
    expect(winds.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < winds.length; i++) expect(Math.abs(winds[i] - winds[i - 1] - W.D.dojo.hitBack.every)).toBeLessThan(2 * STEP);
    resetDojo(); h.x = p.x - 200; let wound = false; run(4, () => { if (p.state === 'wind') wound = true; }); expect(wound).toBe(false);
  });

  it('the boss-size post: a heavy hit on the wind-up interrupts it, not again within 5 s, and not during the swing', () => {
    setPost({ size: 'boss', hitBack: true, hp: 100000, armor: true }); // armored like an elite: light hits do not stop the sweep
    const p = post(), h = W.hero!;
    h.x = p.x - 30; h.y = p.y; h.inv = 0;
    run(1, () => p.state === 'wind');
    expect(p.state).toBe('wind');
    strike(p, HEAVY); expect(p.state).toBe('interrupted'); expect(p.brkCd).toBe(W.D.dojo.brkCd);
    // the next wind-up comes within the cooldown: a heavy hit does not interrupt it
    setHeroSw({ inv: true });
    run(4, () => p.state === 'wind'); expect(p.state).toBe('wind'); expect(p.brkCd).toBeGreaterThan(0);
    strike(p, HEAVY); expect(p.state).not.toBe('interrupted');
    // after the cooldown, a heavy hit during the swing does nothing
    p.brkCd = 0; run(2, () => p.state === 'swing'); expect(p.state).toBe('swing');
    strike(p, HEAVY); expect(p.state).not.toBe('interrupted');
    // the small and elite posts cannot be interrupted
    setPost({ size: 'elite' }); run(4, () => p.state === 'wind'); expect(p.state).toBe('wind'); strike(p, HEAVY); expect(p.state).not.toBe('interrupted');
  });
});

describe('hero switches', () => {
  it('无敌 is real invincibility (statusOf "inv": the sweep misses); without it the HP never runs out, it refills and counts', () => {
    setPost({ hitBack: true, size: 'boss' });
    const p = post(), h = W.hero!; h.x = p.x - 30; h.y = p.y;
    setHeroSw({ inv: true }); expect(statusOf(h)).toBe('inv');
    run(6, () => { h.x = p.x - 30; }); expect(h.hp).toBe(h.maxHp);
    setHeroSw({ inv: false }); h.hp = 1; h.inv = 0; h.state = 'idle';
    run(4, () => game.dojo!.falls > 0);
    expect(game.dojo!.falls).toBe(1); expect(h.dead).toBeFalsy(); expect(h.hp).toBe(h.maxHp); expect(game.mode).toBe('play');
  });

  it('无限魔力, 技能无冷却 and 学会全部技能', () => {
    const h = W.hero!; expect(knownSkills()).toHaveLength(2); // a new game: the two no boss teaches
    setHeroSw({ learnAll: true }); expect(knownSkills()).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'iceCircle', 'draw', 'drain', 'fireCircle', 'slash', 'guard']); // 格挡 (BACKLOG 112); and the basic ones the levels and star cores teach (BACKLOG 85–88)
    h.mp = 0; h.cds.rise = 5; run(STEP); expect(h.mp).toBeLessThan(h.maxMp);
    setHeroSw({ infMp: true, noCd: true }); run(STEP); expect(h.mp).toBe(h.maxMp); expect(h.cds.rise).toBe(0);
  });

  it('gear and enhance level change the copy only; leaving puts the save back as it was, never writing it', () => {
    const before = JSON.stringify((endDojo(), save)); fresh(); expect(JSON.stringify(save)).toBe(before);
    const armor = W.D.equipment.findIndex((q) => q.slot === 'top'), weapon = W.D.equipment.findIndex((q, i) => i > 0 && q.slot === 'weapon');
    const atk0 = heroStats().patk;
    setGear('weapon', weapon); setLv(12); setGear('top', armor);
    expect(weaponLv()).toBe(12); expect(heroStats().patk).toBeGreaterThan(atk0); expect(W.hero!.maxHp).toBe(heroStats().hp);
    strike(post()); run(1);
    expect(endDojo()).toBe('town');
    expect(JSON.stringify(save)).toBe(before);
    expect(writes).toBe(0);
    expect(game.dojo).toBeNull();
  });

  it('a new run from inside also ends it and puts the save back', () => {
    const before = JSON.stringify((endDojo(), save)); fresh();
    setLv(7); resetRun();
    expect(game.dojo).toBeNull(); expect(JSON.stringify(save)).toBe(before);
  });
});

describe('一键复位', () => {
  it('hero back at the start with full HP, MP and no cooldowns; posts on their spots; projectiles gone; info for the debug hook', () => {
    const h = W.hero!; h.x = 500; h.hp = 10; h.mp = 3; h.cds.meteor = 4;
    setPost({ juggle: true }); strike(post(), { mult: 1, lift: 300, knock: 200 }); run(0.2);
    resetDojo();
    expect([h.x, h.hp, h.mp, h.cds.meteor]).toEqual([START_X, h.maxHp, h.maxMp, 0]);
    expect(post().x).toBe(post().post!.hx); expect(post().z).toBe(0); expect(W.projs).toHaveLength(0);
    expect(dojoInfo()).toMatchObject({ from: 'town', falls: 0, posts: [{ size: 'mob', juggle: true, state: 'idle' }] });
  });
});
