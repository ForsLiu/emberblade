// BACKLOG 330 (SPEC M11 9., 验收): 圣光护盾, 圣域, 光之冲锋 by real presses. What the light about him takes; what goes on under it and is 霸体, and what is not; how it bursts; the floor lit by his beats and by a 完美举盾
// alone, each struck and he mended once however many lie there; the strip behind him, on which he prays on his feet; what the boxes say.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { startChoice } from '../../src/logic/choice';
import { overrideRandom } from '../../src/logic/rng';
import { heldNow } from '../../src/logic/held';
import { holyNow, setStages } from '../../src/logic/holy';
import { wardBlow, wardHp, wardNow } from '../../src/logic/aegis';
import { glowHeal, groundsNow, haloNow, pathsNow, prayWalk } from '../../src/logic/sanctum';
import { setBranch } from '../../src/logic/branch';
import { learned } from '../../src/logic/absorb';
import { tidyLayout } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import { dojoStats } from '../../src/logic/dojoStats';
import { runStats } from '../../src/logic/stats';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, A = D.skills.aegis.ward!, G = D.skills.sanctum.ground!, R = D.skills.lightRush, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!, n = (): number => holyNow()!.n;
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(30); setBranch('paladin'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true }); save.bar = tidyLayout();
  for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, inv: 0, maxHp: 1e6, hp: 1e6 });
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9, pdef: 0, km: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
const cast = (k: string): void => { h().cds[k] = 0; press(k as never); until(() => h().mkey === k); until(free); };
const start = (k: string): void => { h().cds[k] = 0; inp.held[k as 'atk'] = true; press(k as never); until(() => h().state === 'charge'); };
const drop = (k: string): void => { inp.held[k as 'atk'] = false; };
const blow = (m: Mon, mult = 0.01): boolean => hitTarget(m, h(), { mult, stun: 0.3 }, m.x);

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('圣光护盾', () => {
  it('takes blows in his place, thicker for each stage he has; its time and then it is over', () => {
    for (const k of [0, 1, 3]) { hall(); setStages(k); cast('aegis'); const w = wardNow()!; expect([w.max, w.n], String(k)).toEqual([wardHp(A, 1e6, k), k]); } expect(wardHp(A, 1e6, 3) / wardHp(A, 1e6, 0)).toBeCloseTo((A.hp + 3 * A.holy) / A.hp, 3);
    const m = foe(300), v = wardNow()!.v; blow(m, 1); expect(h().hp).toBe(1e6); expect(wardNow()!.v).toBeLessThan(v); expect(runStats().branch.warded).toBeCloseTo(v - wardNow()!.v, 6); secs(A.time); expect(wardNow()).toBeNull();
  });
  it.each(['pray', 'lightHammer', 'revive'])('%s held down under it goes on through a blow, and is 霸体 for just that long', (k) => {
    cast('aegis'); const m = foe(300); expect(statusOf(h())).toBeNull(); start(k); expect(statusOf(h())).toBe('armor'); secs(0.4); blow(m); steps(2); expect([h().state, heldNow()?.k, h().hp]).toEqual(['charge', k, 1e6]); drop(k); until(() => h().state !== 'charge'); expect(wardNow()).not.toBeNull(); expect(statusOf(h())).toBeNull(); until(free);
    blow(m); expect(h().state).toBe('hurt'); expect(h().hp).toBe(1e6); // (at anything else he is staggered as ever)
  });
  it('祈祷 under it: the stages stay; the blow that breaks it is one too many', () => {
    cast('aegis'); const m = foe(300); start('pray'); until(() => n() === 2); blow(m); expect(n()).toBe(2); blow(m, 300); expect([n(), h().state, wardNow()]).toEqual([0, 'hurt', null]); expect(statusOf(h())).toBeNull(); expect(h().hp).toBeLessThan(1e6);
  });
  it('broken or over, it bursts once: harder for each stage, a 重击', () => {
    const burst = (k: number, broken: boolean): number => { hall(); setStages(k); cast('aegis'); setStages(0); const m = foe(50); if (broken) blow(foe(300), 1e5); until(() => lost(m) > 0, A.time + 1); const v = lost(m); secs(1); expect(lost(m)).toBe(v); return v; };
    const a = burst(0, false), b = burst(3, false); expect(burst(0, true)).toBe(a); expect(b / a).toBeCloseTo(wardBlow(A, 3) / wardBlow(A, 0), 2); expect(wardBlow(A, 3)).toBeCloseTo(A.blast.mult! + 3 * A.more, 6);
    hall(); cast('aegis'); const boss = foe(40, 'boss', 0, 'hawk'); boss.brkCd = 0; go(boss, 'wind'); boss.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; blow(foe(300), 1e5); until(() => lost(boss) > 0, 0.2); expect(boss.state).toBe('interrupted');
  });
  it('a 圣域 lit and a ward going off by itself choose nothing of the three in 天洞', () => {
    cast('aegis'); cast('sanctum'); startChoice(foe(200, 'boss', 0, 'shadow')); const c = game.choice!; for (const s of c.spots) Object.assign(s, { x: h().x + 20, y: h().y, z: 0 }); Object.assign(c, { phase: 'lit', t: 9, cast: 0, casts: [] }); start('pray'); until(() => heldNow()!.n === 2); drop('pray'); until(() => !wardNow(), A.time + 1); steps(5); expect([runStats().branch.glows >= 2, c.end, c.phase]).toEqual([true, null, 'lit']); game.choice = null;
  });
  it('another class and another branch know nothing of it', () => { for (const k of ['aegis', 'sanctum', 'lightRush']) { setBranch('judge'); expect(learned(k)).toBe(false); setBranch('paladin'); expect(learned(k)).toBe(true); } });
});

describe('圣域', () => {
  it('strikes nobody by itself; each beat of 祈祷 and 复苏 in it strikes each once and mends him; outside it nothing', () => {
    cast('sanctum'); const m = foe(60), far = foe(200); h().hp = 5e5; secs(1); expect([lost(m), groundsNow().length]).toEqual([0, 1]); const c = groundsNow()[0]; expect(c.rx).toBeCloseTo(G.r, 6);
    start('pray'); until(() => n() === 1); const one = lost(m); expect(one).toBeGreaterThan(0); expect(h().hp).toBeCloseTo(5e5 + 1e6 * glowHeal(G), -1); until(() => n() === 2); expect(lost(m)).toBeGreaterThan(one * 1.9); drop('pray'); until(free); expect(lost(far)).toBe(0); expect(dojoStats().moves.sanctum.hits).toBe(2); expect(dojoStats().moves.holy).toBeUndefined();
    const was = lost(m); start('revive'); until(() => heldNow()!.n === 1); expect(lost(m)).toBeGreaterThan(was); drop('revive'); until(free); h().x += 150; const end = lost(m); start('pray'); until(() => heldNow()!.n === 1); expect(lost(m)).toBe(end); drop('pray');
  });
  it('two over each other: each struck once, he mended once; with three stages no ray after it', () => {
    cast('sanctum'); cast('sanctum'); expect(groundsNow()).toHaveLength(2); setStages(3); const m = foe(30); h().hp = 5e5; start('pray'); until(() => heldNow()!.n === 1); secs(0.2); expect([dojoStats().moves.sanctum.hits, dojoStats().moves.holy]).toEqual([1, undefined]); expect(h().hp).toBeCloseTo(5e5 + 1e6 * glowHeal(G), -1); expect(runStats().branch.glows).toBe(1); void m;
  });
  it('a 完美举盾 in it lights it up, a blow held off does not', () => {
    for (const wait of [0.05, 0.5]) { hall(); cast('sanctum'); const m = foe(40); inp.held.guard = true; press('guard'); secs(wait); blow(m, 1); steps(1); expect(lost(m) > 0, String(wait)).toBe(wait < 0.2); inp.held.guard = false; }
  });
  it('it pushes and staggers nobody, a boss goes on with what he is about', () => { cast('sanctum'); const b = foe(40, 'boss', 0, 'hawk'), m = foe(-40); go(b, 'walk'); start('pray'); until(() => lost(b) > 0); expect([b.state === 'flinch', m.state]).toEqual([false, 'idle']); });
  it('runs out; stays behind with the room', () => { cast('sanctum'); secs(G.time); expect(groundsNow()).toHaveLength(0); cast('sanctum'); cast('lightRush'); expect([groundsNow().length, pathsNow().length]).toEqual([1, 1]); enterRoom(0); expect([groundsNow().length, pathsNow().length]).toEqual([0, 0]); });
});

describe('光之冲锋', () => {
  it('220 px straight on, 霸体 to the end of it, through everybody, each struck once by a 重击; no 后跳 out of it', () => {
    const a = foe(60), b = foe(150), x = h().x, arm: boolean[] = []; h().cds.lightRush = 0; press('lightRush'); until(() => h().mkey === 'lightRush'); while (h().mt < 0.38) { press('back'); arm.push(statusOf(h()) === 'armor'); steps(1); expect(h().mkey).toBe('lightRush'); } expect(arm.every(Boolean)).toBe(true); inp.buf = null; until(free); expect(h().x - x).toBeGreaterThan(205); expect(h().x - x).toBeLessThan(245); // (he slides on a little)
    expect([dojoStats().moves.lightRush.hits, lost(a) > 0, lost(b) > 0]).toEqual([2, true, true]); hall(); const boss = foe(80, 'boss', 0, 'hawk'); boss.brkCd = 0; go(boss, 'wind'); boss.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; cast('lightRush'); expect(boss.state).toBe('interrupted');
  });
  it('on the light behind him he prays on his feet and walks; off it he is on his knees and stays', () => {
    const x = h().x; cast('lightRush'); const p = pathsNow()[0]; expect(p.x0).toBeLessThan(x + 20); expect(p.x1).toBeGreaterThan(x + 200); expect(prayWalk(h())).toBe(R.trail!.walk); start('pray'); expect(heldNow()!.walks).toBe(true); const at = h().x; inp.pad = { x: -1, y: 0, run: false }; secs(0.5); const gone = at - h().x; expect(gone).toBeGreaterThan(15); until(() => n() === 1);
    inp.pad = { x: 0, y: 1, run: false }; until(() => !heldNow()!.walks, 2); const y = h().y; secs(0.3); expect(h().y).toBeCloseTo(y, 3); expect(h().state).toBe('charge'); expect(n()).toBeGreaterThanOrEqual(1); inp.pad = null; drop('pray');
  });
  it.each([['lightRush', 0.05], ['lightRush', 0.12], ['sanctum', 0.02], ['aegis', 0.02]])('祈祷 pressed %s s early into it and kept down: he prays as soon as his hands are free; let go again: not (%s)', (k, at) => {
    for (const kept of k === 'aegis' ? [true] /* (so short that a tap is still in the buffer) */ : [true, false]) { hall(); h().cds[k] = 0; press(k as never); until(() => h().mkey === k && h().mt >= (at as number)); inp.held['pray' as 'atk'] = true; press('pray'); if (!kept) { secs(0.05); drop('pray'); } until(() => h().mkey !== k, 1); steps(2); expect(h().state === 'charge', `${kept}`).toBe(kept); drop('pray'); until(free); }
  });
  it('the light is gone in its time', () => { cast('lightRush'); secs(R.trail!.time); expect([pathsNow().length, prayWalk(h())]).toEqual([0, 0]); });
});

describe('what is said of them', () => {
  const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('the skills: the numbers the fight has now', () => {
    setStages(2); expect(text('aegis')).toEqual(expect.arrayContaining([`罩上一层光，替你挡 ${wardHp(A, 1e6, 2)} 伤害。`, '圣能每一阶，再厚 25%。', '罩着时，祈祷、审判之锤、复苏不会断。', '碎了或者到时间，炸开一圈光。', '炸开算重击，能打断首领。'])); expect(text('aegis').some((l) => l.startsWith(`炸开：${wardBlow(A, 2) * 100}%`) || l.startsWith(`伤害：${wardBlow(A, 2) * 100}%`))).toBe(true);
    expect(text('sanctum')).toEqual(expect.arrayContaining(['脚下祝圣一片地，留 8 秒。', '每祈祷一拍，地上亮一下，里面的敌人挨打。', '完美举盾一次，也亮一下。', `每亮一下，你回 ${Number((glowHeal(G) * 100).toFixed(2))}% 生命。`])); expect(text('sanctum').join()).not.toContain('多一道光'); expect(text('lightRush')).toEqual(expect.arrayContaining(['光留 4 秒，踩着它祈祷，能走着来。', '还没撞完，后跳、翻滚断不掉。']));
    for (const k of ['aegis', 'sanctum', 'lightRush']) expect(text(k).join()).not.toContain('{');
  });
  it('the HUD\'s boxes', () => { expect([statusInfo({ id: 'ward' }), statusInfo({ id: 'halo' })]).toEqual([null, null]); cast('aegis'); cast('sanctum'); expect(statusInfo({ id: 'ward' })!.lines[0].text).toBe(`还能挡 ${wardNow()!.v} 伤害，剩 ${Math.ceil(wardNow()!.left)} 秒。`); expect(statusInfo({ id: 'halo' })).toMatchObject({ name: '圣域' }); expect(haloNow(h())!.k).toBe('sanctum'); });
});
