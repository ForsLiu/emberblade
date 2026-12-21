import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo } from './helpers';

// The M5.5 run (SPEC M5.5 验收 e2e): from the 第一章结尾 save fixture (tests/fixtures/ch1end.json: Lv20, chapter 1 cleared,
// a master picked; the branch set per screen), loaded the way a player would (the roster in storage, 继续 on the title);
// each M5.5 task adds the next leg with the real buttons. Legs so far:
// 1. 百星井 (BACKLOG 148): the real 百星井 button → the panel: 老霍克's first line is well.first, 捞星 and 探底 locked with
//    冬至夜以后。, the 史诗保底 line → 巡井 (`short`: each floor only its third room) → each floor cleared by the
//    auto-fighter, then real arrow keys walk into the 井口 four times (banners 第 2 层 … 第 5 层) → on floor 5 the hero
//    walks into the lit 井灯's light → the result panel → back to 落星镇. Shots of the panel, the HUD, the floor's end
//    (lamp, 井口 and its cage) and the lit lamp.
// 2. 结算 and 陨落 (BACKLOG 149): the result's first line is the well's, 皮普 writes 巡完了五层。, every piece dropped on
//    the run is in the bag; the desktop run goes down 巡井 again and falls on floor 1 (HP to 0 by the debug API): the 陨落
//    panel has only 回落星镇 and names the thing forgotten, then the run's result (巡到第 1 层。) and 落星镇. Shots of both.
// 3. 残光 (BACKLOG 152): floor 1 cleared, three shards and well.boon; real keys walk to one, its card, a real attack takes
//    it in; the HUD's mark and the pause menu's 这一趟的残光; the result says 吸了1团残光。. Shots of the card, HUD, pause menu.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const LINES = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines as Record<string, [string, string]>;
const GEAR = JSON.parse(fs.readFileSync('data/well.json', 'utf8')).gear as { lampX: number; lampY: number; shaftX: number };

const st = (page: Page) => page.evaluate(() => window.__game.state());
const well = (page: Page) => page.evaluate(() => window.__game.state().well as { d: number; lit: boolean; cage: boolean; sink: number; mode: string } | null);

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: string, tap: boolean): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...FIXTURE, branch });
  await openGame(page);
  await press(page, '#tCont', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

/** The auto-fighter (god mode, so a fall cannot end the leg) clears the floor's last room; it stops once the lamp or cage is up. */
async function clearFloor(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
  await expect.poll(async () => { const w = await well(page); return !!w && (w.lit || w.cage); }, { timeout: 240_000, intervals: [500] }).toBe(true);
  await page.evaluate(() => { window.__game.auto(false); for (const k in window.__game.inp.held) window.__game.inp.held[k] = false; });
}

type Shard = { id: string; x: number; y: number; state: string };
/**
 * BACKLOG 152: floor 1 cleared, three 残光 are up and the hero says well.boon; real arrow keys walk up to the middle one,
 * its card shows, the real attack key (touch: the 攻击 button) takes it in: state().well.boons has it, the others sink.
 */
async function takeBoon(page: Page, tag: string, tap: boolean): Promise<void> {
  const ups = (): Promise<Shard[]> => page.evaluate(() => (window.__game.state().well as { shards: Shard[] }).shards);
  expect((await ups()).map((s) => s.state)).toEqual(['idle', 'idle', 'idle']);
  expect(await page.evaluate(() => window.__game.save.flags.seen.includes('well.boon'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.state().bubble?.text ?? '')).toBe(LINES['well.boon'][1]);
  const mid = (await ups())[1];
  await walkTo(page, mid.x - 24, mid.y, 4);
  await page.evaluate(() => { window.__game.hero.face = 1; });
  await expect.poll(() => page.evaluate(() => (window.__game.state().well as { card: string | null }).card)).toBe(mid.id);
  await page.screenshot({ path: `${SHOTS}/${tag}_152_card.png` });
  for (let i = 0; i < 4 && !(await page.evaluate(() => (window.__game.state().well as { boons: string[] }).boons.length)); i++) {
    if (tap) await page.tap('.b[data-a="atk"]'); else { await page.keyboard.down('KeyX'); await page.waitForTimeout(40); await page.keyboard.up('KeyX'); }
    await page.waitForTimeout(400);
  }
  expect(await page.evaluate(() => (window.__game.state().well as { boons: string[] }).boons)).toEqual([mid.id]);
  await expect.poll(async () => (await ups()).length, { timeout: 5_000 }).toBe(0); // taken in, the other two sunk
  await page.screenshot({ path: `${SHOTS}/${tag}_152_hud.png` });
}

// SPEC M5.5 验收: desktop 血刃, landscape 灵阵师, portrait 剑圣
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 from the 第一章结尾 save — 百星井 panel, 巡井 five floors down and home by the lamp (${branch})`, async ({ browser }) => {
    test.setTimeout(1_500_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile);

    // 1. the panel: 老霍克's well.first, 巡井 open, 捞星 and 探底 冬至夜以后。, the 史诗保底 line
    await expect(page.locator('#bWell')).toBeVisible();
    await expect(page.locator('#bWell')).toHaveText('百星井');
    await press(page, '#bWell', mobile);
    await expect(page.locator('#ovWell')).toHaveClass(/show/);
    await expect(page.locator('#wlTitle')).toHaveText('百星井');
    await expect(page.locator('#wlLine')).toHaveText(LINES['well.first'][1]);
    await expect(page.locator('.wlRow b')).toHaveText(['巡井', '捞星', '探底']);
    await expect(page.locator('.wlRow[data-mode="rogue"] .wlText span')).toHaveText('五层。每层吸一团残光。');
    for (const m of ['dig', 'abyss']) {
      await expect(page.locator(`.wlRow[data-mode="${m}"] .wlText span`)).toHaveText('冬至夜以后。');
      await expect(page.locator(`.wlRow[data-mode="${m}"] button`)).toBeDisabled();
    }
    await expect(page.locator('#wlPity')).toHaveText('史诗保底：还差 4 趟');
    const box = await page.locator('.wlRow[data-mode="rogue"] button').boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `${SHOTS}/${tag}_148_panel.png` });

    // 2. 巡井 by the real 下井 button (short floors for the test)
    await page.evaluate(() => window.__game.wellShort(true));
    await press(page, '.wlRow[data-mode="rogue"] button', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await well(page)).toMatchObject({ mode: 'rogue', d: 1 });
    expect((await st(page)).wellSave.runs).toBe(1);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_148_hud.png` });

    for (let d = 1; d <= 5; d++) {
      await clearFloor(page);
      const w = (await well(page))!;
      expect([w.d, w.lit, w.cage]).toEqual([d, d === 5, d < 5]);
      if (d < 5) {
        if (d === 1) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/${tag}_148_shaft.png` }); }
        if (d === 1) await takeBoon(page, tag, mobile);
        // real arrow keys: right until the cage takes the hero down
        await page.keyboard.down('ArrowRight');
        await expect.poll(async () => (await well(page))!.d, { timeout: 30_000, intervals: [100] }).toBe(d + 1);
        await page.keyboard.up('ArrowRight');
        await expect.poll(() => page.evaluate(() => window.__game.game.banner?.text ?? '')).toBe(`第 ${d + 1} 层`);
      }
    }
    // the HUD's row of marks and the pause menu's 这一趟的残光 (BACKLOG 152)
    await page.keyboard.press('Escape');
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await expect(page.locator('#pBoonsT')).toHaveText('这一趟的残光');
    await expect(page.locator('#pBoonList .pbRow')).toHaveCount(1);
    await page.screenshot({ path: `${SHOTS}/${tag}_152_pause.png` });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    // 3. floor 5: the lamp is lit; standing in its light 1 s goes home through the result panel
    await walkTo(page, GEAR.lampX, GEAR.lampY, 10);
    await page.screenshot({ path: `${SHOTS}/${tag}_148_lamp.png` });
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
    await page.evaluate(() => { window.__game.game.god = false; });

    // 4. (BACKLOG 149) the well's result: its first line, 巡完了五层。, everything dropped is in the bag
    await expect(page.locator('#rLine')).toHaveText(/^.+下了百星井（巡井），.+后归来。$/);
    await expect(page.locator('#rRecap')).toContainText('巡完了五层。');
    await expect(page.locator('#rRecap')).toContainText('吸了1团残光。'); // BACKLOG 152
    const run = await page.evaluate(() => ({ loot: window.__game.stats().tripLoot as number[], bag: window.__game.state().bag as number[], rows: window.__game.stats().well as { d: number; end: string }[] }));
    for (const id of run.loot) expect(run.bag).toContain(id);
    expect(run.rows.map((r) => [r.d, r.end])).toEqual([[1, 'down'], [2, 'down'], [3, 'down'], [4, 'down'], [5, 'home']]);
    await page.screenshot({ path: `${SHOTS}/${tag}_149_result.png` });
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect((await st(page)).well).toBeNull();

    if (tag === 'd') {
      // 5. another 巡井, a fall on floor 1: only 回落星镇 on the 陨落 panel, the thing forgotten named, then the result
      const forgot: number = await page.evaluate(() => window.__game.save.forgot.length);
      await press(page, '#bWell', mobile);
      await press(page, '.wlRow[data-mode="rogue"] button', mobile);
      await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
      await expect.poll(async () => (await st(page)).monsters.length, { timeout: 10_000 }).toBeGreaterThan(0); // the first wave is out
      await page.evaluate(() => { const E = window.__game; E.game.god = false; E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10); });
      await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
      await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
      await expect(page.locator('#oForgot')).toHaveText(/^这次你忘了：.+。$/);
      await expect(page.locator('#ovOver button:visible')).toHaveText(['回落星镇']);
      expect(await page.evaluate(() => window.__game.stats().falls)).toBe(1);
      expect(await page.evaluate(() => window.__game.save.forgot.length)).toBe(forgot + 1);
      await page.screenshot({ path: `${SHOTS}/${tag}_149_fall.png` });
      await page.keyboard.press('Enter'); // the keyboard's way out of the panel (it must not skip the result)
      await expect(page.locator('#ovResult')).toHaveClass(/show/);
      await expect(page.locator('#rRecap')).toContainText('巡到第 1 层。');
      await expect(page.locator('#rRecap')).toContainText(/陨落1次/);
      await page.screenshot({ path: `${SHOTS}/${tag}_149_fallResult.png` });
      await press(page, '#rNext', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      expect(await page.evaluate(() => window.__game.stats().well.map((r: { end: string }) => r.end))).toEqual(['fall']);
    }

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
