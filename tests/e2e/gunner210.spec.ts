import { test, expect, type Page } from '@playwright/test';
import { collectErrors, leaveTrain, lentOnBar, newMobilePage, openGame, pickMaster, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 210: the 枪手's 训练场 on the three screens, by real buttons, keys and fingers: a new 枪手 (?dev) whose save has come as far as
// 灰烬林 goes in from 落星镇, walks up to 奥托, 吉莉 and 杰西 and casts what each lends; out through the door; back at Lv 20
// with 黄铜大厅 cleared, 拜师 with one of the three (another on each screen); then 鲍尔's word about the gun.
type E = any;
const train = (page: Page) => page.evaluate(() => window.__game.state().train);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => window.__game.save.flags.seen);
const shown = (page: Page) => page.evaluate(() => window.__game.game.talk[0]?.key ?? null);
const WHO = [['otto', 'cannon', 'vent'], ['gilly', 'clock', 'rally'], ['jesse', 'pistol', 'ammo']] as const;

for (const [tag, vp, tap, pick] of [['d', VIEWPORTS.desktop, false, 'cannon'], ['l', VIEWPORTS.landscape, true, 'clock'], ['p', VIEWPORTS.portrait, true, 'pistol']] as const) {
  test(`${tag}: 奥托, 吉莉 and 杰西: tried, 拜师, and 鲍尔 on the gun`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, tap), pic = (n: string) => page.screenshot({ path: `${SHOTS}/210_${tag}_${n}.png` });
    await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="gunner"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
    await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13 }); G.bar('tidy'); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    await go('#bTrain'); await expect.poll(async () => (await train(page))?.masters.map((m: E) => m.who)).toEqual(['otto', 'gilly', 'jesse']);
    await expect.poll(() => shown(page)).toBe('m8.wait'); expect((await train(page)).sign).toBe(true); await page.waitForTimeout(300); await pic('yard');
    for (const [who, branch, skill] of WHO) {
      const t = await train(page), m = t.masters.find((x: E) => x.who === who), post = t.posts.find((p: E) => p.x > m.x);
      await walkTo(page, m.x + 12, post.y); await expect.poll(async () => (await train(page)).near).toBe(who); expect((await train(page)).branch).toBe(branch);
      await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m8.${who}`); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(150); await pic(who);
      expect(await lentOnBar(page)).toBe(skill);
      await pressSkill(page, skill, tap);
      if (skill === 'ammo') { await expect.poll(() => page.evaluate(() => window.__game.state().swapOpen)).toBe(true); if (tap) await page.locator('#swapPad [data-w="burst"]').tap(); else await page.keyboard.press('KeyS'); await expect.poll(() => page.evaluate(() => window.__game.state().ammo)).toBe('burst'); }
      else await expect.poll(() => page.evaluate((k) => window.__game.stats().moves[k]?.uses ?? 0, skill)).toBeGreaterThan(0);
      expect(await seen(page)).toContain(`m8.${who}.why`); await page.waitForTimeout(250); await pic(`${who}_cast`);
      await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m8.${who}.why`);
    }
    await leaveTrain(page);
    // 黄铜大厅 cleared, Lv 20
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, finished: true }); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick');
    await go('#bTrain'); await expect.poll(() => shown(page)).toBe('m8.ready'); expect((await train(page)).sign).toBe(false);
    await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 30_000 }); await page.keyboard.up('ArrowRight');
    for (const [b, words] of [['cannon', ['重炮手', '师父：奥托', '越烫越疼，满了就炸出去', '学会：排热冲击', '被动：过热']], ['clock', ['发条师', '师父：吉莉', '放出一群机械，跑着给它们上发条', '学会：齐射', '被动：发条军团、上发条']], ['pistol', ['双枪客', '师父：杰西', '贴着脸打，随时换五种子弹', '学会：换弹', '被动：双枪、五种子弹']]] as const)
      for (const w of words) await expect(page.locator(`#pkCards .pcard[data-branch="${b}"]`)).toContainText(w);
    await expect(page.locator('#pkCards button')).toHaveText(['拜奥托为师', '拜吉莉为师', '拜杰西为师']); await pic('panel'); await go('#pkBack');
    await pickMaster(page, pick, tap, `210_${tag}`);
    const s = await seen(page); expect(s).toContain(`m8.pick.${WHO.find((w) => w[1] === pick)![0]}`); expect(s.filter((k) => /^m(3|36)\./.test(k))).toEqual(['m3.reply']);
    expect(await page.evaluate(() => window.__game.stored().branch)).toBe(pick); await expect(page.locator('#bTrain')).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.ch2'); // 王道关 next (BACKLOG 216)
    // 鲍尔, on a first clear, struck by a real press
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 4, finished: false }); G.goto('play', 4); G.game.god = true; G.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toBe('seated');
    await page.evaluate(() => { const G = window.__game, b = G.game.boss; Object.assign(G.hero, { x: b.x - 60, y: b.y, face: 1 }); });
    if (tap) await page.locator('.b[data-a="atk"]').tap(); else await page.keyboard.press('KeyX');
    await expect.poll(() => shown(page), { timeout: 20_000 }).toBe('d5.gun'); await page.waitForTimeout(150); await pic('baul');
    expect(errors).toEqual([]); await ctx.close();
  });
}
