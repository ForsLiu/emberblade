// BACKLOG 113 (SPEC M4 9., 验收 “镜湖”): the 落星镇 button's conditions; entering teaches 格挡; 奥娜 is invincible (white
// outline), struck she takes a light in and only then sends one back; her light never takes the hero below 1 HP; the first
// 完美格挡 teaches this branch's 觉醒技 onto the bar (not `awakened` yet); the first press is the awakening scene, its
// locked time is `lake.show` (≤ 8) and `awakened` is saved; then the post, `lake.bye`, the way out; awake, the button is
// gone and 星阶's need is met. The bots walk it through on their own.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startLake, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { lakeOpen, lakeShown, ona } from '../../src/logic/lake';
import { awakeInfo, awakeKey, awakeTime } from '../../src/logic/awake';
import { learned, knows } from '../../src/logic/absorb';
import { inBar } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { guardNow } from '../../src/logic/guard';
import { setBot } from '../../src/logic/bot';
import { unmetNeed } from '../../src/logic/chapter';
import { guideKey } from '../../src/logic/town';
import { STORY } from '../../src/logic/story';
import { TXT } from '../../src/logic/text';
import type { Hero } from '../../src/logic/types';

const L = STORY.lake;
const hero = (): Hero => W.hero!;
let left = 0;

function fresh(b: BranchId = 'blood', over: Partial<typeof save> = {}): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, finished: true, cleared: 8, lv: 35, branch: b }, over);
  save.flags.rescued = { mag: true };
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 7, dojo: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {}; left = 0; hooks.lakeDone = () => { left++; };
  fixSeed(7);
}
beforeEach(() => fresh());
afterEach(() => { setBot(false); fixSeed(null); game.lake = null; });

const run = (sec: number, until?: () => boolean): void => { for (let i = 0; i < Math.round(sec / STEP) && !until?.(); i++) tick(STEP); };
/** Stands the hero `dx` px left of 奥娜, facing her, idle. */
function stand(dx: number): void { const h = hero(), o = ona()!; Object.assign(h, { x: o.x - dx, y: o.y, face: 1, state: 'idle', move: null, mkey: null, vx: 0, vy: 0 }); }
/** One plain attack on her from beside her; returns the lights she holds after it. */
function strike(): number { stand(26); press('atk'); run(0.5, () => (game.lake?.light ?? 0) > 0 || (game.lake?.wind ?? -1) >= 0); return game.lake!.light; }
/** Waits until her light is out and `d` px from the hero (or it landed). */
function orbAt(d: number): boolean { run(6, () => { const b = game.lake?.orb; return !!b && Math.abs(b.x - hero().x) <= d; }); return !!game.lake?.orb; }

describe('the 落星镇 button (SPEC M4 9.)', () => {
  it('shows with 玛格 back and not awake; greyed below Lv 35; gone once awake; 星阶\'s need met only once awake', () => {
    expect(lakeShown()).toBe(true); expect(lakeOpen()).toBe(true);
    save.lv = 34; expect(lakeShown()).toBe(true); expect(lakeOpen()).toBe(false);
    save.lv = 35; save.flags.rescued = {}; expect(lakeShown()).toBe(false);
    save.flags.rescued = { mag: true }; save.flags.awakened = true; expect(lakeShown()).toBe(false); expect(lakeOpen()).toBe(false);
    // 星阶 (BACKLOG 118) needs `awakened`: a dungeon with that need after 审判庭地牢
    W.D.dungeons.push({ ...clone(W.D.dungeons[7]), name: '测试', need: { awakened: true } });
    const i = W.D.dungeons.length - 1;
    save.flags.awakened = false; expect(unmetNeed(i)).toBe('awakened');
    save.flags.awakened = true; expect(unmetNeed(i)).toBeNull();
    expect(guideKey(save)).toBe('town.awake');
  });
});

describe('镜湖 (BACKLOG 113)', () => {
  it('entering teaches 格挡 (on the bar, the card), 奥娜 says lake.ona; she is invincible and outlined white', () => {
    expect(learned('guard')).toBe(false);
    startLake();
    expect(knows('guard')).toBe(true); expect(inBar('guard')).toBe(true); expect(game.card?.key).toBe('guard');
    expect(save.flags.seen).toContain('lake.ona');
    const o = ona()!; expect(o.x).toBe(L.ona[0]); expect(statusOf(o)).toBe('inv');
    expect(awakeKey()).toBe('bloodStar'); expect(learned('bloodStar')).toBe(false);
    expect(game.banner?.text).toBe(TXT.bannerLake);
  });

  it('not struck, she sends nothing back; struck, she cannot be hurt and takes one light in, then winds up for lake.light.wind s', () => {
    startLake(); stand(120);
    run(10); expect(game.lake!.orb).toBeNull(); expect(game.lake!.wind).toBe(-1);
    // a hit on her misses (hitTarget false) and takes a light in
    const o = ona()!, hp = o.hp;
    expect(hitTarget(hero(), o, { mult: 5, knock: 60, stun: 0.3 }, hero().x, 'atk1', 999)).toBe(false);
    expect(o.hp).toBe(hp); expect(game.lake!.light).toBe(1);
    run(STEP * 2); expect(game.lake!.wind).toBeGreaterThanOrEqual(0); expect(o.state).toBe('wind');
    run(L.light.wind - 0.05); expect(game.lake!.orb).toBeNull();
    run(0.1); expect(game.lake!.orb).not.toBeNull(); expect(Math.abs(game.lake!.orb!.vx)).toBe(L.light.speed);
  });

  it('her light takes 4 % of max HP; never below 1 HP; the first time it lands, lake.back', () => {
    startLake(); const h = hero();
    expect(strike()).toBe(1); stand(100); const hp = h.hp;
    run(4, () => !game.lake!.orb && game.lake!.since < 1 && h.hp < hp);
    expect(hp - h.hp).toBe(Math.round(h.maxHp * L.light.dmg));
    expect(save.flags.seen).toContain('lake.back');
    run(2); h.hp = 2; expect(strike()).toBe(1); stand(100);
    run(4, () => h.hp < 2); expect(h.hp).toBe(1);
    run(2); expect(strike()).toBe(1); stand(100);
    run(4, () => !game.lake!.orb && game.lake!.since > 0.2 && game.lake!.since < 1); expect(h.hp).toBe(1); expect(h.dead).toBeFalsy();
  });

  it('the first 完美格挡 teaches this branch\'s 觉醒技 onto the bar; the slow-down holds; the first press is the scene, then `awakened`', () => {
    fresh('rune'); startLake(); const h = hero();
    expect(strike()).toBe(1); stand(90);
    expect(orbAt(26)).toBe(true);
    inp.held.guard = true; press('guard');
    run(1, () => game.lake!.phase !== 'fight');
    inp.held.guard = false;
    expect(runStats().guard.perfect).toBe(1); expect(game.lake!.phase).toBe('taught'); expect(game.lake!.blocks).toBe(0); // a 完美格挡 is not a held block (lake.early)
    expect(knows('commander')).toBe(true); expect(inBar('commander')).toBe(true); expect(game.card?.key).toBe('commander');
    expect(save.flags.awakened).toBe(false);
    // the slow-down is held (up to holdSlow s of real time), not the usual 0.4 s
    run(1); expect(guardNow(h).slow).toBeGreaterThan(1);
    // the first press: the scene, `awakened` at once; no control for lake.show s
    h.state = 'idle'; press('commander'); tick(STEP);
    const T = awakeTime(W.D.skills.commander!), t0 = game.time;
    expect(game.lake!.phase).toBe('show'); expect(save.flags.awakened).toBe(true); expect(guardNow(h).slow).toBe(0);
    expect(save.flags.seen).toContain('lake.awake'); expect(awakeInfo()?.id).toBe('commander');
    run(L.show + 0.2);
    expect(game.lake!.phase).toBe('done');
    expect(runStats().maxLock).toBeGreaterThan(L.show - 0.1); expect(runStats().maxLock).toBeLessThanOrEqual(Math.min(8, L.show + 0.1));
    expect(L.show).toBeLessThanOrEqual(8);
    // the state goes on after the scene with the seconds it has left
    expect(awakeInfo()!.left).toBeCloseTo(T - STEP - (game.time - t0), 1); expect(awakeInfo()!.left).toBeGreaterThan(T - L.show - 0.5);
    // a post by the water, lake.bye, the way out
    expect(W.ents.some((e) => e.kind === 'post' && Math.abs(e.x - (L.ona[0] - L.post)) < 1)).toBe(true);
    expect(save.flags.seen.slice(-2)).toEqual(['lake.shadow', 'lake.bye']); // BACKLOG 163: the 影子碎片 line right before the farewell
    expect(game.talk.map((b) => b.key).slice(-2)).toEqual(['lake.shadow', 'lake.bye']);
    expect(lakeShown()).toBe(false);
    h.x = L.exit - 20; keys.ArrowRight = true; run(2, () => left > 0); keys.ArrowRight = false;
    expect(left).toBe(1);
  });

  it('lake.early (BACKLOG 122): the second held block of her light (not a 完美格挡) before the 觉醒技, once', () => {
    expect(L.early).toBe(2);
    startLake(); const h = hero();
    const said = (): number => save.flags.seen.filter((k) => k === 'lake.early').length;
    /** Her next light blocked with the guard held from well before it comes (past the 完美格挡 window when it lands). */
    const block = (): void => {
      expect(strike()).toBe(1); stand(100); expect(orbAt(90)).toBe(true);
      inp.held.guard = true; press('guard'); const n = runStats().guard.held;
      run(2, () => runStats().guard.held > n); inp.held.guard = false; run(1.2);
      expect(runStats().guard.held).toBe(n + 1); expect(runStats().guard.perfect).toBe(0);
    };
    block(); expect(said()).toBe(0);
    block(); expect(said()).toBe(1); expect(game.talk.some((t) => t.key === 'lake.early')).toBe(true);
    block(); expect(said()).toBe(1);
    expect(game.lake!.phase).toBe('fight'); expect(h.dead).toBeFalsy();
  });

  it('before the awakening the way out is shut; the 觉醒技 learned is not `awakened`', () => {
    startLake(); const h = hero(); h.x = L.exit - 20; keys.ArrowRight = true; run(2); keys.ArrowRight = false;
    expect(left).toBe(0); expect(h.x).toBeLessThan(L.exit);
  });

  for (const b of ['blood', 'rune', 'saint'] as const) {
    it(`${b}: the bot walks it through: strikes her, 格挡s her light within 30 px, awakens, walks out`, () => {
      fresh(b); startLake(); setBot(true, 'walk');
      run(60, () => left > 0);
      expect(save.flags.awakened).toBe(true); expect(left).toBe(1);
      expect(runStats().guard.perfect).toBeGreaterThanOrEqual(1);
      expect(runStats().maxLock).toBeLessThanOrEqual(8);
      expect(knows(awakeKey()!)).toBe(true); expect(knows('guard')).toBe(true);
    });
  }
});

describe('nobody is stuck here (BACKLOG 231)', () => {
  /** Her light on its way to a hero who holds 格挡 since long before, or not at all. */
  const thrown = (held: boolean): void => {
    const h = hero(), r = game.lake!, o = ona()!; Object.assign(h, { x: o.x - 90, y: o.y, z: 0, vx: 0, vy: 0, face: 1, state: 'idle', st: 0, inv: 0, hp: h.maxHp }); h.cds.guard = 0; r.light = 1; r.since = 99; inp.held.guard = held;
    if (held) press('guard'); let out = false; for (let i = 0; i < 600; i++) { tick(STEP); if (r.orb) out = true; else if (out) break; } inp.held.guard = false; for (let i = 0; i < 60; i++) tick(STEP);
  };
  it('the fifth held block counts as caught: the 觉醒技 is taught; its card comes once more when it is not pressed', () => {
    fresh(); startLake(); for (let i = 0; i < 90; i++) tick(STEP);
    for (let n = 1; n < L.mercy; n++) { thrown(true); expect(game.lake!.blocks).toBe(n); expect(game.lake!.phase).toBe('fight'); }
    thrown(true); expect(game.lake!.phase).toBe('taught'); expect(save.flags.seen).toContain('lake.mercy'); expect(game.lake!.key).toBe(awakeKey());
    game.card = null; let shown = 0; for (let i = 0; i < (L.again + 8) * 60; i++) { const was = game.card; tick(STEP); if (game.card && game.card !== was) shown++; } expect(shown).toBe(1);
  });
  it('hit three times without a block: 格挡\'s card once more', () => {
    fresh(); startLake(); for (let i = 0; i < 90; i++) tick(STEP); game.card = null; thrown(false); thrown(false); expect(game.card).toBeNull(); expect(game.lake!.missed).toBe(2);
    let card: unknown = null; const r = game.lake!; Object.assign(hero(), { x: ona()!.x - 90, y: ona()!.y, face: 1 }); r.light = 1; r.since = 99; for (let i = 0; i < 400 && !card; i++) { tick(STEP); card = game.card; } expect(card).toMatchObject({ key: 'guard' });
  });
});
