import { test, expect, type Page } from '@playwright/test';
import { collectErrors, leaveTrain, lentOnBar, openGame, pickMaster, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 290: the 刺客's 训练场 by real buttons and keys: a new 刺客 (?dev) whose save has come as far as 灰烬林 hears 蒂莉 in 落星镇, goes in, walks up to 渡鸦夫人, 多萝西 and 艾薇 and does with what
// each lends what they wait to see; out through the door; back at Lv 20 with 黄铜大厅 cleared, 拜师 (another master in each test); then 鲍尔's word about the crates, and in 星塔 赛勒斯's to two of them.
type E = any;
const train = (page: Page) => page.evaluate(() => window.__game.state().train);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => window.__game.save.flags.seen);
const shown = (page: Page) => page.evaluate(() => window.__game.game.talk[0]?.key ?? null);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toMatch(/idle|walk|run/);
const WHO = [['corva', 'raven', 'imprint'], ['dorothy', 'venom', 'detonate'], ['ivy', 'hunter', 'brand']] as const;

for (const [tag, pick] of [['d', 'raven'], ['d2', 'venom'], ['d3', 'hunter']] as const) {
  test(`${tag}: 渡鸦夫人, 多萝西 and 艾薇: tried, 拜师 (${pick}), and what the bosses say to a 刺客`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, false), pic = (n: string) => page.screenshot({ path: `${SHOTS}/290_${tag}_${n}.png` });
    await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="assassin"]'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
    await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13 }); G.save.flags.rescued.tilly = true; G.bar('tidy'); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    if (tag === 'd') { await expect.poll(() => page.evaluate(() => window.__game.state().town?.talk?.key ?? null), { timeout: 15_000 }).toBe('talk.tillyDorothy'); await pic('tilly'); }
    await go('#bTrain'); await expect.poll(async () => (await train(page))?.masters.map((m: E) => m.who)).toEqual(['corva', 'dorothy', 'ivy']);
    await expect.poll(() => shown(page)).toBe('m10.wait'); expect((await train(page)).sign).toBe(true); await page.waitForTimeout(300); await pic('yard');
    for (const [who, branch, skill] of WHO) {
      const m = (await train(page)).masters.find((x: E) => x.who === who);
      await walkTo(page, m.x + 12, m.y); await expect.poll(async () => (await train(page)).near).toBe(who); expect((await train(page)).branch).toBe(branch);
      await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m10.${who}`); await page.waitForTimeout(150); await pic(who); expect(await lentOnBar(page)).toBe(skill);
      if (who === 'corva') { // leave one, walk round behind the post, back
        await pressSkill(page, skill, false); await page.waitForTimeout(400); expect(await seen(page)).not.toContain('m10.corva.why'); await walkTo(page, m.x + 84, m.y); await pic('corva_behind'); await page.waitForTimeout(1100); await pic('corva_turned'); await idle(page);
      }
      await page.evaluate(() => { window.__game.hero.face = 1; }); await pressSkill(page, skill, false); await page.waitForTimeout(200); await pic(`${who}_cast`);
      await expect.poll(() => seen(page), { timeout: 20_000 }).toContain(`m10.${who}.why`); await pic(`${who}_done`); await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m10.${who}.why`); await page.waitForTimeout(100); await pic(`${who}_why`);
    }
    await leaveTrain(page);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, finished: true }); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick');
    await go('#bTrain'); await expect.poll(() => shown(page)).toBe('m10.ready'); expect((await train(page)).sign).toBe(false);
    await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 30_000 }); await page.keyboard.up('ArrowRight');
    for (const [b, words] of [['raven', ['影舞者', '师父：渡鸦夫人', '绕到背后捅，影子也在另一头动手', '学会：影印', '被动：背刺', '从背后打中，伤害 +40%，必定暴击。']], ['venom', ['毒牙', '师父：多萝西', '学会：引爆', '被动：淬毒、五毒', '身上每多一种异常，伤害 +12%，凑到五种。']], ['hunter', ['猎人', '师父：艾薇', '学会：标记箭', '被动：长弓、狩猎标记', '猎物踩到陷阱，伤害 ×2，箭全扎深。']]] as const)
      for (const w of words) await expect(page.locator(`#pkCards .pcard[data-branch="${b}"]`)).toContainText(w);
    await expect(page.locator('#pkCards button')).toHaveText(['拜渡鸦夫人为师', '拜多萝西为师', '拜艾薇为师']); await pic('panel'); await go('#pkBack');
    await pickMaster(page, pick, false, `290_${tag}`);
    const s = await seen(page); expect(s).toContain(`m10.pick.${WHO.find((w) => w[1] === pick)![0]}`); expect(s.filter((k) => /^m(3|36|8|9)\./.test(k))).toEqual(['m3.reply']);
    expect(await page.evaluate(() => window.__game.stored().branch)).toBe(pick); await expect(page.locator('#bTrain')).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.done'); // 王道关 is shut till BACKLOG 296
    // 鲍尔, on a first clear, struck by a real press
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 4, finished: false }); G.goto('play', 4); G.game.god = true; G.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toBe('seated'); await page.evaluate(() => { const G = window.__game, b = G.game.boss; Object.assign(G.hero, { x: b.x - 60, y: b.y, face: 1 }); });
    await page.keyboard.press('KeyX'); await expect.poll(() => shown(page), { timeout: 20_000 }).toBe('d5.knife'); await page.waitForTimeout(150); await pic('baul');
    if (pick !== 'hunter') { // 星塔 is put there by hand: its door opens with BACKLOG 296
      await page.evaluate(() => { const G = window.__game, i = G.D.dungeons.findIndex((d: E) => d.boss === 'cyrus'); Object.assign(G.save, { cleared: i, finished: true, lv: 30 }); G.goto('play', i); G.game.god = true; G.room(G.D.dungeons[i].rooms.length - 1); });
      await expect.poll(() => shown(page), { timeout: 20_000 }).toBe(`d7.${pick}`); await page.waitForTimeout(150); await pic('tower');
    }
    expect(errors).toEqual([]); await ctx.close();
  });
}
