// BACKLOG 236: the mouse over a status on the HUD says what it is (logic/statusInfo.ts). Every status there is has its words, its
// numbers are the ones the fight reads, and one that is not on says nothing. Where the HUD draws them: tests/e2e/status236.spec.ts.
import { trapStep } from '../../src/logic/traps';
import { smokeOut, smokeTick } from '../../src/logic/smoke';
import { driftMove } from '../../src/logic/drift';
import { spiritMove } from '../../src/logic/spirits';
import { pastHit } from '../../src/logic/past';
import { haltMove } from '../../src/logic/ledger';
import { afterEach, describe, expect, it } from 'vitest';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { setStages } from '../../src/logic/holy'; import { afflict } from '../../src/logic/afflict'; import { setBox } from '../../src/logic/sins';
import { giftStore } from '../../src/logic/gift'; import { wardStep } from '../../src/logic/aegis'; import { groundStep } from '../../src/logic/sanctum';
import { endDojo, setClass, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { STEP } from '../../src/logic/consts';
import { inp, press } from '../../src/logic/input';
import { STATUS_IDS, statusesOn, statusInfo, type StatusId } from '../../src/logic/statusInfo';
import { circles, runeUp } from '../../src/logic/rune';
import { chainStacks, saintCast } from '../../src/logic/saint';
import { heatLocks, heatNow, heatUp, lockSecs, setHeat } from '../../src/logic/heat';
import { rageSpd, rageUp } from '../../src/logic/blood';
import { frenzyBuff } from '../../src/logic/frenzy';
import { drainBuff } from '../../src/logic/drain';
import { possessBuffs } from '../../src/logic/possess';
import { tombStacks } from '../../src/logic/runeSets';
import { legionNow } from '../../src/logic/machines';
import { magNow } from '../../src/logic/gunner';
import { awakeNow, awakeOpen } from '../../src/logic/awake';
import { awakenLines } from '../../src/logic/awakeInfo';
import { boons } from '../../src/logic/boons';
import { boonMv } from '../../src/logic/boonMoves';
import { decoyStep } from '../../src/logic/decoy';
import { fireStep } from '../../src/logic/hunterArts';
import { gearCells } from '../../src/logic/gearHud';
import { epicEffect, setEffect } from '../../src/logic/gearInfo';
import { heroUp } from '../../src/logic/damage';
import { optionInfo } from '../../src/logic/optionInfo';

const D = DEFAULT_DATA, pct = (v: number): string => String(Number((v * 100).toFixed(1))) + '%';
const GUN: BranchId[] = ['cannon', 'clock', 'pistol'];
function fresh(b: BranchId): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; boons.dojo = []; boonMv.shatter = 0;
  Object.assign(save, newSave(GUN.includes(b) ? 'gunner' : 'swordsman'), { started: true, lv: 40 }); startDojo('title', true); setHeroSw({ learnAll: true, infMp: true, noCd: true }); setBranch(b);
  Object.assign(W.hero!, { x: 300, y: 224, face: 1 }); inp.buf = null; inp.held = {}; inp.pad = null;
}
const run = (s: number): void => { for (let i = 0; i < s / STEP; i++) tick(STEP); };
/** Casts `k` and lets its move end. */
function cast(k: string): void { Object.assign(W.hero!, { state: 'idle', move: null, mkey: null }); W.hero!.mp = W.hero!.maxMp; W.hero!.cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k); run(1.6); }
const wear = (want: (q: (typeof D.equipment)[number]) => boolean, n = 9): void => {
  D.equipment.map((q, id) => ({ q, id })).filter(({ q }) => want(q)).slice(0, n).forEach(({ q, id }) => { save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; });
};
const text = (id: StatusId, who?: string): string => { const s = statusInfo({ id, who }); return s ? [s.name, ...s.lines.map((l) => l.text), ...(s.blocks ?? []).flat().map((l) => l.text)].join('\n') : ''; };

/** How each status comes on. */
const ON: Record<StatusId, () => void> = {
  gift: () => { fresh('saint'); setClass('knight'); giftStore(1, true); }, // BACKLOG 316
  holy: () => { fresh('saint'); setClass('knight'); setBranch('paladin'); setStages(2); }, // BACKLOG 321
  pet: () => { fresh('saint'); setClass('knight'); setBranch('dragon'); }, // BACKLOG 324
  ward: () => { fresh('saint'); setClass('knight'); setBranch('paladin'); Object.assign(W.hero!, { mkey: 'aegis', hitDone: new Set() }); wardStep(W.hero!, DEFAULT_DATA.skills.aegis, 1); }, // BACKLOG 330
  halo: () => { fresh('saint'); setClass('knight'); setBranch('paladin'); Object.assign(W.hero!, { mkey: 'sanctum', hitDone: new Set() }); groundStep(W.hero!, DEFAULT_DATA.skills.sanctum, 1); },
  reliquary: () => { fresh('saint'); setClass('knight'); setBranch('judge'); setBox(40); afflict(W.ents.find((e) => e.kind === 'post')!, 'break', 'test'); }, // BACKLOG 322
  rage: () => { fresh('blood'); W.hero!.hp = W.hero!.maxHp * 0.2; },
  circles: () => { fresh('rune'); cast('iceCircle'); },
  chain: () => { fresh('saint'); for (const k of ['draw', 'slash', 'draw']) saintCast(W.hero!, k); },
  weapon: () => fresh('saint'),
  knives: () => { fresh('saint'); setClass('assassin'); }, smoke: () => { fresh('saint'); setClass('assassin'); smokeOut(W.hero!, DEFAULT_DATA.skills.smoke, 1); smokeTick(W.hero!, STEP); }, // BACKLOG 282
  imprint: () => { fresh('saint'); setClass('assassin'); save.branch = 'raven'; }, // BACKLOG 287
  decoy: () => { fresh('saint'); setClass('assassin'); save.branch = 'raven'; const h = W.hero!; decoyStep(h, W.D.skills.decoy, 1); }, // BACKLOG 294
  venom: () => { fresh('saint'); setClass('assassin'); save.branch = 'venom'; }, // BACKLOG 288
  prey: () => { fresh('saint'); setClass('assassin'); save.branch = 'hunter'; Object.assign(W.hero!, { mkey: 'beartrap', hitDone: new Set() }); trapStep(W.hero!, DEFAULT_DATA.skills.beartrap, 1); }, // BACKLOG 289
  campfire: () => { fresh('saint'); setClass('assassin'); save.branch = 'hunter'; Object.assign(W.hero!, { mkey: 'campfire', hitDone: new Set() }); fireStep(W.hero!, DEFAULT_DATA.skills.campfire, 1); }, // BACKLOG 296
  mag: () => fresh('cannon'), crystal: () => { fresh('saint'); setClass('mage'); }, dye: () => { fresh('saint'); setClass('mage'); save.branch = 'element'; }, spirits: () => { fresh('saint'); setClass('mage'); save.branch = 'summon'; W.hero!.mkey = 'salamander'; for (let i = 0; i < 2; i++) { W.hero!.cast++; spiritMove(W.hero!, DEFAULT_DATA.skills.salamander, 1); } },
  held: () => { fresh('saint'); setClass('mage'); save.branch = 'summon'; W.hero!.mkey = 'salamander'; for (let i = 0; i < 2; i++) { W.hero!.cast++; spiritMove(W.hero!, DEFAULT_DATA.skills.salamander, 1); } },
  past: () => { fresh('saint'); setClass('mage'); save.branch = 'chrono'; Object.assign(W.hero!, { mkey: 'gust', move: DEFAULT_DATA.skills.gust }); pastHit(W.hero!, DEFAULT_DATA.skills.gust.hits![0]); }, ledger: () => { fresh('saint'); setClass('mage'); save.branch = 'chrono'; W.ents.forEach((e) => Object.assign(e, { x: 340, y: 224 })); W.hero!.hitDone.clear(); haltMove(W.hero!, DEFAULT_DATA.skills.halt, 1); },
  drift: () => { fresh('saint'); setClass('mage'); save.branch = 'chrono'; Object.assign(W.hero!, { mkey: 'drift', move: DEFAULT_DATA.skills.drift, cast: W.hero!.cast + 1 }); W.hero!.hitDone.clear(); driftMove(W.hero!, DEFAULT_DATA.skills.drift, 1); }, // BACKLOG 261
  ammo: () => fresh('pistol'),
  heat: () => { fresh('cannon'); setHeat(60); },
  machines: () => { fresh('clock'); cast('turret'); cast('turret'); },
  awake: () => { fresh('blood'); awakeOpen('bloodStar'); },
  frenzy: () => { fresh('blood'); cast('frenzy'); },
  drain: () => { fresh('blood'); W.ents.forEach((e) => Object.assign(e, { x: 325, y: 224 })); cast('drain'); },
  ice: () => { fresh('rune'); cast('iceCircle'); cast('possess'); },
  fire: () => { fresh('rune'); cast('fireCircle'); cast('possess'); },
  plague: () => { fresh('rune'); cast('plagueCircle'); cast('possess'); },
  tomb: () => { fresh('rune'); wear((q) => q.set === 'swordTomb'); cast('iceCircle'); cast('possess'); },
  armor: () => { fresh('saint'); wear((q) => q.set === 'nightwatch', 3); },
  acc: () => { fresh('saint'); wear((q) => q.set === 'whiteCrown'); },
  epic: () => { fresh('saint'); wear((q) => q.fx === 'swordCase'); },
  boon: () => { fresh('saint'); boons.dojo = ['shatter']; },
  eyed: () => { fresh('saint'); endDojo(); resetRun(); game.wave = 0; const b = makeMon('boss', 900, 222, 'hawk'); go(b, 'idle'); b.cd = 1e9; W.ents = [b]; run(5); Object.assign(W.hero!, { state: 'idle' }); }, // BACKLOG 312
};
afterEach(() => { endDojo(); boons.dojo = []; boonMv.shatter = 0; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('every status on the HUD', () => {
  it.each(STATUS_IDS.map((id) => [id]))('%s: says its name, what it does, with every number filled in', (id) => {
    ON[id](); const who = id === 'boon' ? 'shatter' : undefined;
    expect(statusesOn().map((s) => s.id)).toContain(id);
    const s = statusInfo({ id, who })!; expect(s.name).toBeTruthy(); expect((s.lines.length + (s.blocks?.flat().length ?? 0))).toBeGreaterThan(id === 'epic' || id === 'held' || id === 'campfire' /* BACKLOG 296 */ || id === 'ward' || id === 'halo' /* 330 */ /* its one line is all there is to it (BACKLOG 272) */ ? 0 : 1);
    expect(text(id, who)).not.toMatch(/[{}]|NaN|undefined|Infinity/); for (const l of s.lines) expect(l.text).toBeTruthy();
  });
  it('one that is not on says nothing: no box', () => {
    fresh('saint'); expect(statusesOn().map((s) => s.id)).toEqual(['weapon']);
    fresh('blood'); expect(statusesOn().map((s) => s.id)).toEqual(['rage']);
    fresh('rune'); expect(statusesOn()).toEqual([]);
    fresh('cannon'); expect(statusesOn().map((s) => s.id)).toEqual(['mag', 'heat']);
    fresh('clock'); expect(statusesOn().map((s) => s.id)).toEqual(['mag']);
    fresh('pistol'); expect(statusesOn().map((s) => s.id)).toEqual(['mag', 'ammo']);
    expect(statusInfo({ id: 'boon', who: 'shatter' })).toBeNull();
  });
});

describe('the numbers are the fight\'s', () => {
  it('血怒: by the hero\'s life now, and both tiers', () => {
    ON.rage(); expect(rageUp()).toBeGreaterThan(0); expect(statusInfo({ id: 'rage' })!.lines[0].text).toContain(pct(rageUp())); expect(statusInfo({ id: 'rage' })!.lines[0].text).toContain(pct(rageSpd()));
    for (const r of D.branches.blood.core!.rage!) expect(text('rage')).toContain(`+${pct(r.dmg - 1)}`);
    W.hero!.hp = W.hero!.maxHp; expect(statusInfo({ id: 'rage' })!.lines[0].text).not.toMatch(/\d/);
  });
  it('法阵: how many, standing in one or not', () => {
    ON.circles(); expect(text('circles')).toContain(` ${circles.length} 个`);
    const c = circles[0]; Object.assign(W.hero!, { x: c.x, y: c.y }); expect(runeUp()).toBe(0.15); const inside = text('circles'); expect(inside).toContain('+15%');
    W.hero!.x = c.x - c.rx * 2; expect(runeUp()).toBe(0); expect(text('circles')).not.toBe(inside);
  });
  it('连斩心得: the layers and what they add up to', () => {
    ON.chain(); expect(chainStacks()).toBe(3); expect(statusInfo({ id: 'chain' })!.lines[0].text).toContain('3 层'); expect(statusInfo({ id: 'chain' })!.lines[0].text).toContain(pct(0.24)); expect(heroUp(null, 'draw')).toBeCloseTo(0.24);
    W.D.branches.saint.core!.chain!.step = 0.2; expect(text('chain')).toContain('+60%'); // the data, not a copy
  });
  it('过热: the heat and its bonus; locked, the seconds left', () => {
    ON.heat(); const a = statusInfo({ id: 'heat' })!.lines[0].text; expect(a).toContain('60'); expect(a).toContain(pct(heatUp())); expect(heatUp()).toBeCloseTo(0.24);
    setHeat(99.9); cast('bigShot'); expect(heatNow()!.lock).toBeGreaterThan(0); expect(heatLocks('bigShot')).toBe(true);
    expect(statusInfo({ id: 'heat' })!.lines[0].text).toContain(`还剩 ${Number((Math.ceil(heatNow()!.lock * 10 - 1e-6) / 10).toFixed(1))} 秒`); expect(heatUp()).toBe(0); expect(text('heat')).toContain(`${lockSecs()} 秒`);
  });
  it('弹巢, 机械: what is left, how many', () => {
    ON.mag(); expect(text('mag')).toContain(String(magNow()!.n));
    ON.machines(); expect(legionNow()).toBe(2); expect(statusInfo({ id: 'machines' })!.lines[0].text).toContain('2 台'); expect(statusInfo({ id: 'machines' })!.lines[0].text).toContain('+12%');
  });
  it('暴走, 夺血, 降灵, 剑冢: seconds and shares left now', () => {
    ON.frenzy(); const f = frenzyBuff()!; for (const w of [`${Math.ceil(f.left)} 秒`, pct(f.dmg), pct(f.aspd), pct(f.def), pct(f.drain / f.tick)]) expect(text('frenzy')).toContain(w);
    ON.drain(); const b = drainBuff()!; expect(text('drain')).toContain(`${Math.ceil(b.left)} 秒`); expect(text('drain')).toContain(pct(b.str));
    ON.ice(); const i = possessBuffs()[0]; expect(text('ice')).toContain(`${Math.ceil(i.left)} 秒`); expect(text('ice')).toContain(pct(i.taken));
    ON.fire(); expect(text('fire')).toContain(pct(possessBuffs()[0].aspd)); ON.plague(); expect(text('plague')).toContain(`${Number(possessBuffs()[0].mp.toFixed(1))} 魔力`);
    ON.tomb(); expect(tombStacks()).toBe(1); expect(text('tomb')).toContain(pct(D.sets.swordTomb.bonus['3']!.next as number)); expect(possessBuffs()).toEqual([]);
  });
  it('觉醒: seconds, the 解放 and the 觉醒技\'s own lines', () => {
    ON.awake(); const t = text('awake'); expect(t).toContain(D.skills.bloodStar.name); expect(t).toContain(D.skills.bloodStar.unleash!.name); for (const l of awakenLines(D.skills.bloodStar)) expect(t).toContain(l);
    awakeNow()!.released = true; expect(text('awake')).not.toBe(t);
  });
  it('sets, 史诗: the effects of the equipment info, those not working dimmed', () => {
    ON.armor(); const c = gearCells().find((q) => q.kind === 'armor')!, s = statusInfo({ id: 'armor' })!; expect(c.n).toBe(3);
    for (const n of [2, 3, 5]) { const l = s.lines.find((q) => q.text.includes(setEffect('nightwatch', n)))!; expect(l.col, String(n)).toBe(n <= 3 ? undefined : 'dim'); }
    expect(s.lines[0].text).toBe('生效 3 件，一共 5 件。');
    ON.acc(); setBranch('blood'); const off = statusInfo({ id: 'acc' })!; expect(off.lines[0].text).toContain('没有生效'); expect(off.lines.slice(1).every((l) => l.col === 'dim')).toBe(true); // another branch's: no count of 0 for what is worn
    ON.epic(); expect(text('epic')).toContain(epicEffect('swordCase'));
  });
  it('the weapon in hand and the bullets loaded say what 换剑 and 换弹 say; 碎星 its seconds', () => {
    ON.weapon(); for (const l of optionInfo('great').lines) expect(text('weapon')).toContain(l.text);
    ON.ammo(); for (const l of optionInfo('fire').lines) expect(text('ammo')).toContain(l.text);
    ON.boon(); const off = text('boon', 'shatter'); boonMv.shatter = 3.2; expect(text('boon', 'shatter')).not.toBe(off); expect(text('boon', 'shatter')).toContain('4 秒');
  });
});
