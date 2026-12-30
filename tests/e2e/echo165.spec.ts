import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 165 (SPEC M6 6.): 你的影子's copied skills, desktop. For each branch: real buttons into 天洞 (?dev), the three it
// takes are the three the save cast most; every one of its 19 skills, wind-up and stroke (screenshots `165_{skill}_*`,
// put together as three sheets for the PR); 慢半拍's pale shadow and warning; a fight against three thrown at range and one
// against three up close, by the walking bot, no console error.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const HOLE = 10;
const GUN = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'gunner').weapon as number;
/** The same save as a 枪手's: their first gun in hand. */
const GUNNER = { cls: 'gunner', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: GUN } : b)) };
/** And as a 魔法师's (BACKLOG 270): their first staff. */
const WAND = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'mage').weapon as number;
const MAGE = { cls: 'mage', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: WAND } : b)) };
/** And as a 刺客's (BACKLOG 304): their first 匕首. */
const BLADE = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'assassin').weapon as number;
const KNIVES = { cls: 'assassin', bag: FIXTURE.bag.map((b: object, i: number) => (i === FIXTURE.worn.weapon ? { ...b, id: BLADE } : b)) };
const SKILLS = {
  blood: ['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy', 'bloodRush', 'guillotine'],
  rune: ['iceCircle', 'fireCircle', 'plagueCircle', 'requiem', 'deathKnight'],
  saint: ['draw', 'slash', 'rift', 'flurry', 'wheel'],
  // the 枪手's 18 (BACKLOG 225)
  cannon: ['bigShot', 'flamer', 'vent', 'gatling', 'mortar', 'starCannon', 'kick', 'scatter'],
  clock: ['windup', 'turret', 'overload', 'grenade', 'fanfire'],
  pistol: ['spinKick', 'hover', 'gunDance', 'twinRun', 'deadeye'],
  // the 魔法师's 16 (BACKLOG 270)
  element: ['fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'gust'],
  summon: ['salamander', 'iceWolf', 'thunderbird', 'stoneGolem', 'chord'],
  chrono: ['gravity', 'slit', 'starcall', 'ray'],
  // the 刺客's 17 (BACKLOG 304)
  raven: ['slipBehind', 'hookChain', 'linkChain', 'shadowKill', 'sweep', 'jabs'],
  venom: ['fang', 'sand', 'acid', 'numbDart', 'rend', 'knifeFan'],
  hunter: ['beartrap', 'arrowRain', 'brand', 'blastTrap', 'fullDraw', 'sweep', 'jabs'],
} as const;
const FIGHT = { blood: ['meteor', 'arc', 'guillotine'], rune: ['iceCircle', 'requiem', 'deathKnight'], saint: ['flurry', 'wheel', 'cleave'], /* (not 加农炮: the bot steps out of its row, so it seldom starts) */ cannon: ['mortar', 'starCannon', 'flamer'], clock: ['windup', 'turret', 'overload'], pistol: ['gunDance', 'hover', 'deadeye'], element: ['strike', 'iceWall', 'stormCloud'], summon: ['thunderbird', 'stoneGolem', 'chord'], chrono: ['gravity', 'starcall', 'slit'], raven: ['slipBehind', 'shadowKill', 'linkChain'], venom: ['acid', 'rend', 'sand'], hunter: ['beartrap', 'arrowRain', 'blastTrap'] } as const;

/** Into 天洞's boss room by the real buttons, the save having cast `uses` (one of version 2: from an older one the other branches' casts are dropped, BACKLOG 190); the shadow down and its lines over. */
async function enter(page: Page, branch: string, uses: Record<string, number>): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIXTURE, ...(['cannon', 'clock', 'pistol'].includes(branch) ? GUNNER : ['element', 'summon', 'chrono'].includes(branch) ? MAGE : ['raven', 'venom', 'hunter'].includes(branch) ? KNIVES : {}), branch, uses });
  await openGame(page);
  await press(page, '#tCont', false); await press(page, '#ovTown button[data-act="depart"]', false);
  await page.locator(`#dgList button[data-dg="${HOLE}"]`).scrollIntoViewIfNeeded(); await press(page, `#dgList button[data-dg="${HOLE}"]`, false);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await page.evaluate(() => { const G = window.__game; G.seed(165); G.game.god = true; G.room(2); });
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game; G.game.talk = []; G.game.boss.cd = 99; });
}
/** The shadow at x 560 does `mv` next, the hero `dx` px off; steps the frozen game to where `cond` (on the boss `e`, its pale shadow `g`, the projectiles `P`) holds. */
const play = (page: Page, mv: string, dx: number, phase: number): Promise<void> => page.evaluate(([m, d, p]) => {
  const G = window.__game, h = G.hero, e = G.game.boss, B = G.D.bosses.shadow; G.game.frozen = true; G.projs.length = 0; G.nums.length = 0; G.game.banner = null;
  for (const k of ['mow', 'whip']) B.attacks[k].reach = 0;
  Object.assign(h, { x: 560 - (d as number), y: 222, z: 0, vx: 0, vy: 0, face: 1, state: 'idle', move: null, mkey: null, inv: 0, hp: h.maxHp });
  Object.assign(e, { x: 560, y: 222, z: 0, kb: 0, vx: 0, vy: 0, face: -1, state: 'idle', st: 0, cd: 0, phase: p, copies: [m], echo: undefined, dive: undefined });
}, [mv, dx, phase] as const);
const stepUntil = (page: Page, cond: string): Promise<void> => page.evaluate((c) => new Promise<void>((done, fail) => {
  const G = window.__game, f = new Function('e', 'g', 'P', `return ${c}`) as (e: unknown, g: unknown, P: unknown) => boolean; let n = 0;
  const check = () => {
    if (G.game.stepN === 0) { const e = G.game.boss; if (f(e, e.echo && e.echo.g, G.projs)) { done(); return; } if (++n > 600) { fail(new Error(`${c} never happened`)); return; } G.game.stepN = 1; }
    requestAnimationFrame(check);
  };
  check();
}), cond);
const shot = async (page: Page, name: string): Promise<void> => { await page.waitForTimeout(60); await page.locator('#cv').screenshot({ path: `${SHOTS}/165_${name}.png` }); };

for (const branch of ['blood', 'rune', 'saint', 'cannon', 'clock', 'pistol', 'element', 'summon', 'chrono', 'raven', 'venom', 'hunter'] as const) {
  test(`${branch}: 你的影子 takes the three cast most; each copied skill's wind-up, stroke and 慢半拍; a fight`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, `${branch} `);
    const three = FIGHT[branch];
    await enter(page, branch, { possess: 99, swap: 98, guard: 97, rise: 1, [three[0]]: 30, [three[1]]: 20, [three[2]]: 10 });
    expect((await page.evaluate(() => window.__game.state())).shadow).toMatchObject({ copies: [...three], echo: null });

    for (const mv of SKILLS[branch]) {
      const A = await page.evaluate((m) => window.__game.D.bosses.shadow.copies[m], mv), dx = Math.max(Math.min(84, (A.reach ?? 99) - 8), (A.minReach ?? 0) + 40);
      await play(page, mv, dx, 1);
      if (mv === three[0]) { await stepUntil(page, `e.mv === '${mv}' && e.st > 0.2`); expect(await page.evaluate(() => window.__game.nums.filter((n: { kind: string }) => n.kind === 'copy').map((n: { v: string }) => n.v))).toEqual([await page.evaluate((m) => window.__game.D.skills[m].name, mv)]); await shot(page, `${mv}_name`); }
      await stepUntil(page, `e.mv === '${mv}' && e.state === 'wind' && e.st > ${A.wind * 0.75}`); await shot(page, `${mv}_wind`);
      const thrown = ['orb', 'roller', 'chain'].includes(A.do);
      await stepUntil(page, thrown ? 'P.length > 0 && P[0].t > 0.12' : A.do === 'marks' ? `e.mk.some((m) => m.done)` : A.do === 'pull' ? "e.state === 'recover'" : `e.state === 'act' && e.st > ${A.do === 'dash' ? 0.12 : 0.07}`);
      await shot(page, `${mv}_out`);
      // in rage: the second one, about to come
      await play(page, mv, dx, 2);
      await stepUntil(page, `g && e.echo.t > ${A.do === 'marks' ? 0.4 : 0.3}`); await shot(page, `${mv}_echo`);
      expect((await page.evaluate(() => window.__game.state())).shadow!.echo).toMatchObject({ k: mv, first: false });
      await page.evaluate(() => { window.__game.game.boss.copies = []; }); // (or the next one begins on the very step this one is over)
      await stepUntil(page, '!e.echo');
    }

    // a fight against its three, the walking bot's real inputs, rage from the start, HP enough to see every move
    await page.evaluate((k) => {
      const G = window.__game, b = G.game.boss; for (const m of ['mow', 'whip']) b.cd = 0, G.D.bosses.shadow.attacks[m].reach = m === 'mow' ? 110 : 88;
      Object.assign(b, { copies: [...k], state: 'idle', cd: 0, phase: 2, hp: 4e6, maxHp: 1e7 }); G.game.frozen = false; G.auto(true, { style: 'walk' }); G.speed(4);
    }, three);
    // it draws its moves at random: one that has come three times leaves the draw, or now and then the third waits longer than this
    await expect.poll(() => page.evaluate((k) => {
      const G = window.__game, s = G.stats().shadow, left = k.filter((m) => (s[m]?.starts ?? 0) < 3);
      if (left.length) G.game.boss.copies = left; return left.length;
    }, three), { timeout: 60_000 }).toBe(0);
    await page.evaluate(() => { const G = window.__game; G.auto(false); });
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
