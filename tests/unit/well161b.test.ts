// BACKLOG 161b (SPEC M6 “2. M5.5 留下的几处”, docs/STORY.md 百星井补的几句, docs/ART.md 界面 M6): 连冲 back the other way
// (`turn`; statusOf; the bots), 追光 from 20 px behind the hero (a target right on them is swept), 捞星's pickup lines and
// 探底's chest one, the bag that shines, the result's materials, 最深 only once there is one, the portrait gap of the three
// shards, the words that keep off 残光's card, and which numbers step back for a 史诗. The 夜雾 waiting in the lamp's light
// is in well155.test.ts, 倒在了第 n 层。 in well156.test.ts.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP, VW, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { inp, keys, press, tap } from '../../src/logic/input';
import { bot, setBot } from '../../src/logic/bot';
import { skipToWave, startDojo, startWell, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun, stopRun } from '../../src/logic/dojoRun';
import { setBranch } from '../../src/logic/branch';
import { boons, nearShard, shards } from '../../src/logic/boons';
import { boonFx, boonHeavy } from '../../src/logic/boonHits';
import { boonMv, chainWay, inChain } from '../../src/logic/boonMoves';
import { go, hitTarget, kill, makeMon } from '../../src/logic/combat';
import { statusOf } from '../../src/logic/status';
import { rooms } from '../../src/logic/rooms';
import { pickup } from '../../src/logic/loot';
import { propHit } from '../../src/logic/props';
import { chestNow } from '../../src/logic/abyss';
import { bagMatRows, bagShines, bagSize } from '../../src/logic/dig';
import { bestHud, wellNow } from '../../src/logic/well';
import { wellRecap } from '../../src/logic/wellEnd';
import { runStats } from '../../src/logic/stats';
import { resetWalkBot, walkCfg, walkStep } from '../../src/logic/walkBot';
import { cam } from '../../src/logic/camera';
import { overCard, overlaps, type Box } from '../../src/logic/hudDodge';
import { yields } from '../../src/render/numLook';
import type { Mon } from '../../src/logic/types';

const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const E = DEFAULT_DATA.equipment, G = DEFAULT_DATA.well.gear;
const DC = DEFAULT_DATA.well.boons.dashChain as unknown as { back: number; turn: boolean; times: number };
const CL = DEFAULT_DATA.well.boons.chaseLight as unknown as { from: number; range: number; speed: number };
const hero = () => W.hero!;

beforeEach(() => { hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {}; cam.viewW = VW; });
afterEach(() => { stopRun(); setBot(false, 'fast'); bot.guard = true; walkCfg.dashBack = 0.6; cam.viewW = VW; overrideRandom(null); fixSeed(null); endDojo(); game.well = null; game.mode = 'title'; for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false; tap.runDir = 0; inp.ax = 0; inp.run = false; inp.buf = null; });

/** The 修炼场 with `on` ticked and nobody in it, the hero at x 400 facing right. */
function dojo(on: string[]): void {
  endDojo(); W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, frozen: false, freeSkills: false, dungeon: 0 });
  fixSeed(161); startDojo('town', true); setBranch('saint'); W.ents = []; W.nums = [];
  setHeroLv(40); setHeroSw({ learnAll: true }); boons.dojo = [...on]; boons.tally = {};
  const h = hero(); Object.assign(h, { x: 400, y: 222, face: 1, inv: 0 }); h.hp = h.maxHp = 1e6;
}
/** A monster `dx` px from the hero that never acts or moves. */
function mon(dx: number, kind: MonKind = 'skeleton'): Mon {
  const m = makeMon(kind, hero().x + dx, hero().y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e9; W.ents.push(m); return m;
}
const pinned = (m: Mon, x: number): void => { Object.assign(m, { x, y: 222, z: 0, vx: 0, vy: 0, vz: 0, cd: 99, state: 'idle', stun: 0 }); };
/** Runs right and attacks: a 冲刺斩, stepped to `at` s of it (`each` every step). */
function dash(at = 0.31, each: () => void = () => {}): void {
  const h = hero(); keys.ArrowRight = true; tap.runDir = 1;
  for (let i = 0; i < 30 && h.state !== 'run'; i++) { tick(STEP); each(); }
  press('atk'); tick(STEP); keys.ArrowRight = false; tap.runDir = 0; expect(h.mkey).toBe('dash');
  for (let i = 0; i < 200 && h.mt < at; i++) { tick(STEP); each(); }
}

describe('连冲: back the other way', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  it('the other way held: the added dash turns and strikes the enemy it ran past; the way held or none: on ahead', () => {
    for (const [key, face] of [['ArrowLeft', -1], ['ArrowRight', 1], ['', 1]] as const) {
      dojo(['dashChain']); const h = hero(); dash();
      const m = mon(-30), x0 = h.x, mx = m.x;
      if (key) keys[key] = true;
      press('atk'); tick(STEP);
      expect(inChain(h), key).toBe(true); expect(h.face, key).toBe(face);
      for (let i = 0; i < 18; i++) { tick(STEP); pinned(m, mx); }
      expect(Math.sign(h.x - x0), key).toBe(face);
      expect(m.hp < m.maxHp, key).toBe(face === -1);
      if (key) keys[key] = false;
    }
  });
  it('back and back again: two added dashes, both ways through the same enemy', () => {
    dojo(['dashChain']); const h = hero(); dash(); const m = mon(-30), mx = m.x, seen: number[] = [];
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      keys[key] = true; const hp = m.hp; press('atk'); tick(STEP); expect(inChain(h)).toBe(true); seen.push(h.face);
      for (let i = 0; i < 200 && h.mt < 0.31; i++) { tick(STEP); pinned(m, mx); }
      expect(m.hp).toBeLessThan(hp); keys[key] = false;
    }
    expect(seen).toEqual([-1, 1]); expect(boonMv.chain).toBe(DC.times);
  });
  it('`turn` off in the data: it goes on the way it faced', () => {
    dojo(['dashChain']); (W.D.well.boons.dashChain as unknown as { turn: boolean }).turn = false;
    dash(); keys.ArrowLeft = true; press('atk'); tick(STEP); expect(inChain(hero())).toBe(true); expect(hero().face).toBe(1);
  });
  it('turned, statusOf and a hit still go by the data’s windows', () => {
    dojo(['dashChain']); Object.assign(W.D.well.boons.dashChain as unknown as Record<string, unknown>, { armor: [0.05, 0.12], inv: [0.18, 0.28] });
    const h = hero(); dash(); keys.ArrowLeft = true; press('atk'); tick(STEP); expect(h.face).toBe(-1);
    const s = mon(-20, 'slime'), cast = h.cast;
    for (const [at, want] of [[0.02, null], [0.08, 'armor'], [0.22, 'inv']] as const) {
      for (let i = 0; i < 100 && h.mt < at; i++) tick(STEP);
      expect(h.cast).toBe(cast); expect(statusOf(h), String(at)).toBe(want);
      if (want) { expect(hitTarget(s, h, { mult: 1, knock: 60, stun: 0.3 } as never, s.x)).toBe(want === 'armor'); expect(h.state).toBe('move'); }
    }
  });
});

describe('连冲: the bots', () => {
  beforeEach(() => overrideRandom(() => 0.5));
  it(`chainWay: on at an enemy ahead, back at one within ${DC.back} px behind, none otherwise or outside the window`, () => {
    const way = (dxs: number[], on = ['dashChain'], at = 0.31): number => { dojo(on); dash(at); for (const d of dxs) mon(d); return chainWay(hero()); };
    expect(way([40])).toBe(1); expect(way([-40])).toBe(-1); expect(way([40, -40])).toBe(1);
    expect(way([-(DC.back - 2)])).toBe(-1); expect(way([-(DC.back + 4)])).toBe(0); expect(way([])).toBe(0);
    expect(way([-40], ['burst'])).toBe(0); expect(way([-40], ['dashChain'], 0.1)).toBe(0);
    dojo(['dashChain']); dash(); mon(-40); boonMv.chain = DC.times; expect(chainWay(hero())).toBe(0);
  });
  it('the 修炼场’s sequence bot dashes back through the post', () => {
    dojo(['dashChain']); let back = 0, cast = -1;
    startRun({ seq: ['dash'], seconds: 6, post: 'boss' });
    for (let i = 0; i < 360; i++) { const f = hero().face; tick(STEP); if (inChain(hero()) && hero().cast !== cast) { cast = hero().cast; if (hero().face !== f) back++; } }
    expect(back).toBeGreaterThan(1);
  });
  it('the walking bot, run past its enemy: back when its roll says so, not when it does not, never without 连冲; on at one ahead whatever the roll', () => {
    const presses = (chance: number, dx: number, on = ['dashChain']): { back: boolean; on: boolean } => {
      dojo(on); dash(); mon(dx); walkCfg.dashBack = chance; resetWalkBot(); inp.buf = null;
      walkStep(hero()); return { back: inp.buf === 'atk' && inp.ax === -1, on: inp.buf === 'atk' && inp.ax === 1 };
    };
    expect(presses(1, -40)).toEqual({ back: true, on: false }); expect(presses(0, -40).back).toBe(false); expect(presses(1, -40, []).back).toBe(false);
    expect(presses(0, 40)).toEqual({ back: false, on: true });
    // decided once a dash: a roll that failed is not tried again on the next step
    dojo(['dashChain']); dash(); mon(-40); resetWalkBot(); walkCfg.dashBack = 0; inp.buf = null; walkStep(hero()); walkCfg.dashBack = 1; walkStep(hero()); expect(inp.buf).toBeNull();
  });
});

describe('追光 sets off behind the hero', () => {
  it('a target right on the hero (0 px), and one 15 px behind, are struck once; 25 px behind is not', () => {
    overrideRandom(() => 0.5);
    for (const face of [1, -1]) {
      dojo(['chaseLight']); const h = hero(); h.face = face; h.cast = 1; boonFx.cast = -1;
      const on = mon(0), near = mon(-15 * face), far = mon((CL.from - 5) * face), xs = [on.x, near.x, far.x];
      boonHeavy(h); expect(boonFx.lights[0].x).toBe(h.x + CL.from * face);
      let hits = 0; for (let i = 0; i < 40; i++) { const hp = on.hp; tick(STEP); if (on.hp < hp) hits++; [on, near, far].forEach((m, k) => pinned(m, xs[k])); }
      expect(hits).toBe(1); expect(near.hp).toBeLessThan(near.maxHp); expect(far.hp).toBe(far.maxHp);
    }
  });
});

describe('捞星 and 探底: words', () => {
  beforeEach(() => { W.D = clone(DEFAULT_DATA); for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k]; Object.assign(save, newSave(), clone(CH2)); fixSave(); setBot(false); fixSeed(13); game.msgs = []; });
  const give = (tier: number): number => { const id = E.findIndex((q) => q.tier === tier && !q.branch); W.items.push({ isItem: true, k: 'eq', v: id, x: hero().x, y: hero().y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 }); pickup(W.items[W.items.length - 1]); return id; };
  const elite = (): void => { const kind = Object.entries(W.D.monsters).find(([, m]) => !!(m as { elite?: unknown }).elite)![0]; const e = makeMon(kind as Mon['kind'], hero().x + 40, hero().y); W.ents.push(e); kill(e, 1); };
  const clearLast = (): void => { game.room = rooms().length - 1; game.wave = -1; skipToWave(99); };
  const said = (): string[] => game.msgs.map((m) => m.text);

  it('a piece and a material go into the bag with their lines; 巡井 keeps 放进背包', () => {
    startWell('dig', 3, 4, true); game.msgs = [];
    const id = give(2); expect(said()).toEqual([`获得【稀有】${E[id].name}，装进袋子`]);
    elite(); expect(said()).toContain('星晶 ×1，装进袋子');
    startWell('rogue', 3, 1, true); game.msgs = []; give(2); expect(said()).toEqual([`获得【稀有】${E[id].name}，放进背包`]);
  });
  it('探底’s chest says the materials it gave', () => {
    startWell('abyss', 3, 5, true); clearLast(); game.msgs = [];
    for (const c of [1, 2, 3]) propHit(chestNow()!, c);
    expect(said()).toEqual(['星晶 ×2']);
  });
  it('the bag shines with a 神器 or 史诗 in it, not with 稀有 or materials', () => {
    startWell('dig', 3, 4, true); const r = game.well!;
    expect(bagShines(r)).toBe(false); give(2); elite(); expect(bagShines(r)).toBe(false);
    give(3); expect(bagShines(r)).toBe(true); expect(wellNow()!.bag).toMatchObject({ shines: true });
    startWell('dig', 3, 4, true); give(4); expect(bagShines(game.well!)).toBe(true);
  });
  it('the result: the pieces picked up and the materials’ counts together are 带出来{件数}件', () => {
    startWell('dig', 3, 4, true); const r = game.well!; give(1); give(2); give(3); elite(); elite(); r.mats[4] = 3;
    expect(bagMatRows(r)).toEqual([{ grade: 4, n: 3 }, { grade: 3, n: 2 }]);
    clearLast(); Object.assign(hero(), { x: G.lampX, y: G.lampY, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' });
    for (let i = 0; i < 100 && game.mode === 'play'; i++) tick(STEP);
    expect(game.mode).toBe('result');
    expect(runStats().tripLoot.length + bagMatRows(r).reduce((a, m) => a + m.n, 0)).toBe(r.bagOut);
    expect(r.bagOut).toBe(bagSize(r));
  });
  it('探底 fallen deeper than ever: 倒在了 and the record, never 下到了; no 最深 before a floor is cleared', () => {
    save.well.best = 0; startWell('abyss', 3, 1, true); expect(bestHud(game.well!)).toBeNull();
    save.well.best = 2; startWell('abyss', 3, 3, true); clearLast(); expect(bestHud(game.well!)).toBe('最深 3');
    game.well!.end = 'fall'; const at = { name: '诺瓦', dungeon: '', boss: '' };
    expect(wellRecap(runStats(), at, game.well!).slice(1, 3)).toEqual(['倒在了第 3 层。', '比上回深了 1 层。']);
    game.well!.end = 'home'; expect(wellRecap(runStats(), at, game.well!)[1]).toBe('比上回深了 1 层。');
  });
  it(`the three shards: ${G.boonGap} px apart, ${G.boonGapTall} in a narrower view, all three inside it from the middle one`, () => {
    for (const [w, gap] of [[VW, G.boonGap], [320, G.boonGapTall]] as const) {
      cam.viewW = w; startWell('rogue', 21, 1, true); clearLast();
      const xs = shards().map((s) => s.x); expect(xs).toEqual([G.boonX - gap, G.boonX, G.boonX + gap]);
      expect(xs[2] + 7).toBeLessThan(G.boonX - 24 + w / 2);
    }
  });
});

describe('残光’s card in the narrower gap', () => {
  it('between two shards the card is the one the hero faces, the one a swing takes; alone behind, it still shows', () => {
    W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), clone(CH2)); fixSave(); setBot(false); fixSeed(13); cam.viewW = 320;
    startWell('rogue', 21, 1, true); game.room = rooms().length - 1; game.wave = -1; skipToWave(99);
    const s = shards(), h = hero(); Object.assign(h, { x: s[1].x - G.boonGapTall / 2, y: s[1].y });
    h.face = 1; expect(nearShard()).toBe(s[1]); h.face = -1; expect(nearShard()).toBe(s[0]);
    Object.assign(h, { x: s[2].x + 20, face: 1 }); expect(nearShard()).toBe(s[2]);
    h.x = s[2].x + G.boonNear + 2; expect(nearShard()).toBeNull();
  });
});

describe('what keeps out of the way', () => {
  it('a line under 残光’s card moves to just above it; clear of it, or with no card, it stays', () => {
    const card: Box = { x: 100, y: 120, w: 122, h: 40 }, line: Box = { x: 180, y: 136, w: 130, h: 10 };
    expect(overlaps({ ...line, y: overCard(line, card) }, card)).toBe(false); expect(overCard(line, card)).toBeLessThan(card.y);
    expect(overCard({ ...line, x: 230 }, card)).toBe(136); expect(overCard(line, null)).toBe(136);
  });
  it('for a 史诗 the green numbers and every number over an enemy step back; what the hero loses and the big words do not', () => {
    for (const kind of ['heal', 'dmg', 'crit', 'pct', 'transfer', 'bleed', 'burn', 'poison', 'lvup'] as const) expect(yields({ kind }), kind).toBe(true);
    for (const kind of ['hurt', 'cost', 'brk', 'guard', 'dodge', 'note'] as const) expect(yields({ kind }), kind).toBe(false);
    expect(yields({ kind: 'hurt', n: 3 })).toBe(true); // a merged one, as before (SPEC M5.5 1b)
  });
});
