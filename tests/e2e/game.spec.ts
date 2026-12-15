import { test, expect } from '@playwright/test';
import { collectErrors, departTo, enterDungeon, openGame, startBot, newMobilePage, SHOTS, VIEWPORTS } from './helpers';

// Port of prototype/tests/test_game.py

test('desktop: manual controls, bot clears the room, forge, game over, data editor', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await openGame(page, '?dev');
  await page.screenshot({ path: `${SHOTS}/d_title.png` });
  // 《坠星》 names come from data/ (BACKLOG 17)
  await expect(page).toHaveTitle('坠星');
  await expect(page.locator('#tLogo')).toHaveText('坠星');
  await expect(page.locator('#tSub')).toHaveText('长夜将至');
  await expect(page.locator('#ovHelp [data-skill="rise"]').first()).toHaveText('挑天斩');

  await enterDungeon(page);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(700); await page.keyboard.up('ArrowRight');
  for (const k of ['x', 'x', 'x']) { await page.keyboard.press(k); await page.waitForTimeout(180); }
  // double tap -> run (once the attack chain has finished)
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  // a monster hit in the next 200 ms would turn 'run' into 'hurt' (seen on CI): make the hero briefly untouchable
  await page.evaluate(() => { window.__game.hero.inv = 1; });
  await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.hero.state), 'double tap starts running').toBe('run');
  await page.keyboard.up('ArrowRight');
  for (const k of ['a', 'f', 'd']) { await page.keyboard.press(k); await page.waitForTimeout(500); }
  await page.keyboard.press('c'); await page.waitForTimeout(120); await page.keyboard.press('x'); await page.waitForTimeout(500);
  await page.keyboard.press('s'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/d_fight.png` });
  const info = await page.evaluate(() => {
    const E = window.__game;
    return { mode: E.game.mode, ents: E.ents.length, cds: E.hero.cds };
  });
  expect(info.mode, 'manual phase still playing').toBe('play');
  expect(info.ents, 'monsters spawned').toBeGreaterThan(0);
  expect(Object.values(info.cds as Record<string, number>).some((v) => v > 0), 'skills on cooldown').toBe(true); // MP is not checked: monsters drop MP orbs that refill it

  // bot play-through
  await page.evaluate(() => { window.__game.D.growth.slots.weapon.patk = [80, 0]; /* 400 × 0.2, BACKLOG 78 */ });
  await startBot(page);
  let shotBoss = false;
  await expect.poll(async () => {
    const s = await page.evaluate(() => {
      const g = window.__game.game;
      return { mode: g.mode, bhp: g.boss ? Math.round(g.boss.hp) : null };
    });
    if (s.bhp && s.bhp < 900 && !shotBoss) { shotBoss = true; await page.screenshot({ path: `${SHOTS}/d_boss.png` }); }
    return s.mode;
  }, { timeout: 150_000, intervals: [500] }).toBe('result');
  const seen = await page.evaluate(() => window.__seen);
  expect(seen.rooms, 'bot went through all three rooms to the boss room').toBe(3);
  expect(seen.phase2, 'boss entered phase 2').toBe(true);
  expect(seen.maxCombo, 'combos counted').toBeGreaterThan(1);
  await page.evaluate(() => clearInterval(window.__bot));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
  await page.screenshot({ path: `${SHOTS}/d_result.png` });
  await expect(page.locator('#rRank')).toHaveText(/^(C|B|A|S|SS|SSS)$/);
  await expect(page.locator('#rStats')).toContainText('用时');

  // forge 6 times with enough gold, in 落星镇 (BACKLOG 09 moved it out of the result screen)
  await expect(page.locator('#ovResult #bForge')).toHaveCount(0);
  // the forge opens once 布鲁诺 is lit in 旧矿坑 (BACKLOG 26); this run only cleared 黑泥洼
  await page.evaluate(() => { window.__game.save.gold = 6000; window.__game.flags({ rescued: { bruno: true } }); });
  await page.click('#rNext');
  await page.click('#ovTown button[data-act="forgePanel"]');
  await expect(page.locator('#ovForge')).toHaveClass(/show/);
  await expect(page.locator('#fTitle')).toHaveText('铁匠铺');
  await expect(page.locator('#bForge')).toBeEnabled();
  const lv0 = await page.evaluate(() => window.__game.state().wlv);
  for (let i = 0; i < 6; i++) {
    await page.click('#bForge'); await page.waitForTimeout(120);
    await expect(page.locator('#fMsg')).toHaveText(/强化成功|这一锤不算！炉子给你记着数呢。/);
    await expect(page.locator('#fInfo')).toContainText('武器 +');
  }
  const forged = await page.evaluate(() => ({ lv: window.__game.state().wlv, gold: window.__game.save.gold }));
  expect(forged.lv, 'first forges always succeed').toBeGreaterThanOrEqual(lv0 + 3);
  expect(forged.gold, 'forging costs gold').toBeLessThan(6000);

  await page.screenshot({ path: `${SHOTS}/d_forge.png` });

  // game over path
  await page.click('#ovForge button[data-act="town"]');
  await departTo(page);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const E = window.__game;
    E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10);
  });
  await expect.poll(() => page.evaluate(() => window.__game.game.mode), { timeout: 6_000 }).toBe('over');
  await expect(page.locator('#oForgot')).toContainText('这次你忘了：');
  await expect(page.locator('#ovOver h2')).toHaveText('你陨落了。');
  await expect(page.locator('#ovOver button[data-act="again"]')).toHaveText('再来');
  await page.screenshot({ path: `${SHOTS}/d_over.png` });

  // data editor
  await page.click('#ovOver >> text=回落星镇');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.click('#ovTown >> text=回标题');
  await expect(page.locator('#ovTitle')).toHaveClass(/show/);
  await page.click('#ovTitle >> text=修改数据');
  const txt = await page.inputValue('#edText');
  const d = JSON.parse(txt); d.growth.derive.hp = { base: 4321, perLv: 0, str: 0 }; // max HP comes from growth.json since BACKLOG 63 (only the sword is worn: no gear HP)
  await page.fill('#edText', JSON.stringify(d)); // one line: the data is big (M4), and filling the indented text took most of a minute on a busy CI runner
  await page.click('text=应用并重新开始');
  await expect.poll(() => page.evaluate(() => window.__game.hero?.maxHp)).toBe(4321);
  expect(await page.evaluate(() => window.__game.game.mode)).toBe('play');

  // bad data shows a Chinese error and keeps the editor open
  await page.waitForTimeout(200);
  await page.keyboard.press('p');
  await expect(page.locator('#ovPause')).toHaveClass(/show/);
  await page.click('#ovPause >> text=修改数据');
  await page.fill('#edText', '{"dungeons": [{"name": "黑泥洼", "rooms": [[[["dragon", 2]]]]}]}');
  await page.click('text=应用并重新开始');
  await expect(page.locator('#edErr')).toContainText('dragon');
  await expect(page.locator('#ovEdit')).toHaveClass(/show/);
  await page.click('#ovEdit >> text=恢复默认');
  await expect(page.locator('#edErr')).toHaveText('已恢复默认数据');
  await page.click('#ovEdit >> text=关闭');
  await expect(page.locator('#ovEdit')).not.toHaveClass(/show/);
  const shown = await page.evaluate(() => [...document.querySelectorAll('.ov.show')].map((o) => o.id));
  expect(shown, 'closing the editor returns to the pause menu').toEqual(['ovPause']);

  expect(errors).toEqual([]);
  await ctx.close();
});

for (const [tag, vp] of [['m_land', VIEWPORTS.landscape], ['m_port', VIEWPORTS.portrait]] as const) {
  test(`${tag}: touch pad, skill button and joystick`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp);
    const errors = collectErrors(page, `${tag} `);
    await openGame(page, '?dev');
    await page.screenshot({ path: `${SHOTS}/${tag}_title.png` });
    await enterDungeon(page, 0, true);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.body.className)).toContain('touch');
    if (vp.height > vp.width) expect(await page.evaluate(() => document.body.className)).toContain('portrait');
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('pad')!).display)).not.toBe('none');

    for (let i = 0; i < 4; i++) { await page.tap('.b[data-a="atk"]'); await page.waitForTimeout(150); }
    await page.tap('.b[data-k="arc"]'); await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.__game.hero.cds.arc), '弧光斩 used from its button').toBeGreaterThan(0);
    await expect(page.locator('.b[data-k="arc"] .t')).toContainText('弧光');

    // joystick drag
    const [x0, y0] = await page.evaluate(() => {
      const r = document.getElementById('joy')!.getBoundingClientRect();
      return [r.left + r.width * 0.4, r.top + r.height * 0.6];
    });
    const hx0 = await page.evaluate(() => window.__game.hero.x);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i < 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + i * 9, y: y0 }] });
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => ({ state: window.__game.hero.state, x: window.__game.hero.x, joy: window.__game.inp.joy.active }));
    await page.screenshot({ path: `${SHOTS}/${tag}_play.png` });
    expect(st.joy, 'joystick active while dragging').toBe(true);
    expect(['walk', 'run']).toContain(st.state);
    expect(st.x, 'hero moved right').toBeGreaterThan(hx0 + 5);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.__game.inp.joy.active), 'joystick released').toBe(false);
    const cd = await page.evaluate(() => (document.querySelector('.b[data-k=arc]') as HTMLElement).style.getPropertyValue('--cd'));
    expect(cd, '弧光斩 button shows cooldown sweep').not.toBe('');

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
