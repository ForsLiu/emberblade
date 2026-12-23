import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';
import { choice, handOf } from './shadowHand';

// BACKLOG 186 (SPEC M7 验收·出错): a frame that throws half way through drawing, every canvas left in a mess: the next one runs
// and draws just the same picture, the error is kept and in the console. Sixty in a row: the panel, its two buttons work.
// One in the middle of an ending: the ending still comes to its words.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const roster = (s: object) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); };

for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: frames that throw — one is got over, 59 too, 60 bring the panel`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page), asked: string[] = [];
    page.on('dialog', (d) => { asked.push(d.type()); void d.accept(); });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./'); await page.evaluate(roster, { ...FIXTURE, branch: 'rune' }); await openGame(page);
    await press(page, '#tCont', mobile); await press(page, '#ovTown button[data-act="depart"]', mobile); await press(page, '#dgList button[data-dg="0"]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');

    // the picture stands still: before and after the bad frame it is the same to the pixel
    const same = await page.evaluate(async () => {
      const G = window.__game, cv = document.getElementById('cv') as HTMLCanvasElement, frames = (n: number) => new Promise<void>((done) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : done()); f(); });
      await frames(20); G.game.shake = 0; G.game.frozen = true; await frames(3);
      const a = cv.toDataURL(); await frames(2); const still = cv.toDataURL() === a;
      G.fault(1); await frames(4); const after = cv.toDataURL() === a; G.game.frozen = false;
      const t = G.game.time; await frames(10); return { still, after, on: G.game.time > t };
    });
    expect(same).toEqual({ still: true, after: true, on: true });
    expect(errors).toEqual(['pageerror: fault']);
    expect(await page.evaluate(() => window.__game.errors())).toEqual([{ at: expect.stringMatching(/^\d{4}-/), ver: expect.stringMatching(/^\d+\.\d+\.\d+\+([0-9a-f]{7}|dev)$/), scene: 'play', dungeon: 1, room: 1, msg: 'Error: fault', stack: expect.stringContaining('at '), n: 1 }]);

    // 59 in a row are got over too
    await page.evaluate(() => { window.__game.fault(59); });
    await expect.poll(() => errors.length).toBe(60);
    await page.evaluate(() => new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); }));
    await expect(page.locator('#dataFatal')).toHaveCount(0); expect(await page.evaluate(() => window.__game.game.mode)).toBe('play');

    // 60: the game stops under the panel, and not one frame more is tried
    // (the jump key held down all along presses none of its buttons)
    if (!mobile) await page.keyboard.down('Space');
    await page.evaluate(() => { window.__game.fault(100); });
    const panel = page.locator('#dataFatal'); await expect(panel).toContainText('出了点错');
    if (!mobile) { await page.keyboard.down('Space'); await page.keyboard.up('Space'); } await expect(panel).toContainText('游戏停住了。上次存好的进度还在。');
    await page.screenshot({ path: `${SHOTS}/${tag}_186_panel.png` });
    await page.waitForTimeout(200); expect(errors).toEqual(Array(120).fill('pageerror: fault'));
    for (const b of await panel.locator('button').all()) { const r = (await b.boundingBox())!; expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(vp.width); expect(r.y + r.height).toBeLessThanOrEqual(vp.height); expect(r.height).toBeGreaterThanOrEqual(44); }
    const [copy, again] = [panel.getByRole('button').nth(0), panel.getByRole('button').nth(1)];
    await expect(copy).toHaveText('复制错误'); if (mobile) await copy.tap(); else await copy.click(); await expect(copy).toHaveText('复制好了');
    const kept = await page.evaluate(() => window.__game.errors()); expect(kept).toHaveLength(1); expect(kept[0]).toMatchObject({ n: 120, scene: 'play', dungeon: 1, room: 1 });
    expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toEqual(kept);
    await expect(again).toHaveText('重新打开'); if (mobile) await again.tap(); else { await page.keyboard.press('Tab'); await expect(again).toBeFocused(); await page.keyboard.press('Enter'); }

    // back at the title, nothing asked on the way; the character and the errors are still there
    await expect(panel).toHaveCount(0); await page.waitForFunction(() => !!window.__game); await expect(page.locator('#ovTitle')).toHaveClass(/show/); expect(asked).toEqual([]);
    expect(await page.evaluate(() => window.__game.errors())).toEqual(kept);
    await press(page, '#tCont', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await page.evaluate(() => window.__game.save.lv)).toBe(FIXTURE.lv);
    expect(errors).toHaveLength(120);
    await ctx.close();
  });
}

test('d: one frame throws in the middle of an ending: it still comes to its words', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page), { atk, strike } = await handOf(ctx, page, false);
  await page.goto('./'); await page.evaluate(roster, { ...FIXTURE, branch: 'saint' }); await openGame(page);
  await page.click('#tCont'); await page.click('#ovTown button[data-act="depart"]'); await page.click('#dgList button[data-dg="10"]');
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await page.evaluate(() => { const G = window.__game; Object.assign(G.D.growth.dodge, { min: 1, max: 1 }); G.room(2); });
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
  await page.evaluate(() => { const G = window.__game, b = G.game.boss, h = G.hero; G.game.talk = []; Object.assign(b, { x: 380, y: 222, cd: 99, hp: 1 }); b.tide.t = 99; Object.assign(h, { x: 344, y: 222, face: 1, hp: h.maxHp }); });
  await expect.poll(async () => { await atk(); return !!(await choice(page)); }, { timeout: 5_000, intervals: [60] }).toBe(true);
  await page.waitForFunction(() => window.__game.game.choice?.phase === 'lit' && window.__game.game.choice.t > 0.7, undefined, { timeout: 20_000 });
  await strike('cut');
  await page.waitForFunction(() => window.__game.game.choice?.phase === 'show' && window.__game.game.choice.t > 2, undefined, { polling: 'raf', timeout: 10_000 });
  await page.evaluate(() => { window.__game.fault(1); });
  await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 15_000 });
  expect(errors).toEqual(['pageerror: fault']);
  expect(await page.evaluate(() => window.__game.errors().map((e: { scene: string; dungeon: number; room: number }) => [e.scene, e.dungeon, e.room]))).toEqual([['play choice show', 11, 3]]);
  await ctx.close();
});
