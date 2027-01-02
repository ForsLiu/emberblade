import { test, expect, type Page } from '@playwright/test';
import { collectErrors, leaveTrain, lentOnBar, openGame, pickMaster, press, pressSkill, SHOTS, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 326: the 骑士's 训练场 by real buttons and keys: a new 骑士 (?dev) whose save has come as far as 灰烬林 hears 老霍克 in 落星镇, goes in, walks up to 雷纳德, 维克多 and 罗兰 and does with what each lends what they
// wait to see; out through the door; back at Lv 20 with 黄铜大厅 cleared, 拜师 (another master in each test; with 罗兰 a name for 火花); then what 鲍尔 and the boss of a later dungeon have to say.
type E = any;
const train = (page: Page) => page.evaluate(() => window.__game.state().train);
const seen = (page: Page): Promise<string[]> => page.evaluate(() => window.__game.save.flags.seen);
const shown = (page: Page) => page.evaluate(() => window.__game.game.talk[0]?.key ?? null);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toMatch(/idle|walk|run/);
const WHO = [['reynard', 'paladin', 'pray'], ['victor', 'judge', 'avatar'], ['roland', 'dragon', 'shape']] as const;

for (const [tag, pick, boss, line] of [['d', 'paladin', 'reynard', 'd6.paladin'], ['d2', 'judge', 'victor', 'd8.judge'], ['d3', 'dragon', 'cyrus', 'd7.shield']] as const) {
  test(`${tag}: 雷纳德, 维克多 and 罗兰: tried, 拜师 (${pick}), and what the bosses say to a 骑士`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
    const errors = collectErrors(page, `${tag} `), go = (sel: string) => press(page, sel, false), pic = (n: string) => page.screenshot({ path: `${SHOTS}/326_${tag}_${n}.png` });
    await openGame(page, '?dev'); await go('#ovTitle button[data-act="new"]'); await go('#rsCards [data-new]'); await go('#ovName button[data-act="nameOk"]'); await go('#clsCards [data-cls="knight"]'); await expect(page.locator('#clsCards [data-cls="knight"]')).toContainText('能拜师'); await go('#clsOk'); for (let n = 0; n < 3; n++) await go('#ovStory');
    await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 3, lv: 13 }); G.save.flags.rescued.hock = true; G.bar('tidy'); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.masters');
    if (tag === 'd') { await expect.poll(() => page.evaluate(() => window.__game.state().town?.talk?.key ?? null), { timeout: 15_000 }).toBe('talk.hockGustav'); await pic('hock'); }
    await go('#bTrain'); await expect.poll(async () => (await train(page))?.masters.map((m: E) => m.who)).toEqual(['reynard', 'victor', 'roland']);
    await expect.poll(() => shown(page)).toBe('m11.wait'); expect((await train(page)).sign).toBe(true); await page.waitForTimeout(300); await pic('yard');
    for (const [who, branch, skill] of WHO) {
      const m = (await train(page)).masters.find((x: E) => x.who === who);
      await walkTo(page, m.x + (who === 'reynard' ? 0 : 12), m.y + 14); await expect.poll(async () => (await train(page)).near).toBe(who); expect((await train(page)).branch).toBe(branch);
      await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m11.${who}`); await page.waitForTimeout(150); await pic(who); expect(await lentOnBar(page)).toBe(skill); await idle(page);
      const key = await page.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, skill);
      if (who === 'reynard') { await page.keyboard.down(key); await expect.poll(() => seen(page), { timeout: 15_000 }).toContain('m11.reynard.why'); await pic('reynard_done'); await page.keyboard.up(key); }
      else if (who === 'victor') { await pressSkill(page, skill, false); await page.waitForTimeout(600); await pic('victor_done'); await expect.poll(() => seen(page), { timeout: 15_000 }).toContain('m11.victor.why'); }
      else for (const [way, id] of [['ArrowLeft', 'ward'], ['ArrowRight', 'drill']] as const) { await expect.poll(() => page.evaluate(() => window.__game.hero.cds.shape), { timeout: 8_000 }).toBeLessThanOrEqual(0); await page.keyboard.down(way); await page.keyboard.press(key); await expect.poll(() => page.evaluate(() => window.__game.state().shape)).toBe(id); await page.keyboard.up(way); await idle(page); await pic(`roland_${id}`); }
      await expect.poll(() => seen(page), { timeout: 15_000 }).toContain(`m11.${who}.why`); await expect.poll(() => shown(page), { timeout: 15_000 }).toBe(`m11.${who}.why`); await page.waitForTimeout(100); await pic(`${who}_why`);
    }
    // he walks off and she flies back to the wall; the sneeze
    await walkTo(page, 600, 236); await page.waitForTimeout(200); await pic('back');
    if (tag === 'd') { await page.evaluate(() => new Promise<void>((done) => { const look = (): void => { const s = (window.__game.game.atime + 4) % 11; if (s > 0.12 && s < 0.3) { window.__game.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); })); await page.evaluate(() => { window.__game.game.frozen = false; }); await pic('sneeze'); await page.waitForTimeout(700); await pic('dark'); }
    await leaveTrain(page);
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 5, lv: 20, finished: true }); G.goto('town'); });
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.pick');
    await go('#bTrain'); await expect.poll(() => shown(page)).toBe('m11.ready'); expect((await train(page)).sign).toBe(false);
    await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovPick')).toHaveClass(/show/, { timeout: 30_000 }); await page.keyboard.up('ArrowRight');
    for (const [b, words] of [['paladin', ['圣骑士', '师父：雷纳德', '停下来祈祷，每一下都带着光', '学会：祈祷', '被动：圣能']], ['judge', ['惩戒骑士', '师父：维克多', '学会：化身', '被动：罪状、罪匣']], ['dragon', ['龙骑士', '师父：罗兰', '学会：换形', '被动：火花', '五种样子，三个龙技，一共十五招。']]] as const)
      for (const w of words) await expect(page.locator(`#pkCards .pcard[data-branch="${b}"]`)).toContainText(w);
    await expect(page.locator('#pkCards button')).toHaveText(['拜雷纳德为师', '拜维克多为师', '拜罗兰为师']); await pic('panel'); await go('#pkBack');
    await pickMaster(page, pick, false, `326_${tag}`, 'town', pick !== 'dragon' ? undefined : async () => {
      for (let i = 0; i < 200 && !(await page.evaluate(() => document.querySelector('#ovName')!.classList.contains('show'))); i++) await page.keyboard.press('KeyX', { delay: 30 }); // still at it when the panel comes up
      for (let i = 0; i < 3; i++) await page.keyboard.press('KeyX', { delay: 30 }); await expect(page.locator('#ovName')).toHaveClass(/show/); await expect(page.locator('#nmTitle')).toHaveText('给你的龙起个名字'); await expect(page.locator('#nmInput')).toHaveValue('火花'); expect(await seen(page)).not.toContain('m3.reply'); await pic('name'); await page.waitForTimeout(1300);
      await page.keyboard.type('小红'); await go('#nmOk'); await expect(page.locator('#ovName')).not.toHaveClass(/show/); await expect.poll(() => shown(page)).toBe('m3.reply'); await page.waitForTimeout(150); await pic('reply'); expect(await page.evaluate(() => window.__game.stored().pet)).toBe('小红');
    });
    const s = await seen(page); expect(s).toContain(`m11.pick.${WHO.find((w) => w[1] === pick)![0]}`); expect(s.filter((k) => /^m(3|36|8|9|10)\./.test(k))).toEqual(['m3.reply']);
    expect(await page.evaluate(() => window.__game.stored().branch)).toBe(pick); await expect(page.locator('#bTrain')).toBeHidden(); await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key)).toBe('town.ch2'); // 王道关, open from BACKLOG 334 on
    // 镇门, for one 雷纳德 has taught
    if (pick === 'paladin') { await page.evaluate(() => { const G = window.__game; G.save.finished = false; G.gate(); }); await expect.poll(() => page.evaluate(() => !!window.__game.state().gate)).toBe(true); await walkTo(page, 300, 226); await expect.poll(() => shown(page), { timeout: 20_000 }).toBe('gate.shield'); await page.waitForTimeout(150); await pic('gate'); }
    // 鲍尔, on a first clear, struck by a real press
    await page.evaluate(() => { const G = window.__game; Object.assign(G.save, { cleared: 4, finished: false }); G.goto('play', 4); G.game.god = true; G.room(2); });
    await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state)).toBe('seated'); await page.evaluate(() => { const G = window.__game, b = G.game.boss; Object.assign(G.hero, { x: b.x - 60, y: b.y, face: 1 }); });
    await page.keyboard.press('KeyX'); await expect.poll(() => shown(page), { timeout: 20_000 }).toBe('d5.shield'); await page.waitForTimeout(150); await pic('baul');
    // put there by hand: chapter two opens with BACKLOG 334
    await page.evaluate((b) => { const G = window.__game, i = G.D.dungeons.findIndex((d: E) => d.boss === b); Object.assign(G.save, { cleared: i, finished: true, lv: 30 }); G.goto('play', i); G.game.god = true; G.room(G.D.dungeons[i].rooms.length - 1); }, boss);
    await expect.poll(() => shown(page), { timeout: 20_000 }).toBe(line); await page.waitForTimeout(150); await pic(boss === 'reynard' ? 'road' : boss);
    expect(errors).toEqual([]); await ctx.close();
  });
}
