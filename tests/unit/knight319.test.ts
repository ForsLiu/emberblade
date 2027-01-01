// BACKLOG 319 (SPEC M11 7., 验收·六个基础技能): a 骑士's 破甲斩, 审讯锁链, 龙息 and 龙突 by real presses; where they come from; 霸体 as statusOf says; the skill info.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, ROOM_EDGE, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { knows, learned, learnedSkills } from '../../src/logic/absorb';
import { coreSkill } from '../../src/logic/chapter';
import { tidyLayout } from '../../src/logic/skillbar';
import { barName } from '../../src/logic/branch';
import { multiHits, skillInfo } from '../../src/logic/skillInfo';
import { statusOf } from '../../src/logic/status';
import { dojoStats } from '../../src/logic/dojoStats';
import { defLeft, has } from '../../src/logic/afflict';
import { faithTime } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { haulNow, resetHaul } from '../../src/logic/haul';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, HP = 1e7, FOUR = ['sunder', 'chains', 'dragonBreath', 'dragonRush'] as const;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!;
function hall(all = true, lv = 20): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(lv); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: all }); save.bar = tidyLayout();
  for (const e of posts()) e.remove = true; steps(1); h().x = 300; h().inv = 0; h().maxHp = h().hp = 1e6;
}
function foe(dx: number, kind: MonKind = 'skeleton', bid?: string, dy = 0): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const use = (k: string): void => { const c = h().cast; h().cds[k] = 0; h().mp = h().maxMp; press(k as never); until(() => h().cast > c); };
const lost = (m: Mon): number => HP - m.hp;
const hitsOf = (k: string): number => dojoStats().moves[k]?.hits ?? 0;
const off = (m: Mon): number => (m.x - h().x) * h().face;
const held = (m: Mon): boolean => has(m, 'bind');
/** A boss about to strike. */
const winding = (dx: number): Mon => { const b = foe(dx, 'boss', 'hawk'); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; return b; };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; game.doorOpen = false; W.D = clone(DEFAULT_DATA); });

describe('where they come from', () => {
  it('Lv6 and Lv9; the star cores of 大工头 and 鲍尔, known from Lv13 and Lv17; of no other class', () => {
    expect(['foreman', 'baul'].map((b) => coreSkill(D.bosses[b], null, 'knight'))).toEqual(['chains', 'dragonRush']);
    hall(false, 5); expect(learnedSkills()).toEqual(['guard', 'bash', 'lightHammer']); setHeroLv(6); expect(learned('sunder')).toBe(true); setHeroLv(8); expect(learned('dragonBreath')).toBe(false); setHeroLv(9); expect(learned('dragonBreath')).toBe(true);
    save.cleared = 4; expect([learned('chains'), knows('chains'), learned('dragonRush')]).toEqual([true, false, false]); setHeroLv(13); expect(knows('chains')).toBe(true); save.cleared = 5; setHeroLv(16); expect([learned('dragonRush'), knows('dragonRush')]).toEqual([true, false]); setHeroLv(17); expect(knows('dragonRush')).toBe(true);
    for (const c of ['swordsman', 'gunner', 'mage', 'assassin']) { setClass(c); setHeroLv(50); for (const k of FOUR) expect(learned(k), c + k).toBe(false); }
  });
  it('the skill info, as the fight reads it', () => {
    const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text), parts = (k: string): unknown => skillInfo(k)!.parts.map((p) => [p.part, p.mult, p.n]), fai = heroStats().fai, n = (v: number): string => String(Number(v.toFixed(2)));
    expect(FOUR.map(barName)).toEqual(['破甲', '锁链', '龙息', '龙突']);
    expect(text('sunder')).toEqual(expect.arrayContaining(['惩戒骑士的基础技能 · 剑盾 · 物理', '一剑劈开铠甲。'])); expect(text('sunder').some((l) => /^防御降低 [\d.]+%，[\d.]+ 秒。$/.test(l) && l.includes(`，${n(faithTime(8, fai))} 秒`))).toBe(true); expect(parts('sunder')).toEqual([['伤害', 2.4, 1]]);
    expect(text('chains')).toEqual(expect.arrayContaining(['惩戒骑士的基础技能 · 惩戒 · 物理', '甩出三条铁链，锁住面前一片。', '小怪拽到跟前。', `锁住 ${n(faithTime(1.5, fai))} 秒，精英 ${n(faithTime(1.5, fai) * 0.5)} 秒。`, '首领拽不动，也锁不住。']));
    expect(text('dragonBreath')).toEqual(expect.arrayContaining(['龙骑士的基础技能 · 龙 · 物理', '盾上的龙鳞喷一口火。'])); expect(text('dragonBreath').some((l) => l.startsWith('灼烧：每跳'))).toBe(true); expect(parts('dragonBreath')).toEqual([['喷火', 0.36, 5]]);
    expect(text('dragonRush')).toEqual(expect.arrayContaining(['龙骑士的基础技能 · 龙 · 物理', '拧着剑往前钻。', '最后一下算重击，能打断首领。'])); expect(parts('dragonRush')).toEqual([['钻', 0.55, 4], ['收尾', 1.4, 1]]);
  });
});

describe('破甲斩', () => {
  it('0.2 s in, as far as 62; what it strikes has its defenses down for 8 s, with 信仰 on it; a boss too', () => {
    const a = foe(50), b = foe(40, 'boss', 'hawk'), far = foe(90), side = foe(40, 'skeleton', undefined, 24); use('sunder'); until(() => lost(a) > 0); expect(Math.abs(h().mt - 0.2)).toBeLessThan(0.02); expect([lost(b) > 0, lost(far), lost(side)]).toEqual([true, 0, 0]);
    expect(defLeft(a)).toBeLessThanOrEqual(0.5); expect([has(a, 'break'), has(b, 'break')]).toEqual([true, true]); for (const m of [a, b]) expect(m.fx!.break!.time).toBeCloseTo(faithTime(W.D.skills.sunder.hits![0].secs!, heroStats().fai), 5);
    const first = lost(a); until(free); a.x = h().x + 50; secs(0.6); use('sunder'); until(() => lost(a) > first); expect(lost(a) - first).toBeGreaterThan(first);
  });
  it('a 重击: it breaks a boss\'s wind-up', () => { const b = winding(50); use('sunder'); until(() => b.state === 'interrupted', 1); });
});

describe('审讯锁链', () => {
  it('three rows at once: all before him as far as 190, in to right before him, nobody pushed off, none behind him', () => {
    const at = [30, 90, 130, 185].map((x, i) => foe(x, 'skeleton', undefined, [0, 30, -30, 8][i])), out = foe(215), back = foe(-40); use('chains'); until(() => lost(at[0]) > 0); expect(Math.abs(h().mt - 0.18)).toBeLessThan(0.02); expect([...at.map((m) => lost(m) > 0), lost(out), lost(back)]).toEqual([true, true, true, true, 0, 0]);
    expect(haulNow().on).toHaveLength(4); secs(0.35); expect(at.every(held)).toBe(true); const K = D.skills.chains.haul!; expect(Math.abs(off(at[0]) - 30)).toBeLessThan(4); at.slice(1).forEach((m, i) => expect(Math.abs(off(m) - (K.to + K.gap * (i + 1))), `${i}`).toBeLessThan(8)); expect(hitsOf('chains')).toBe(4);
    hall(); h().y = ROOM.top + 4; const in_ = foe(100, 'skeleton', undefined, 40), wide = foe(100, 'skeleton', undefined, 52); use('chains'); until(free); expect([lost(in_) > 0, lost(wide)]).toEqual([true, 0]);
  });
  it('held so long: 1.5 s the small, half of it an elite, with 信仰; neither walks nor strikes meanwhile', () => {
    const a = foe(80), e = foe(100, 'golem', undefined, 20); use('chains'); until(() => held(a)); const full = faithTime(1.5, heroStats().fai); expect(a.fx!.bind!.time).toBeCloseTo(full, 5); expect(e.fx!.bind!.time).toBeCloseTo(full * 0.5, 5);
    secs(0.3); a.foe = undefined; a.cd = 0; const x = a.x; let n = 0; while (held(a)) { expect(a.state).not.toBe('wind'); tick(STEP); if (n++ > 200) throw new Error('for ever'); } expect(Math.abs(a.x - x)).toBeLessThan(3);
  });
  it('an elite comes half the way; in 霸体 it stays; a boss neither comes nor is held', () => {
    const e = foe(160, 'golem'), b = foe(150, 'boss', 'hawk', 20), bx = b.x; use('chains'); until(() => lost(e) > 0); secs(0.3); const near = 40 + e.w / 2; expect(off(e)).toBeCloseTo(160 - (160 - near) / 2, 0); expect([lost(b) > 0, held(b)]).toEqual([true, false]); expect(Math.abs(b.x - bx)).toBeLessThan(25);
    hall(); const g = foe(160, 'golem'); g.brkCd = 99; use('chains'); until(() => h().mt > 0.14); g.foe = undefined; go(g, 'wind'); g.mv = Object.keys((W.D.monsters.golem as unknown as { attacks: object }).attacks)[0]; expect(statusOf(g)).toBe('armor'); until(() => lost(g) > 0); const x = g.x; secs(0.25); expect(Math.abs(g.x - x)).toBeLessThan(2); expect(held(g)).toBe(false);
  });
  it('through no shut door; open, it reaches', () => {
    const at = (open: boolean): number => { hall(); game.doorOpen = open; h().x = DOOR_STOP - 70; h().face = 1; const m = foe(0); m.x = Math.min(ROOM.w - ROOM_EDGE, DOOR_STOP + 40); use('chains'); game.doorOpen = open; until(free); return lost(m); };
    expect(at(false)).toBe(0); expect(at(true)).toBeGreaterThan(0);
  });
  it('ten of them at once: no two end up on one spot', () => {
    const l = Array.from({ length: 10 }, (_, i) => foe(150 + (i % 3) * 8, 'skeleton', undefined, (i % 2) * 3)); use('chains'); until(() => lost(l[0]) > 0); secs(0.3); const x = l.map(off).sort((a, b) => a - b); expect(x[0]).toBeGreaterThan(20); expect(x[9] - x[0]).toBeGreaterThan(60); for (let i = 1; i < 10; i++) expect(x[i] - x[i - 1], `${i}`).toBeGreaterThan(3);
  });
  it.each([[20, -200, 0], [3, -50, 9], [1.5, -20, 9], [1, -20, 3]])('one in the air (%i px up) is struck, not hauled, before or after it lands', (z, vz, juggle) => {
    const m = foe(170), q = foe(150, 'skeleton', undefined, 20); use('chains'); until(() => h().mt > 0.16); Object.assign(m, { state: 'air', st: 0, z, vz, juggle }); let most = 0, x = m.x; for (let i = 0; i < 60; i++) { tick(STEP); most = Math.max(most, Math.abs(m.x - x)); x = m.x; } expect(lost(m)).toBeGreaterThan(0); expect(most).toBeLessThan(6); expect(off(m)).toBeGreaterThan(140); expect(held(m)).toBe(false); expect(off(q)).toBeLessThan(60);
  });
  it('thrown up on the way in, it is off the chain; another run: nobody on one', () => {
    const m = foe(180); use('chains'); until(() => haulNow().on.length > 0); secs(0.05); hitTarget(h(), m, { mult: 0.1, lift: 120, knock: 0 }, m.x - 1); expect(m.state).toBe('air'); until(() => !haulNow().on.length, 0.15); const x = m.x; secs(1); expect(Math.abs(m.x - x)).toBeLessThan(40);
    hall(); foe(100); use('chains'); until(() => haulNow().on.length > 0); resetHaul(); expect(haulNow().on).toHaveLength(0);
  });
  it('up and down the room too: eight of them as far off as 40, and 横扫 has them all; an elite half of it', () => {
    h().y = 222; const l = [-36, -28, -18, -6, 8, 20, 30, 36].map((dy, i) => foe(60 + i * 15, 'skeleton', undefined, dy)), e = foe(120, 'golem', undefined, 36); use('chains'); until(() => lost(l[0]) > 0); secs(0.3); for (const m of l) expect(Math.abs(m.y - h().y)).toBeLessThanOrEqual(10.01); expect(e.y - h().y).toBeCloseTo(23, 0);
    until(free); const was = l.map(lost); use('swath'); until(free); expect(l.every((m, i) => lost(m) > was[i])).toBe(true);
  });
  it('a 修炼场 post that is not to be moved stays; facing the other way it is the same', () => { h().face = -1; const a = foe(-120), s = foe(-100); s.km = 0; use('chains'); until(() => lost(a) > 0); const x = s.x; secs(0.3); expect(off(a)).toBeLessThan(60); expect(Math.abs(s.x - x)).toBeLessThan(6); });
});

describe('龙息', () => {
  it('five ticks of 0.45 along the row, from right against him to 116, and whoever it strikes burns as ever', () => {
    const near = foe(4), a = foe(60, 'golem'), b = foe(135), c = foe(60, 'skeleton', undefined, 30); a.km = 0; const x = a.x; use('dragonBreath'); while (!free()) { tick(STEP); a.x = x; } expect(hitsOf('dragonBreath')).toBeGreaterThanOrEqual(5); expect([lost(b), lost(c)]).toEqual([0, 0]); expect(lost(near)).toBeGreaterThan(0);
    expect(multiHits(D.skills.dragonBreath.multi!)).toBe(5); expect(a.fx!.burn!.src).toBe('dragonBreath'); expect(a.fx!.burn!.time - a.fx!.burn!.age).toBeLessThanOrEqual(faithTime(D.status.burn.time, heroStats().fai)); const was = lost(a); secs(1); expect(lost(a)).toBeGreaterThan(was); secs(3); expect(has(a, 'burn')).toBe(false);
  });
});

describe('龙突', () => {
  it('170 px on, through whoever stands there, a boss too; the last blow reaches back over all of them, and is a 重击', () => {
    const a = foe(50), b = winding(90); use('dragonRush'); const x = h().x; until(() => h().mt >= 0.43); expect(Math.abs(h().x - x - 170)).toBeLessThan(12); expect(h().x).toBeGreaterThan(b.x); expect([lost(a) > 0, lost(b) > 0, b.state]).toEqual([true, true, 'wind']); const was = lost(a); until(() => b.state === 'interrupted', 0.5); expect(lost(a)).toBeGreaterThan(was);
  });
  it('whoever stood behind him from the first is not in it', () => { const m = foe(-60); use('dragonRush'); until(free); expect(lost(m)).toBe(0); });
  it('it stops at the wall and at the shut door, and what it passed is still struck, nobody behind where he began', () => {
    for (const face of [1, -1]) { hall(); h().face = face; h().x = face > 0 ? DOOR_STOP - 80 : 80; const m = foe(30 * face), back = foe(-70 * face); use('dragonRush'); until(free); expect(Math.abs(h().x - (face > 0 ? DOOR_STOP : ROOM_EDGE))).toBeLessThan(1); expect([lost(m) > 0, lost(back)]).toEqual([true, 0]); }
  });
});

describe('霸体', () => {
  it.each([['chains', 0.1, 0.3], ['dragonRush', 0.06, 0.42]] as const)('%s from %f to %f s: struck inside, he goes on; before and after it, and in the other two, he does not', (k, from, to) => {
    for (const t of [from + 0.03, to - 0.03]) { hall(); const m = foe(300); use(k); until(() => h().mt >= t); expect(statusOf(h())).toBe('armor'); hitTarget(m, h(), { mult: 0.01, stun: 0.3 }, m.x); steps(1); expect(h().state).toBe('move'); }
    hall(); const m = foe(300); use(k); until(() => h().mt >= to + 0.03); expect(statusOf(h())).toBeNull(); hitTarget(m, h(), { mult: 0.01, stun: 0.3 }, m.x); steps(1); expect(h().state).toBe('hurt');
    for (const q of ['sunder', 'dragonBreath']) { hall(); use(q); while (h().state === 'move') { expect(statusOf(h())).toBeNull(); tick(STEP); } }
  });
});
