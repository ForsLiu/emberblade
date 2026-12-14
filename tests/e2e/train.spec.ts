import { test, expect, type Page } from '@playwright/test';
import { collectErrors, leaveTrain, pickMaster, SHOTS, VIEWPORTS, walkTo, lentOnBar, pressSkill } from './helpers';

// BACKLOG 49: 训练场「三位师父」(上); BACKLOG 89 (SPEC M3.6 5.). A save that cleared 灰烬林 at Lv 13 with no master yet:
// 落星镇 shows the 训练场 button and 玛格 says town.masters; 发条矿场 is open (no master needed). The real button goes in:
// 凯瑟琳 says m36.wait, the board by the door is up. Real arrow keys walk up to 乌尔夫, 莫甘 and 凯瑟琳 in turn: each
// speaks the first time, the skill they lend sits on the bar and one real press (key on desktop, touch button in
// portrait) casts it and they say why they came; trying 乌尔夫 shows 血怒 at 45% HP. The door leads back to 落星镇: no
// 拜师 panel, 玛格 now says town.d3. Then the save clears 黄铜大厅 at Lv 20: 玛格 says town.pick; in the 训练场 乌尔夫 says
// m36.ready, no board; the door opens the 拜师 panel (each card: 学会 and 被动, the passive names show their info); 再试试
// steps back with nothing saved; walking in again, the real buttons pick (desktop 血刃, portrait 剑圣) and confirm; after
// the change of outfit the door leads to 落星镇, where 训练场 is gone.

const MASTERS = [['ulf', 'blood'], ['morgan', 'rune'], ['katherine', 'saint']] as const;
const train = (page: Page) => page.evaluate(() => window.__game.state().train);

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 训练场 — the button, three masters tried with real keys, out through the door`, async ({ browser }) => {
    const touch = tag === 'p';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await page.waitForFunction(() => !!window.__game);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13, started: true, branch: null }); G.bar('tidy'); G.goto('town'); }); // 整理: 冰魂阵 on the bar, as a Lv13 hero has it (降灵 takes a circle in, BACKLOG 91)

    // 落星镇: the 训练场 button and 玛格's line
    await expect(page.locator('#bTrain')).toBeVisible();
    await expect(page.locator('#bTrain')).toHaveText('训练场');
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    // 发条矿场 only looks at the level (BACKLOG 89)
    if (touch) await page.tap('#ovTown button[data-act="depart"]'); else await page.click('#ovTown button[data-act="depart"]');
    await expect(page.locator('#dgList button[data-dg="3"]')).toBeEnabled();
    if (touch) await page.tap('#ovSelect button[data-act="town"]'); else await page.click('#ovSelect button[data-act="town"]');
    if (touch) await page.tap('#bTrain'); else await page.click('#bTrain');
    await expect.poll(async () => !!(await train(page))).toBe(true);
    expect(await page.evaluate(() => window.__game.game.banner?.text)).toBe('训练场');
    await expect.poll(() => page.evaluate(() => window.__game.game.talk.map((b: { key: string }) => b.key))).toContain('m36.wait');
    expect((await train(page)).sign).toBe(true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${tag}_train_yard.png` });

    for (const [who, branch] of MASTERS) {
      const t = await train(page), m = t.masters.find((x: { who: string }) => x.who === who), post = t.posts.find((p: { x: number }) => p.x > m.x);
      await walkTo(page, m.x + 10, post.y);
      await expect.poll(async () => (await train(page)).near).toBe(who);
      expect((await train(page)).branch).toBe(branch);
      if (who === 'morgan') expect(await page.evaluate(() => window.__game.state().buffs.frenzy)).toBeNull(); // 乌尔夫's 暴走 went on walking away
      await expect.poll(() => page.evaluate(() => window.__game.game.talk.map((b: { key: string }) => b.key))).toContain(`m3.${who}`);
      if (who === 'ulf') expect(await page.evaluate(() => window.__game.state().rage)).toBe(1);
      await page.evaluate(() => { window.__game.hero.face = 1; });
      const id = (await lentOnBar(page))!; // the skill the master lends, on the bar while near (BACKLOG 89)
      expect(await page.evaluate(() => window.__game.save.bar)).not.toContain(id); // lent, not the hero's own layout
      if (who === 'morgan') {
        // 莫甘 lends 降灵 (BACKLOG 91): with no circle out it does nothing; a real 冰魂阵 first, then 降灵 takes it in
        await pressSkill(page, id, touch); await page.waitForTimeout(150);
        expect(await page.evaluate(() => window.__game.state().hero.move)).toBeNull();
        await pressSkill(page, 'iceCircle', touch);
        await expect.poll(() => page.evaluate(() => window.__game.state().circles.length)).toBe(1);
        await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBeNull();
      }
      await pressSkill(page, id, touch);
      if (who === 'katherine') {
        // 凯瑟琳 lends 换剑 (BACKLOG 92): the panel opens; 光剑 picked for real (the D key, or a tap on its cell)
        expect(id).toBe('swap'); await expect.poll(() => page.evaluate(() => window.__game.state().swapOpen)).toBe(true);
        if (touch) await page.locator('#swapPad [data-w="light"]').tap(); else await page.keyboard.press('KeyD');
        await expect.poll(() => page.evaluate(() => window.__game.state().weapon)).toBe('light');
      } else await expect.poll(() => page.evaluate(() => window.__game.state().hero.move)).toBe(id);
      await page.waitForTimeout(220);
      await page.screenshot({ path: `${SHOTS}/${tag}_train_${who}.png` });
      // 乌尔夫 lends 暴走 (BACKLOG 90): the roar puts the buff on, and walking away takes it off again
      if (who === 'ulf') { expect(id).toBe('frenzy'); await expect.poll(() => page.evaluate(() => !!window.__game.state().buffs.frenzy)).toBe(true); }
      if (who === 'morgan') { expect(id).toBe('possess'); await expect.poll(() => page.evaluate(() => window.__game.state().buffs.possess?.kind)).toBe('ice'); expect(await page.evaluate(() => window.__game.state().circles.length)).toBe(0); }
      if (who === 'katherine') expect(await page.evaluate(() => window.__game.state().buffs.possess)).toBeNull(); // 莫甘's 降灵 went on walking away
      await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen)).toContain(`m3.${who}.why`);
      await page.waitForTimeout(400);
    }

    // before 黄铜大厅 the door leads back to 落星镇, nothing picked; 玛格 goes on to the next step
    await leaveTrain(page, `${tag}`);
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.d3');
    await expect(page.locator('#bTrain')).toBeVisible();

    // 黄铜大厅 cleared at Lv 20: 玛格 says town.pick; in the yard 乌尔夫 says it is time, no board
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, finished: true }); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick');
    if (touch) await page.tap('#bTrain'); else await page.click('#bTrain');
    await expect.poll(async () => !!(await train(page))).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__game.game.talk.map((b: { key: string }) => b.key))).toContain('m36.ready');
    expect((await train(page)).sign).toBe(false);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}_train_ready.png` });

    // into the door with real arrow keys: the 拜师 panel; 再试试 steps back, nothing picked, nothing tried left in the save
    await page.keyboard.down('ArrowRight');
    await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 20_000 });
    await page.keyboard.up('ArrowRight');
    await expect(page.locator('#pkTitle')).toHaveText('拜师');
    await expect(page.locator('#pkCards .pcard')).toHaveCount(3);
    if (!touch) {
      // the mouse on a skill name shows the same skill info as the skill bar (BACKLOG 77)
      await page.hover('#pkCards [data-tip="possess@rune"]'); // BACKLOG 85: the cards list only what the master teaches (BACKLOG 91: 降灵)
      await expect.poll(() => page.evaluate(() => window.__game.tip.k)).toBe('possess');
      await expect(page.locator('#skillTip')).toContainText('来源：拜师时莫甘教');
      await page.screenshot({ path: `${SHOTS}/${tag}_pick_tip.png` });
      // a passive name shows 被动的信息 (BACKLOG 89)
      await page.hover('#pkCards [data-tip="pas:blood:血怒"]');
      await expect.poll(() => page.evaluate(() => window.__game.tip.pas)).toBe('血怒');
      await expect(page.locator('#skillTip')).toContainText('血刃 · 被动');
      await expect(page.locator('#skillTip')).toContainText('生命低于一半：伤害 +25%。出招快 8%。');
      await expect(page.locator('#skillTip')).toContainText('别派的基础技能不吃这个被动。');
      await page.screenshot({ path: `${SHOTS}/${tag}_pick_passive.png` });
      await page.mouse.move(2, 2);
      await expect(page.locator('#skillTip')).toBeHidden();
    }
    await expect(page.locator('#pkCards .pcard[data-branch="blood"]')).toContainText('被动：血怒、饮血');
    await expect(page.locator('#pkCards .pcard[data-branch="rune"]')).toContainText('被动：法阵');
    await expect(page.locator('#pkCards .pcard[data-branch="saint"]')).toContainText('被动：兵器精通、连斩心得');
    await page.screenshot({ path: `${SHOTS}/${tag}_pick_cards.png` });
    await expect(page.locator('#pkCards button[data-pick="blood"]')).toHaveText('拜乌尔夫为师');
    await expect(page.locator('#pkCards .pcard[data-branch="saint"]')).toContainText('学会：换剑');
    if (touch) await page.tap('#pkBack'); else await page.click('#pkBack');
    await expect(page.locator('#ovPick')).not.toHaveClass(/show/);
    expect((await train(page)).picking).toBe(false);
    expect(await page.evaluate(() => window.__game.save.branch)).toBeNull();
    expect(await page.evaluate(() => window.__game.stored().branch ?? null)).toBeNull();
    // 再想想 goes back to the panel; then pick for real
    await page.keyboard.down('ArrowRight');
    await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 20_000 });
    await page.keyboard.up('ArrowRight');
    if (touch) await page.tap('#pkCards button[data-pick="rune"]'); else await page.click('#pkCards button[data-pick="rune"]');
    if (touch) await page.tap('#pkNo'); else await page.click('#pkNo');
    await expect(page.locator('#ovPick')).toHaveClass(/show/);
    if (touch) await page.tap('#pkBack'); else await page.click('#pkBack');
    const pick = touch ? 'saint' : 'blood';
    await pickMaster(page, pick, touch, `${tag}_train`);
    expect(await train(page)).toBeNull();
    expect(await page.evaluate(() => window.__game.stored().branch)).toBe(pick);
    await expect(page.locator('#bTrain')).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.ch2'); // 王道关 next (BACKLOG 107)
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
