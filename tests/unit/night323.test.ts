// BACKLOG 323 (SPEC M11 9., 验收·惩戒骑士): 化身 by real presses: only with the box full; what goes off round him and what was on the shield; the 夜罚者's own moves, harder and wider and without a shield; the box
// running out and put back into; himself again; 开匣; rooms, falls, bosses who speak; the bots; the boxes of words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { hooks, newSave, save, W, game } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, nextWave, resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict } from '../../src/logic/afflict';
import { boxNow, countSins, setBox, SINS } from '../../src/logic/sins';
import { nightNow, nightReady, nightTick } from '../../src/logic/night';
import { formNow, guardKey } from '../../src/logic/forms';
import { heroMoves } from '../../src/logic/heroClass';
import { frontK } from '../../src/logic/shieldman';
import { rangeK } from '../../src/logic/pace';
import { statusOf } from '../../src/logic/status';
import { castable } from '../../src/logic/possess';
import { barName } from '../../src/logic/branch';
import { giftNow, giftStore } from '../../src/logic/gift';
import { setBranch } from '../../src/logic/branch';
import { heroUp } from '../../src/logic/damage';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { runStats } from '../../src/logic/stats';
import { tidyLayout } from '../../src/logic/skillbar';
import { shieldPick } from '../../src/logic/shieldBot';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, C = D.branches.judge.core!.sins!, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, box = (): number => boxNow()!.v, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(branch: 'judge' | 'paladin' | null = 'judge'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(20); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true }); save.bar = tidyLayout();
  for (const k of ['bash', 'maul', 'sunder', 'chains', 'dragonBreath', 'swath', 'avatar']) if (!save.bar.includes(k)) save.bar[save.bar.findIndex((q) => !['bash', 'maul', 'sunder', 'chains', 'dragonBreath', 'swath', 'avatar', 'guard'].includes(q as string))] = k;
  for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 });
}
function foe(dx: number, kind: MonKind = 'skeleton', dy = 0, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const cast = (k: string): void => { h().cds[k] = 0; h().mp = 1e4; press(k as never); until(() => h().state === 'move'); until(free); };
const give = (m: Mon, n: number): void => { for (const s of SINS.slice(0, n)) afflict(m, s, 'test', 60); };
/** Into the 夜罚者, his hands free again. */
const turn = (): void => { setBox(100); h().cds.avatar = 0; press('avatar'); until(() => !!nightNow()?.on); until(free); setBox(100); };
const key = (k: string): void => { press(k as never); };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { game.god = false; endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('化身', () => {
  it('only with the box full, and not twice: short of it nothing at all happens', () => {
    setBox(99.9); expect([nightReady('avatar'), castable('avatar'), castable('bash')]).toEqual([false, false, true]); key('avatar'); steps(30); expect([h().state, nightNow()!.on, formNow()]).toEqual(['idle', false, null]);
    setBox(100); expect(castable('avatar')).toBe(true); key('avatar'); until(() => nightNow()!.on, 1); expect([castable('avatar'), formNow(), guardKey()]).toEqual([false, 'night', 'nightOpen']); expect(runStats().branch.nights).toBe(1);
  });
  it('all round him struck once, with what was on the shield in it, struck anybody or not; nothing touches him till 0.4 s', () => {
    const near = foe(60, 'golem'), back = foe(-60, 'golem'), far = foe(140, 'golem'); for (const m of [near, back]) m.km = 0; for (const k of ['feeble', 'fear'] as const) afflict(near, k, 'test', 60); giftStore(2, true); const more = giftNow()!.more; expect(more).toBeGreaterThan(0);
    setBox(100); key('avatar'); until(() => h().state === 'move'); let seen = 0; while (h().state === 'move') { const inv = statusOf(h()) === 'inv'; if (h().mt > 0.02 && h().mt < 0.38) { seen++; expect(inv, `${h().mt}`).toBe(true); } if (h().mt > 0.45) expect(inv).toBe(false); steps(1); } expect(seen).toBeGreaterThan(15);
    expect(lost(far)).toBe(0); expect(lost(near) / lost(back)).toBeCloseTo((1 + 2 * (C.up + C.more)) / 1, 1); expect(giftNow()!.v).toBe(0); expect(countSins(back)).toBe(0); /* 虚弱 is the shield's */
    hall(); giftStore(2, true); turn(); expect(giftNow()!.v).toBe(0);
    const blow = (gift: number): number => { hall(); const m = foe(60, 'golem'); m.km = 0; if (gift) giftStore(gift, true); setBox(100); key('avatar'); until(() => nightNow()!.on, 1); return lost(m); }, B = D.skills.avatar.burst!.blast.mult!; expect(blow(2) / blow(0)).toBeCloseTo((B + more) / B, 1); expect(more).toBeGreaterThan(0.5);
  });
  it('普攻, 冲锋, 坠盾 are others; every blow harder, his own skills wider, another branch\'s as it was; no shield before him', () => {
    const before = [heroUp(null, 'atk1'), rangeK('bash'), rangeK('dragonBreath'), frontK(h(), h().x + 50)]; turn();
    for (const k of ['atk1', 'atk2', 'atk3', 'dash', 'air'] as const) expect(heroMoves()[k].name).toBe(D.moves.knight.night[k].name);
    expect(heroUp(null, 'atk1') - before[0]).toBeCloseTo(C.night.up, 9); expect(heroUp(null, 'dragonBreath')).toBe(0); expect([rangeK('bash') / before[1], rangeK('dragonBreath') / before[2], before[3], frontK(h(), h().x + 50)]).toEqual([C.night.big, 1, D.moves.knight.front, 1]);
    const m = foe(50, 'golem'); m.km = 0; const seen: string[] = []; inp.held.atk = true; for (let i = 0; i < 110; i++) { const n = h().state === 'move' ? h().move!.name : ''; if (n && seen.at(-1) !== n) seen.push(n); steps(1); } inp.held.atk = false; expect(seen.slice(0, 3)).toEqual(['夜斩', '反斩', '夜劈']);
  });
  it('掠过 strikes each on its way once; 夜坠 all round where he lands', () => {
    turn(); const a = foe(60, 'golem'), b = foe(95, 'golem'); for (const m of [a, b]) m.km = 0; inp.pad = { x: 1, y: 0, run: true }; until(() => h().state === 'run'); key('atk'); until(() => h().move?.name === '掠过', 1); inp.pad = null; until(free);
    expect(lost(a)).toBeGreaterThan(0); expect(lost(a)).toBe(lost(b)); expect(runStats().moves.dash.uses).toBe(1);
    hall(); turn(); const c = foe(-45, 'golem'); c.km = 0; key('jump'); until(() => h().z > 30, 1); key('atk'); until(() => h().move?.name === '夜坠', 1); until(free); expect(lost(c)).toBeGreaterThan(0);
  });
});

describe('the box as the 夜罚者', () => {
  it('runs out at so much a second; 夜劈 puts back for what is against them, 夜斩 does not; it stops while a boss speaks', () => {
    turn(); const v = box(); secs(1); expect(v - box()).toBeCloseTo(C.night.leak, 1);
    const m = foe(50, 'golem'); m.km = 0; give(m, 5); const gain = (i: 1 | 3): number => { const was = box(), b = D.moves.knight.night[`atk${i}`].hits![0]; hitTarget(h(), m, b, h().x, `atk${i}`, ++h().cast); return box() - was; }; setBox(40); expect([gain(1), gain(3)]).toEqual([0, 5 * C.box.each]);
    m.remove = true; const boss = foe(200, 'boss', 0, 'reynard'); go(boss, 'pause'); const w = box(); steps(5); expect(box()).toBe(w);
  });
  it('empty: himself again once the move under way is over, 0.3 s untouched, his shield up at once', () => {
    turn(); setBox(2); key('atk'); until(() => h().state === 'move'); inp.held.atk = true; until(() => box() === 0, 1); expect([h().move!.name, nightNow()!.on]).toEqual(['夜斩', true]); until(() => !nightNow()!.on, 1); inp.held.atk = false;
    expect(h().move?.name ?? '').not.toMatch(/夜斩|反斩|夜劈/); expect(statusOf(h())).toBe('inv'); secs(C.night.back + 0.05); expect(statusOf(h())).toBe(null); until(free);
    expect([formNow(), frontK(h(), h().x + 9), h().cds.guard]).toEqual([null, D.moves.knight.front, 0]); inp.held.guard = true; key('guard'); steps(2); expect(h().state).toBe('guard');
  });
  it('run out in the middle of a blow, the skill pressed next is no wider than his own', () => { const own = rangeK('bash'); turn(); expect(rangeK('bash')).toBeCloseTo(own * C.night.big, 9); key('atk'); until(() => h().state === 'move', 1); setBox(0.1); steps(2); expect(box()).toBe(0); expect([nightNow()!.on, rangeK('bash')]).toEqual([true, own]); });
  it('an unbroken chain of 普攻 does not keep him in it', () => { turn(); setBox(6); inp.held.atk = true; until(() => !nightNow()!.on, 2); });
  it('开匣: 举盾\'s key; it costs, cools for itself, is a 重击 that draws, and the last drop pays for it', () => {
    turn(); const K = D.moves.knight.nightOpen, m = foe(-70, 'golem'); m.km = 0; give(m, 1); setBox(60); key('guard'); until(() => h().mkey === 'nightOpen', 1); expect(h().cds.guard).toBeCloseTo(K.cd, 1); expect(box()).toBeLessThan(41); until(() => lost(m) > 0, 1); expect(countSins(m)).toBe(1); until(free); expect(runStats().branch.opens).toBe(1);
    key('guard'); steps(20); expect([h().state, runStats().branch.opens]).toEqual(['idle', 1]); h().cds.guard = 0; setBox(5); key('guard'); until(() => h().mkey === 'nightOpen', 1); expect(nightNow()!.on).toBe(true); until(() => !nightNow()!.on, 2); expect(runStats().branch.opens).toBe(2);
    hall(); turn(); const b = foe(40, 'boss', 0, 'hawk'); b.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(b, 'wind'); tick(STEP); expect(b.state).toBe('wind'); key('guard'); until(() => b.state === 'interrupted', 1);
  });
});

/** In a dungeon of the first chapter, not the 修炼场. */
function below(): void { endDojo(); hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch: 'judge' }); fixSave(); save.bar = tidyLayout(); if (!save.bar.includes('avatar')) save.bar[save.bar.indexOf(null)] = 'avatar'; game.dungeon = 1; resetRun(); nextWave(); game.god = true; steps(1); }
describe('what comes between', () => {
  it('another room leaves him so; another branch, a fall, a new run do not', () => {
    below(); turn(); enterRoom(1); expect(nightNow()!.on).toBe(true); steps(30); expect(nightNow()!.on).toBe(true); setBranch('paladin'); steps(1); expect([nightNow(), formNow()]).toEqual([null, null]);
    hall(); turn(); h().dead = true; h().hp = 0; h().state = 'dead'; steps(2); expect([nightNow()!.on, box()]).toEqual([false, 0]); below(); turn(); resetRun(); expect([nightNow()!.on, box()]).toEqual([false, 0]);
  });
  it('struck out of 化身 before it goes off, or with the room changed under him: the box is as full as it was', () => {
    setBox(100); key('avatar'); until(() => h().state === 'move'); steps(3); Object.assign(h(), { state: 'hurt', stun: 0.2, move: null, mkey: null, inv: 0 }); steps(40); expect([nightNow()!.on, box()]).toEqual([false, 100]);
    below(); setBox(100); key('avatar'); until(() => h().mkey === 'avatar'); enterRoom(1); steps(5); expect(() => steps(60)).not.toThrow(); expect(nightNow()!.on || box() === 100).toBe(true);
  });
  it('a star core flying in: nothing runs out, and he is the 夜罚者 after it', () => { turn(); const v = box(), was = game.lake; game.lake = { phase: 'show' } as never; nightTick(h(), 1); expect(box()).toBe(v); game.lake = was; nightTick(h(), 1); expect(box()).toBeCloseTo(v - C.night.leak, 6); });
  it('every skill of his and everybody\'s goes off as the 夜罚者, and the held ones of other branches', () => { for (const k of ['bash', 'maul', 'swath', 'sunder', 'chains', 'dragonBreath']) { hall(); turn(); foe(40, 'golem'); cast(k); expect(nightNow()!.on, k).toBe(true); } });
  it('the bots: 化身 with the box full and no boss about to strike; 开匣 as it runs low; the shield never', () => {
    foe(40); setBox(100); expect(shieldPick(h())).toBe('avatar'); const b = foe(200, 'boss', 0, 'hawk'); go(b, 'wind'); expect(shieldPick(h())).not.toBe('avatar'); b.remove = true; steps(1); turn(); foe(40); for (const k of ['sunder', 'chains', 'bash', 'maul', 'swath', 'dragonBreath', 'dread', 'burnSin', 'verdict' /* 331 */]) h().cds[k] = 9;
    setBox(50); expect(shieldPick(h())).toBe(null); setBox(14); expect(shieldPick(h())).toBe('guard');
  });
  it('what the boxes of words say, and the cell of the key', () => {
    const lines = (k: string): string => skillInfo(k)!.lines.map((l) => l.text).join('\n'); const own = lines('avatar'); for (const s of ['伤害 +35%', '没有盾：不能举盾。', '每秒漏 9 点', '范围大 30%', '花 20 点长夜', '算惩戒：每条罪状再多 10%', '无敌']) expect(own).toContain(s); expect(own).not.toContain('记上虚弱');
    expect([barName('guard'), skillInfo('guard')!.name]).toEqual(['举盾', '举盾']); turn(); expect([barName('guard'), skillInfo('guard')!.name]).toEqual(['开匣', '开匣']); for (const s of ['开匣：220%', '炸开算重击', '花 20 点长夜', '冷却：3 秒']) expect(lines('guard')).toContain(s);
    setBox(45); expect(statusInfo({ id: 'reliquary' })!.lines.map((l) => l.text).join('')).toContain('夜罚者，还能撑 5 秒。没有盾。'); expect(statusInfo({ id: 'gift' })).toBe(null);
  });
});
