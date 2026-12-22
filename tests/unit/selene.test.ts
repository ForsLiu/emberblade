// BACKLOG 118 (SPEC M4 4., 14.): 星阶, 晶甲虫 and 守阶人赛琳娜. The beetle rams along an aim band; the first heavy hit that
// lands breaks the crystal on its back and dazes it 1.5 s (once a beetle). 赛琳娜's moves come one after another with short
// recoveries: 突刺 goes straight into 翼扫 (`next`), 螺旋冲 (`dash`), 龙息 (`beam`, her signature) and in rage 俯冲 (`marks`
// with `land`: she comes down on the spot under the hero). An interrupt stuns her 2.0 s and its cooldown is 3 s (the
// others 0.6, 5): that is where this fight is won; there is no bar to fill. Beaten on a first clear she is lit (d9.lit,
// the hero's d9.reply), rescued.selene, no star core, and walks out left with her dragon; 落星镇: at the gate, the dragon
// asleep at her feet, the snoring.
import { describe, it, expect } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { statusOf } from '../../src/logic/status';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { setBot } from '../../src/logic/bot';
import { townView, guideKey } from '../../src/logic/town';
import { townLayers } from '../../src/logic/townSound';
import { unmetNeed } from '../../src/logic/chapter';
import { hornPath, inLane } from '../../src/logic/zones';
import { markZone } from '../../src/logic/marks';
import type { Mon } from '../../src/logic/types';

const STAIRS = 8;
function fresh(cleared = STAIRS): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, branch: 'blood', lv: 35, finished: true, started: true });
  save.flags.awakened = true;
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: STAIRS, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(118); resetRun(); game.dungeon = STAIRS;
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const S = () => W.D.bosses.selene;
const keyed = (k: string): boolean => game.talk.some((t) => t.key === k);

/** The boss room as on a visit: 赛琳娜 has landed. */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}
/** 赛琳娜 standing at (x, y), idle, cooldown held, the room's waves done. */
function selene(x = 560, y = 222, face = -1): Mon {
  fresh(); resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'selene'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }
const strike = (b: Mon, mult = 0.01): boolean => hitTarget(W.hero!, b, { mult }, W.hero!.x);
/** A heavy hit (the third chain hit). */
const heavyHit = () => W.D.moves.atk3.hits![0];
function fell(b: Mon): void { b.hp = 1; expect(strike(b)).toBe(true); expect(b.dead).toBe(true); }
/** A beetle at (x, y) in a cleared room, idle with its cooldown held. */
function beetle(x = 400, y = 222): Mon {
  fresh(); resetRun(); game.wave = 99;
  const e = makeMon('beetle', x, y); e.state = 'idle'; e.inv = 0; e.cd = 99; W.ents.push(e); W.hero!.inv = 0; return e;
}

describe('the data (SPEC M4 敌人总表, 数据改动)', () => {
  it('星阶 after 审判庭地牢, Lv35, only once awakened; 赛琳娜 Lv38 34000 / 185 (BACKLOG 120), interrupt stun 2.0 s and cooldown 3 s', () => {
    const d = DEFAULT_DATA.dungeons[STAIRS];
    expect([d.name, d.chapter, d.boss, d.lv, d.need]).toEqual(['星阶', 2, 'selene', 35, { awakened: true }]);
    expect(d.rooms.flat(2).map(([k]) => k).filter((k) => k !== 'boss')).toContain('beetle');
    const B = DEFAULT_DATA.bosses.selene;
    expect([B.lv, B.hp, B.atk, B.brkStun, B.brkCd, B.end, B.rescues, B.skill, B.leave]).toEqual([38, 34000, 185, 2.0, 3, 'light', 'selene', null, -1]);
    expect(Object.keys(B.attacks)).toEqual(['thrust', 'wing', 'charge', 'breath', 'dive']);
    expect(B.attacks.thrust.next).toBe('wing');
    for (const A of Object.values(B.attacks)) { expect(A.recover).toBeGreaterThanOrEqual(0.15); expect(A.recover).toBeLessThanOrEqual(0.25); expect(A.cd).toEqual([0.2, 0.4]); }
    // the others keep 0.6 and 5
    for (const [id, o] of Object.entries(DEFAULT_DATA.bosses)) if (id !== 'selene') expect([o.brkStun, o.brkCd], id).toEqual([id === 'shadow' ? 1.2 : 0.6, 5]); // 你的影子 1.2 (SPEC M6)
    const M = DEFAULT_DATA.monsters.beetle;
    expect([M.name, M.hp, M.atk, M.crystal]).toEqual(['晶甲虫', 950, 16, { stun: 1.5 }]);
  });
  it('without 觉醒 星阶 stays shut (先去镜湖), whatever the level', () => {
    fresh(STAIRS); save.flags.awakened = false; save.lv = 40;
    expect(unmetNeed(STAIRS, save)).toBe('awakened');
    save.flags.awakened = true; expect(unmetNeed(STAIRS, save)).toBe(null);
  });
  it('a `next` naming no move of the boss is a data error', () => {
    const d = clone(DEFAULT_DATA); d.bosses.selene.attacks.thrust.next = 'nothing';
    expect(dataIssues(d).join()).toContain('next');
    const self = clone(DEFAULT_DATA); self.bosses.selene.attacks.thrust.next = 'thrust'; expect(dataIssues(self).join()).toContain('next 不能接自己');
    const bare = clone(DEFAULT_DATA); bare.bosses.selene.armor = ['wind', 'act']; expect(dataIssues(bare).join()).toContain('chain');
    expect(dataIssues(DEFAULT_DATA)).toEqual([]);
  });
  it('entering the boss room on a first clear: d9.guard', () => {
    fresh(); bossRoom(); run(1); expect(keyed('d9.guard')).toBe(true);
  });
});

describe('晶甲虫 (beetle)', () => {
  it('from 50 to 110 px away and in its row it rams along the band drawn from the start of the wind-up; hit inside the band, not just outside it', () => {
    for (const [dy, hit] of [[0, true], [9.5, true], [10.5, false]] as const) {
      const e = beetle(400, 222), h = W.hero!; h.x = 320; h.y = 222; e.cd = 0;
      run(STEP * 2); expect([e.state, e.mv]).toEqual(['wind', 'ram']);
      const L = hornPath(e, W.D.monsters.beetle.attacks.ram).lane;
      expect([L.x0, L.x1, L.depth]).toEqual([400 - 110 - 7, 400, 10]);
      h.y = 222 + dy; expect(inLane(L, h.x, h.y)).toBe(hit);
      const hp0 = h.hp; run(2, () => { h.x = 320; h.y = 222 + dy; return e.state === 'recover'; });
      expect(h.hp < hp0, `dy ${dy}`).toBe(hit);
    }
  });
  it('right up against the hero it still rams (`minReach` 0) and never backs off', () => {
    const e = beetle(400, 222), h = W.hero!; h.x = 388; h.y = 222; e.cd = 0;
    const x0 = e.x, hp0 = h.hp; let back = false;
    run(2.5, () => { if (e.face * (e.x - x0) < -0.5) back = true; return e.state === 'recover'; });
    expect(back).toBe(false); expect(h.hp).toBeLessThan(hp0);
    expect(runStats().dmgTaken).toBeGreaterThan(0);
  });
  it('the first heavy hit breaks the crystal: dazed 1.5 s, no moves; a second heavy hit does not daze it again; light hits never break it', () => {
    const e = beetle(400, 222), h = W.hero!; h.x = 300; h.y = 222; e.hp = e.maxHp = 1e6;
    for (let i = 0; i < 5; i++) hitTarget(h, e, { mult: 0.01, stun: 0.1 }, h.x);
    expect(e.cracked).toBeFalsy(); expect(e.daze ?? 0).toBe(0);
    hitTarget(h, e, heavyHit(), h.x);
    expect(e.cracked).toBe(true); expect(e.daze).toBe(1.5);
    e.cd = 0; h.x = 330; h.y = 222;
    const t = run(3, () => e.state === 'wind');
    expect(t).toBeGreaterThanOrEqual(1.5 - STEP); // not before the daze is over
    e.state = 'idle'; e.cd = 99; e.daze = 0;
    hitTarget(h, e, heavyHit(), h.x); expect(e.daze).toBe(0);
  });
  it('dazed, it still takes hits and can be launched', () => {
    const e = beetle(400, 222), h = W.hero!; h.x = 380; h.y = 222; e.hp = e.maxHp = 1e6;
    hitTarget(h, e, heavyHit(), h.x); run(0.6, () => e.state === 'idle');
    expect(e.daze).toBeGreaterThan(0);
    const hp0 = e.hp; expect(hitTarget(h, e, { mult: 0.5, lift: 300, knock: 20 }, h.x)).toBe(true);
    expect(e.hp).toBeLessThan(hp0); expect(e.state).toBe('air');
  });
});

describe('突刺 → 翼扫 (next)', () => {
  it('after 突刺 and its 0.15 s recovery she goes straight into 翼扫\'s wind-up: no cooldown, the hero anywhere', () => {
    const b = selene(), h = W.hero!; h.x = b.x - 300; h.y = b.y;
    start(b, 'thrust'); b.cd = 0;
    run(2, () => b.mv === 'wing');
    expect([b.mv, b.state]).toEqual(['wing', 'wind']);
    expect(runStats().bossMoves['selene.wing']?.starts).toBe(1);
  });
  it('the 0.15 s between is super armor (outlined): a light hit lands but does not stop the chain; an interrupted 突刺 has no 翼扫', () => {
    const b = selene(), h = W.hero!; h.x = b.x - 60; h.y = b.y;
    start(b, 'thrust'); run(1, () => b.state === 'chain');
    // the hand-over is its own state, armored in the data: the outline shows it, a light hit lands without a stagger
    expect(statusOf(b)).toBe('armor'); expect(S().armor).toContain('chain');
    const hp0 = b.hp; strike(b); expect(b.hp).toBeLessThan(hp0); expect(b.state).toBe('chain');
    run(0.3, () => b.state === 'wind'); expect(b.mv).toBe('wing');
    const c = selene(); W.hero!.x = c.x - 40; W.hero!.y = c.y; c.brkCd = 0;
    start(c, 'thrust'); hitTarget(W.hero!, c, heavyHit(), W.hero!.x);
    expect(c.state).toBe('interrupted');
    run(2.1); expect(c.mv === 'wing' && c.state === 'wind').toBe(false);
  });
});

describe('light hits do not lock her (flinchCd 0, playtest 118)', () => {
  /** The hero 36 px off, a light hit every 0.25 s (about a real chain's pace); seconds until she starts a move. */
  function firstMove(flinchCd: number | undefined): number {
    const b = selene(), h = W.hero!; h.x = b.x - 36; h.y = b.y; b.hp = b.maxHp = 1e6; b.cd = 0.3; game.god = true;
    if (flinchCd === undefined) delete (W.D.bosses.selene as { flinchCd?: number }).flinchCd; else W.D.bosses.selene.flinchCd = flinchCd;
    let t = 0;
    while (t < 6 && b.state !== 'wind') { if (Math.round(t / STEP) % 15 === 0) strike(b); tick(STEP); t += STEP; h.x = b.x - 36; h.y = b.y; }
    return t;
  }
  it('pelted with light hits up close she still starts a move within 1 s; with the old 0.5 s floor she does not', () => {
    expect(firstMove(0)).toBeLessThan(1);
    expect(firstMove(0.5)).toBeGreaterThan(1);
  });
  it('a boss without flinchCd keeps the 0.5 s cooldown after a flinch', () => {
    fresh(); resetRun(); game.wave = 99;
    const b = makeMon('boss', 500, 222, 'victor'); b.state = 'idle'; b.cd = 0; b.inv = 0; W.ents.push(b); game.boss = b;
    expect(W.D.bosses.victor.flinchCd).toBeUndefined();
    W.hero!.x = 460; W.hero!.y = 222; hitTarget(W.hero!, b, { mult: 0.01 }, W.hero!.x);
    expect(b.state).toBe('flinch'); expect(b.cd).toBe(0.5);
  });
  it('at 40 px 龙息 can be picked (minReach 30), not only 突刺 and 翼扫', () => {
    expect(S().attacks.breath.minReach).toBe(30);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const b = selene(); const h = W.hero!; h.x = b.x - 40; h.y = b.y; b.cd = 0;
      overrideRandom(() => (i + 0.5) / 40); tick(STEP); overrideRandom(null); seen.add(b.state + ':' + b.mv);
    }
    expect([...seen]).toContain('wind:breath');
  });
});

describe('the interrupt: 2.0 s stun, 3 s cooldown, no bar', () => {
  it('a heavy hit in a wind-up stuns her 2.0 s; she can be interrupted again 3 s later, not before', () => {
    const b = selene(), h = W.hero!; h.x = b.x - 40; h.y = b.y; b.hp = b.maxHp = 1e6;
    start(b, 'breath'); hitTarget(h, b, heavyHit(), h.x);
    expect(b.state).toBe('interrupted'); expect(b.brkCd).toBe(3);
    // 2.0 s of her own clock (the interrupt's hit-stop comes on top)
    const t = run(3, () => b.state !== 'interrupted');
    expect(t).toBeGreaterThanOrEqual(2.0); expect(t).toBeLessThanOrEqual(2.0 + 0.2);
    b.cd = 99; b.brkCd = 0.9; start(b, 'breath'); hitTarget(h, b, heavyHit(), h.x); expect(b.state).toBe('wind');
    b.brkCd = 0; start(b, 'breath'); hitTarget(h, b, heavyHit(), h.x); expect(b.state).toBe('interrupted');
  });
  it('no break gauge: light hits pile up nothing (the next heavy hit is the same as the first)', () => {
    const b = selene(), h = W.hero!; h.x = b.x - 40; h.y = b.y; b.hp = b.maxHp = 1e6;
    start(b, 'charge');
    for (let i = 0; i < 30; i++) strike(b);
    expect(b.state).toBe('wind');
    expect(Object.keys(b).filter((k) => /break|tough|stagger|poise/i.test(k))).toEqual([]);
  });
});

describe('俯冲 (dive, rage)', () => {
  it('the spot under the hero from the first frame; she flies up and comes down on it as it goes off; hit at 0.97 of the radius, missed at 1.03', () => {
    for (const [k, hit] of [[0.97, true], [1.03, false]] as const) {
      const b = selene(600, 222), h = W.hero!; h.x = 400; h.y = 222; b.hp = b.maxHp = 1e6;
      start(b, 'dive', true); run(STEP);
      const w = bossWarning(b); expect(w && 'marks' in w).toBe(true);
      const m = b.mk[0], z = markZone(m, S().attacks.dive);
      expect([m.x, m.y, z.rx]).toEqual([400, 222, 40]);
      let top = 0; run(2, () => { top = Math.max(top, b.z); h.x = 400 + k * 40; h.y = 222; return b.state === 'recover'; });
      const hp0 = h.maxHp;
      expect(top).toBeGreaterThan(60);
      expect([Math.round(b.x), Math.round(b.y), b.z]).toEqual([400, 222, 0]);
      expect(h.hp < hp0, `k ${k}`).toBe(hit);
    }
  });
});

describe('lit (light)', () => {
  it('on a first clear: d9.lit then the hero\'s d9.reply, rescued.selene, no star core, the hero never locked; she walks out left', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y;
    fell(b); run(1.5, () => b.end === 'lit');
    expect(b.end).toBe('lit');
    expect(game.talk.map((t) => [t.key, t.ent === W.hero])).toEqual([['d9.lit', false], ['d9.reply', true]]);
    expect(save.flags.rescued.selene).toBe(true);
    expect(game.absorb).toBeFalsy();
    // no star core holds the room: the door waits until the hero's reply is over
    run(10, () => game.doorOpen || !game.talk.length); expect(game.doorOpen).toBe(false);
    run(6, () => game.doorOpen); expect(game.talk.some((t) => t.key.startsWith('d9.'))).toBe(false);
    const x0 = b.x; run(12, () => !!b.remove);
    expect(b.remove).toBe(true); expect(b.x).toBeLessThan(x0);
    expect(runStats().maxLock).toBe(0);
    expect(runStats().litWho).toContain('selene');
  });
  it('the door takes the hero: clearing 星阶 counts', () => {
    fresh(); const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y; fell(b);
    run(12, () => !!b.remove);
    h.x = ROOM.w - 70; keys.ArrowRight = true;
    run(10, () => game.mode !== 'play'); keys.ArrowRight = false;
    expect(game.mode).toBe('result'); expect(save.cleared).toBe(STAIRS + 1);
  });
  it('a replay is a star shade: it shatters, no lines, nobody lit', () => {
    fresh(STAIRS + 1); const b = bossRoom(); expect(b.shade).toBe(true);
    expect(keyed('d9.guard')).toBe(false);
    fell(b); expect(b.end).toBe('shatter'); expect(save.flags.rescued.selene).toBeFalsy();
  });
});

describe('the bots wait for the interrupt', () => {
  for (const style of ['fast', 'walk'] as const) {
    it(`${style}: a wind-up in reach is interrupted (most tries)`, () => {
      let tries = 0, broke = 0;
      for (let i = 0; i < 6; i++) {
        const b = selene(400, 222, -1), h = W.hero!; h.x = 360; h.y = 222; game.god = true; b.hp = b.maxHp = 1e6;
        h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0;
        setBot(true, style);
        b.brkCd = 0; start(b, 'thrust'); tries++;
        run(0.6, () => b.state !== 'wind');
        if (b.state === 'interrupted') broke++;
        setBot(false);
      }
      expect(broke, `${broke}/${tries}`).toBeGreaterThanOrEqual(tries - 2);
    });
  }
});

describe('落星镇 after 星阶 (SPEC M4 14.)', () => {
  it('town.d9 from 玛格; 赛琳娜 at the gate (x 436) with her dragon asleep at her feet (x 428); the twelfth layer is the snoring', () => {
    fresh(STAIRS + 1); save.flags.rescued.selene = true;
    expect(guideKey(save)).toBe('town.d9');
    const v = townView(save), s = v.people.find((p) => p.id === 'selene');
    expect(s).toEqual({ id: 'selene', x: 436, dragon: 428 });
    expect(townLayers(save.flags)).toContain(12);
    expect(DEFAULT_DATA.town.sounds['12'].voice).toBe('snore');
    delete save.flags.rescued.selene;
    expect(townView(save).people.map((p) => p.id)).not.toContain('selene');
  });
  it('all twelve lit: all twelve layers', () => {
    fresh(STAIRS + 1);
    for (const id of ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby', 'amy', 'mag', 'king', 'selene']) save.flags.rescued[id] = true;
    expect(townLayers(save.flags)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(townView(save).tier).toBe(DEFAULT_DATA.town.tiers.length - 1);
  });
});
