// BACKLOG 202 (SPEC M8 3., 验收“弹巢和普攻”, docs/CLASS.md 弹巢): six shots and empty; 装弹 by itself with the hands free, what
// waits for it and what breaks it off; what fills it at once; the 重弹 far and the 枪托 near; 滑铲, 跃射, 上踢, 散弹; walking
// while shooting; attack speed; the 剑士 has none of it; both bots play it.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type PropKind } from '../../src/logic/data';
import { game, hooks, save, newSave, W, type SfxName } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { addPost, clearPosts, resetDojo, selPost, setAttrs, setClass, setHeroSw } from '../../src/logic/dojo';
import { fixSave } from '../../src/logic/gear';
import { startRun } from '../../src/logic/dojoRun';
import { go, makeMon } from '../../src/logic/combat';
import { magNow } from '../../src/logic/gunner';
import { setBot, bot } from '../../src/logic/bot';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { heroMoves } from '../../src/logic/heroClass';
import type { Mon } from '../../src/logic/types';

const G = DEFAULT_DATA.moves.gunner, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, left = () => magNow()!.left, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
/** Plays until `f`, at most `s` seconds. */
const until = (f: () => boolean, s = 3): void => { for (let i = 0; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); };
const uses = (k: string): number => runStats().moves[k]?.uses ?? 0;
/** Holds a way (`x` −1, 1; 0 lets go), running or not. */
const way = (x: number, run = false): void => { inp.pad = x ? { x, y: 0, run } : null; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);

/** A boss-size post `gap` px from the hero to its near edge, everything it takes noted. */
function post(gap: number, size: 'mob' | 'boss' = 'mob'): Mon {
  clearPosts(); steps(1); addPost({ size }); const e = selPost()!;
  e.post!.hx = e.x = h().x + gap + e.w / 2; e.post!.hy = e.y = h().y; return e;
}
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); setBot(false);
  overrideRandom(() => 0.5); heard.length = 0; hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('gunner'); setHeroSw({ infMp: true }); clearPosts(); steps(2);
  h().x = 200; h().y = 222;
});
afterEach(() => { overrideRandom(null); fixSeed(null); hooks.sfx = sfx0; });

describe('the 弹巢', () => {
  it('six shots with the attack held far from anything: 点射, 连射, 重弹 twice over, then it loads by itself and goes on', () => {
    expect(magNow()).toEqual({ left: 6, n: 6, load: null });
    const seen: number[] = []; let shots = 0, had = 6; inp.held.atk = true;
    until(() => { const n = left(); if (n !== had) { seen.push(n); had = n; shots++; } return h().mkey === 'reload'; });
    expect(seen).toEqual([5, 4, 3, 2, 1, 0]); expect(shots).toBe(6);
    expect([uses('atk1'), uses('atk2'), uses('atk3')]).toEqual([2, 2, 2]);
    until(() => left() === 6); until(() => uses('atk1') === 3);
    expect(runStats().branch.reloads).toBe(1); expect(uses('reload')).toBe(0);
    expect(heard.filter((s) => s === 'gun')).toHaveLength(4); expect(heard.filter((s) => s === 'gunHeavy')).toHaveLength(2); expect(heard).not.toContain('swing');
  });
  /** Shoots it empty and stands there: `left` 0, 装弹 just begun. */
  const empty = (): void => { inp.held.atk = true; until(() => left() === 0); inp.held.atk = false; inp.buf = null; until(() => h().mkey === 'reload'); };
  it('装弹 takes its time with nothing pressed, and can be walked through at six tenths of the walk, turning', () => {
    empty(); way(-1); const x = h().x; steps(12);
    expect(h().mkey).toBe('reload'); expect(h().face).toBe(-1); expect((x - h().x) / (12 * STEP)).toBeCloseTo(W.D.hero.walk * 0.6, 0);
    way(0); steps(Math.ceil(G.reload.dur / STEP) - 12 - 2); expect(left()).toBe(0); steps(3); expect(left()).toBe(6);
  });
  it('普攻 pressed in a 装弹 clicks, once, and comes out when it is over — the 枪托 too, with an enemy in its face', () => {
    empty(); post(10); h().mkey = null; h().state = 'idle'; h().move = null; steps(1); expect(h().mkey).toBe('reload');
    press('atk'); steps(2); press('atk'); steps(2); expect(h().mkey).toBe('reload'); expect(heard.filter((s) => s === 'dry')).toHaveLength(1);
    const n = uses('atk1'); until(() => h().mkey === 'atk1', 1); expect(left()).toBe(6); expect(uses('atk1')).toBe(n + 1); expect(runStats().branch.butts).toBe(0);
  });
  it('a skill, a jump, a 后跳 or a 前滚翻 breaks it off at once; broken off, it begins from the start again', () => {
    for (const [a, st] of [['scatter', 'scatter'], ['jump', null], ['back', 'back'], ['roll', 'roll']] as const) {
      resetDojo(); h().x = 300; steps(1); empty(); steps(18); expect(h().mkey, a).toBe('reload');
      press(a); steps(2); if (st) expect(h().mkey, a).toBe(st); else expect(h().state).toBe('jump');
      if (a === 'back' || a === 'roll') { expect(left()).toBe(6); continue; }
      expect(left(), a).toBe(0); until(() => h().mkey === 'reload'); expect(h().mt, a).toBeLessThan(2 * STEP); until(() => left() === 6, 1);
    }
  });
  it('a hit breaks it off too', () => {
    empty(); steps(10); Object.assign(h(), { state: 'hurt', move: null, mkey: null, stun: 0.2 }); steps(2); expect(left()).toBe(0);
    until(() => h().mkey === 'reload'); expect(h().mt).toBeLessThan(2 * STEP);
  });
  it('not empty, it does not fill by itself; 后跳 and 前滚翻 fill it the frame they start; a new room, 一键复位 and a new run too', () => {
    const one = (): void => { press('atk'); until(() => left() === 5); until(free); };
    one(); steps(120); expect(left()).toBe(5);
    for (const k of ['back', 'roll'] as const) { press(k); steps(1); expect(h().mkey).toBe(k); expect(left()).toBe(6); until(free); steps(60); one(); }
    expect(runStats().branch).toMatchObject({ rollLoads: 2, reloads: 0 });
    press('roll'); steps(1); until(free); steps(60); press('back'); steps(1); expect(runStats().branch.rollLoads).toBe(3); // full: nothing to fill
    until(free); steps(60); one(); resetDojo(); expect(left()).toBe(6);
    steps(1); one(); enterRoom(0); expect(left()).toBe(6);
    steps(1); one(); Object.assign(save, newSave('gunner')); game.dojo = null; resetRun(); expect(left()).toBe(6);
  });
  it('枪托, 滑铲, 跃射, 上踢 and 散弹 take nothing out of it', () => {
    const e = post(10);
    for (const k of ['kick', 'scatter'] as const) { press(k); steps(1); expect(h().mkey).toBe(k); until(free); h().x = e.x - e.w / 2 - 10; }
    press('jump'); steps(8); press('atk'); steps(1); expect(h().mkey).toBe('air'); until(free);
    way(1, true); h().x = 60; steps(2); press('atk'); steps(1); expect(h().mkey).toBe('dash'); way(0); until(free);
    expect(left()).toBe(6); expect(heard).toContain('gun');
  });
});

describe('a new room, and what a bullet stops at', () => {
  it('a room entered in the middle of a 装弹: full, and the next press shoots at once', () => {
    inp.held.atk = true; until(() => h().mkey === 'reload'); inp.held.atk = false; inp.buf = null; steps(6);
    enterRoom(0); expect(magNow()).toEqual({ left: 6, n: 6, load: null }); press('atk'); steps(1); expect(h().mkey).toBe('atk1'); expect(runStats().branch.reloads).toBe(0);
  });
  it('a story prop no blow does anything to is flown past, and is no reason for the 枪托; a grey statue takes its three hits', () => {
    const prop = (kind: PropKind, state = 'idle'): Mon => { const p = makeMon('prop', 0, h().y); p.prop = { kind, who: 'bruno', flag: '', line: '', hits: 0, casts: [], side: 1, t: 0 }; p.state = state; p.w = 16; p.h = 36; p.x = h().x + 34; W.ents.push(p); return p; };
    for (const [kind, state] of [['seat', 'idle'], ['captive', 'idle'], ['lock', 'idle'], ['statue', 'leave']] as const) {
      W.ents = []; resetDojo(); h().x = 200; game.doorOpen = false; const e = post(100); prop(kind, state); let hit = false;
      inp.held.atk = true; until(() => { hit ||= e.flash > 0; return h().mkey === 'atk3'; }); inp.held.atk = false; expect(hit, kind).toBe(true); expect(h().move!.name, kind).toBe('重弹'); until(free);
    }
    W.ents = []; resetDojo(); h().x = 200; const s = prop('statue'); inp.held.atk = true; until(() => s.prop!.hits === 2); expect(s.state).toBe('idle'); until(() => s.state !== 'idle'); inp.held.atk = false; expect(s.prop!.hits).toBe(3);
  });
});

describe('重弹 or 枪托', () => {
  /** The third blow with a post `gap` px off: its data name, and what it did to the post. */
  function third(gap: number, size: 'mob' | 'boss' = 'mob', wind = false): { name: string; e: Mon; used: number } {
    resetDojo(); h().x = 200; const e = post(gap, size); const b = left();
    inp.held.atk = true; until(() => h().mkey === 'atk2'); inp.held.atk = false; press('atk');
    if (wind) { until(() => h().mkey === 'atk3'); go(e, 'wind'); e.brkCd = 0; W.D.dojo.hitBack[size].wind = 9; }
    until(() => h().mkey === 'atk3'); const name = h().move!.name; until(free); steps(20); return { name, e, used: b - left() };
  }
  it('44 px and nearer it is the 枪托, 45 and farther the 重弹; only the 重弹 takes a bullet', () => {
    expect(third(44)).toMatchObject({ name: '枪托', used: 2 }); expect(third(45)).toMatchObject({ name: '重弹', used: 3 });
    expect(runStats().branch.butts).toBe(1); expect(heard).toContain('butt');
  });
  it('the 枪托 breaks a boss\'s wind-up, the 重弹 does not', () => {
    expect(third(20, 'boss', true).e.brkCd).toBeGreaterThan(0); expect(runStats().branch.butts).toBe(1); expect(heard).toContain('brk'); heard.length = 0;
    const far = third(60, 'boss', true); expect(far.name).toBe('重弹'); expect(far.e.brkCd).toBe(0); expect(heard).not.toContain('brk');
  });
  it('with the last bullet gone in the 连射 the 枪托 still comes, the 重弹 does not', () => {
    for (const [gap, next] of [[10, 'atk3'], [90, 'reload']] as const) {
      resetDojo(); h().x = 200; post(gap); W.D.moves.gunner.mag = 2; resetDojo(); h().x = 200;
      inp.held.atk = true; until(() => h().mkey === 'atk2'); until(() => h().mkey !== 'atk2' && h().mkey !== null); expect(h().mkey, String(gap)).toBe(next); inp.held.atk = false; until(free);
    }
  });
  it('an enemy behind, off the row or still coming up does not count; the way held does', () => {
    const e = post(10); e.post!.hy = e.y = h().y + 30; const go3 = (): string => { inp.held.atk = true; until(() => h().mkey === 'atk3'); inp.held.atk = false; const n = h().move!.name; until(free); return n; };
    expect(go3()).toBe('重弹'); resetDojo(); h().x = 400; const b = selPost()!; b.post!.hx = b.x = 375; b.post!.hy = b.y = h().y; expect(go3()).toBe('重弹');
    h().x = 400; h().face = 1; inp.held.atk = true; until(() => h().mkey === 'atk2'); h().x = 400; way(-1); until(() => h().mkey === 'atk3'); inp.held.atk = false; expect([h().move!.name, h().face]).toEqual(['枪托', -1]); way(0);
  });
});

describe('the bullets and the blows', () => {
  it('a bullet stops at the first enemy it meets, and reaches its range and no farther', () => {
    const a = post(60), b = (() => { addPost({ size: 'mob' }); const e = selPost()!; e.post!.hx = e.x = a.x + 60; e.post!.hy = e.y = h().y; return e; })(), hp = (e: Mon): boolean => e.flash > 0;
    let ha = false, hb = false; press('atk'); for (let i = 0; i < 60; i++) { tick(STEP); ha ||= hp(a); hb ||= hp(b); } expect([ha, hb]).toEqual([true, false]);
    for (const [gap, hit] of [[210, true], [255, false]] as const) { resetDojo(); h().x = 200; const e = post(gap); let got = false; press('atk'); for (let i = 0; i < 50; i++) { tick(STEP); got ||= e.flash > 0; } expect(got, String(gap)).toBe(hit); }
  });
  it('an enemy standing in the hero is hit too, its middle a little behind as well; the 枪托 does not walk past one held on', () => {
    for (const d of [-6, 0, 3, 14]) { resetDojo(); h().x = 200; const e = post(0); e.post!.hx = e.x = 200 + d; const n = runStats().direct.hits; press('atk'); steps(1); until(free); expect(runStats().direct.hits - n, String(d)).toBe(1); }
    resetDojo(); h().x = 200; const e = post(4), n = runStats().direct.hits, b = runStats().branch.butts; inp.held.atk = true; until(() => runStats().branch.butts === b + 4, 12); inp.held.atk = false; until(free);
    expect(h().x).toBeLessThan(e.x); expect(runStats().direct.hits - n).toBe(12); // every shot and every 枪托 of the four rounds
  });
  it('shooting with a way held walks at half speed, turned that way at each shot; the 枪托 lunges as it is', () => {
    way(1); press('atk'); steps(1); const x = h().x; steps(10); expect((h().x - x) / (10 * STEP)).toBeCloseTo(W.D.hero.walk * G.moveAtk, 0);
    way(-1); inp.held.atk = true; until(() => h().mkey === 'atk2'); expect(h().face).toBe(-1);
  });
  it('滑铲 throws up what it meets and shoots as it rises', () => {
    const m = makeMon('slime', 0, 222); go(m, 'idle'); m.inv = 0; m.hp = m.maxHp = 1e6; m.cd = 99; W.ents.push(m); m.x = 290; h().x = 150; way(1, true); steps(3); press('atk'); steps(1); way(0);
    expect(h().mkey).toBe('dash'); h().x = 240; let up = 0; until(() => { up = Math.max(up, m.z); return free(); }); expect(up).toBeGreaterThan(5); expect(heard.filter((s) => s === 'gun')).toHaveLength(1);
  });
  it('跃射: three hits down in front, the hero hanging in the air meanwhile', () => {
    const e = post(30), air = (n: number): number => { press('jump'); steps(20); if (n) press('atk'); let t = 0; while (h().z > 0) { steps(1); t++; expect(t).toBeLessThan(200); } return t; };
    const plain = air(0); until(free); h().x = e.x - 40; const d0 = runStats().direct.hits, hung = air(1);
    expect(runStats().direct.hits - d0).toBe(3); expect(hung).toBeGreaterThan(plain + 3);
  });
  it('上踢 throws up and breaks a wind-up', () => {
    const m = makeMon('slime', 230, 222); go(m, 'idle'); m.inv = 0; m.hp = m.maxHp = 1e6; W.ents.push(m); press('kick'); let up = 0; for (let i = 0; i < 40; i++) { tick(STEP); up = Math.max(up, m.z); } expect(up).toBeGreaterThan(35);
    m.remove = true; until(free); const e = post(20, 'boss'); W.D.dojo.hitBack.boss.wind = 9; steps(200); go(e, 'wind'); e.brkCd = 0; press('kick'); until(() => e.state === 'interrupted', 1);
  });
  it('散弹: in the face × 1.4 and a 重击, farther neither; it slides the hero back', () => {
    const shot = (gap: number): { dmg: number; broke: boolean; back: number } => {
      resetDojo(); h().x = 300; const e = post(gap, 'boss'); W.D.dojo.hitBack.boss.wind = 9; go(e, 'wind'); e.brkCd = 0; const d = runStats().dmgDealt, x = h().x;
      press('scatter'); steps(1); until(free); return { dmg: runStats().dmgDealt - d, broke: e.brkCd > 0, back: x - h().x };
    };
    const near = shot(60), far = shot(61); expect(near.broke).toBe(true); expect(far.broke).toBe(false); expect(near.dmg / far.dmg).toBeCloseTo(1.4, 1); expect(near.back).toBeGreaterThan(15);
    const L = skillInfo('scatter')!.lines.map((l) => l.text);
    expect(L[0]).toBe('通用 · 枪术 · 物理'); expect(L).toContain('自己也往后滑一小段。'); expect(L).toContain('贴脸打，伤害 ×1.4，算重击。');
    expect(L.some((l) => l.startsWith('子弹：220%'))).toBe(true); expect(L.some((l) => l.startsWith('贴脸：308%'))).toBe(true);
  });
  it('attack speed runs the shots and the 装弹; +1000 % for a while breaks nothing and still fires every bullet', () => {
    const cycle = (aspd: number): number => { setAttrs({ aspd }); resetDojo(); h().x = 200; clearPosts(); inp.held.atk = true; until(() => h().mkey === 'reload'); const a = game.atime; until(() => h().mkey !== 'reload', 2); until(() => h().mkey === 'reload', 4); inp.held.atk = false; return game.atime - a; };
    const one = cycle(0), two = cycle(1); expect(one / two).toBeGreaterThan(1.8);
    setAttrs({ aspd: 10, ms: 10, range: 10 }); resetDojo(); post(80); let had = 6, down = 0, up = 0; inp.held.atk = true; heard.length = 0;
    for (let i = 0; i < 600; i++) { tick(STEP); const n = left(); if (n < had) down += had - n; else up += n - had; had = n; }
    expect(up).toBeGreaterThan(60); expect(heard.filter((s) => s === 'gun' || s === 'gunHeavy').length).toBeGreaterThanOrEqual(down); expect(h().x).toBeGreaterThan(0); expect(h().x).toBeLessThan(ROOM.w);
  });
});

describe('everyone else', () => {
  it('the 剑士 has no 弹巢, never loads, keeps their own moves', () => {
    setClass(save.cls === 'gunner' ? newSave().cls : save.cls); expect(magNow()).toBeNull(); expect(heroMoves().atk1.name).toBe('横斩');
    inp.held.atk = true; steps(300); expect(runStats().branch).toMatchObject({ reloads: 0, rollLoads: 0, butts: 0 }); expect(uses('atk3')).toBeGreaterThan(2); expect(heard).not.toContain('gun');
  });
});

describe('the bots', () => {
  it.each(['walk', 'fast'] as const)('the %s one shoots, loads, and uses both skills on a pack', (style) => {
    overrideRandom(null); game.dojo = null; Object.assign(save, newSave('gunner'), { started: true, lv: 20 }); fixSave(); fixSeed(4); resetRun(); bot.guard = true;
    for (const x of [430, 470, 520]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 20000; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); steps(60 * 25); setBot(false);
    const s = runStats(); expect(s.dmgDealt).toBeGreaterThan(1000);
    for (const k of ['atk1', 'atk2', 'atk3', 'kick', 'scatter']) expect(uses(k), k).toBeGreaterThan(0);
    expect(s.branch.reloads + s.branch.rollLoads).toBeGreaterThan(2); if (style === 'walk') expect(s.branch.rollLoads).toBeGreaterThan(0);
  });
  it('the sequence bot of the 修炼场 gets through 普攻, 滑铲, 跃射 and the skills', () => {
    startRun({ seq: ['atk', 'atk', 'atk', 'kick', 'dash', 'air', 'scatter', 'back'], seconds: 20 }); steps(60 * 22);
    for (const k of ['atk1', 'atk3', 'kick', 'dash', 'air', 'scatter', 'back']) expect(uses(k), k).toBeGreaterThan(1);
  });
});
