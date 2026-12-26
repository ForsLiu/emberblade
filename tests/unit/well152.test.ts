// BACKLOG 152 (SPEC M5.5 6., 残光总表, docs/CLASS.md 残光): 巡井's 残光. Drawing (no repeats, the branch's own, a skill
// learned, the same seed the same three), floors 1–4 offering three shards and well.boon said once, a hit taking one in
// (the other two sink and go), walking into the 井口 taking none, the run's boons gone with the run and never saved, 皮普's
// 吸了{个数}团残光。; and the first four: 星尾 (后跳 and 前滚翻, 0.5 s, inside 0.97 / outside 1.03 of its radius), 追光 (only
// a 重劈 that lands, 160 px, one per 重劈), 迸光 (the hero's own felling hit; a 跟出来的 one never chains), 重落 (≥ 30 px up,
// × 1.5 after an 空中斩); none of them without the boon; the 修炼场's ticked boons count under their names.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { inp, keys, press } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { skipToWave, startDojo, startWell, tick } from '../../src/logic/flow';
import { clearWorld } from '../../src/logic/title';
import { go, hitTarget, kill, makeMon } from '../../src/logic/combat';
import { rooms } from '../../src/logic/rooms';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setWeapon } from '../../src/logic/saint';
import { runStats } from '../../src/logic/stats';
import { BOONS_READY, boonFits, boonLines, boonPool, boons, boonsOn, drawOffer, nearShard, shards, takeBoon } from '../../src/logic/boons';
import { boonFx, boonHit } from '../../src/logic/boonHits';
import { extraBig } from '../../src/logic/extraHit';
import { wellNow } from '../../src/logic/well';
import { wellRecap } from '../../src/logic/wellEnd';
import { isExtra } from '../../src/logic/sets';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')) as Record<string, unknown>;
const WB = DEFAULT_DATA.well.boons, G = DEFAULT_DATA.well.gear;
const ST = WB.starTail as unknown as { delay: number; r: number }, CL = WB.chaseLight as unknown as { range: number; speed: number };
const HL = WB.heavyLand as unknown as { fall: number; r: number; air: number }, BU = WB.burst as unknown as { r: number };
const ALL = Object.keys(WB);
const hero = () => W.hero!;
const all = (): boolean => true;

afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); game.well = null; game.mode = 'title'; hooks.writeSave = () => {}; for (const k in inp.held) inp.held[k] = false; inp.buf = null; });

describe('drawing the three (SPEC M5.5 6.)', () => {
  beforeEach(() => { W.D = clone(DEFAULT_DATA); });
  it('a branch can take the eight shared and its own two, each with its skill learned; never another branch’s', () => {
    for (const b of ['blood', 'rune', 'saint'] as BranchId[]) {
      const fit = ALL.filter((id) => boonFits(id, b, all));
      expect(fit).toHaveLength(10);
      for (const id of fit) expect([undefined, b]).toContain((WB[id] as { branch?: string }).branch);
    }
    expect(boonFits('swordCall', 'blood', all)).toBe(false); expect(boonFits('edgeHold', 'blood', all)).toBe(false);
    // 回锋 wants 格挡, 血债 鲜血链接: not learned, not drawn
    const no = (k: SkillKey): boolean => !['guard', 'bloodLink', 'swap', 'possess', 'frenzy', 'draw'].includes(k);
    expect(boonFits('riposte', 'saint', all)).toBe(true);
    expect(boonFits('riposte', 'saint', no)).toBe(false); expect(boonFits('bloodDebt', 'blood', no)).toBe(false);
    // all fourteen work since BACKLOG 154: a branch's pool is the eight shared and its own two (data order); taken ones are not drawn again
    expect(BOONS_READY).toEqual(Object.keys(DEFAULT_DATA.well.boons));
    const SHARED = ['starTail', 'chaseLight', 'burst', 'heavyLand', 'riposte', 'shatter', 'dashChain', 'beads'];
    const OWN: Record<string, string[]> = { blood: ['bleedOut', 'bloodDebt'], rune: ['circleBack', 'circleEye'], saint: ['swordCall', 'edgeHold'] };
    for (const b of ['blood', 'rune', 'saint'] as BranchId[]) expect(boonPool([], b, all)).toEqual([...SHARED, ...OWN[b]]);
    expect(boonPool(['starTail', 'burst'], 'rune', all)).toEqual([...SHARED, ...OWN.rune].filter((id) => id !== 'starTail' && id !== 'burst'));
  });
  it('three, no repeats, from the pool; the same seed and floor give the same three; floors differ', () => {
    for (let seed = 1; seed <= 30; seed++) for (let d = 1; d <= 4; d++) {
      const o = drawOffer(seed, d, [], 'saint', all);
      expect(o).toHaveLength(DEFAULT_DATA.well.rogue.offer);
      expect(new Set(o).size).toBe(o.length);
      for (const id of o) expect(boonPool([], 'saint', all)).toContain(id);
      expect(drawOffer(seed, d, [], 'saint', all)).toEqual(o);
    }
    const seen = new Set<string>(); for (let seed = 1; seed <= 60; seed++) for (const id of drawOffer(seed, 1, [], 'saint', all)) seen.add(id);
    expect(seen.size).toBe(boonPool([], 'saint', all).length); // every one it can take can come up
    expect(drawOffer(5, 4, BOONS_READY.filter((id) => id !== 'heavyLand'), 'blood', all)).toEqual(['heavyLand']); // fewer left than three: what is left
    expect(drawOffer(5, 4, [...BOONS_READY], 'blood', all)).toEqual([]);
  });
  it('every boon’s card lines come from the text with its numbers', () => {
    for (const id of ALL) expect(boonLines(id).length).toBeGreaterThan(0);
    expect(boonLines('shatter')[0]).toBe('打断以后 4 秒，冷却按 2 倍的速度转。');
    expect(boonLines('beads')[0]).toBe('连击每到 30，身边炸开星光，伤害 250%。');
    expect(boonLines('bleedOut')[0]).toBe('开暴走时，生命压到 30%。');
    for (const id of ALL) expect(isExtra((WB[id] as { name: string }).name), id).toBe(true); // 跟出来的伤害
  });
});

// ---- in a run ----

function load(): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(CH1));
  fixSave();
  for (const k in inp.held) inp.held[k] = false;
}
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const standAt = (x: number, y = hero().y): void => { Object.assign(hero(), { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle', move: null, mkey: null }); };
/** The floor's last room cleared (the lamp, the cage and, on 巡井 floors 1–4, the shards). */
function clearFloor(): void { game.room = rooms().length - 1; game.wave = -1; skipToWave(99); W.ents = W.ents.filter((e) => e.kind === 'prop'); }
/** One of the hero's hits on `e` (a shard: taken in). */
const strike = (e: Mon): boolean => hitTarget(hero(), e, { mult: 1 } as never, hero().x, 'atk1');

describe('the shards in a run', () => {
  beforeEach(() => { load(); hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {}; setBot(false); fixSeed(7); });

  it('floors 1–4 of 巡井 offer three once cleared (the run’s own draw); floor 5 none; well.boon is said once', () => {
    startWell('rogue', 21, 1, true);
    expect(shards()).toHaveLength(0);
    clearFloor();
    const s = shards();
    expect(s.map((e) => e.prop!.who)).toEqual(drawOffer(21, 1, [], save.branch));
    expect(new Set(s.map((e) => e.x)).size).toBe(3);
    expect(Math.abs(s[1].x - s[0].x)).toBeCloseTo(G.boonGap);
    expect(game.talk.some((b) => b.key === 'well.boon')).toBe(true);
    expect(save.flags.seen).toContain('well.boon');
    // the next floor's shards: no line again
    game.talk = [];
    standAt(G.shaftX); steps(60); expect(game.well!.d).toBe(2);
    expect(shards()).toHaveLength(0); // walking on took none: they stayed behind
    expect(game.well!.boons).toEqual([]);
    clearFloor(); expect(shards()).toHaveLength(3);
    expect(game.talk.some((b) => b.key === 'well.boon')).toBe(false);
    startWell('rogue', 21, 5, true); clearFloor(); expect(shards()).toHaveLength(0);
    startWell('abyss', 21, 1, true); clearFloor(); expect(shards()).toHaveLength(0);
  });

  it('a hit takes one in (state().well.boons), the other two sink and go; the card shows for the nearest within 40 px', () => {
    startWell('rogue', 21, 1, true); clearFloor();
    const [a, b, c] = shards();
    standAt(b.x - 200); expect(nearShard()).toBeNull();
    standAt(b.x - 30, b.y); expect(nearShard()).toBe(b);
    expect(strike(b)).toBe(false); // no hit-stop, no number: it is taken
    expect(game.well!.boons).toEqual([b.prop!.who]);
    expect((wellNow() as { boons: string[] }).boons).toEqual([b.prop!.who]);
    expect([a.state, b.state, c.state]).toEqual(['sink', 'taken', 'sink']);
    strike(a); expect(game.well!.boons).toHaveLength(1); // a sinking one cannot be taken
    expect(nearShard()).toBeNull();
    steps(60);
    expect(shards()).toHaveLength(0);
    // nothing taken is in the save, and a new run starts with none
    expect(JSON.stringify(save)).not.toContain(b.prop!.who);
    startWell('rogue', 22, 1, true);
    expect(game.well!.boons).toEqual([]); expect(boonsOn()).toEqual([]);
  });

  for (const how of ['home', 'fall', 'quit'] as const) it(`the run over (${how}): its 残光 are gone and no save ever held them (BACKLOG 159)`, () => {
    const saves: string[] = []; hooks.writeSave = () => { saves.push(JSON.stringify(save)); };
    startWell('rogue', 21, how === 'home' ? 5 : 1, true);
    takeBoon('starTail'); takeBoon('burst'); expect(boonsOn()).toEqual(['starTail', 'burst']);
    if (how === 'home') { clearFloor(); standAt(G.lampX, G.lampY); steps(70); expect(game.well!.end).toBe('home'); }
    else if (how === 'fall') { hero().hp = 0; kill(hero(), 1); game.overT = 0; tick(STEP); expect(game.well!.end).toBe('fall'); }
    else { hooks.writeSave(); game.mode = 'pause'; } // a save while they are on
    clearWorld(); // the town's backdrop, as on the way home (from the pause menu it is what ends the run)
    expect(boonsOn()).toEqual([]);
    expect(saves.length).toBeGreaterThan(0);
    for (const s of saves) for (const id of ['starTail', 'burst']) expect(s).not.toContain(id);
  });

  it('the fast auto-fighter leaves the shards alone (the walking bot picks one: BACKLOG 157, well157.test.ts)', () => {
    startWell('rogue', 21, 1, true); clearFloor(); setBot(true, 'fast');
    strike(shards()[0]); expect(game.well!.boons).toEqual([]);
    setBot(false);
  });

  it('皮普 writes 吸了{个数}团残光。 on 巡井 when any were taken', () => {
    startWell('rogue', 21, 1, true);
    const st = { ...runStats(), time: 600 } as never, place = { name: '诺瓦', dungeon: '', boss: '' };
    expect(wellRecap(st, place, game.well!).join('')).not.toContain('残光');
    takeBoon('starTail'); takeBoon('burst'); takeBoon('burst');
    expect(game.well!.boons).toEqual(['starTail', 'burst']);
    expect(wellRecap(st, place, game.well!)).toContain('吸了2团残光。');
  });
});

// ---- what the first four do (in the 修炼场, ticked on) ----

function fresh(b: BranchId = 'saint', on: string[] = ALL): void {
  endDojo();
  W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  fixSeed(152); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  boons.dojo = [...on]; boons.tally = {};
  const h = hero(); h.x = 400; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5;
}
function mon(dx: number, dy = 0, kind: MonKind = 'skeleton', hp = 1e9): Mon {
  const h = hero(), m = makeMon(kind, h.x + dx, h.y + dy);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = hp; m.pdef = m.mdef = 0; m.km = 0; m.lm = 0; W.ents.push(m);
  return m;
}
const homes = new Map<Mon, { x: number; y: number }>();
function still(): void { for (const m of W.ents) { const o = homes.get(m) ?? { x: m.x, y: m.y }; homes.set(m, o); m.x = o.x; m.y = o.y; m.z = 0; m.vx = m.vy = m.vz = 0; m.cd = 99; if (m.state !== 'idle' && !m.dead) { m.state = 'idle'; m.stun = 0; } } }
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { still(); tick(STEP); } };
const hurt = (m: Mon): boolean => m.hp < m.maxHp;
const tally = (id: string): { n: number; dmg: number } => boons.tally[id] ?? { n: 0, dmg: 0 };
/** Steps until the hero is on the ground and free. */
const settle = (): void => { for (let i = 0; i < 400 && !(['idle', 'walk', 'run'].includes(hero().state) && hero().z <= 0); i++) { still(); tick(STEP); } };

describe('星尾 (starTail)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  for (const k of ['back', 'roll'] as const) it(`a ${k} leaves a star where it set off; ${ST.delay} s later it bursts: 0.97 of the radius in, 1.03 out`, () => {
    fresh();
    const h = hero(), x0 = h.x, r = ST.r * extraBig();
    const inn = mon(r * 0.97), out = mon(-r * 1.03), deep = mon(0, ST.r * DEFAULT_DATA.well.boonDepth * extraBig() * 1.05);
    press(k); tick(STEP);
    expect(h.mkey).toBe(k);
    expect(boonFx.stars).toHaveLength(1); expect(boonFx.stars[0].x).toBe(x0);
    run(ST.delay - 0.05); expect(hurt(inn)).toBe(false);
    run(0.1);
    expect(hurt(inn)).toBe(true); expect(hurt(out)).toBe(false); expect(hurt(deep)).toBe(false);
    expect(tally('starTail').n).toBe(1); expect(tally('starTail').dmg).toBeGreaterThan(0);
  });
  it('not taken: no star', () => {
    fresh('saint', ['burst']); const m = mon(10);
    press('back'); run(1); expect(boonFx.stars).toHaveLength(0); expect(hurt(m)).toBe(false);
  });
});

describe('追光 (chaseLight)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  /** The 普攻 chain held until the 重劈 has run (released then). */
  function chain(): void {
    const h = hero(); inp.held.atk = true;
    for (let i = 0; i < 200 && h.mkey !== 'atk3'; i++) { still(); tick(STEP); }
    expect(h.mkey).toBe('atk3'); inp.held.atk = false; settle();
  }
  it('a 重劈 that lands sends one light; one that strikes nothing sends none', () => {
    fresh(); chain(); expect(tally('chaseLight').n).toBe(0); expect(boonFx.lights).toHaveLength(0);
    fresh(); const near = mon(50); chain(); // the chain's lunges carry the hero ~40 px on
    expect(hurt(near)).toBe(true); expect(tally('chaseLight').n).toBe(1);
    run(0.5); expect(runStats().moves['追光'].dmg).toBeGreaterThan(0); // its own row (BACKLOG 159)
  });
  it('a 重劈 of three hits (双刀) sends one light; the next 重劈 another', () => {
    fresh(); setWeapon('dual'); const h = hero();
    expect((DEFAULT_DATA.branches.saint.core as unknown as { weapons: Record<string, { atk3: { hits: unknown[] } }> }).weapons.dual.atk3.hits.length).toBeGreaterThan(1);
    const m = mon(50); let landed = 0;
    inp.held.atk = true;
    for (let i = 0; i < 200 && h.mkey !== 'atk3'; i++) { still(); tick(STEP); }
    const cast = h.cast; inp.held.atk = false;
    for (let i = 0; i < 200 && h.mkey === 'atk3' && h.cast === cast; i++) { const hp = m.hp, lit = tally('chaseLight').dmg; still(); tick(STEP); if (hp - m.hp > tally('chaseLight').dmg - lit) landed++; } // the 重劈's own hits, not the light's
    expect(landed).toBeGreaterThan(1); // more than one of its hits struck
    expect(tally('chaseLight').n).toBe(1);
    settle(); h.x = m.x - 50; h.face = 1; chain(); expect(tally('chaseLight').n).toBe(2); // back in front of it (the chain walks on)
  });
  it('it flies 160 px (× 技能范围), through enemies, each struck once', () => {
    fresh(); const h = hero(), far = CL.range * extraBig();
    const a = mon(far * 0.5), b = mon(far - 4), c = mon(far + 6);
    boonFx.cast = -1; h.cast = 1;
    // the light set off from where the hero stands (what logic/hero.ts calls on the 重劈's first landed hit)
    boonFx.lights.push({ x: h.x, y: h.y, face: 1, went: 0, hit: new Set(), ahead: new Set() });
    run(far / CL.speed + 0.3);
    expect(hurt(a)).toBe(true); expect(hurt(b)).toBe(true); expect(hurt(c)).toBe(false);
    expect(a.maxHp - a.hp).toBeGreaterThan(0);
    const once = a.maxHp - a.hp; run(0.5); expect(a.maxHp - a.hp).toBe(once);
    expect(boonFx.lights).toHaveLength(0);
  });
  it('not taken: none', () => { fresh('saint', ['starTail']); const m = mon(50); chain(); expect(hurt(m)).toBe(true); expect(tally('chaseLight').n).toBe(0); });
});

describe('迸光 (burst)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  it('the hero’s own hit felling an enemy bursts at its feet; a 跟出来的 hit felling one never does (no chain)', () => {
    fresh(); const h = hero();
    const a = mon(20, 0, 'skeleton', 1), b = mon(20 + BU.r * 0.9);
    hitTarget(h, a, { mult: 1 } as never, h.x, 'atk1');
    expect(a.dead).toBe(true);
    run(0.3); // past the hit's hit-stop
    expect(hurt(b)).toBe(true); expect(tally('burst').n).toBe(1); expect(tally('burst').dmg).toBeGreaterThan(0);
    // felled by a boon's hit (星尾 here; 迸光's own the same): nothing more
    const c = mon(60, 0, 'skeleton', 1), d = mon(80);
    boonHit('starTail', c, { mult: 1 } as never, h.x);
    expect(c.dead).toBe(true);
    run(0.3); expect(hurt(d)).toBe(false); expect(tally('burst').n).toBe(1);
  });
  it('an enemy the burst itself fells does not burst again (BACKLOG 159)', () => {
    fresh(); const h = hero(), r = BU.r * extraBig();
    const a = mon(20, 0, 'skeleton', 1), b = mon(20 + r * 0.8, 0, 'skeleton', 1), c = mon(20 + r * 1.5); // c: past a's ring, inside one from b
    hitTarget(h, a, { mult: 1 } as never, h.x, 'atk1'); run(0.6);
    expect([a.dead, b.dead]).toEqual([true, true]);
    expect(hurt(c)).toBe(false); expect(tally('burst').n).toBe(1);
    expect(runStats().moves['迸光'].dmg).toBeGreaterThan(0); // its own row
  });
  it('not taken: none', () => {
    fresh('saint', ['starTail']); const h = hero(), a = mon(20, 0, 'skeleton', 1); mon(40);
    hitTarget(h, a, { mult: 1 } as never, h.x, 'atk1'); run(0.3); expect(a.dead).toBe(true); expect(tally('burst').n).toBe(0); expect(runStats().moves['迸光']).toBeUndefined();
  });
});

describe('重落 (heavyLand)', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  it(`a jump landing from ${HL.fall} px up rings the floor; × ${HL.air} after an 空中斩; lower, nothing`, () => {
    fresh(); const h = hero(), m = mon(0, 0);
    press('jump'); tick(STEP); expect(h.state).toBe('jump');
    let peak = 0; for (let i = 0; i < 200 && (h.z > 0 || h.state === 'jump'); i++) { peak = Math.max(peak, h.z); still(); tick(STEP); }
    expect(peak).toBeGreaterThanOrEqual(HL.fall);
    expect(tally('heavyLand').n).toBe(1);
    const plain = tally('heavyLand').dmg; expect(plain).toBeGreaterThan(0); expect(runStats().moves['重落'].dmg).toBeGreaterThan(0); expect(hurt(m)).toBe(true);
    // with an 空中斩 in the jump: the ring × air
    settle(); boons.tally = {};
    press('jump'); tick(STEP); for (let i = 0; i < 8; i++) tick(STEP);
    press('atk'); for (let i = 0; i < 200 && (h.z > 0 || h.state !== 'idle'); i++) { still(); tick(STEP); }
    expect(tally('heavyLand').n).toBe(1);
    expect(tally('heavyLand').dmg / plain).toBeCloseTo(HL.air, 1);
    // a low hop (lower than `fall`): nothing
    settle(); boons.tally = {};
    h.state = 'jump'; h.z = HL.fall - 5; h.vz = 0; for (let i = 0; i < 60 && h.z > 0; i++) tick(STEP);
    expect(tally('heavyLand').n).toBe(0);
  });
  it('not taken: none', () => {
    fresh('saint', ['starTail']); mon(0);
    press('jump'); for (let i = 0; i < 200 && (hero().z > 0 || hero().state === 'jump'); i++) { still(); tick(STEP); }
    expect(tally('heavyLand').n).toBe(0);
  });
});

describe('the 修炼场 (dev): ticked boons work, their damage has a row each under the name', () => {
  beforeEach(() => { overrideRandom(() => 0.5); homes.clear(); });
  it('星尾 ticked: 后跳 bursts, the 修炼场 stats row is 星尾', () => {
    fresh('saint', ['starTail']); mon(10);
    press('back'); run(1);
    expect(runStats().moves['星尾']?.dmg ?? 0).toBeGreaterThan(0);
  });
});
