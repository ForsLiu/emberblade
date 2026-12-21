import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS, walkTo, wearFromBag } from './helpers';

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
// 4. 捞星 (BACKLOG 155, its own test per screen, from tests/fixtures/ch2end.json): the panel's first line is well.deep → 捞星
//    by the real 下井 button → floor 1 cleared, into the 井口 → floor 2 cleared: the HUD's 夜雾 and bag, the fog rising
//    (`__game.fog`) → the lamp: 从第 2 层带出来{件数}件东西。, the bag's pieces in the backpack, the materials added → 捞星
//    again, the pause menu's 回落星镇 asks first (留下) → `__game.fog(3)`: engulfed, 夜雾漫上来了。 / 袋子留在了井里。 →
//    回落星镇 through the result (袋子丢在了第 1 层。): backpack, materials and the worn gear as before, piece by piece. The
//    desktop one also falls (HP to 0): the 陨落 panel with 袋子留在了井里。, the same check. Shots of the HUD, the fog
//    rising, the engulfing show, the 夜雾 panel and both results.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'));
const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8'));
const LINES = JSON.parse(fs.readFileSync('data/story.json', 'utf8')).lines as Record<string, [string, string]>;
const GEAR = JSON.parse(fs.readFileSync('data/well.json', 'utf8')).gear as { lampX: number; lampY: number; shaftX: number };

const st = (page: Page) => page.evaluate(() => window.__game.state());
const well = (page: Page) => page.evaluate(() => window.__game.state().well as { d: number; lit: boolean; cage: boolean; sink: number; mode: string } | null);

/** Loads the fixture (with this run's branch) as the only character, opens the game and goes on with 继续. */
async function fromFixture(page: Page, branch: string, tap: boolean, fixture: unknown = FIXTURE): Promise<void> {
  await page.goto('./');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
  }, { ...(fixture as object), branch });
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
    await toLamp(page);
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
      await expect(page.locator('#rRank')).toBeHidden();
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

type Dig = { d: number; lit: boolean; cage: boolean; end: string | null; fog: number; engulf: number; bag: { eq: number[]; mats: number[]; n: number; gone: string | null } };
const dig = (page: Page) => page.evaluate(() => window.__game.state().well as Dig);
/** The backpack (each entry as saved), the worn gear and the materials. */
const kept = (page: Page) => page.evaluate(() => { const s = window.__game.save; return JSON.stringify({ bag: s.bag, worn: s.worn, mats: s.mats }); });

/** Walks to the lit lamp; a second in its light goes home, so the result may come up on the light's rim, before the walk's own tolerance: that counts as there. */
async function toLamp(page: Page): Promise<void> {
  await walkTo(page, GEAR.lampX, GEAR.lampY, 10).catch(async (e) => { if (!(await page.locator('#ovResult').evaluate((el) => el.classList.contains('show')))) throw e; });
}
/** BACKLOG 155: 捞星 from 落星镇's real 百星井 and 下井 buttons (short floors). */
async function digDown(page: Page, tap: boolean): Promise<void> {
  await press(page, '#bWell', tap);
  await expect(page.locator('#ovWell')).toHaveClass(/show/);
  await page.evaluate(() => window.__game.wellShort(true));
  await press(page, '.wlRow[data-mode="dig"] button', tap);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
  const w = await dig(page);
  expect(w).toMatchObject({ d: 1, end: null }); expect(w.fog).toBeGreaterThan(198); expect(w.fog).toBeLessThanOrEqual(200); // floor 1: 200 s, already counting
}
/** One 稀有 piece and two 星晶 put into the run's bag: what the auto-fighter picked up by the time it stops varies with the frame rate, sometimes nothing (BACKLOG 159). */
async function inBag(page: Page): Promise<void> {
  await page.evaluate(() => { const G = window.__game; G.game.well.bag.push((G.D.equipment as { tier: number }[]).findIndex((q) => q.tier === 2)); G.game.well.mats[3] += 2; });
  expect((await dig(page)).bag.n).toBeGreaterThan(0);
}
/** Freezes the game while `cond` holds on the run (engulf seconds left), shoots, and lets it go on. */
async function shootAt(page: Page, left: number, path: string): Promise<void> {
  await expect.poll(async () => { const w = await dig(page); return w.engulf > 0 && w.engulf <= left; }, { timeout: 5_000, intervals: [16] }).toBe(true);
  await page.evaluate(() => { window.__game.game.frozen = true; });
  await page.screenshot({ path });
  await page.evaluate(() => { window.__game.game.frozen = false; });
}
/** Leaves the 陨落 / 夜雾 panel by its only button, through the result (袋子丢在了第 {d} 层。), back to 落星镇. */
async function lostHome(page: Page, tap: boolean, d: number, shot: string): Promise<void> {
  await expect(page.locator('#ovOver button:visible')).toHaveText(['回落星镇']);
  await press(page, '#ovOver button[data-t="town"]', tap);
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
  await expect(page.locator('#rRecap')).toContainText(`袋子丢在了第 ${d} 层。`);
  await expect(page.locator('#rLoot li.bagLost')).toHaveText(`袋子丢在了第 ${d} 层。`);
  await expect(page.locator('#rLoot')).toHaveClass(/lost/);
  await expect(page.locator('#rRank')).toBeHidden(); // no rating for a run that did not come home (BACKLOG 159)
  await page.screenshot({ path: shot });
  await press(page, '#rNext', tap);
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
}

for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 捞星 from the 第二章结尾 save — the bag home by the lamp, lost to the 夜雾${tag === 'd' ? ' and a fall' : ''} (${branch})`, async ({ browser }) => {
    test.setTimeout(1_200_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile, CH2);
    await page.evaluate(() => window.__game.seed(5)); // the run's seed (its floors and drops)

    // 1. the panel's first line is well.deep; 捞星 by the real 下井 button
    await press(page, '#bWell', mobile);
    await expect(page.locator('#wlLine')).toHaveText(LINES['well.deep'][1]);
    await press(page, '#ovWell [data-act="town"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const before = await kept(page);
    await digDown(page, mobile);

    // 2. floor 1 cleared, into the 井口; floor 2 cleared
    await clearFloor(page);
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => (await dig(page)).d, { timeout: 30_000, intervals: [100] }).toBe(2);
    await page.keyboard.up('ArrowRight');
    expect((await dig(page)).fog).toBeGreaterThan(189); // floor 2's 夜雾: 190 s
    await clearFloor(page);
    let bag = (await dig(page)).bag;
    expect(bag.n).toBe(bag.eq.length + bag.mats.reduce((a, n) => a + n, 0));
    expect(await kept(page)).toBe(before); // nothing of the bag in the backpack yet
    await page.screenshot({ path: `${SHOTS}/${tag}_155_hud.png` });
    // the fog's last seconds: rising from the bottom edge
    await page.evaluate(() => window.__game.fog(14));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_155_fogRise.png` });
    await page.evaluate(() => window.__game.fog(9)); // the last 10 s: the HUD's seconds bigger (BACKLOG 158)
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/${tag}_158_fogLast.png` });
    await page.evaluate(() => window.__game.fog(60));
    await inBag(page); // so that what comes home below is never an empty bag

    // 3. the lamp: home with the bag (从第 2 层带出来{件数}件东西。), its pieces in the backpack, the materials added
    await toLamp(page);
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
    bag = (await dig(page)).bag; // with what was still on the floor, picked up on the way out
    expect(bag.gone).toBe('home'); expect(bag.eq.length).toBeGreaterThan(0); expect(bag.mats[3]).toBeGreaterThanOrEqual(2);
    await expect(page.locator('#rRank')).toBeVisible();
    await expect(page.locator('#rRecap')).toContainText(`从第 2 层带出来${bag.n}件东西。`);
    await expect(page.locator('#rLootTitle canvas.bagPic')).toHaveCount(1);
    const after = JSON.parse(await kept(page)) as { bag: { id: number; new: boolean }[]; mats: number[] }, was = JSON.parse(before) as { bag: unknown[]; mats: number[] };
    expect(after.bag.slice(0, was.bag.length)).toEqual(was.bag);
    expect(after.bag.slice(was.bag.length).map((b) => b.id)).toEqual(bag.eq);
    expect(after.mats).toEqual(was.mats.map((n, g) => n + bag.mats[g]));
    expect((await st(page)).wellSave.dig).toBe(2);
    await page.screenshot({ path: `${SHOTS}/${tag}_155_resultOut.png` });
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // 4. 捞星 again: floor 1 cleared; the pause menu's 回落星镇 asks first (留下); the 夜雾 at 3 s engulfs
    const before2 = await kept(page), forgot = await page.evaluate(() => window.__game.save.forgot.length);
    await digDown(page, mobile);
    await clearFloor(page);
    await inBag(page); // the confirm and the item-by-item check below must have something to lose
    await page.keyboard.press('Escape');
    await expect(page.locator('#ovPause [data-act="restart"]')).toHaveText('回落星镇');
    await press(page, '#ovPause [data-act="restart"]', mobile);
    await expect(page.locator('#ovWellQuit')).toHaveClass(/show/);
    await expect(page.locator('#wqText')).toHaveText('袋子会留在井里。真走？');
    await expect(page.locator('#ovWellQuit button')).toHaveText(['走', '留下']);
    await press(page, '#wqStay', mobile);
    await expect(page.locator('#ovPause')).toHaveClass(/show/);
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await page.evaluate(() => { window.__game.game.god = false; window.__game.fog(3); });
    await page.evaluate(() => { window.__game.game.combo = 67; window.__game.game.comboT = 99; });
    await shootAt(page, 1.75, `${SHOTS}/${tag}_155_engulf.png`);
    await shootAt(page, 0.9, `${SHOTS}/${tag}_155_mouth.png`);
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 5_000 });
    await expect(page.locator('#oTitle')).toHaveText('夜雾漫上来了。');
    await expect(page.locator('#oBag')).toHaveText('袋子留在了井里。');
    await expect(page.locator('#oForgot')).toBeHidden();
    expect(await page.evaluate(() => window.__game.stats().falls)).toBe(0);
    expect(await page.evaluate(() => window.__game.save.forgot.length)).toBe(forgot);
    await page.screenshot({ path: `${SHOTS}/${tag}_155_fogPanel.png` });
    await lostHome(page, mobile, 1, `${SHOTS}/${tag}_155_resultLost.png`);
    expect(await kept(page)).toBe(before2);

    if (tag === 'd') {
      // 5. one more, a fall on floor 1 with something in the bag: the 陨落 panel says the bag stays in the well
      await digDown(page, mobile);
      await clearFloor(page);
      await inBag(page);
      await page.evaluate(() => { const E = window.__game; E.game.god = false; E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10); });
      await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
      await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
      await expect(page.locator('#oForgot')).toHaveText(/^这次你忘了：.+。$/);
      await expect(page.locator('#oBag')).toHaveText('袋子留在了井里。');
      await page.screenshot({ path: `${SHOTS}/${tag}_155_fall.png` });
      await lostHome(page, mobile, 1, `${SHOTS}/${tag}_155_fallResult.png`);
      expect(await kept(page)).toBe(before2);

      // 6. (BACKLOG 159) the pause menu's 回落星镇 and 走: straight to 落星镇, only the run's bag lost
      await digDown(page, mobile); await inBag(page);
      await page.keyboard.press('Escape');
      await press(page, '#ovPause [data-act="restart"]', mobile);
      await expect(page.locator('#ovWellQuit')).toHaveClass(/show/);
      await press(page, '#wqGo', mobile);
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      expect(await kept(page)).toBe(before2);
    }

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// 5. 探底 (BACKLOG 156, its own test per screen, from tests/fixtures/ch2end.json): the real 下井 button → floors 1–3
//    cleared (real arrow keys into the 井口), the HUD's 最深 → the lamp home: 下到了第 3 层。 → the panel's 最深：第 3 层; with
//    a record of 12 the panel has 从第 11 层下 → floor 5 (`__game.well({ start: 5 })`): the 旧矿灯's chest, real attacks
//    knock it three times, it opens: one piece 稀有 or better and 2 星晶. Shots of the HUD, the panel, the start buttons,
//    the chest shut and open.
/** BACKLOG 159: the open result with 30 pieces in its loot list: 回落星镇 is in full view inside the panel without scrolling. */
async function longLoot(page: Page, tag: string): Promise<void> {
  await page.evaluate(() => {
    const ul = document.getElementById('rLoot')!, li = [...ul.children].find((e) => e.className !== 'none') ?? ul.appendChild(Object.assign(document.createElement('li'), { textContent: '圣钢手套' }));
    while (ul.children.length < 30) ul.append(li.cloneNode(true));
  });
  const [b, p] = [await page.locator('#rNext').boundingBox(), await page.locator('#ovResult .panel').boundingBox()], h = page.viewportSize()!.height;
  await page.screenshot({ path: `${SHOTS}/${tag}_159_longLoot.png` });
  expect(await page.locator('#ovResult .panel').evaluate((e) => e.scrollTop)).toBe(0);
  expect(b!.y + b!.height).toBeLessThanOrEqual(Math.min(p!.y + p!.height, h));
}
type Abyss = { d: number; lv: number; start: number; lit: boolean; cage: boolean; best: number; chest: { x: number; y: number; hits: number; state: string; got: number | null } | null };
const abyss = (page: Page) => page.evaluate(() => window.__game.state().well as Abyss);
const CHEST = JSON.parse(fs.readFileSync('data/well.json', 'utf8')).abyss.chest as { mats: { grade: number; n: number } };
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 探底 from the 第二章结尾 save — three floors and home, 最深, the 旧矿灯 on floor 5 (${branch})`, async ({ browser }) => {
    test.setTimeout(1_200_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile, CH2);
    await page.evaluate(() => window.__game.seed(5));

    // 1. 探底 by the real 下井 button: no record yet, no start buttons
    await press(page, '#bWell', mobile);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlBest')).toHaveCount(0);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlStarts')).toHaveCount(0);
    await page.evaluate(() => window.__game.wellShort(true));
    await press(page, '.wlRow[data-mode="abyss"] button[data-well]', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await abyss(page)).toMatchObject({ d: 1, best: 0 });

    // 2. floors 1–3: each cleared counts (the record), real arrow keys into the 井口; floor 2's monsters are a level above floor 1's
    const lvs: number[] = [];
    for (let d = 1; d <= 3; d++) {
      const mon = await page.evaluate(() => { const m = window.__game.ents.find((e: { kind: string; dead?: boolean }) => e.kind !== 'prop' && e.kind !== 'hero' && !e.dead) as { lv: number } | undefined; return m?.lv ?? -1; });
      lvs.push(mon >= 0 ? mon : (await abyss(page)).lv);
      await clearFloor(page);
      expect(await abyss(page)).toMatchObject({ d, lit: true, cage: true, best: d });
      if (d < 3) {
        await page.keyboard.down('ArrowRight');
        await expect.poll(async () => (await abyss(page)).d, { timeout: 30_000, intervals: [100] }).toBe(d + 1);
        await page.keyboard.up('ArrowRight');
      }
    }
    expect(lvs[1]).toBeGreaterThan(lvs[0]);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_hud.png` });

    // 3. home by the lamp: 下到了第 3 层。; the panel's 最深：第 3 层
    await toLamp(page);
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 10_000 });
    await expect(page.locator('#rLine')).toHaveText(/^.+下了百星井（探底），.+后归来。$/);
    await expect(page.locator('#rRecap')).toContainText('下到了第 3 层。');
    await longLoot(page, tag);
    await press(page, '#rNext', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect((await st(page)).wellSave.best).toBe(3);
    await press(page, '#bWell', mobile);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlBest')).toHaveText('最深：第 3 层');
    await page.screenshot({ path: `${SHOTS}/${tag}_156_panel.png` });
    await press(page, '#ovWell [data-act="town"]', mobile);
    // a record of 12 (set for the test): 从第 11 层下 under the row, a 44 px tall button
    await page.evaluate(() => { window.__game.save.well.best = 12; });
    await press(page, '#bWell', mobile);
    await expect(page.locator('.wlRow[data-mode="abyss"] .wlStarts button')).toHaveText(['从第 11 层下']);
    const sb = await page.locator('.wlRow[data-mode="abyss"] .wlStarts button').boundingBox();
    expect(sb!.height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_starts.png` });
    // the button really starts on floor 11; back by the pause menu's 回落星镇 (探底: nothing to lose, no question; straight to 落星镇)
    await press(page, '.wlRow[data-mode="abyss"] .wlStarts button', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    expect(await abyss(page)).toMatchObject({ d: 11, start: 11 });
    await page.keyboard.press('Escape');
    await press(page, '#ovPause [data-act="restart"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await page.evaluate(() => { window.__game.save.well.best = 3; });

    // 4. floor 5's 旧矿灯: cleared, real attacks knock the chest three times; one piece 稀有 or better, 2 星晶
    await page.evaluate(() => window.__game.well({ mode: 'abyss', seed: 5, start: 5, short: true }));
    await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
    await clearFloor(page);
    const chest = (await abyss(page)).chest!;
    expect(chest).toMatchObject({ hits: 0, state: 'idle' });
    const mats = await page.evaluate(() => [...window.__game.save.mats]);
    await walkTo(page, chest.x + 24, chest.y, 4);
    await page.evaluate(() => { window.__game.hero.face = -1; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_chest.png` });
    for (let i = 0; i < 10 && (await abyss(page)).chest!.state === 'idle'; i++) {
      if (mobile) await page.tap('.b[data-a="atk"]'); else { await page.keyboard.down('KeyX'); await page.waitForTimeout(40); await page.keyboard.up('KeyX'); }
      await page.waitForTimeout(450);
    }
    expect((await abyss(page)).chest).toMatchObject({ hits: 3, state: 'open' });
    const got = (await abyss(page)).chest!.got!;
    expect(await page.evaluate((id) => window.__game.D.equipment[id].tier, got)).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => window.__game.save.mats[3])).toBe(mats[CHEST.mats.grade] + CHEST.mats.n);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/${tag}_156_open.png` });

    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// 6. 战斗里的装备一排 (BACKLOG 141, moved here from gearHud141.spec.ts in 159 with SPEC's branches; its own test per screen,
//    from tests/fixtures/ch2end.json): `__game.give` this branch's 防具套 5 pieces, 首饰套 3 and one own 史诗, worn with the
//    real equipment panel → 普通 星阶: three HUD cells with the right counts and lit counts; the auto-fighter fights until an
//    effect goes off: that cell lights, a name tag comes up, the same source gives no second one in the next 3 s; the
//    cells stay clear of the HP bars, the skill keys (desktop) or touch buttons, and the boss bar.
const STAIRS = 8;
const SETS = { saint: ['academy', 'whiteCrown'], blood: ['bloodOath', 'wolfFang'], rune: ['gravekeeper', 'swordTomb'] } as const;
type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
for (const [tag, vp, mobile, branch] of [['d', VIEWPORTS.desktop, false, 'blood'], ['l', VIEWPORTS.landscape, true, 'rune'], ['p', VIEWPORTS.portrait, true, 'saint']] as const) {
  test(`${tag}: M5.5 the gear row in a fight from the 第二章结尾 save — three cells, a flash and a name tag (${branch})`, async ({ browser }) => {
    test.setTimeout(600_000);
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await fromFixture(page, branch, mobile, CH2);
    const [armor, acc] = SETS[branch];
    const got = await page.evaluate(([a, c, b]) => {
      const G = window.__game, E = G.D.equipment as { name: string; set?: string; tier: number; slot: string; branch?: string }[];
      const one = (id: string) => E.filter((q) => q.set === id).map((q) => G.give(q.name) as number);
      const epic = E.find((q) => q.tier === 4 && q.slot === 'weapon' && q.branch === b)!;
      return { armor: one(a), acc: one(c), epic: G.give(epic.name) as number, name: epic.name };
    }, [armor, acc, branch] as const);
    await page.evaluate(() => window.__game.goto('town'));
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press(page, '#ovTown button[data-act="equip"]', mobile);
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    for (const i of [got.epic, ...got.armor, ...got.acc]) await wearFromBag(page, i, mobile);
    await press(page, '#ovEquip button[data-act="panelBack"]', mobile);
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    await press(page, '#ovTown button[data-act="depart"]', mobile);
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    await press(page, '#dgTabs button[data-diff="normal"]', mobile);
    await press(page, `#dgList button[data-dg="${STAIRS}"]`, mobile);
    await expect.poll(async () => (await st(page)).mode).toBe('play');

    // three cells: the armor set 5/5 with 2, 3, 5 lit; the accessory set 3/3 with 2, 3 lit; the 史诗, none dimmed
    expect((await st(page)).gearHud).toEqual([
      { id: armor, n: 5, lit: [2, 3, 5], dim: false, at: null, flashAt: null },
      { id: acc, n: 3, lit: [2, 3], dim: false, at: null, flashAt: null },
      { id: 'epic', n: 0, lit: [], dim: false, at: null, flashAt: null },
    ]);
    await expect.poll(() => page.evaluate(() => window.__game.gearRow.length)).toBe(3);
    await page.screenshot({ path: `${SHOTS}/${tag}_141_row.png` });

    // fight until one goes off: its cell lit, a name tag up
    await page.evaluate(() => { window.__game.game.god = true; window.__game.auto(true, { style: 'fast' }); });
    await expect.poll(async () => (await st(page)).gearHud.some((c: { at: number | null }) => c.at !== null), { timeout: 300_000, intervals: [100] }).toBe(true);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    const fired = await page.evaluate(() => ({ hud: window.__game.state().gearHud, tags: window.__game.gearTags, atime: window.__game.game.atime }));
    await page.screenshot({ path: `${SHOTS}/${tag}_141_fired.png` });
    expect(fired.tags.length, JSON.stringify(fired)).toBeGreaterThanOrEqual(1);
    const lit = fired.hud.filter((c: { at: number | null }) => c.at !== null);
    expect(lit.length).toBeGreaterThanOrEqual(1);
    for (const c of lit) expect(c.flashAt, 'a cell that went off has flashed').not.toBeNull();
    // one tag per source within the gap: the tags up are from distinct sources
    expect(new Set(fired.tags.map((t: { text: string }) => t.text)).size).toBe(fired.tags.length);
    // and in the 3 s of game time that follow no source gives a second one (view.fxTag.gap)
    const again = await page.evaluate((from) => new Promise<string[]>((done) => {
      const G = window.__game, at = new Map<string, number>(), twice: string[] = [];
      const look = (): void => {
        for (const t of G.gearTags as { text: string; at: number }[]) { if (at.has(t.text) && at.get(t.text) !== t.at && t.at <= from + 3) twice.push(t.text); if (!at.has(t.text)) at.set(t.text, t.at); }
        if (G.game.atime > from + 3) done(twice); else requestAnimationFrame(look);
      };
      look(); G.game.frozen = false;
    }), fired.atime);
    expect(again).toEqual([]);

    // the cells stay clear of the HP bars, the skill keys / touch buttons and the boss bar (checked through the run)
    const clearOf = async (): Promise<void> => {
      const r = await page.evaluate(() => ({ row: window.__game.gearRow, bars: window.__game.hudBars, boss: window.__game.bossBar, keys: Object.values(window.__game.keyRects) }));
      const touch = mobile ? await page.locator('.b[data-a]').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent).map((e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })) : [];
      expect(r.row.length).toBe(3);
      for (const c of r.row) for (const o of [r.bars, r.boss, ...r.keys, ...touch]) if (o && o.w > 0) expect(overlap(c, o), `${JSON.stringify(c)} vs ${JSON.stringify(o)}`).toBe(false);
    };
    await clearOf();
    await expect.poll(async () => (await st(page)).mode !== 'play' || !!(await page.evaluate(() => window.__game.bossBar)), { timeout: 300_000, intervals: [250] }).toBe(true);
    if ((await st(page)).mode === 'play') { await clearOf(); await page.screenshot({ path: `${SHOTS}/${tag}_141_boss.png` }); }
    await page.evaluate(() => { window.__game.auto(false); window.__game.game.god = false; });

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
