import { test, expect, type Page } from '@playwright/test';
import { collectErrors, cutInvitation, departTo, leaveTrain, newMobilePage, openGame, pickMaster, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 06: every scene is reached by clicking real buttons, title → … → credits → title.
// The fights themselves are skipped with the debug hook (jump to the boss room, clear it, auto-walk through the door).

/** What is drawn behind the menus (BACKLOG 27): 'demo' (title fight), 'town' (落星镇 picture) or 'sky'. */
const backdrop = (page: Page): Promise<string> => page.evaluate(() => window.__game.state().backdrop);
/** True when two canvas captures 300 ms apart are identical (nothing moves: no fight behind the panel). */
async function stillCanvas(page: Page): Promise<boolean> {
  const grab = () => page.evaluate(() => (document.getElementById('cv') as HTMLCanvasElement).toDataURL());
  const a = await grab(); await page.waitForTimeout(300); return a === (await grab());
}

async function clearRoom(page: Page): Promise<void> {
  await page.evaluate(() => { const G = window.__game; G.room(99); G.wave(99); G.auto(true); });
  await expect.poll(() => page.evaluate(() => window.__game.state().mode), { timeout: 20_000 }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
  // the rooms were skipped, so the EXP a real run brings is not there: the debug hook gives the next entry level (BACKLOG 61)
  await page.evaluate(() => { const G = window.__game, D = G.D.dungeons, lv = D[Math.min(G.save.cleared, D.length - 1)].lv; if (G.save.lv < lv) G.level(lv); });
}

/** Which dungeon buttons can be pressed; locked ones are disabled and marked 未解锁 (CSS ::after). */
async function expectOpen(page: Page, open: boolean[]): Promise<void> {
  for (let i = 0; i < open.length; i++) {
    const b = page.locator(`#dgList button[data-dg="${i}"]`);
    if (open[i]) { await expect(b).toBeEnabled(); await expect(b).not.toHaveAttribute('data-lock'); }
    else { await expect(b).toBeDisabled(); await expect(b).toHaveAttribute('data-lock', '未解锁'); }
  }
}

for (const [tag, vp, tap] of [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: title → intro → 落星镇 → dungeon → result → gate → chapter end → credits → title`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);
    expect(await backdrop(page)).toBe('demo');

    // 新游戏 plays the three opening lines, one per click
    await press('#ovTitle button[data-act="new"]');
    await press('#rsCards [data-new]');
    await press('#ovName button[data-act="nameOk"]');
    await press('#ovClass button[data-act="classOk"]');
    const intro = ['天上的星星，一直替我们挡着长夜。', '十二年前，一百颗星星坠落了。天上留下了一百个洞。', '有一颗星没有摔碎，变成了一个孩子。那个孩子就是你。'];
    for (const line of intro) {
      await expect(page.locator('#sLine')).toHaveText(line);
      if (line === intro[0]) { await page.screenshot({ path: `${SHOTS}/${tag}_intro.png` }); expect(await backdrop(page)).toBe('town'); }
      await press('#ovStory');
    }

    // 落星镇 → 出发 → the three dungeons
    await expect(page.locator('#townName')).toHaveText('落星镇');
    await page.screenshot({ path: `${SHOTS}/${tag}_town.png` });
    // BACKLOG 27: the menu sits on the 落星镇 picture, 玛格 points the way to 黑泥洼
    expect(await backdrop(page)).toBe('town');
    await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.key ?? null)).toBe('town.start');
    await press('#ovTown button[data-act="depart"]');
    await expect(page.locator('#dgList button')).toHaveText(['黑泥洼', '旧矿坑', '灰烬林', '发条矿场', '黄铜大厅']);
    // BACKLOG 10: only the first one is open on a new save
    await expectOpen(page, [true, false, false, false, false]);
    await page.screenshot({ path: `${SHOTS}/${tag}_select.png` });
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 0, tap);
    expect(await page.evaluate(() => window.__game.state().dungeon)).toBe(0);

    // result of the first dungeon goes back to town
    await clearRoom(page);
    await expect(page.locator('#rTitle')).toHaveText('结算');
    await expect(page.locator('#rLine')).toHaveText(/^诺瓦进入黑泥洼，\d+:\d\d后归来。$/);
    await expect(page.locator('#rSign')).toHaveText('——皮普 记');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await page.screenshot({ path: `${SHOTS}/${tag}_result.png` });
    await press('#rNext');

    // clearing 黑泥洼 opened 旧矿坑 (and only it); its boss is “火桶”巴克
    await press('#ovTown button[data-act="depart"]');
    await expectOpen(page, [true, true, false, false, false]);
    await expect(page.locator('#dgList button[data-dg="1"]')).toHaveClass(/pri/);
    await page.screenshot({ path: `${SHOTS}/${tag}_select_2.png` });
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 1, tap);
    await clearRoom(page);
    await expect(page.locator('#rLine')).toContainText('旧矿坑');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');

    await press('#ovTown button[data-act="depart"]');
    await expectOpen(page, [true, true, true, false, false]);
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 2, tap);
    await clearRoom(page);
    await expect(page.locator('#rLine')).toContainText('灰烬林');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    // 灰烬林's first clear leads to the 训练场 (BACKLOG 49); before 黄铜大厅 its door leads back to 落星镇 (BACKLOG 89)
    await leaveTrain(page);

    await press('#ovTown button[data-act="depart"]');
    await expectOpen(page, [true, true, true, true, false]);
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 3, tap);
    await clearRoom(page);
    await expect(page.locator('#rLine')).toContainText('发条矿场');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');

    // the last dungeon's (黄铜大厅 since BACKLOG 34) result: 回落星镇 leads out of the town gate (「请帖」, BACKLOG 37),
    // then 第一章结尾 and the credits
    await press('#ovTown button[data-act="depart"]');
    await expectOpen(page, [true, true, true, true, true]);
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 4, tap);
    await clearRoom(page);
    await expect(page.locator('#rLine')).toContainText('黄铜大厅');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    // at Lv 20 the 训练场 and 拜师 come first, then the gate (BACKLOG 89)
    const toTrain = (await page.locator('#rNext').getAttribute('data-act')) === 'trainGate';
    await press('#rNext');
    if (toTrain) await pickMaster(page, 'blood', tap, '', 'gate');
    await cutInvitation(page);
    for (let i = 0; i < 2; i++) {
      await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 40_000 });
      if (i === 0) {
        // no one lit in this run (the fights were skipped)
        await expect(page.locator('#sLine')).toHaveText('那一夜，落星镇亮起了0盏灯。'); await page.screenshot({ path: `${SHOTS}/${tag}_ending.png` });
        // BACKLOG 27: the chapter end plays over a quiet night sky, no fight behind it
        expect(await backdrop(page)).toBe('sky'); expect(await stillCanvas(page), 'nothing moves behind the chapter end').toBe(true);
      }
      if (i === 1) await expect(page.locator('#sLine')).toHaveText('第一章《落星边境》· 完');
      await press('#ovStory');
    }
    await expect(page.locator('#crTitle')).toHaveText('制作人员名单');
    await expect(page.locator('#crList')).toContainText('监制 Fors');
    await expect(page.locator('#crList')).toContainText('设计、程序、美术、测试 Claude');
    await page.screenshot({ path: `${SHOTS}/${tag}_credits.png` });
    expect(await backdrop(page)).toBe('sky'); expect(await stillCanvas(page), 'nothing moves behind the credits').toBe(true);
    expect(await page.evaluate(() => window.__game.save.finished), 'the save is marked as finished').toBe(true);
    await press('#ovCredits button[data-act="title"]');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tLogo')).toHaveText('坠星');
    expect(await backdrop(page)).toBe('demo');

    // BACKLOG 13: after a reload, 继续 goes to 落星镇 and every dungeon can be replayed; the ending does not play again
    await page.reload();
    await expect(page.locator('#tCont')).toBeVisible();
    await press('#tCont');
    await press('#ovTown button[data-act="depart"]');
    await expectOpen(page, [true, true, true, true]);
    await press('#ovSelect button[data-act="town"]');
    await departTo(page, 3, tap);
    await clearRoom(page);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await departTo(page, 0, tap);
    await clearRoom(page);
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('keyboard: Enter / Space go through the menus', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await openGame(page);
  await page.keyboard.press('Enter');
  // BACKLOG 60: 选择角色; the first 新建角色 card is highlighted and Enter presses it
  await expect(page.locator('#ovRoster')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  // BACKLOG 36: the naming panel comes first; its box has focus and Enter confirms the name
  await expect(page.locator('#ovName')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  // BACKLOG 43: then the class panel; Enter presses 就选剑士
  await expect(page.locator('#ovClass')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#ovStory')).toHaveClass(/show/);
  await expect(page.locator('#sLine')).toHaveText('天上的星星，一直替我们挡着长夜。');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Space');
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#ovSelect')).toHaveClass(/show/);
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__game.state())).toMatchObject({ mode: 'play', dungeon: 0 });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('a locked dungeon cannot be entered; clearing the one before opens it (BACKLOG 10)', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await openGame(page);
  await page.click('#ovTitle button[data-act="new"]');
  await page.click('#rsCards [data-new]');
  await page.click('#ovName button[data-act="nameOk"]');
  await page.click('#ovClass button[data-act="classOk"]');
  for (let i = 0; i < 3; i++) await page.click('#ovStory');
  await page.click('#ovTown button[data-act="depart"]');
  // a forced click on the disabled button does nothing
  await page.click('#dgList button[data-dg="2"]', { force: true });
  expect(await page.evaluate(() => window.__game.state())).toMatchObject({ mode: 'title', scene: 'ovSelect' });
  // clear 黑泥洼, then 旧矿坑 opens; its boss room has “火桶”巴克 (screenshot shows his palette)
  await page.click('#dgList button[data-dg="0"]');
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  await clearRoom(page);
  await page.click('#rNext');
  await departTo(page, 1);
  await page.evaluate(() => { window.__game.room(2); });
  // wait for the boss to land, then check its name on the HP bar via the debug state and take a screenshot
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.z <= 0 && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
  await page.screenshot({ path: `${SHOTS}/d_boss_buck.png` });
  expect(await page.evaluate(() => window.__game.save.cleared)).toBe(1);
  expect(await page.evaluate(() => { const G = window.__game, id = G.D.dungeons[G.game.dungeon].boss; return [G.game.dungeon, id, G.D.bosses[id].name, G.game.boss.bid]; })).toEqual([1, 'buck', '“火桶”巴克', 'buck']);
  expect(errors).toEqual([]);
  await ctx.close();
});
