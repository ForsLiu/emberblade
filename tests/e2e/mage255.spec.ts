import { test, expect, type Page } from '@playwright/test';
import { collectErrors, leaveTrain, lentOnBar, openGame, pickMaster, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 255: the 魔法师's 训练场 by real buttons and keys: a new 魔法师 (?dev) whose save has come as far as 灰烬林 hears 皮普 in 落星镇, goes in,
// walks up to 伊莎贝拉, 卢恩 and 赛勒斯 and casts what each lends until they say why they came; out through the door; back at Lv 20 with 黄铜大厅
// cleared, 拜师 (another master in each test); then 鲍尔's word about the staff, and for the 奇术师 赛勒斯's in 星塔.
type E = any;
const train = (page: Page) => page.evaluate(() => window.__game.state().train);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => window.__game.save.flags.seen);
const shown = (page: Page) => page.evaluate(() => window.__game.game.talk[0]?.key ?? null);
const WHO = [['isabella', 'element', 'strike'], ['luen', 'summon', 'trade'], ['cyrus', 'chrono', 'halt']] as const;

for (const [tag, pick] of [['d', 'element'], ['d2', 'summon'], ['d3', 'chrono']] as const) {
  test(`${tag}: 伊莎贝拉, 卢恩 and 赛勒斯: tried, 拜师 (${pick}), and what the bosses say to a 魔法师`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, false), pic = (n: string) => page.screenshot({ path: `${SHOTS}/255_${tag}_${n}.png` });
    await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="mage"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
    await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13 }); G.bar('tidy'); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    if (tag === 'd') { await expect.poll(() => page.evaluate(() => window.__game.state().town?.talk?.key ?? null), { timeout: 15_000 }).toBe('talk.pipCyrus'); await pic('pip'); }
    await go('#bTrain'); await expect.poll(async () => (await train(page))?.masters.map((m: E) => m.who)).toEqual(['isabella', 'luen', 'cyrus']);
    await expect.poll(() => shown(page)).toBe('m9.wait'); expect((await train(page)).sign).toBe(true); await page.waitForTimeout(300); await pic('yard');
    for (const [who, branch, skill] of WHO) {
      const t = await train(page), m = t.masters.find((x: E) => x.who === who), post = t.posts.find((p: E) => p.x > m.x);
      await walkTo(page, m.x + 12, post.y); await expect.poll(async () => (await train(page)).near).toBe(who); expect((await train(page)).branch).toBe(branch);
      await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m9.${who}`); await page.evaluate(() => { window.__game.hero.face = 1; }); await page.waitForTimeout(150); await pic(who);
      expect(await lentOnBar(page)).toBe(skill); await pressSkill(page, skill, false); await page.waitForTimeout(220); await pic(`${who}_cast`);
      if (skill === 'halt') { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.keyboard.press('KeyX'); }
      await expect.poll(() => seen(page), { timeout: 10_000 }).toContain(`m9.${who}.why`); await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m9.${who}.why`); await page.waitForTimeout(100); await pic(`${who}_why`);
    }
    await leaveTrain(page);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, finished: true }); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick');
    await go('#bTrain'); await expect.poll(() => shown(page)).toBe('m9.ready'); expect((await train(page)).sign).toBe(false);
    await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 30_000 }); await page.keyboard.up('ArrowRight');
    for (const [b, words] of [['element', ['元素师', '师父：伊莎贝拉', '留下一种印，换一种法术引爆', '学会：雷击', '被动：元素反应', '两种印碰到一起就炸']], ['summon', ['召唤师', '师父：卢恩', '学会：替身', '被动：立约、共鸣', '每只精灵占 15% 的魔力，同一种多一只，加 12%。']], ['chrono', ['奇术师', '师父：赛勒斯', '学会：时停', '被动：旧我', '每一招 2 秒后再放一遍，力道 80%。']]] as const)
      for (const w of words) await expect(page.locator(`#pkCards .pcard[data-branch="${b}"]`)).toContainText(w);
    await expect(page.locator('#pkCards button')).toHaveText(['拜伊莎贝拉为师', '拜卢恩为师', '拜赛勒斯为师']); await pic('panel'); await go('#pkBack');
    await pickMaster(page, pick, false, `255_${tag}`);
    const s = await seen(page); expect(s).toContain(`m9.pick.${WHO.find((w) => w[1] === pick)![0]}`); expect(s.filter((k) => /^m(3|36|8)\./.test(k))).toEqual(['m3.reply']);
    expect(await page.evaluate(() => window.__game.stored().branch)).toBe(pick); await expect(page.locator('#bTrain')).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.done'); // chapter two is not open to a 魔法师 yet (BACKLOG 261)
    // 鲍尔, on a first clear, struck by a real press
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 4, finished: false }); G.goto('play', 4); G.game.god = true; G.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toBe('seated'); await page.evaluate(() => { const G = window.__game, b = G.game.boss; Object.assign(G.hero, { x: b.x - 60, y: b.y, face: 1 }); });
    await page.keyboard.press('KeyX'); await expect.poll(() => shown(page), { timeout: 20_000 }).toBe('d5.wand'); await page.waitForTimeout(150); await pic('baul');
    if (pick === 'chrono') { // 星塔 is put there by hand: its door opens with BACKLOG 261
      await page.evaluate(() => { const G = window.__game, i = G.D.dungeons.findIndex((d: E) => d.boss === 'cyrus'); Object.assign(G.save, { cleared: i, finished: true, lv: 30 }); G.goto('play', i); G.game.god = true; G.room(G.D.dungeons[i].rooms.length - 1); });
      await expect.poll(() => shown(page), { timeout: 20_000 }).toBe('d7.chrono'); await page.waitForTimeout(150); await pic('tower');
    }
    expect(errors).toEqual([]); await ctx.close();
  });
}
