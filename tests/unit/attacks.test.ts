// BACKLOG 19: every monster attack lives in data/monsters.json with its category; wind-ups meet the docs/PILLARS.md
// minimum table; the ground warnings (logic/zones.ts, drawn by render/warnings.ts) are exactly where the attacks hit.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { wellLevel, WELL_MODES } from '../../src/logic/wellGen';
import fs from 'node:fs';
import { G, STEP } from '../../src/logic/consts';
import { ATTACK_KINDS, DIFF_IDS, clone, DEFAULT_DATA, type AttackData, type AttackKind, type BossAttack, type BossData, type GameData } from '../../src/logic/data';
import { bossWarning, EXEC } from '../../src/logic/boss';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { smashBomb, throwBomb } from '../../src/logic/projectiles';
import { fixSeed } from '../../src/logic/rng';
import { blastZone, chargeLane, inEllipse, ringZone, smashX } from '../../src/logic/zones';
import type { Mon } from '../../src/logic/types';
import { M1_BOSS, withM1 } from './m1boss';
import { STORY } from '../../src/logic/story';

/** The minimum wind-up per category, read from the table in docs/PILLARS.md (怪物和首领的设计规则). */
function pillarsMinimums(): Record<AttackKind, number> {
  const names: Record<string, AttackKind> = { 近身单体: 'melee', 近身大范围: 'sweep', 远程投射物: 'projectile', 远程直线: 'line', 远程落点: 'area', 全屏或接近全屏: 'screen' };
  const out: Partial<Record<AttackKind, number>> = {};
  for (const line of fs.readFileSync('docs/PILLARS.md', 'utf8').split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    const kind = names[(cells[1] ?? '').replace(/（.*）/, '')];
    if (kind) out[kind] = Number(/([\d.]+) 秒/.exec(cells[3])![1]);
  }
  return out as Record<AttackKind, number>;
}
const MIN = pillarsMinimums();
const attacks = (D: GameData = DEFAULT_DATA): [string, AttackData][] => [
  ...Object.entries(D.monsters).flatMap(([kind, m]) => Object.entries(m.attacks).map(([name, a]) => [`${kind}.${name}`, a] as [string, AttackData])),
  ...Object.entries(D.bosses).flatMap(([id, b]) => Object.entries(b.attacks).map(([name, a]) => [`${id}.${name}`, a] as [string, AttackData])),
  // how 你的影子 does the hero's skills (BACKLOG 164)
  ...Object.entries(D.bosses).flatMap(([id, b]) => Object.entries(b.copies ?? {}).map(([name, a]) => [`${id}+${name}`, a] as [string, AttackData])),
  // the 修炼场 posts' arm sweeps (BACKLOG 41)
  ...(['mob', 'elite', 'boss'] as const).map((k) => [`dojo.${k}`, D.dojo.hitBack[k]] as [string, AttackData]),
];
/** The attacks that hurt (not `self`, BACKLOG 109): the ones the PILLARS minimum applies to. */
const hurting = (): [string, AttackData][] => attacks().filter(([, a]) => a.kind !== 'self');
const bossMoves = (): [string, string, BossAttack][] =>
  Object.entries(DEFAULT_DATA.bosses).flatMap(([id, b]) => Object.entries(b.attacks).map(([name, a]) => [id, name, a] as [string, string, BossAttack]));

describe('attack data (BACKLOG 19)', () => {
  it('the PILLARS table has all six categories', () => {
    expect(MIN).toEqual({ melee: 0.35, sweep: 0.6, projectile: 0.5, line: 0.8, area: 0.9, screen: 1.2 });
    // `self` (赛勒斯's 倒转, BACKLOG 109) hurts no one: it is not in the table
    expect(Object.keys(MIN).sort()).toEqual(ATTACK_KINDS.filter((k) => k !== 'self').sort());
  });

  it("奥娜's light in the 镜湖 (BACKLOG 113, M4 规划的审查建议): a projectile, its wind-up no shorter than the projectile minimum", () => {
    expect(STORY.lake.light.wind).toBeGreaterThanOrEqual(MIN.projectile);
  });

  it('every monster and boss attack is in the data, with a category', () => {
    expect(attacks().map(([n, a]) => `${n}:${a.kind}`)).toEqual([
      'slime.bite:melee', 'skeleton.slash:melee', 'imp.throw:projectile', 'imp.smash:area',
      'bandit.club:melee', 'gunner.shot:line', 'gunner.butt:melee', 'wolf.pounce:melee',
      'clock.drill:melee', 'golem.slam:sweep', 'golem.rock:projectile',
      'bat.bite:melee', 'gargoyle.claw:melee', 'gargoyle.horn:line', 'guard.spear:melee', 'guard.shove:melee',
      'construct.orb:projectile', 'construct.punch:melee', 'echo.rewind:melee',
      'inquisitor.chain:line', 'inquisitor.mace:melee', 'wraith.claw:sweep', 'wraith.pool:area', 'beetle.ram:line',
      'inkshade.double:melee', 'inkshade.leap:line', // M6 (BACKLOG 162)
      'hawk.sweep:sweep', 'hawk.thrust:melee', 'hawk.spin:sweep', 'hawk.fog:area',
      'buck.maul:sweep', 'buck.keg:projectile', 'buck.bigkeg:screen', 'buck.kegs3:projectile',
      'harold.punch:melee', 'harold.beam:line', 'harold.bars:area', 'harold.ring:screen',
      'foreman.stamp:sweep', 'foreman.cart:line', 'foreman.steam:sweep',
      'baul.volley:projectile', 'baul.ram:line', 'baul.barrage:screen',
      'reynard.shove:melee', 'reynard.charge:line', 'reynard.lamp:line', 'reynard.wall:line',
      'cyrus.orb:projectile', 'cyrus.hands:area', 'cyrus.rewind:self', 'cyrus.ring:screen',
      'victor.cleave:sweep', 'victor.chain:line', 'victor.execute:screen', 'victor.dive:line', 'victor.burst:screen',
      'selene.thrust:melee', 'selene.wing:sweep', 'selene.charge:line', 'selene.breath:line', 'selene.dive:area',
      'augustine.strike:melee', 'augustine.rays:area', 'augustine.pluck:screen', 'augustine.dawn:screen',
      'shadow.mow:sweep', 'shadow.whip:sweep', 'shadow.tide:screen', // M6 (BACKLOG 164); then its copies of the 19 skills in SPEC's table
      'shadow+rise:sweep', 'shadow+meteor:area', 'shadow+spin:sweep', 'shadow+arc:projectile', 'shadow+cleave:sweep', 'shadow+drain:line', 'shadow+frenzy:screen',
      'shadow+bloodRush:line', 'shadow+guillotine:area', 'shadow+iceCircle:area', 'shadow+fireCircle:area', 'shadow+plagueCircle:area', 'shadow+requiem:area',
      'shadow+deathKnight:line', 'shadow+draw:line', 'shadow+slash:line', 'shadow+rift:line', 'shadow+flurry:sweep', 'shadow+wheel:sweep',
      // the 枪手's 18 (BACKLOG 225)
      'shadow+kick:sweep', 'shadow+scatter:sweep', 'shadow+grenade:area', 'shadow+fanfire:line', 'shadow+bigShot:projectile', 'shadow+flamer:sweep', 'shadow+vent:sweep', 'shadow+gatling:line', 'shadow+mortar:area',
      'shadow+starCannon:line', 'shadow+windup:line', 'shadow+turret:area', 'shadow+overload:area', 'shadow+spinKick:sweep', 'shadow+hover:area', 'shadow+gunDance:sweep', 'shadow+twinRun:line', 'shadow+deadeye:line',
      // the 魔法师's 16 (BACKLOG 270)
      'shadow+gust:sweep', 'shadow+starcall:area', 'shadow+ray:line', 'shadow+fireball:projectile', 'shadow+icicle:line', 'shadow+strike:area', 'shadow+iceWall:area', 'shadow+stormCloud:area', 'shadow+fireRain:area', 'shadow+salamander:line', 'shadow+iceWolf:line', 'shadow+thunderbird:area', 'shadow+stoneGolem:area', 'shadow+chord:sweep', 'shadow+gravity:area', 'shadow+slit:line',
      // the 刺客's (BACKLOG 304)
      'shadow+sweep:sweep', 'shadow+knifeFan:area', 'shadow+jabs:sweep', 'shadow+slipBehind:area', 'shadow+hookChain:line', 'shadow+linkChain:sweep', 'shadow+shadowKill:area', 'shadow+fang:line', 'shadow+sand:sweep', 'shadow+acid:area', 'shadow+numbDart:line', 'shadow+rend:sweep', 'shadow+beartrap:area', 'shadow+arrowRain:area', 'shadow+brand:line', 'shadow+blastTrap:area', 'shadow+fullDraw:line',
      'dojo.mob:melee', 'dojo.elite:melee', 'dojo.boss:sweep',
    ]);
  });

  it('every boss move has an executor (logic/boss.ts EXEC) and each dungeon names a boss in data/bosses.json', () => {
    for (const [id, name, a] of bossMoves()) expect(EXEC[a.do], `${id}.${name}: do ${a.do}`).toBeDefined();
    expect(DEFAULT_DATA.dungeons.map((d) => d.boss)).toEqual(['hawk', 'buck', 'harold', 'foreman', 'baul', 'reynard', 'cyrus', 'victor', 'selene', 'augustine', 'shadow']); // 天洞's 你的影子 (BACKLOG 164)
  });

  it('slowed (BACKLOG 45; the most layers short of freezing, BACKLOG 86) wind-ups only get longer and stay above the PILLARS minimum, on small monsters, elites and bosses', () => {
    const S = DEFAULT_DATA.status.slow, layers = S.freezeAt - 1;
    expect(layers).toBe(4);
    for (const [n, a] of hurting()) {
      const tier = n.startsWith('dojo.') ? n.slice(5) : Object.hasOwn(DEFAULT_DATA.bosses, n.split(/[.+]/)[0]) ? 'boss' : DEFAULT_DATA.monsters[n.split('.')[0] as 'golem'].elite ? 'elite' : 'mob';
      const k = Math.max(S.minClock, 1 - layers * S.amt * (tier === 'mob' ? 1 : (tier === 'boss' ? S.boss : S.elite) ?? 1));
      expect(k, n).toBeGreaterThan(0); expect(k, n).toBeLessThanOrEqual(1);
      for (const wind of [a.wind, a.rageWind ?? a.wind]) {
        const slowed = wind / k, need = a.kind === 'projectile' ? MIN.projectile : MIN[a.kind] - (a.delay ?? 0);
        expect(slowed, `${n} slowed`).toBeGreaterThanOrEqual(wind);
        expect(slowed, `${n} slowed`).toBeGreaterThanOrEqual(need);
      }
    }
  });

  it('wind-ups (rage ones too) are not below the PILLARS minimum for their category', () => {
    for (const [n, a] of hurting()) for (const wind of [a.wind, a.rageWind ?? a.wind]) {
      const delay = a.delay ?? 0;
      if (a.kind === 'projectile') {
        expect(wind, `${n}: aim before release`).toBeGreaterThanOrEqual(MIN.projectile);
        // a projectile that bursts on a landing area counts as 远程落点 from the moment it leaves the hand; one flying
        // straight along its row (`speed`, 星塔傀儡's orb, BACKLOG 108) is a plain 远程投射物
        if (a.radius && !a.speed) expect(delay, `${n}: release to blast`).toBeGreaterThanOrEqual(MIN.area);
      } else if (a.kind === 'area') expect(wind + delay, `${n}: wind-up to blast`).toBeGreaterThanOrEqual(MIN.area);
      else expect(wind + delay, n).toBeGreaterThanOrEqual(MIN[a.kind]);
    }
  });

  it('a move that hurts no one (`self`, 赛勒斯\'s 倒转, BACKLOG 109): only a boss rewind, its wind-up written, no PILLARS minimum', () => {
    const self = attacks().filter(([, a]) => a.kind === 'self');
    expect(self.map(([n]) => n)).toEqual(['cyrus.rewind']);
    for (const [n, a] of self) { expect(a.wind, n).toBeGreaterThan(0); expect((a as BossAttack).do, n).toBe('rewind'); }
  });

  it('the ones the feedback asked to fix', () => {
    // the M1 shared moves live on in the fixture boss (every boss has its own since BACKLOG 30; tests/unit/m1boss.ts)
    const b = M1_BOSS.attacks, i = DEFAULT_DATA.monsters.imp.attacks;
    expect(b.charge.wind).toBeGreaterThanOrEqual(0.8);
    expect(b.swing.rageWind).toBeGreaterThanOrEqual(0.6);
    expect(b.stomp.wind).toBeGreaterThanOrEqual(1.2);
    expect(i.throw.wind).toBeGreaterThanOrEqual(0.5);
    expect(i.throw.radius).toBe(30);
    expect(DEFAULT_DATA.monsters.slime.attacks.bite.wind).toBe(0.4);
    expect(DEFAULT_DATA.monsters.skeleton.attacks.slash.wind).toBe(0.5);
  });
});

beforeEach(() => {
  fixSeed(3);
  W.D = withM1();
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99;
});
afterEach(() => { fixSeed(null); });

/** Steps until `done` or `sec` seconds pass. */
function run(sec: number, done: () => boolean = () => false): number {
  let t = 0; for (; t < sec && !done(); t += STEP) tick(STEP); return t;
}
/** The M1 shared moves (swing, stomp, charge) are tested on the fixture boss that keeps them (tests/unit/m1boss.ts); every real boss's own moves have their own tests. */
const M1 = 'm1';
function boss(x: number, y: number, bid = M1): Mon {
  const b = makeMon('boss', x, y, bid); b.state = 'idle'; b.inv = 0; b.cd = 99; W.ents.push(b); game.boss = b; return b;
}
/** Starts boss move `mv` (its wind-up) right now. */
function start(b: Mon, mv: string): void { go(b, 'wind'); b.mv = mv; }
const SHARED = () => W.D.bosses[M1].attacks;
const HAWK = () => W.D.bosses.hawk.attacks;
const hurt = (hp0: number) => W.hero!.hp < hp0;

describe('wind-up timing in play', () => {
  it('the shock ring goes out the stomp wind-up time after it starts', () => {
    const h = W.hero!; h.x = 200; h.y = 222;
    const b = boss(520, 222), A = SHARED().stomp; start(b, 'stomp');
    const t = run(3, () => W.projs.some((p) => p.k === 'ring'));
    expect(t).toBeGreaterThanOrEqual(A.wind - STEP / 2);
    expect(t).toBeLessThan(A.wind + 0.1);
  });

  it('the boss can be interrupted all through the crouch before its jump, not after take-off', () => {
    const A = SHARED().stomp, takeOff = A.wind - 2 * (A.vz ?? 0) / G, heavy = W.D.moves.atk3.hits![0];
    for (const [at, ok] of [[takeOff - 0.05, true], [takeOff + 0.05, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, b = boss(520, 222); h.x = 470; h.y = 222; b.brkCd = 0; start(b, 'stomp');
      run(at);
      hitTarget(h, b, heavy, h.x);
      expect(b.state === 'interrupted', `heavy hit at ${at.toFixed(2)} s`).toBe(ok);
    }
  });

  it('charge and swing wait their wind-up (rage too) before moving or hitting', () => {
    const h = W.hero!; h.x = 470; h.y = 222;
    const A = SHARED();
    for (const [mv, a] of [['charge', A.charge], ['swing', A.swing]] as const) for (const rage of [false, true]) {
      const b = boss(520, 222); b.phase = rage ? 2 : 1; if (rage) b.hp = 1000; start(b, mv);
      const t = run(3, () => b.state !== 'wind');
      expect(t, `${mv} rage=${rage}`).toBeGreaterThanOrEqual((rage ? a.rageWind ?? a.wind : a.wind) - STEP / 2);
      W.ents = [];
    }
  });
});

describe('wind-ups on every difficulty (BACKLOG 127, SPEC M5 2.: 前摇一律不变)', () => {
  it('stomp, charge and swing (rage too), small monsters slowed to the most layers: the same wind-up on 普通, 冒险 and 王者, above the PILLARS minimum', () => {
    const A = SHARED(), S = DEFAULT_DATA.status.slow, layers = S.freezeAt - 1;
    // 百星井 (BACKLOG 147, SPEC M5.5 3.): the well's deepest floor (探底 floor 200: the most HP and attack, its difficulty's gap: 冒险's since BACKLOG 158) runs
    // the same checks as a fourth difficulty — its numbers put on 王者 for that pass
    const deep = wellLevel('abyss', 200, 50, DEFAULT_DATA), king0 = { ...W.D.difficulty.king };
    const realHp: Record<string, number> = {}; // a real boss (the M1 fixture has no level, so no multiplier touches it)
    expect(deep.diff).toBe('adventure'); expect(deep.hp).toBeGreaterThan(king0.hp * 10);
    try { for (const pass of [...DIFF_IDS, 'well'] as const) {
      const d = pass === 'well' ? 'king' : pass;
      W.D.difficulty.king = pass === 'well' ? { ...king0, hp: deep.hp, atk: deep.atk, cd: deep.cd } : { ...king0 };
      resetRun(); game.diff = d; realHp[pass] = makeMon('boss', 100, 222, 'selene').maxHp;
      for (const [mv, a] of [['stomp', A.stomp], ['charge', A.charge], ['swing', A.swing]] as const) for (const rage of [false, true]) {
        resetRun(); game.wave = 99; game.diff = d;
        const h = W.hero!; h.x = 470; h.y = 222;
        const b = boss(520, 222); b.phase = rage ? 2 : 1; if (rage) b.hp = 1000; start(b, mv);
        const t = run(3, () => b.state !== 'wind'), wind = rage ? a.rageWind ?? a.wind : a.wind;
        expect(t, `${pass} ${mv} rage=${rage}`).toBeGreaterThanOrEqual(wind - STEP / 2);
        expect(t, `${pass} ${mv} rage=${rage}`).toBeLessThan(wind + 0.1);
      }
      // what the slowed check above reads is the data, and no difficulty changes it
      for (const [n, a] of hurting()) for (const wind of [a.wind, a.rageWind ?? a.wind]) {
        const tier = n.startsWith('dojo.') ? n.slice(5) : Object.hasOwn(DEFAULT_DATA.bosses, n.split(/[.+]/)[0]) ? 'boss' : DEFAULT_DATA.monsters[n.split('.')[0] as 'golem'].elite ? 'elite' : 'mob';
        const k = Math.max(S.minClock, 1 - layers * S.amt * (tier === 'mob' ? 1 : (tier === 'boss' ? S.boss : S.elite) ?? 1));
        const need = a.kind === 'projectile' ? MIN.projectile : MIN[a.kind] - (a.delay ?? 0);
        expect(wind / k, `${pass} ${n}`).toBeGreaterThanOrEqual(need);
      }
      expect(W.D.monsters).toEqual(withM1().monsters); expect(W.D.bosses).toEqual(withM1().bosses);
    }
    } finally { W.D.difficulty.king = king0; }
    expect(realHp.well, 'the deepest floor\'s numbers were on').toBeGreaterThan(realHp.king * 10);
    // every floor down to the deepest plays one of the three difficulties' gaps between moves (HP and attack grow, nothing else)
    for (const mode of WELL_MODES) for (let dd = 1; dd <= 200; dd++) {
      const L = wellLevel(mode, dd, 50, DEFAULT_DATA);
      expect(DIFF_IDS, `${mode} ${dd}`).toContain(L.diff); expect(L.cd).toBe(DEFAULT_DATA.difficulty[L.diff].cd);
      expect(L.hp).toBeLessThanOrEqual(deep.hp); expect(L.atk).toBeLessThanOrEqual(deep.atk);
    }
  });
});

describe('warnings match the hits (BACKLOG 19)', () => {
  it('bomb blast: hits inside the drawn ellipse, misses just outside, for thrown and slammed bombs', () => {
    const A = W.D.monsters.imp.attacks;
    for (const [name, a] of [['throw', A.throw], ['smash', A.smash]] as const) {
      for (const [ox, oy, inside] of [[0.9, 0, true], [1.1, 0, false], [0, 0.85, true], [0, 1.15, false], [0.6, 0.6, true], [0.75, 0.75, false], [-0.9, 0, true], [-1.1, 0, false]] as const) {
        resetRun(); game.wave = 99;
        const h = W.hero!, m = makeMon('imp', 400, 222); m.state = 'idle'; m.cd = 99; m.face = 1; W.ents.push(m);
        h.x = 470; h.y = 222;
        if (name === 'throw') throwBomb(m, a); else smashBomb(m, a);
        const p = W.projs.find((q) => q.k === 'bomb')!; if (p.k !== 'bomb') throw new Error('no bomb');
        const z = blastZone(p.tx, p.ty, a);
        expect([z.rx, z.ry]).toEqual([a.radius, a.hitDepth]);
        const hx = z.x + ox * z.rx, hy = z.y + oy * z.ry;
        expect(inEllipse(z, hx, hy)).toBe(inside);
        const hp0 = h.hp;
        run(2, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; return !W.projs.some((q) => q.k === 'bomb'); });
        expect(hurt(hp0), `${name} at (${ox}, ${oy})`).toBe(inside);
      }
    }
  });

  it('shock ring: hits anywhere inside the drawn reach, never outside it, and a jump clears it', () => {
    const A = SHARED().stomp;
    // points at normalized radius s of the drawn ellipse, dy px off the boss's row (the room is shallower than the ellipse)
    for (const [sr, dy, z, hit] of [[0.97, 0, 0, true], [1.03, 0, 0, false], [0.97, 30, 0, true], [1.03, 30, 0, false], [0.97, -30, 0, true], [0.5, 20, 0, true], [-0.97, 0, 0, true], [0.5, 0, 40, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, b = boss(520, 222); b.st = 0; start(b, 'stomp');
      const R = ringZone(b.x, b.y, A);
      expect(R.rx).toBe((A.radius ?? 0) + (A.band ?? 0));
      const hx = R.x + Math.sign(sr) * R.rx * Math.sqrt(sr * sr - (dy / R.ry) ** 2), hy = R.y + dy; const hp0 = h.hp;
      expect(inEllipse(R, hx, hy)).toBe(Math.abs(sr) < 1);
      run(4, () => { h.x = hx; h.y = hy; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; return b.state === 'recover' && !W.projs.some((p) => p.k === 'ring'); });
      expect(hurt(hp0), `ring at s ${sr}, dy ${dy}, z ${z}`).toBe(hit);
    }
  });

  it('charge: the aim line is the strip the charge sweeps; a hero just past its end or beside it is not hit', () => {
    const A = SHARED().charge;
    // [hero x relative to the lane's far end (minus body overlap), hero depth offset relative to the lane edge, hit?]
    for (const [fx, fy, hit] of [[-2, 0, true], [2, 0, false], [-60, -2, true], [-60, 2, false]] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, hw = h.w / 2, b = boss(300, 222); h.x = 700; h.y = 222; start(b, 'charge');
      run(0.1); const L = chargeLane(b, A);
      expect([L.depth, L.x1 - L.x0]).toEqual([A.box![2], (A.speed ?? 0) * (A.time ?? 0) + A.box![1] - A.box![0]]);
      const hx = L.x1 + hw + fx, hy = L.y + (fy === 0 ? 0 : L.depth + fy); const hp0 = h.hp;
      run(3, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; return b.state === 'recover'; });
      expect(hurt(hp0), `charge, hero ${fx} px past the end, ${fy} px off the edge`).toBe(hit);
      expect(b.x + A.box![1]).toBeLessThanOrEqual(L.x1 + 0.001); // it stopped at the end of its line
    }
  });

  it('鲍尔 王座冲撞 (the only shipped dash): hit at 0.97 of the warned lane, missed at 1.03 (length and depth, rage too)', () => {
    // BACKLOG 39 (SPEC M2 验收: every executor gets the 0.97 / 1.03 check): the lane drawn in the wind-up is the strip swept
    for (const rage of [false, true]) for (const [k, axis] of [[0.97, 'x'], [1.03, 'x'], [0.97, 'y'], [1.03, 'y']] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!, hw = h.w / 2, b = boss(240, 222, 'baul'); b.face = 1; b.cdir = 1;
      if (rage) { b.phase = 2; b.hp = 1; }
      h.x = 700; h.y = 222; start(b, 'ram');
      run(0.1);
      const L = bossWarning(b);
      if (!L || !('lane' in L)) throw new Error('no lane warned');
      const lane = L.lane, x0 = b.x, reach = lane.x1 - x0;
      // x: the hero's near edge at k of the way from the boss to the lane's far end, on the lane's row;
      // y: the hero in the middle of the lane's length, k × depth off its row
      const hx = axis === 'x' ? x0 + k * reach + hw : (x0 + lane.x1) / 2, hy = axis === 'x' ? lane.y : lane.y + k * lane.depth;
      const hp0 = h.hp;
      run(4, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; h.z = 0; return b.state === 'recover'; });
      expect(hurt(hp0), `ram rage=${rage} ${axis} at ${k}`).toBe(k < 1);
    }
  });

  it('slam: the circle shown from the wind-up start is where the bomb lands, even if the hero switches sides', () => {
    const h = W.hero!, A = W.D.monsters.imp.attacks.smash;
    const m = makeMon('imp', 400, 222); m.state = 'idle'; m.inv = 0; m.cd = 0; W.ents.push(m);
    h.x = 440; h.y = 222; tick(STEP);
    expect(m.state).toBe('smash');
    const shown = smashX(m, A);
    run(1, () => { h.x = 370; return W.projs.some((p) => p.k === 'bomb'); }); // the hero hops over to the other side
    const p = W.projs.find((q) => q.k === 'bomb');
    expect(p && p.k === 'bomb' ? p.tx : NaN).toBe(shown);
    expect(A.wind + (A.delay ?? 0)).toBeGreaterThanOrEqual(0.9);
  });
});

/**
 * When a boss move takes effect, counted from the start of its wind-up, for the executors with a ground warning: the
 * dash starts running, the ring goes out on landing (both when the wind-up ends). A new executor with a warning adds its
 * own line here (the test below fails until it does).
 */
const EFFECT: Partial<Record<BossAttack['do'], (b: Mon) => boolean>> = {
  dash: (b) => b.state === 'act',
  beam: (b) => b.state === 'act',
  ring: () => W.projs.some((p) => p.k === 'ring'),
  marks: (b) => b.mk.some((m) => m.done),
  // the cart leaves from behind the boss when the wind-up ends
  roller: () => W.projs.some((p) => p.k === 'cart'),
  // 维克多's chain leaves his hand when the wind-up ends (BACKLOG 111)
  chain: () => W.projs.some((p) => p.k === 'chain'),
  // 奥古斯丁's 摘星 (BACKLOG 119): the drag starts when the wind-up ends (the blast comes after it)
  pull: (b) => b.state === 'act',
};

describe('boss ground warnings come early enough (BACKLOG 22)', () => {
  it('line, area and screen moves: from the warning first drawn to the effect is not below the PILLARS minimum (rage too)', () => {
    const warned = bossMoves().filter(([, , a]) => a.kind === 'line' || a.kind === 'area' || a.kind === 'screen');
    expect(warned.length).toBeGreaterThan(0);
    for (const [id, name, a] of warned) for (const rage of [false, true]) {
      if (a.rage && !rage) continue;
      const effect = EFFECT[a.do]; expect(effect, `${id}.${name}: do ${a.do} has no effect check`).toBeDefined();
      resetRun(); game.wave = 99; game.god = true;
      const h = W.hero!; h.x = 200; h.y = 222;
      const b = boss(560, 222, id); b.phase = rage ? 2 : 1; start(b, name);
      let t = 0, shown = -1;
      for (; t < 5 && !effect!(b); t += STEP) { if (shown < 0 && bossWarning(b)) shown = t; tick(STEP); }
      expect(shown, `${id}.${name}: a warning is drawn`).toBeGreaterThanOrEqual(0);
      expect(t - shown, `${id}.${name} rage=${rage}: warning to effect`).toBeGreaterThanOrEqual(MIN[a.kind] - STEP / 2);
    }
  });
});

describe('marks: ground spots (BACKLOG 28)', () => {
  /** Runs boss move `mv` (a `marks` move of 老霍克, or `A` swapped in) with the hero held at (hx, hy, hz); true if the hero was hit. */
  function spot(hx: (b: Mon) => number, hy: (b: Mon) => number, hz = 0, A?: BossAttack, rage = true): { hit: boolean; b: Mon } {
    resetRun(); game.wave = 99;
    if (A) W.D.bosses.hawk.attacks.fog = A;
    const h = W.hero!, b = boss(400, 222, 'hawk'); b.face = 1; b.phase = rage ? 2 : 1; h.x = 300; h.y = 222; start(b, 'fog');
    tick(STEP); // the wind-up places the spots
    const hp0 = h.hp, x = hx(b), y = hy(b);
    run(4, () => { h.x = x; h.y = y; h.z = hz; h.vz = 0; h.vx = 0; h.vy = 0; return b.state === 'recover'; });
    return { hit: hurt(hp0), b };
  }

  it('the spots are drawn from the first frame of the wind-up, where the data says, and never move', () => {
    resetRun(); game.wave = 99;
    const A = HAWK().fog, h = W.hero!, b = boss(400, 222, 'hawk'); b.face = 1; b.phase = 2; h.x = 300; h.y = 222; start(b, 'fog');
    tick(STEP);
    const w = bossWarning(b); if (!w || !('marks' in w)) throw new Error('no marks warning');
    expect(w.marks.map((m) => [m.z.x, m.z.y, m.z.rx, m.z.ry])).toEqual(A.marks!.map(([mx]) => [400 + mx, 222, A.radius, A.hitDepth]));
    const at = b.mk.map((m) => m.at);
    expect(at).toEqual([0.9, 1.15, 1.4].map((t) => expect.closeTo(t, 6)));
    h.x = 700; h.y = 200; b.face = -1; run(0.3);
    const w2 = bossWarning(b); if (!w2 || !('marks' in w2)) throw new Error('no marks warning');
    expect(w2.marks.map((m) => m.z.x)).toEqual(A.marks!.map(([mx]) => 400 + mx));
    expect(w2.marks[0].k).toBeGreaterThan(w.marks[0].k); // brighter as it comes
  });

  it('hits inside the drawn circle (0.97), misses just outside (1.03), across and along the circle, and a jump clears it', () => {
    const A = HAWK().fog, r = A.radius!, d = A.hitDepth!;
    for (const [ox, oy, z, hit] of [[0.97, 0, 0, true], [1.03, 0, 0, false], [-0.97, 0, 0, true], [-1.03, 0, 0, false], [0, 0.97, 0, true], [0, 1.03, 0, false], [0, -0.97, 0, true], [0, -1.03, 0, false], [0, 0, (A.top ?? 0) + 1, false]] as const) {
      const res = spot((b) => b.mk[1].x + ox * r, (b) => b.mk[1].y + oy * d, z);
      expect(res.hit, `spot 2 at (${ox}, ${oy}), z ${z}`).toBe(hit);
    }
    // between two spots (60 px apart, radius 28) there is a gap
    expect(spot((b) => (b.mk[0].x + b.mk[1].x) / 2, (b) => b.mk[0].y).hit).toBe(false);
  });

  it('each spot goes off at its own time, one after another', () => {
    resetRun(); game.wave = 99; game.god = true;
    const A = HAWK().fog, h = W.hero!, b = boss(400, 222, 'hawk'); b.face = 1; b.phase = 2; h.x = 200; h.y = 222; start(b, 'fog');
    const when: number[] = []; let t = 0;
    for (; t < 3 && b.state !== 'recover'; t += STEP) { tick(STEP); b.mk.forEach((m, i) => { if (m.done && when[i] === undefined) when[i] = t; }); }
    expect(when.length).toBe(3);
    when.forEach((w, i) => expect(w).toBeCloseTo(A.rageWind! + A.delay! + i * A.stagger!, 1));
  });

  it('from hero: spots around the hero\'s feet at the start; from floor: spread over the room with the safe gaps left open (made-up data)', () => {
    const base = HAWK().fog;
    const hero = { ...base, from: 'hero' as const, marks: [[0, 0], [-44, 0], [44, 0]] as [number, number][], radius: 16 };
    let res = spot(() => 300, () => 222, 0, hero);
    expect(res.b.mk.map((m) => m.x)).toEqual([300, 256, 344]);
    expect(res.hit).toBe(true);
    res = spot(() => 300 + 22, () => 222, 0, hero); // between the middle spot and the right one
    expect(res.hit).toBe(false);
    const floor = { ...base, from: 'floor' as const, marks: undefined, step: 56, safe: 2, safeW: 64, radius: 30, hitDepth: 36 };
    res = spot(() => 10, () => 222, 0, floor);
    const xs = res.b.mk.map((m) => m.x), holes = xs.slice(1).map((x, i) => x - xs[i]).filter((g) => g > 56);
    expect(holes.length).toBe(2);
    for (const g of holes) expect(g - 2 * 30).toBeGreaterThanOrEqual(64); // each gap leaves at least safeW of open floor
    expect(xs.length).toBeGreaterThan(10);
  });
});

/** The card of boss `name` in docs/ART.md 首领: from its bold name line to the next bold name or heading. */
function card(art: string, name: string): string {
  // the card's title may put a title before the name (**守阶人赛琳娜**, BACKLOG 118)
  const m = new RegExp(`\\*\\*[^*\\n]{0,6}${name}\\*\\*`).exec(art); if (!m) return '';
  const rest = art.slice(m.index + m[0].length), end = rest.search(/\n\*\*[^*\n]+\*\*（|\n## /);
  return end < 0 ? rest : rest.slice(0, end);
}
/** What breaks docs/ART.md 首领's rule for a boss drawn from its card: parts on the card, attack boxes no longer than the part. */
function cardProblems(B: BossData, art: string): string[] {
  const c = card(art, B.name), line = /\n- 招式：(.*)/.exec(c)?.[1] ?? '', said = [...line.matchAll(/（([^）]*)）/g)].map((m) => m[1]), out: string[] = [];
  if (!c) return [`no card for ${B.name}`];
  for (const [k, a] of [...Object.entries(B.attacks), ...Object.entries(B.copies ?? {})]) {
    if (!said.some((p) => p.includes(a.part))) out.push(`${k}: part ${a.part} is not on the card`);
    const len = B.parts[a.part];
    if (a.do === 'box' && a.box) {
      const far = Math.max(Math.abs(a.box[0]), Math.abs(a.box[1]));
      if (len === undefined) out.push(`${k}: no drawn length for ${a.part}`); else if (far > len) out.push(`${k}: box reaches ${far} > ${a.part} ${len}`);
    }
  }
  return out;
}

describe('boss moves match their art card (BACKLOG 22)', () => {
  const art = fs.readFileSync('docs/ART.md', 'utf8');
  it('every boss with card: true', () => {
    for (const [id, B] of Object.entries(DEFAULT_DATA.bosses)) if (B.card) expect(cardProblems(B, art), id).toEqual([]);
  });

  it('the check catches a part not on the card and a box longer than the part (made-up data)', () => {
    const B = clone(DEFAULT_DATA.bosses.hawk);
    const sweep = { ...B.attacks.sweep, part: '长戟', box: [-6, 88, 20, 0, 60] as AttackData['box'] };
    Object.assign(B, { card: true, parts: { 长戟: 100, 灯钩: 100 }, attacks: { sweep } });
    expect(cardProblems(B, art)).toEqual([]);
    sweep.part = '锤子'; expect(cardProblems(B, art)).toEqual(['sweep: part 锤子 is not on the card', 'sweep: no drawn length for 锤子']);
    sweep.part = '长戟'; sweep.box = [-6, 120, 20, 0, 60]; expect(cardProblems(B, art)).toEqual(['sweep: box reaches 120 > 长戟 100']);
    sweep.box = [-110, 90, 20, 0, 60]; expect(cardProblems(B, art)).toEqual(['sweep: box reaches 110 > 长戟 100']);
    B.name = '没有卡的人'; expect(cardProblems(B, art)).toEqual(['no card for 没有卡的人']);
  });
});

describe('the M4 and M6 monsters\' moves match their art row (SPEC M4 验收 新小怪, BACKLOG 121, 162)', () => {
  const art = fs.readFileSync('docs/ART.md', 'utf8');
  const table = art.slice(art.indexOf('### 小怪的招式'), art.indexOf('## 场景'));
  const M4 = ['bat', 'gargoyle', 'guard', 'construct', 'echo', 'inquisitor', 'wraith', 'beetle', 'inkshade'];
  /** The 招式 cell of `name`'s M4 or M6 row, or ''. */
  const row = (name: string): string => new RegExp(`\\n\\| ${name}（M[46][^）]*） \\| ([^|]*) \\|`).exec(table)?.[1] ?? '';
  /** What breaks the rule: each move's part on its row, a melee / sweep box no longer than the part. */
  function problems(id: string, D = DEFAULT_DATA): string[] {
    const m = D.monsters[id as keyof typeof D.monsters], said = [...row(m.name).matchAll(/（([^）]*)）/g)].map((x) => x[1]), out: string[] = [];
    if (!said.length) return [`no M4 row for ${m.name}`];
    for (const [k, a] of Object.entries(m.attacks) as [string, AttackData][]) {
      if (!a.part) { out.push(`${k}: no part`); continue; }
      if (!said.some((p) => p.includes(a.part!))) out.push(`${k}: part ${a.part} is not on the row`);
      const len = m.parts?.[a.part];
      if (len === undefined) out.push(`${k}: no drawn length for ${a.part}`);
      else if (a.box && (a.kind === 'melee' || a.kind === 'sweep')) { const far = Math.max(Math.abs(a.box[0]), Math.abs(a.box[1])); if (far > len) out.push(`${k}: box reaches ${far} > ${a.part} ${len}`); }
    }
    return out;
  }
  it('the eight M4 monsters and 墨影', () => {
    for (const id of M4) expect(problems(id), id).toEqual([]);
  });
  it('the check catches a part not on the row, a missing length and a box longer than the part (made-up data)', () => {
    const D = clone(DEFAULT_DATA), g = D.monsters.guard;
    g.attacks.spear.part = '锤子'; expect(problems('guard', D)).toEqual(['spear: part 锤子 is not on the row', 'spear: no drawn length for 锤子']);
    g.attacks.spear.part = '长枪'; g.attacks.spear.box = [0, 80, 10, 10, 36]; expect(problems('guard', D)).toEqual(['spear: box reaches 80 > 长枪 56']);
  });
});

describe('boss card rules (SPEC M2 验收·首领数据, BACKLOG 39)', () => {
  // 老霍克, 巴克 and 哈罗德 at least four moves, 大工头 and 鲍尔 at least three; each with one rage move and at least one sig
  const MIN_MOVES: Record<string, number> = { hawk: 4, buck: 4, harold: 4, foreman: 3, baul: 3, reynard: 4, cyrus: 4, victor: 5, selene: 5, augustine: 4, shadow: 3 };
  /** Rage-only moves: one each, 维克多 two (夜罚者's 夜翼俯冲 and 罪匣开, SPEC M4 7.). */
  const RAGE_MOVES: Record<string, number> = { victor: 2, shadow: 0 }; // 你的影子 has none of its own: in rage it does every copied move twice (`echo`, SPEC M6 6.)

  it('every boss: card, at least one signature move, enough moves, exactly one rage move (维克多 two)', () => {
    expect(Object.keys(DEFAULT_DATA.bosses).sort()).toEqual(Object.keys(MIN_MOVES).sort());
    for (const [id, b] of Object.entries(DEFAULT_DATA.bosses) as [string, BossData][]) {
      const moves = Object.values(b.attacks);
      expect(b.card, `${id} card`).toBe(true);
      expect(moves.filter((a) => a.sig).length, `${id} sig`).toBeGreaterThanOrEqual(1);
      expect(moves.length, `${id} moves`).toBeGreaterThanOrEqual(MIN_MOVES[id]);
      expect(moves.filter((a) => a.rage).length, `${id} rage`).toBe(RAGE_MOVES[id] ?? 1);
    }
  });

  it('every boss move: its wind-up can be interrupted by a heavy hit; its attack frames cannot', () => {
    const heavy = W.D.moves.atk3.hits![0];
    for (const [id, name] of bossMoves()) {
      for (const [state, ok] of [['wind', true], ['act', false]] as const) {
        resetRun(); game.wave = 99;
        const h = W.hero!, b = boss(520, 222, id); h.x = 470; h.y = 222; b.brkCd = 0; b.jumped = false;
        go(b, state); b.mv = name;
        hitTarget(h, b, heavy, h.x);
        expect(b.state === 'interrupted', `${id}.${name} hit in ${state}`).toBe(ok);
      }
    }
  });
});
