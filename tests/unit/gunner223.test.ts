// BACKLOG 223 (SPEC M8 枪手的套装和史诗, docs/CLASS.md 双枪客 专属装备): 荒野 (换弹 free of cooldown, a bullet of its own at each, 换弹 in the middle of
// 枪舞), 赌徒 (the first out of a full 弹巢 a crit, 致命一枪 ready again), 六响 (every sixth a big one), 回头客 (bullets that come back). Each count and
// each gun does its own, one piece fewer does not; nothing sets itself off again; their words, their numbers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { ROOM, STEP } from '../../src/logic/consts';
import { AMMO, clone, DEFAULT_DATA, type AmmoId, type BranchId, type ComeBack, type Equip, type SixShot } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { setAmmo, heroAmmo } from '../../src/logic/ammo';
import { closeSwap, pickWeapon, swapOpen } from '../../src/logic/swap';
import { aceIn, sixthIn } from '../../src/logic/pistolGear';
import { magNow } from '../../src/logic/gunner';
import { has, slowLayers } from '../../src/logic/afflict';
import { statusOf } from '../../src/logic/status';
import { epicName, isExtra, ownPiece, setCounts, skillCd, tierOf } from '../../src/logic/sets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { gunPick } from '../../src/logic/gunBot';
import type { Mon, WaveProj } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, SETS = DEFAULT_DATA.sets, SIX = DEFAULT_DATA.epics.sixShot as SixShot, BACK = DEFAULT_DATA.epics.comeBack as ComeBack;
const V = SETS.frontier.bonus['3']!.volley!, MORE = SETS.frontier.bonus['5']!.spin!.more, D = S.gunDance;
const h = () => W.hero!;
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };
/** Puts on the first `n` pieces of each set and the gun named. */
function fresh(sets: Record<string, number> = {}, gun: string | null = null, a: AmmoId = 'fire', b: BranchId | null = 'pistol'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); Object.assign(game, { god: false, freeSkills: false }); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); for (const k in inp.held) inp.held[k] = false;
  fixSeed(223); startDojo('town', true); setBranch(b); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = [];
  const put = (i: number): void => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[i].slot] = save.bag.length - 1; };
  for (const [id, n] of Object.entries(sets)) E.flatMap((q, i) => (q.set === id ? [i] : [])).slice(0, n).forEach(put);
  if (gun) put(E.findIndex((q) => q.name === gun)); tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0; setAmmo(a);
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });
/** One that neither moves nor strikes. */
function foe(dx: number, dy = 0): Mon {
  const m = makeMon('skeleton', h().x + dx, h().y + dy); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 1e9, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m;
}
/** 换弹 pressed and `id` picked on the panel. */
function swapTo(id: AmmoId): void { press('ammo'); for (let i = 0; i < 40 && !swapOpen(); i++) tick(STEP); expect(swapOpen(), id).toBe(true); expect(pickWeapon(id)).toBe(true); }
const gear = (n: string): number => runStats().gear[n]?.n ?? 0, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
const lost = (m: Mon): number => m.maxHp - m.hp;
const flying = (look: string): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave' && p.look === look && !p.dead);
const free = (): void => { for (let i = 0; i < 300 && h().state !== 'idle'; i++) tick(STEP); expect(h().state).toBe('idle'); };
/** One 点射 (two bullets) and back to standing. */
const shot = (): void => { free(); press('atk'); tick(STEP); expect(h().mkey).toBe('atk1'); free(); steps(0.55); };
/** 致命一枪 held `s` s, let go, landed. */
function snipe(s: number): void { free(); h().cds.deadeye = 0; if (!save.bar.includes('deadeye')) save.bar[13] = 'deadeye'; inp.held.deadeye = true; press('deadeye'); steps(s + STEP); inp.held.deadeye = false; steps(0.6); }
const FULL = S.deadeye.charge!.full + 0.1;

describe('the ten pieces', () => {
  it('at the end of the list, for 双枪客 alone: names, slots, affixes and words as CLASS.md\'s tables', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 双枪客')[1].split('\n### ')[0], own = E.slice(388, 398), row = (n: string): string[] => doc.split('\n').filter((l) => l.startsWith(`| ${n} |`)).at(-1)!.split('|').slice(1, -1).map((c) => c.trim());
    expect(own.map((q) => q.branch)).toEqual(Array(10).fill('pistol')); expect(own.every((q) => q.lv === 40)).toBe(true);
    for (const [name, id, af] of [['荒野', 'frontier', { agi: 14 }], ['赌徒', 'gambler', { crit: 0.01 }]] as const) {
      const r = row(name), l = own.filter((q) => q.set === id); expect(l.map((q) => q.name)).toEqual(r.slice(1, 6).filter(Boolean).map((c) => c.replace(/（.*）/, ''))); for (const q of l) { expect(q.desc).toBe(r[6]); expect(q.affix).toEqual(af); expect(q.tier).toBe(3); }
    }
    expect(own.find((q) => q.slot === 'ring')!.ring).toBe('dotUp'); expect(row('荒野')[7]).toBe('敏捷 +14'); expect(row('赌徒')[7]).toBe('暴击率 +1%');
    expect(own.slice(8).map((q) => [q.name, q.tier, q.affix, q.desc])).toEqual([['六响', 4, { agi: 20, crit: 0.04 }, row('六响')[2]], ['回头客', 4, { agi: 16, aspd: 0.05 }, row('回头客')[2]]]); expect([row('六响')[1], row('回头客')[1]]).toEqual(['敏捷 +20，暴击率 +4%', '敏捷 +16，攻击速度 +5%']);
    for (const q of own) { expect(ownPiece(q, 'pistol', 'gunner')).toBe(true); for (const b of ['cannon', 'clock', null]) expect(ownPiece(q, b, 'gunner')).toBe(false); expect(ownPiece(q, 'saint', 'swordsman')).toBe(false); }
  });
  it('their words are STORY.md\'s, on the piece and on the skills they change', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（枪手）')[1].split('\n### ')[0], cell = (n: string): string[] => doc.split('\n').find((l) => l.startsWith(`| ${n} |`))!.split('|').slice(2, -1).map((c) => c.trim().split(' / ').join(''));
    fresh({ frontier: 5, gambler: 3 }, '六响');
    expect([2, 3, 5].map((c) => setEffect('frontier', c))).toEqual(cell('荒野').map((t) => t.replace('{秒}', '1'))); expect([2, 3].map((c) => setEffect('gambler', c))).toEqual(cell('赌徒'));
    expect(epicEffect('sixShot')).toBe(cell('六响')[0]); expect(epicEffect('comeBack')).toBe(cell('回头客')[0]);
    expect(gearSkillLines('ammo')).toEqual([`「荒野」5 件：${setEffect('frontier', 5)}`]); expect(gearSkillLines('deadeye')).toEqual([`「赌徒」3 件：${setEffect('gambler', 3)}`]); expect(skillInfo('ammo')!.lines.map((l) => l.text)).toContain(gearSkillLines('ammo')[0]);
    expect(gearInfo(E.find((q) => q.set === 'frontier')!).only!.text).toBe('双枪客专属'); expect(SETS.frontier.mark).toBe('#c8455a'); expect(SETS.gambler.mark).toBe('#c8455a');
  });
  it('on another branch they count for nothing', () => { fresh({ frontier: 5 }, '回头客', 'fire', 'cannon'); expect(tierOf('frontier', setCounts().frontier ?? 0)).toBe(0); expect(epicName('comeBack')).toBeNull(); });
});

describe('荒野', () => {
  it('2 件: 换弹 has no cooldown, in the fight and in the skill info; one piece, it has', () => {
    fresh({ frontier: 2 }); expect(skillCd('ammo', S.ammo.cd)).toBe(0); swapTo('glue'); expect(h().cds.ammo).toBe(0); swapTo('burst'); expect(heroAmmo()).toBe('burst');
    fresh({ frontier: 1 }); swapTo('glue'); expect(h().cds.ammo).toBeGreaterThan(0.5); expect(gear('荒野')).toBe(0);
  });
  it('3 件: a 换弹 fires one bullet of the new kind at the nearest, whichever side, × 2.0, counted as 荒野; with 2 pieces none, with nobody about none', () => {
    fresh({ frontier: 3 }); const near = foe(-120, 14), far = foe(200); swapTo('pierce'); W.D.branches.pistol.core!.ammo!.pierce.aim.pct = 0; expect(h().face).toBe(1); steps(0.6); expect(lost(near)).toBeGreaterThan(0); expect(lost(far)).toBe(0);
    expect(gear('荒野')).toBe(1); expect(dmg('荒野')).toBe(lost(near)); expect(isExtra('荒野')).toBe(true); expect(runStats().moves['荒野'].uses).toBe(0); expect(magNow()!.left).toBe(12);
    fresh({ frontier: 2 }); const m = foe(100); swapTo('pierce'); steps(0.6); expect(lost(m)).toBe(0);
    fresh({ frontier: 3 }); swapTo('pierce'); steps(0.2); expect(W.projs).toHaveLength(0); foe(V.reach + 60); swapTo('glue'); expect(W.projs).toHaveLength(0); foe(100); swapTo('burst'); expect(W.projs).toHaveLength(1); // one that found nobody is not spent
  });
  it('3 件: one a second at the most, however fast he swaps', () => { fresh({ frontier: 3 }); foe(100); let t = 0; for (let i = 0; t < 3; i++) { swapTo(AMMO[(i + 1) % AMMO.length]); t += STEP; steps(0.1); t += 0.1; } expect(gear('荒野')).toBeGreaterThanOrEqual(2); expect(runStats().branch.ammoSwaps).toBeGreaterThan(15); const n = new Set<object>(); fresh({ frontier: 3 }); foe(100); const at = game.atime; let i = 0; while (game.atime - at < 2.9) { swapTo(AMMO[(++i) % AMMO.length]); for (const p of flying('snipe')) n.add(p); steps(0.05, () => flying('snipe').forEach((p) => n.add(p))); } expect(n.size).toBe(3); });
  it('3 件: what its kind does is a size bigger: held at once, a wide blast, five times the share, on to five others; alone, never of two kinds', () => {
    fresh({ frontier: 3 }); const g = foe(100); swapTo('glue'); steps(0.4); expect(has(g, 'bind')).toBe(true);
    fresh({ frontier: 3 }); const [a, b] = [foe(100), foe(170)]; swapTo('burst'); steps(0.4); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBeGreaterThan(0); expect(dmg('荒野')).toBe(lost(a) + lost(b)); // (36 px as it is, 80 so)
    fresh({ frontier: 3 }); const row = [130, 190, 250, 310, 370, 430].map((x) => foe(x)); swapTo('bounce'); steps(0.4); expect(row.filter((m) => lost(m) > 0)).toHaveLength(6); expect(new Set(row.slice(1).map(lost)).size).toBe(1); expect(lost(row[1]) / lost(row[0])).toBeCloseTo(0.7, 1); // no sure crit
    fresh({ frontier: 3 }); foe(100); swapTo('pierce'); steps(0.4); const full = runStats().ways.pct; expect(full).toBeGreaterThan(0);
    fresh({ frontier: 3 }); press('twinChamber'); steps(1); free(); W.projs = []; foe(150); swapTo('glue'); expect(flying('snipe').map((p) => p.ammo)).toEqual([['glue']]);
  });
  /** A 枪舞 in which every kind of `l` is put in as soon as the panel opens; how long it took, how often it struck. */
  function dance(n: number, l: AmmoId[]): { t: number; hits: number; open: boolean } {
    fresh({ frontier: n }); const m = foe(40); m.kind = 'skeleton'; press('gunDance'); tick(STEP); expect(h().mkey).toBe('gunDance'); const cast = h().cast; let t = STEP, hits = 0, hp = m.hp, open = false, i = 0;
    while (h().state === 'move' && h().cast === cast && t < 6) { if (i < l.length && h().mt > 0.2 && !swapOpen()) { press('ammo'); } const mt = h().mt; tick(STEP); t += h().mt - mt > 0 ? h().mt - mt : 0; if (swapOpen()) { open = true; expect(h().mkey).toBe('gunDance'); expect(statusOf(h())).toBe('armor'); if (l[i] === heroAmmo()) i++; else pickWeapon(l[i++]); } if (m.hp < hp) hits++; hp = m.hp; }
    return { t, hits, open };
  }
  it('5 件: the panel opens in the middle of 枪舞, he dances on, each new kind 0.3 s longer; one had already adds none; with 3 pieces the press waits for the end', () => {
    const none = dance(5, []); expect(none.open).toBe(false); const one = dance(5, ['glue']); expect(one.open).toBe(true); expect(one.t - none.t).toBeCloseTo(MORE, 1); expect(gear('荒野（5 件）')).toBe(1);
    const all = dance(5, ['glue', 'burst', 'pierce', 'bounce', 'fire']); expect(all.t - none.t).toBeCloseTo(5 * MORE, 1); expect(all.hits).toBeGreaterThan(none.hits + 10);
    const again = dance(5, ['glue', 'burst', 'glue', 'burst', 'glue', 'burst']); expect(again.t - none.t).toBeCloseTo(2 * MORE, 1);
    const more = dance(5, ['glue', 'burst', 'pierce', 'bounce', 'fire', 'glue', 'burst']); expect(more.t).toBeCloseTo(all.t, 1); expect(gear('荒野（5 件）')).toBe(5);
    fresh({ frontier: 3 }); press('gunDance'); steps(0.4); press('ammo'); steps(0.1); expect(swapOpen()).toBe(false); expect(h().mkey).toBe('gunDance');
  });
  it('5 件: the last blow comes once, at the new end; the panel left open or shut again, hit under it, the dance over under it: no harm; the next 枪舞 counts anew', () => {
    fresh({ frontier: 5 }); press('gunDance'); steps(0.4); swapTo('glue'); expect(h().move!.hits![0].t).toBeCloseTo(D.hits![0].t + MORE, 9); expect(h().move!.cancel).toBeCloseTo(D.cancel + MORE, 9); expect(D.dur).toBe(DEFAULT_DATA.skills.gunDance.dur); expect(W.D.skills.gunDance.dur).toBe(D.dur); free();
    press('gunDance'); h().cds.gunDance = 0; steps(0.3); if (h().mkey !== 'gunDance') { h().cds.gunDance = 0; press('gunDance'); steps(0.3); } expect(h().mkey).toBe('gunDance'); swapTo('burst'); swapTo('glue'); expect(h().move!.dur).toBeCloseTo(D.dur + 2 * MORE, 9);
    fresh({ frontier: 5 }); press('gunDance'); steps(0.4); press('ammo'); tick(STEP); expect(swapOpen()).toBe(true); press('ammo'); tick(STEP); expect(swapOpen()).toBe(false); expect(heroAmmo()).toBe('bounce'); /* pressed again: the middle cell, as ever */ expect(h().mkey).toBe('gunDance'); press('ammo'); tick(STEP); expect(swapOpen()).toBe(true); closeSwap(); free(); expect(h().state).toBe('idle');
    fresh({ frontier: 5 }); press('gunDance'); while (h().mt < D.cancel - 0.05) tick(STEP); press('ammo'); tick(STEP); hitTarget({ team: 1, atk: 10, lv: 1 }, h(), { mult: 1, knock: 60, stun: 0.3 }, 400); tick(STEP); expect(h().mkey).toBe('gunDance'); steps(0.6); expect(swapOpen()).toBe(true); expect(h().state).toBe('idle'); expect(pickWeapon('glue')).toBe(true); expect(heroAmmo()).toBe('glue');
  });
});

describe('赌徒', () => {
  /** How hard each bullet of `n` presses of 点射 struck, each press after the last is over. */
  it('2 件: the first shot out of a full 弹巢 is a sure crit, once; filled again, again; one piece, none', () => {
    fresh({ gambler: 2 }, null, 'bounce'); const crits = (): number => runStats().direct.crits; overrideRandom(() => 0.999); foe(100); expect(aceIn()).toBe(true); shot(); expect(crits()).toBe(1); expect(aceIn()).toBe(false); shot(); expect(crits()).toBe(1);
    press('roll'); steps(0.1); expect(aceIn()).toBe(true); /* (behind them now) */ free(); h().x = 300; h().face = 1; shot(); expect(crits()).toBe(2); swapTo('fire'); steps(0.1); expect(aceIn()).toBe(true); expect(gear('赌徒（2 件）')).toBe(2);
    fresh({ gambler: 1 }, null, 'bounce'); overrideRandom(() => 0.999); foe(100); shot(); expect(runStats().direct.crits).toBe(0); expect(aceIn()).toBe(false);
  });
  it('2 件: a skill that takes nothing out of the 弹巢 leaves it in; 快枪 fires it and fills up again; the 装弹 too', () => {
    fresh({ gambler: 2 }); overrideRandom(() => 0.999); foe(80); press('gunDance'); tick(STEP); free(); expect(aceIn()).toBe(true); expect(runStats().direct.crits).toBe(0); press('fanfire'); steps(0.3); expect(aceIn()).toBe(false); free(); expect(aceIn()).toBe(true);
    press('atk'); steps(0.1); inp.held.atk = true; let empty = false; steps(6, () => { empty ||= magNow()!.load !== null; if (empty) inp.held.atk = false; }); expect(empty).toBe(true); expect(aceIn()).toBe(true);
  });
  it('3 件: 致命一枪 aimed full that fells somebody is ready again; tapped, or nobody down, or with 2 pieces, not', () => {
    const cd = (n: number, s: number, hp: number, a: AmmoId = 'fire'): number => { fresh({ gambler: n }, null, a); const m = foe(120), o = foe(150); o.hp = m.hp = hp; if (a !== 'burst') W.ents.pop(); else m.hp = 1e9; snipe(s); return h().cds.deadeye; };
    expect(cd(3, FULL, 10)).toBe(0); expect(gear('赌徒（3 件）')).toBe(1); expect(cd(3, 0, 10)).toBeGreaterThan(5); expect(cd(3, FULL, 1e9)).toBeGreaterThan(5); expect(cd(2, FULL, 10)).toBeGreaterThan(5); expect(cd(3, FULL, 10, 'burst')).toBe(0); // the blast's too
  });
});

describe('六响', () => {
  it('of every six bullets out of the 弹巢 the sixth is the big one: 1.6, through everybody, out of the picture, counted as 六响', () => {
    fresh({}, '六响', 'glue'); const [a, b, far] = [foe(60), foe(200), foe(330)]; expect(sixthIn()).toBe(6); shot(); shot(); expect(sixthIn()).toBe(2); expect(gear('六响')).toBe(0); const [a0, b0] = [lost(a), lost(b)]; expect(b0).toBe(0);
    shot(); expect(sixthIn()).toBe(6); steps(0.6); const one = a0 / 4; expect(gear('六响')).toBe(3); expect(lost(b)).toBe(lost(far)); expect(lost(b)).toBeGreaterThan(0); expect(dmg('六响')).toBeCloseTo(lost(b) * 3, -2); expect(lost(b) / one).toBeCloseTo(SIX.mult / 0.4 / 1.15, 0); // (near, 双枪 adds 15 %)
    expect(isExtra('六响')).toBe(true); expect(slowLayers(b)).toBe(1); // the kind loaded goes with it
    fresh(); foe(200); for (let i = 0; i < 4; i++) shot(); expect(gear('六响')).toBe(0);
  });
  it('only his own hand\'s bullets count: not the big one, nor 弹雨 and what 双弹舱 fires by itself; a blow of a skill counts as one and keeps its own', () => {
    fresh({}, '六响'); foe(100); press('spinKick'); tick(STEP); free(); expect(sixthIn()).toBe(3); press('scatter'); tick(STEP); free(); expect(sixthIn()).toBe(2); snipe(0); expect(sixthIn()).toBe(1); const n = dmg('deadeye'); expect(n).toBeGreaterThan(0); snipe(0); expect(dmg('deadeye')).toBeGreaterThan(n); expect(gear('六响')).toBeGreaterThan(0); expect(sixthIn()).toBe(6);
    fresh({ frontier: 3 }, '六响'); foe(100); swapTo('glue'); steps(0.5); expect(gear('荒野')).toBe(1); expect(sixthIn()).toBe(6);
    fresh({}, '六响'); press('twinChamber'); steps(1); free(); foe(100); press('roll'); steps(0.1); expect(flying('bullet').length).toBeGreaterThan(0); expect(sixthIn()).toBe(6);
  });
  it('in 双弹舱 it is of one kind, the one loaded', () => { fresh({}, '六响'); press('twinChamber'); steps(1); free(); const seen: unknown[] = []; press('fanfire'); steps(1, () => flying('six').forEach((p) => { if (!seen.includes(p)) { seen.push(p); expect(p.ammo).toEqual(['fire']); } })); expect(seen).toHaveLength(2); });
});

describe('回头客', () => {
  it('a bullet that struck, or came to the end of its flight, comes back to his hand: × 0.5 for each on the way, once, counted as 回头客', () => {
    fresh({}, '回头客', 'pierce'); W.D.branches.pistol.core!.ammo!.pierce.pct = 0; const [a, b] = [foe(130), foe(170)]; shot(); steps(1); expect(gear('回头客')).toBe(4); expect(lost(a)).toBe(lost(b)); expect(dmg('回头客')).toBeCloseTo((dmg('atk1')) * BACK.mult, -1); expect(isExtra('回头客')).toBe(true); expect(W.projs).toHaveLength(0);
    fresh({}, '回头客', 'burst'); const [c, d] = [foe(150), foe(50, 70)]; shot(); steps(1); expect(lost(c)).toBeGreaterThan(0); expect(gear('回头客')).toBe(2); expect(lost(d)).toBe(0);
    fresh({}, '回头客', 'burst'); press('atk'); steps(0.45); const m = foe(80); steps(1); expect(lost(m)).toBe(dmg('回头客')); expect(gear('回头客')).toBe(2); // it met nobody on the way out
    fresh(); foe(100); shot(); steps(1); expect(gear('回头客')).toBe(0);
  });
  it('it makes for where he is by now', () => { fresh({}, '回头客'); foe(150); const m = foe(100, 40); press('atk'); steps(0.2); h().y += 60; h().x += 40; let end = 0; steps(1, () => { for (const p of flying('home')) end = Math.hypot(p.x - h().x, p.y - h().y); }); expect(end).toBeLessThan(26); expect(lost(m)).toBeGreaterThan(0); });
  it('coming back it burns, glues, pierces, but does not go off, hop, turn or count again; blows with a box have nothing to come back; nor the guns\' own in 双弹舱', () => {
    for (const a of ['burst', 'bounce'] as const) { fresh({}, '回头客', a); const m = foe(100), o = foe(100, 30); shot(); const was = lost(o), seen: WaveProj[] = []; steps(1, () => seen.push(...flying('home'))); expect(lost(o), a).toBe(was); expect(gear('回头客')).toBe(2); expect(lost(m)).toBeGreaterThan(0); }
    fresh({}, '回头客', 'glue'); press('atk'); steps(0.45); const g = foe(80); steps(0.5); expect(slowLayers(g)).toBe(1); fresh({}, '回头客', 'fire'); press('atk'); steps(0.45); const w = foe(80); steps(0.5); expect(has(w, 'burn')).toBe(true); expect(has(g, 'burn')).toBe(false);
    for (const k of ['gunDance', 'scatter', 'spinKick', 'twinRun'] as const) { fresh({}, '回头客'); foe(60); press(k); tick(STEP); free(); steps(0.5); expect(dmg(k), k).toBeGreaterThan(0); expect(gear('回头客'), k).toBe(0); }
    fresh({}, '回头客'); press('twinChamber'); steps(1); free(); foe(100); press('roll'); steps(1.2); expect(gear('回头客')).toBe(0);
  });
  it('致命一枪 comes back too, and what it fells on the way back does not bring 赌徒\'s', () => {
    fresh({ gambler: 3 }, '回头客', 'burst'); foe(200); snipe(FULL); steps(0.5); expect(gear('回头客')).toBe(1); expect(dmg('回头客')).toBeGreaterThan(dmg('deadeye') / 8);
    fresh({ gambler: 3 }, '回头客', 'burst'); const t = foe(200); inp.held.deadeye = true; if (!save.bar.includes('deadeye')) save.bar[13] = 'deadeye'; press('deadeye'); steps(FULL); inp.held.deadeye = false; for (let i = 0; i < 60 && !flying('home').length; i++) tick(STEP); expect(flying('home')).toHaveLength(1); t.hp = 5; steps(0.6); expect(t.dead).toBe(true); expect(h().cds.deadeye).toBeGreaterThan(5); expect(gear('赌徒（3 件）')).toBe(0);
  });
  it('whoever stands right on him takes it too', () => { fresh({}, '回头客', 'burst'); const m = foe(8); shot(); steps(0.6); expect(gear('回头客')).toBe(2); expect(lost(m)).toBeGreaterThan(dmg('atk1')); });
  it('from the very edge of the room too', () => { for (let i = 0; i < 12; i++) { fresh({}, '回头客'); h().x = ROOM.w - 90 - i; press('atk'); const got = new Set<object>(); steps(0.8, () => flying('home').forEach((p) => got.add(p))); expect(got.size, `${i}`).toBe(2); } });
  it('fired before a boss stopped to talk, back after it: no answer; nor is 荒野\'s', () => {
    /** 雷纳德 with his hand out (outside the 修炼场), `first` done before he stopped, `then` after his `grace`: did he take it as an answer? */
    const talk = (gun: string | null, sets: Record<string, number>, first: () => void, then: () => void): boolean => {
      fresh(sets, gun, 'pierce'); const at = W.D.dungeons.findIndex((d) => d.boss === 'reynard'); game.dojo = null; Object.assign(save, { cleared: at }); game.dungeon = at; W.D.skills.ammo.from = { start: true }; W.D.skills.ammo.lv = 1; if (!save.bar.includes('ammo')) save.bar[12] = 'ammo';
      const b = makeMon('boss', h().x + 120, h().y, 'reynard'); W.ents = [b]; go(b, 'idle'); Object.assign(b, { inv: 0, cd: 99, hp: b.maxHp * 0.4 }); game.boss = b; steps(0.1); expect(b.state).toBe('pause'); first(); b.pc = h().cast; steps(0.55); b.struck = false; const hp = b.hp; then(); expect(b.hp).toBeLessThan(hp); expect(b.state).toBe('pause'); return !!b.struck;
    };
    const late = (): void => { h().cast++; W.projs.push({ isProj: true, k: 'wave', x: h().x + 200, y: h().y, z: 25, vx: 620, face: 1, life: 0, h: { mult: 0.01, depth: 12, top: 42 }, hit: new Set(), t: 0, src: 'atk1', cast: h().cast - 1, look: 'bullet', ammo: ['pierce'] }); steps(0.6); };
    expect(talk('回头客', {}, () => {}, late)).toBe(false); expect(talk(null, { frontier: 3 }, () => {}, () => { h().cast++; swapTo('glue'); steps(0.4); })).toBe(false);
    expect(talk(null, {}, () => {}, () => { press('atk'); steps(0.4); })).toBe(true); // his own hand's is
  });
  it('the gun put away, or the hero down, they are gone', () => { fresh({}, '回头客'); press('atk'); for (let i = 0; i < 60 && !flying('home').length; i++) tick(STEP); expect(flying('home').length).toBeGreaterThan(0); save.worn.weapon = 0; steps(0.1); expect(flying('home')).toHaveLength(0); });
});

describe('the bots', () => {
  it('in 枪舞 they put in every kind once', () => {
    fresh({ frontier: 5 }); foe(30); foe(-30); press('gunDance'); steps(0.1); expect(h().mkey).toBe('gunDance'); expect(gunPick(h())).toBe('ammo'); swapTo('glue'); expect(gunPick(h())).not.toBe('ammo'); /* not in the same breath */
    fresh({ frontier: 5 }); startRun({ seq: ['gunDance'], seconds: 4 }); steps(4); expect(gear('荒野（5 件）')).toBe(5); fresh({ frontier: 3 }); startRun({ seq: ['gunDance'], seconds: 4 }); steps(4); expect(runStats().branch.ammoSwaps).toBe(0);
  });
});
