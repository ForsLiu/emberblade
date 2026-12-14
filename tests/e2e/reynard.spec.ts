import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, departTo, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 107: 王道关's boss room on a first clear, on the three screens. 雷纳德 in front of the gate (d6.block, then the
// hero's d6.reply); each of his four moves' wind-ups (盾推, 盾冲 with its aim band, 圣灯照路 with its strip, 盾墙 in rage),
// the lantern flashing starlight white while it can be interrupted; the outstretched hand (d6.hand, no outline: no super
// armor); beaten, he kneels (d6.lose), then stands where he is; the hero walks past him with real keys: d6.waited.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const bubbleKey = (page: Page) => page.evaluate(() => window.__game.state().bubble?.key ?? null);
function freezeWhen(page: Page, cond: string): Promise<void> {
  return page.evaluate((c) => new Promise<void>((done) => {
    const G = window.__game, f = new Function('e', 'G', `return ${c}`) as (e: unknown, g: unknown) => boolean;
    const check = () => { const e = G.game.boss; if (e && f(e, G)) { G.game.frozen = true; done(); } else requestAnimationFrame(check); };
    check();
  }), cond);
}
const unfreeze = (page: Page) => page.evaluate(() => { window.__game.game.frozen = false; });
/** Starts move `mv` the way his AI does (aimed the way he faces), the hero `dx` px in front of him. */
const startMove = (page: Page, mv: string, dx: number, rage = false) => page.evaluate(([m, d, r]) => {
  const G = window.__game, b = G.game.boss, h = G.hero;
  h.x = b.x + b.face * (d as number); h.y = b.y; b.face = h.x >= b.x ? 1 : -1;
  Object.assign(b, { state: 'wind', st: 0, mv: m, hitDone: false, jumped: false, mk: [], cdir: b.face, phase: r ? 2 : 1, brkCd: 0 });
}, [mv, dx, rage] as [string, number, boolean]);

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: 王道关 — 雷纳德's moves, the outstretched hand, giving up and staying, walking past him`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await page.goto('./');
    await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, FIXTURE);
    await openGame(page);
    await press(page, '#tCont', mobile);
    await departTo(page, 5, mobile);
    await page.evaluate(() => { window.__game.game.god = true; window.__game.room(2); });

    // he lands in front of the gate: 请回去吧。 then the hero's 路我自己走。
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d6.block');
    // landed: he holds his moves for the pictures (each is started below the way his AI does)
    await freezeWhen(page, `e.state !== 'spawn'`);
    await page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, vx: 0, vy: 0 }); });
    await unfreeze(page);
    await page.screenshot({ path: `${SHOTS}/${tag}_107_block.png` });
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d6.reply');

    // the four wind-ups, frozen halfway (the lantern blinks starlight white while it can be interrupted)
    for (const [mv, dx, rage] of [['shove', 40, false], ['charge', 160, false], ['lamp', 140, false], ['wall', 120, true]] as const) {
      await startMove(page, mv, dx, rage);
      await freezeWhen(page, `e.state === 'wind' && e.mv === '${mv}' && e.st > 0.35`);
      const s = await page.evaluate(() => { const G = window.__game, b = G.game.boss; return { status: G.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.status ?? null, warn: G.game.boss && b.state }; });
      expect(s.status, `${mv} wind-up has super armor`).toBe('armor');
      await page.screenshot({ path: `${SHOTS}/${tag}_107_${mv}.png` });
      await unfreeze(page);
      await page.evaluate(() => { const b = window.__game.game.boss; Object.assign(b, { state: 'idle', st: 0, mv: '', cd: 99, phase: 1 }); });
    }

    // the outstretched hand at half HP: no moves, no outline, the line
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; h.x = b.x - b.face * -60; b.hp = b.maxHp * 0.49; b.cd = 0; });
    await freezeWhen(page, `e.state === 'pause' && e.st > 0.6`);
    expect(await bubbleKey(page)).toBe('d6.hand');
    expect(await page.evaluate(() => window.__game.state().monsters.find((m: { kind: string }) => m.kind === 'boss')?.status ?? null)).toBeNull();
    await page.screenshot({ path: `${SHOTS}/${tag}_107_hand.png` });
    await unfreeze(page);
    await expect.poll(() => page.evaluate(() => window.__game.save.flags.reynard_waited), { timeout: 6000 }).toBe(true);

    // beaten: one real attack finishes him; he kneels and says d6.lose
    await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; b.hp = 1; Object.assign(b, { state: 'idle', cd: 99 }); h.x = b.x - 30; h.y = b.y; h.face = 1; });
    await expect.poll(async () => {
      if (mobile) await page.tap('.b[data-a="atk"]'); else await page.keyboard.press('x');
      return page.evaluate(() => window.__game.game.boss?.end ?? '');
    }, { timeout: 10_000 }).toBe('bow');
    await expect.poll(() => bubbleKey(page), { timeout: 5000 }).toBe('d6.lose');
    await page.waitForTimeout(1300); // past the boss-down flash
    await page.screenshot({ path: `${SHOTS}/${tag}_107_lose.png` });
    // the core comes out of the lantern, then he stands where he is
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.end ?? ''), { timeout: 15_000 }).toBe('stay');
    await expect.poll(() => page.evaluate(() => !!window.__game.state().skills.includes('bloodRush'))).toBe(true);
    await page.waitForTimeout(3500); // the skill card goes
    const at = await page.evaluate(() => window.__game.game.boss.x);
    await page.screenshot({ path: `${SHOTS}/${tag}_107_stay.png` });

    // walking past him with the real key: 冬至那天，我替你守着台阶。
    await page.evaluate((x) => { const h = window.__game.hero; h.x = x - 60; h.y = window.__game.game.boss.y + 14; }, at);
    await page.keyboard.down('ArrowRight');
    await expect.poll(() => bubbleKey(page), { timeout: 8000 }).toBe('d6.waited');
    await page.keyboard.up('ArrowRight');
    await page.screenshot({ path: `${SHOTS}/${tag}_107_waited.png` });
    expect(await page.evaluate(() => window.__game.game.boss.x)).toBe(at);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
