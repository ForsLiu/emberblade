// BACKLOG 253 (SPEC M9 9., 验收 召唤师, docs/CLASS.md 召唤师): 立约 holds MP and gives way; 共鸣's line: how wide, how often, how hard, when it sweeps, when it is dark
// or slack, through a wall's edge and a door; 替身: safe, heavy, nobody to change with; another branch, or none, has none of it.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bondName, heldShare, linesNow, mpCap, nextOut } from '../../src/logic/bond';
import { spiritsOut } from '../../src/logic/spirits';
import { setCrystal } from '../../src/logic/crystal';
import { inp, press } from '../../src/logic/input';
import { plainDmg } from '../../src/logic/damage';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { castable } from '../../src/logic/possess';
import { magePick } from '../../src/logic/mageBot';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = DEFAULT_DATA.branches.summon.core!.bond!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { h().mp = Math.max(h().mp, mpCap(h())); h().cds[k] = 0; press(k); steps(1); expect(h().mkey).toBe(k); };
const call = (k: string): void => { const n = W.hero!.cast; cast(k); until(() => spiritsOut().some((q) => q.cast > n), 1); until(free, 1); };
const poke = (m: Mon): void => { h().cast++; hitTarget(h(), m, { mult: 0.01, stun: 0.1, knock: 0, stop: 0 }, h().x, 'atk1'); };
/** The 精灵 stand where they are told and do nothing of their own: only the line is left. */
const pin = (...at: [number, number][]): void => { at.forEach(([x, y], i) => Object.assign(spiritsOut()[i], { x, y, z: 0, act: null, next: 99, rest: true, M: { ...spiritsOut()[i].M, speed: 1e-6 } })); steps(1); };
const line = (): number => runStats().moves[bondName()]?.dmg ?? 0, B = () => runStats().branch;
const summoner = (b: 'summon' | 'element' | null = 'summon'): void => { save.branch = b; if (b) setBranch(b); steps(1); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); summoner(); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('立约', () => {
  it('they stay, whatever the time, and each holds 15% of the MP; the hero has no more than what is left', () => {
    const all = h().maxMp; expect(mpCap(h())).toBe(all); call('salamander'); expect(heldShare()).toBeCloseTo(0.15); expect(mpCap(h())).toBe(Math.round(all * 0.85)); expect(h().mp).toBeLessThanOrEqual(mpCap(h()));
    call('iceWolf'); expect(mpCap(h())).toBe(Math.round(all * 0.7)); expect(h().maxMp).toBe(all); steps(15 * 60); expect(spiritsOut()).toHaveLength(2);
    setAttrs({ matk: 100, mp: 400, mpRegen: 500 }); steps(200); expect(h().mp).toBe(mpCap(h())); // it fills up to there, no further
  });
  it('no room for another: the first come goes; there is no other limit', () => {
    for (let i = 0; i < 6; i++) call(i ? 'salamander' : 'iceWolf'); expect(spiritsOut()).toHaveLength(6); expect(heldShare()).toBeCloseTo(0.9); expect(nextOut()).toBe(spiritsOut()[0]);
    const [a, b] = spiritsOut(); expect(a.src).toBe('iceWolf'); setCrystal(3); call('salamander'); expect(spiritsOut()).toHaveLength(6); expect(spiritsOut()).not.toContain(a); expect(spiritsOut()[0]).toBe(b); expect(heard).toContain('partWays');
    W.D.skills.salamander.spirit!.hold = 0.01; W.D.skills.iceWolf.spirit!.hold = 0.01; for (const q of spiritsOut()) q.M = { ...q.M, hold: 0.01 }; for (let i = 0; i < 6; i++) call('salamander'); expect(spiritsOut()).toHaveLength(12);
  });
  it('held full, a skill the full crystal pays for still goes out; one that is not paid for does not', () => {
    for (let i = 0; i < 6; i++) { setCrystal(3); call('salamander'); } h().mp = 0; setCrystal(0); h().cds.starcall = 0; press('starcall'); steps(1); expect(h().mkey).not.toBe('starcall'); steps(20);
    setCrystal(3); press('starcall'); steps(1); expect(h().mkey).toBe('starcall'); expect(h().mp).toBeLessThan(S.starcall.mp); expect(h().mp).toBeGreaterThan(0); // (only what came back meanwhile)
  });
  it('through a door with him; the hero fallen, all are gone and the MP is his again', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 20, cleared: 5 }); fixSave(); setAttrs({}); game.dungeon = 0; startDojo('town', true); setHeroLv(20); summoner(); clearPosts(); steps(2);
    const m = foe(400); call('salamander'); call('salamander'); poke(m); steps(20); game.dojo = null; enterRoom(1); expect(spiritsOut()).toHaveLength(2); const n = B().sweepHits; for (let i = 0; i < 30; i++) steps(1); expect(B().sweepHits).toBe(n);
    for (const L of linesNow()) { expect(L.lit).toBe(false); expect(Number.isFinite(L.len)).toBe(true); } h().dead = true; steps(1); expect(spiritsOut()).toHaveLength(0); expect(mpCap(h())).toBe(h().maxMp); h().dead = false;
  });
  it('of no branch, or an 元素师: twelve seconds, nothing held, no line', () => {
    for (const b of [null, 'element'] as const) { summoner(b); setAttrs({ matk: 100, mp: 400 }); save.bar[9] = 'salamander'; const m = foe(360); call('salamander'); expect(heldShare()).toBe(0); expect(mpCap(h())).toBe(h().maxMp); poke(m); steps(60); expect(linesNow()).toEqual([]); expect(line()).toBe(0); steps(12 * 60); expect(spiritsOut()).toHaveLength(0); W.ents = []; }
  });
});

describe('共鸣', () => {
  it('whoever is on the line takes a small blow every 0.35 s; beside it, nobody; the depth of the room counts for more', () => {
    call('salamander'); const on = foe(360), low = foe(360, 222 + (8 + on.w / 2) * 0.35 + 1), past = foe(470); pin([420, 222]); poke(past); const one = plainDmg(C.hit.mult!, 'mag', 0); steps(1); expect(on.maxHp - on.hp).toBe(one); expect(low.hp).toBe(low.maxHp); const far = past.hp; expect(past.maxHp - far).toBeLessThan(one);
    steps(105); expect(on.maxHp - on.hp).toBe(one * 6); /* 0, 0.35, … 1.75 s */ expect(past.hp).toBe(far); expect(B().lineHits).toBe(6); expect(B().sweepHits).toBe(0); expect(B().lineDmg).toBe(one * 6);
  });
  it('each one more of a kind: wider by 2 to a side, 12% harder, the 精灵 too; two kinds are two lines, each with its own time', () => {
    const m = foe(360); call('salamander'); call('salamander'); call('salamander'); pin([400, 222], [420, 222], [440, 222]); poke(m); const hp = m.hp; expect(linesNow()).toHaveLength(1); expect(linesNow()[0]).toMatchObject({ n: 3, half: 12, lit: true, slack: false }); expect(linesNow()[0].len).toBeCloseTo(140, 0);
    steps(1); expect(hp - m.hp).toBe(plainDmg(C.hit.mult!, 'mag', 0.24)); const part = skillInfo('salamander')!.parts[0]; expect(part.dmg).toBe(plainDmg(S.salamander.spirit!.hit.mult!, 'mag', 0.24));
    call('iceWolf'); pin([400, 222], [420, 222], [440, 222], [430, 222]); steps(30); poke(m); const n = B().lineHits; steps(21); expect(linesNow()).toHaveLength(2); expect(linesNow()[1]).toMatchObject({ n: 1, half: 8 }); expect(B().lineHits - n).toBe(2);
  });
  it('swept over them it is twice as hard; run along it, or stand still, it is not', () => {
    const m = foe(330, 222); call('salamander'); pin([420, 222]); const sweeps = (): number => B().sweepHits; h().y = 180; steps(2); poke(m); inp.pad = { x: 0, y: 1, run: false }; // down the room, across whom he fights
    let got = 0; for (let i = 0; i < 80 && !got; i++) { poke(m); const hp = m.hp; steps(1); got = hp - m.hp; } expect(got).toBe(plainDmg(C.hit.mult! * C.sweep, 'mag', 0)); expect(sweeps()).toBe(1); expect(heard).toContain('pluck');
    inp.pad = null; steps(40); h().y = 222; steps(30); const n = sweeps(); poke(m); steps(60); expect(sweeps()).toBe(n); inp.pad = { x: 1, y: 0, run: true }; poke(m); steps(24); expect(sweeps()).toBe(n); // stood still; along it
  });
  it('he stands still: however the 精灵 leap and run about with the line, it only lies there', () => {
    const l = [foe(370), foe(400, 232), foe(430, 214)]; for (const k of ['salamander', 'salamander', 'iceWolf', 'iceWolf']) call(k); steps(60); const n = B().sweepHits, hits = B().lineHits; for (let i = 0; i < 12; i++) { poke(l[i % 3]); steps(50); } expect(B().lineHits - hits).toBeGreaterThan(50); expect(B().sweepHits).toBe(n);
  });
  it('a 闪现 across them passes nobody by', () => { const m = foe(345, 240); call('salamander'); pin([345, ROOM.bot]); Object.assign(h(), { x: 290, y: 212 }); steps(2); poke(m); expect(line()).toBe(0); cast('blink'); steps(12); expect(h().x).toBeGreaterThan(395); expect(B().sweepHits).toBeGreaterThan(0); });
  it('two seconds without a blow of his own: dark, and so do its own blows not keep it lit; too long: slack', () => {
    const m = foe(360); call('salamander'); pin([420, 222]); poke(m); steps(110); expect(linesNow()[0].lit).toBe(true); steps(20); expect(linesNow()[0].lit).toBe(false); const hp = m.hp; steps(120); expect(m.hp).toBe(hp);
    poke(m); steps(1); expect(m.hp).toBeLessThan(hp); pin([300 + C.far + 5, 222]); poke(m); const now = m.hp; expect(linesNow()[0].slack).toBe(true); steps(40); expect(m.hp).toBe(now);
  });
  it('a boss takes it too, is not pushed about by it, and its wind-up goes on; nobody up in the air', () => {
    const b = foe(360, 222, 'boss'); call('salamander'); pin([430, 222]); b.foe = { act: true } as Mon['foe']; poke(b); go(b, 'wind'); b.mv = 'sweep'; b.kb = 0; const hp = b.hp, x = b.x; steps(4); expect(b.hp).toBeLessThan(hp); expect(b.state).toBe('wind'); expect(b.kb).toBeFalsy(); expect(Math.abs(b.x - x)).toBeLessThan(1);
    W.ents = []; const m = foe(360); m.z = C.top + 5; m.vz = 0; poke(m); const was = m.hp; m.state = 'idle'; steps(1); expect(m.hp).toBe(was);
  });
  it('a boss standing about is not made to flinch by it, nor by the 精灵: his next move is no later for it; the hero\'s own hand does', () => {
    const b = foe(360, 222, 'boss'); call('salamander'); call('iceWolf'); poke(b); go(b, 'idle'); b.foe = { act: false } as Mon['foe']; b.cd = 0.2; const hp = b.hp; let flinched = false; for (let i = 0; i < 100; i++) { steps(1); flinched ||= b.state === 'flinch' || b.cd > 0.2; } expect(b.hp).toBeLessThan(hp); expect(runStats().moves.salamander.dmg + line()).toBeGreaterThan(0); expect(flinched).toBe(false); poke(b); expect(b.state).toBe('flinch');
  });
  it('a boss who holds his hand out is not answered by the line, whatever the hero steps out of the way with; by the hero\'s own hand he is', () => {
    const b = foe(360, 222, 'boss', 'reynard'); call('salamander'); pin([420, 222]); poke(b); go(b, 'pause' as Mon['state']); b.pc = h().cast; b.struck = false; b.pn = 0; b.st = 0.6; /* past the grace */ game.dojo = null; game.dungeon = save.cleared = 5; h().cast += 2; const hp = b.hp; steps(4); expect(b.hp).toBeLessThan(hp); expect(b.struck).toBe(false); poke(b); expect(b.struck).toBe(true);
  });
  it('off the picture and at the walls it is a line like any other', () => { for (const x of [ROOM.w - 22, 22]) { h().x = x; call('salamander'); const m = foe(x); poke(m); steps(90); for (const L of linesNow()) for (const q of L.on) { expect(q.x).toBeGreaterThan(0); expect(q.x).toBeLessThan(ROOM.w); } expect(Number.isFinite(m.hp)).toBe(true); W.ents = []; } });
});

describe('where they stand', () => {
  it('three of a kind beside one another, more behind; the two kinds apart; all beyond whom he fights', () => {
    const m = foe(380); for (let i = 0; i < 6; i++) { setCrystal(3); call(i % 2 ? 'iceWolf' : 'salamander'); } for (let i = 0; i < 4; i++) { poke(m); steps(30); } const at = spiritsOut().map((q) => (q.act ? null : [q.x, q.y])).filter((p) => !!p); expect(at.length).toBeGreaterThan(2);
    for (const [i, a] of at.entries()) { expect(a[0]).toBeGreaterThan(m.x); for (const b of at.slice(i + 1)) expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBeGreaterThan(5); }
  });
  it('a step past his middle and back sets nobody running; well past, or for a while, they change sides', () => {
    const m = foe(380); call('salamander'); poke(m); steps(80); const q = spiritsOut()[0]; expect(q.x).toBeGreaterThan(m.x); q.act = null; q.next = 99; const x = q.x;
    h().x = m.x + m.w / 2 + 8; steps(15); expect(q.x).toBeCloseTo(x, 0); h().x = 330; steps(10); expect(q.x).toBeCloseTo(x, 0); // to and fro
    h().x = m.x + m.w / 2 + 8; poke(m); steps(80); expect(q.x).toBeLessThan(m.x); h().x = 330; poke(m); steps(60); expect(q.x).toBeGreaterThan(m.x);
  });
});

describe('替身', () => {
  it('the farthest on the side he faces; they change places; he cannot be hurt; all on the way take a heavy blow, once', () => {
    const near = foe(340), far = foe(420), out = foe(500), beside = foe(380, 250); call('salamander'); call('salamander'); call('iceWolf'); pin([360, 222], [460, 230], [240, 222]); const mp = h().mp = 100; h().cds.trade = 0; press('trade'); steps(2); expect(h().mkey).toBe('trade'); expect(statusOf(h())).toBe('inv'); expect(mp - h().mp).toBeCloseTo(10, 0);
    until(() => B().trades === 1, 0.3); expect(h().x).toBeCloseTo(460, 3); expect(h().y).toBeCloseTo(230, 3); expect(h().face).toBe(-1) /* turned to whom he went through (BACKLOG 258) */; expect(spiritsOut()[1].x).toBeCloseTo(300, 3); expect(spiritsOut()[1].y).toBeCloseTo(222, 3); const one = plainDmg(S.trade.trade!.mult!, 'mag', 0);
    for (const m of [near, far]) expect(m.maxHp - m.hp).toBe(one); for (const m of [out, beside]) expect(m.hp).toBe(m.maxHp); until(free, 1); expect(runStats().moves.trade.dmg).toBe(one * 2); expect(heard).toContain('trade'); expect(h().cds.trade).toBeGreaterThan(2);
  });
  it('the way held picks the side; nobody on it: the nearest', () => {
    call('salamander'); call('iceWolf'); pin([420, 222], [220, 222]); inp.pad = { x: -1, y: 0, run: false }; cast('trade'); inp.pad = null; until(() => B().trades === 1, 0.3); expect(h().x).toBeCloseTo(220, 3); until(free, 1); // 420 and 300 now, both to the right
    h().face = -1; h().cds.trade = 0; cast('trade'); until(() => B().trades === 2, 0.3); expect(Math.abs(h().x - 300)).toBeLessThan(4); // (it had begun to walk)
  });
  it('it breaks a boss\'s wind-up', () => { const b = foe(380, 222, 'boss'); call('salamander'); pin([460, 222]); b.foe = { act: true } as Mon['foe']; go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; cast('trade'); until(() => B().trades === 1, 0.3); expect(b.state).toBe('interrupted'); });
  it('nobody to change with: nothing happens, no MP, no cooldown; with one of twelve seconds it works', () => {
    expect(castable('trade')).toBe(false); const mp = h().mp; press('trade'); steps(3); expect(h().state).toBe('idle'); expect(h().mp).toBeGreaterThanOrEqual(mp); expect(h().cds.trade ?? 0).toBe(0); call('salamander'); expect(castable('trade')).toBe(true);
  });
  it('the line does not count the jump as a sweep', () => { const m = foe(380); call('salamander'); pin([460, 222]); poke(m); steps(30); const n = B().sweepHits; cast('trade'); steps(12); expect(B().sweepHits).toBe(n); });
});

describe('what is said of it, the bot, the save', () => {
  it('the skill says what it holds and that it stays, for a 召唤师 only', () => {
    const t = (k: string): string[] => skillInfo(k as never)!.lines.map((l) => l.text); expect(t('salamander')).toEqual(expect.arrayContaining(['占着 15% 的魔力', '一直跟着你。'])); expect(t('trade')).toEqual(expect.arrayContaining(['换的那一下无敌。', '中间的线绷紧，算重击，能打断首领。', '没有精灵，放不出来。', '无敌：0–0.2 秒']));
    summoner('element'); expect(t('salamander')).toContain('留 9 秒。'); expect(t('salamander')).not.toContain('一直跟着你。'); expect(t('salamander').some((l) => l.startsWith('占着'))).toBe(false);
  });
  it('the passives and the HUD\'s status, with their numbers', () => {
    expect(passiveInfo('summon', '立约')!.lines.map((l) => l.text)).toContain('精灵一直跟着你，每只占 15% 魔力。'); expect(passiveInfo('summon', '共鸣')!.lines.map((l) => l.text)).toEqual(expect.arrayContaining(['线扫过去，伤害 ×2.5。', '同一种多一只，伤害 +12%。', '你 2 秒没打中人，线就暗下去。']));
    expect(statusInfo({ id: 'spirits' })).toBeNull(); for (let i = 0; i < 5; i++) call('salamander'); call('iceWolf'); expect(statusInfo({ id: 'spirits' })!.lines.map((l) => l.text)).toEqual(['身边 6 只，占着 90% 的魔力。', '火蜥蜴 5 只：伤害 +48%。', '再召，最早来的火蜥蜴会让位。']);
  });
  it('the bot calls two 火蜥蜴 and a 冰狼, goes on to 60% and stops; it changes places when somebody stands between', () => {
    const m = foe(380), got: string[] = [], later = (): void => { for (const k of ['thunderbird', 'stoneGolem', 'chord']) h().cds[k] = 9; }; /* BACKLOG 260 */ for (let i = 0; i < 8; i++) { later(); h().mp = mpCap(h()); for (const k of ['salamander', 'iceWolf']) h().cds[k] = 0; h().cds.trade = 9; const k = magePick(h()); if (k !== 'salamander' && k !== 'iceWolf') break; got.push(k); call(k); } expect(got.slice(0, 3)).toEqual(['salamander', 'salamander', 'iceWolf']); expect(got).toHaveLength(4);
    h().mp = mpCap(h()); h().cds.trade = 0; pin([460, 222], [440, 222], [450, 222], [430, 222]); expect(magePick(h())).toBe('trade'); m.x = 520; expect(magePick(h())).not.toBe('trade');
  });
  it('version 25 goes up unchanged but for its number', () => { const r = { v: 25, slots: [{ cls: 'mage', branch: 'element' }], rev: 3 }; expect(upgrade(r, 25)).toEqual({ ...r, v: SAVE_VERSION }); });
});
