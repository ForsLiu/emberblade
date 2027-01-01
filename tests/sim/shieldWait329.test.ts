// BACKLOG 329: what comes from afar, a 骑士's walking bot takes on the shield as often as `guard.byCls.knight.bot` says of the close blows (tests/sim/shieldBot316.test.ts), and is out of the way of the rest; anybody else's is out of the way of all.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type AttackData } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { tidyLayout } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { fireShot, rollCart, throwBomb } from '../../src/logic/projectiles';

const D = DEFAULT_DATA, N = 160;
afterEach(() => { setBot(false); bot.guard = true; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });
const KINDS = ['keg', 'bullet', 'cart', 'charge', 'beam'] as const;
/** N of them, one after the other, each at a hero whose hands are free (a keg and a beam half a second before they strike: earlier he goes on with his own blows, and mostly out of it): how many met in time, held off, taken, gone by. */
function trial(cls: string, kind: (typeof KINDS)[number]): { perfect: number; block: number; struck: number; out: number } {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(cls), { started: true, lv: 20 }); fixSave(); save.bar = tidyLayout(); fixSeed(3); resetRun(); game.wave = 0; bot.guard = false; const got = { perfect: 0, block: 0, struck: 0, out: 0 };
  for (let n = 0; n < N; n++) {
    setBot(false); W.ents = []; W.projs = []; inp.held = {}; inp.buf = null; for (let i = 0; i < 2; i++) tick(STEP); const h = W.hero!; Object.assign(h, { state: 'idle', move: null, mkey: null, hp: 1e6, x: 400, y: 222, face: 1, inv: 0, backCd: 9, z: 0, vz: 0 }); h.cds = Object.fromEntries(Object.keys(W.D.skills).map((k) => [k, k === 'guard' ? 0 : 99])); setBot(true, 'walk');
    const boss = kind === 'charge' || kind === 'beam' || kind === 'cart', e = boss ? makeMon('boss', 620, 222, { charge: 'baul', beam: 'harold', cart: 'foreman' }[kind as 'cart']) : makeMon(kind === 'keg' ? 'imp' : 'gunner', 590, 222); Object.assign(e, { inv: 0, hp: 1e7, maxHp: 1e7, hit: 1e9, face: -1, cdir: -1, cd: 99 }); go(e, 'idle'); W.ents.push(e); if (boss) game.boss = e;
    if (kind === 'keg') throwBomb(e, { ...(W.D.monsters.imp.attacks!.throw as AttackData), jitter: [0, 0], delay: 0.5 }); else if (kind === 'bullet') fireShot(e, W.D.monsters.gunner.attacks!.shot as AttackData); else if (kind === 'cart') rollCart(e, W.D.bosses.foreman.attacks.cart); else { go(e, 'wind'); e.mv = kind === 'charge' ? 'ram' : 'beam'; if (kind === 'beam') e.st = W.D.bosses.harold.attacks.beam.wind - 0.5; }
    const a = runStats(); for (let i = 0; i < 150; i++) { e.cd = 99; tick(STEP); if (!boss || kind === 'cart' ? !W.projs.some((p) => p.k !== 'back') && i > 5 : !['wind', 'act'].includes(e.state)) break; } const b = runStats();
    if (b.branch.perfects > a.branch.perfects) got.perfect++; else if (b.branch.blocks > a.branch.blocks) got.block++; else if (b.hurt > a.hurt) got.struck++; else got.out++;
  }
  return got;
}
it.each(KINDS)('%s', (kind) => {
  const B = D.skills.guard.byCls!.knight.bot, r = trial('knight', kind); console.log(`[329] ${kind}: ${JSON.stringify(r)}`);
  expect(r.perfect / N).toBeGreaterThan(B.perfect - 0.12); expect(r.perfect / N).toBeLessThan(B.perfect + 0.12); expect(r.block / N).toBeGreaterThan(B.block - 0.15); expect(r.block / N).toBeLessThan(B.block + 0.12); expect(r.struck / N, 'and is not simply struck (a bullet nobody sidesteps: the rest of them strike)').toBeLessThan(kind === 'bullet' ? 0.4 : 0.1);
});
it('a 剑士 holds nothing up to any of them', () => { for (const kind of KINDS) { const r = trial('swordsman', kind); expect([r.perfect, r.block], kind).toEqual([0, 0]); } });
