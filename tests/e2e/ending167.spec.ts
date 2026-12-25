import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, newMobilePage, openGame, press, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 167 (SPEC M6 8., docs/STORY.md 三个结局 / 制作人员名单（M6） / 结算（终幕）): from tests/fixtures/ch3start.json, one ending per
// screen. Before it 捞星 and 探底 are locked; the real buttons go to 天洞; the last blow (the auto-fighter's); every page of the
// words by a real click; the result with 继续 only; the credits with the twelve; the title; 继续: 落星镇 says town.over, the
// well is open, the book has the ending. Then the same ending once more: the real pause key cuts it, the result is a plain one.
const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8'));
const ENDINGS = JSON.parse(fs.readFileSync('data/endings.json', 'utf8')) as Record<string, { title: string; pages: (string | { say: string })[][] }>;
const PEOPLE = JSON.parse(fs.readFileSync('data/people.json', 'utf8')) as Record<string, { name: string }>;
const LAMPS = (ENDINGS as unknown as { lamps: string[] }).lamps.map((k) => PEOPLE[k].name);
const WORLD = {
  blood: '乌尔夫说，北境今年的雪是温的。', rune: '莫甘说，剑冢里的人都睡着了。', saint: '凯瑟琳在院里，给你留了个剑架。',
};
const shot = async (page: Page, name: string) => { await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** The panel on screen, whole inside the window. */
const inside = async (page: Page, sel: string) => { const b = (await page.locator(sel).boundingBox())!, v = page.viewportSize()!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(v.width + 1); expect(b.y + b.height).toBeLessThanOrEqual(v.height + 1); };
const lines = async (page: Page): Promise<string[]> => (await page.locator('#sLine').textContent())!.split('\n');

for (const [tag, vp, mobile, branch, end] of [['d', VIEWPORTS.desktop, false, 'saint', 'cut'], ['l', VIEWPORTS.landscape, true, 'blood', 'star'], ['p', VIEWPORTS.portrait, true, 'rune', 'moon']] as const) {
  test(`${tag}: ${ENDINGS[end].title} from the select screen to the credits, then 捞星 and 探底 (${branch})`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    /** Without 《新月》 seen, the word for the moon is in none of the panels. */
    const noMoon = async () => { if (end !== 'moon') expect(await page.evaluate(() => document.body.innerText)).not.toContain('月'); };
    const go = async () => {
      await press(page, '#ovTown button[data-act="depart"]', mobile);
      const b = page.locator('#dgList button[data-dg="10"]'); await expect(b).toHaveText('天洞'); await b.scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="10"]', mobile);
      await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play');
      // to the shadow, a blow from its end; the auto-fighter finishes it, lets go and strikes the spot
      await page.evaluate((e) => { const G = window.__game; G.game.god = true; G.room(2); G.auto(true, { ending: e }); }, end);
      await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; if (!b || b.bid !== 'shadow' || b.state === 'spawn') return false; b.hp = Math.min(b.hp, 1); return true; }), { timeout: 10_000 }).toBe(true);
      await expect.poll(() => page.evaluate(() => window.__game.state().choice?.phase), { timeout: 40_000 }).toBe('show');
      await page.evaluate(() => window.__game.auto(false));
    };
    await page.goto('./');
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true }));
    }, { ...FIXTURE, branch, forgotLog: [3, 1, 4], flags: { ...FIXTURE.flags, seen: [...FIXTURE.flags.seen, 'lake.shadow', 'master.' + branch] } });
    await openGame(page);
    await press(page, '#tCont', mobile);
    await page.evaluate(() => { window.__game.save.time = 3 * 3600 + 12 * 60 + 5; }); // as one counted from its start (BACKLOG 190)
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key ?? null)).toBe('town.hole');
    await shot(page, `${tag}_167_town_before`); await noMoon();
    await press(page, '#bWell', mobile);
    await expect(page.locator('#wlRows button[data-well="rogue"]')).toBeEnabled();
    for (const m of ['dig', 'abyss']) { await expect(page.locator(`#wlRows button[data-well="${m}"]`)).toBeDisabled(); await expect(page.locator(`#wlRows [data-mode="${m}"]`)).toContainText('先打完终幕《天洞》'); }
    await press(page, '#ovWell button[data-act="town"]', mobile);
    await go();

    // a new ending: the pause key does not cut it, only the menu comes up, and 继续 goes on
    if (!mobile) { await page.keyboard.press('Escape'); await expect(page.locator('#ovPause')).toHaveClass(/show/); await page.keyboard.press('Escape'); await expect(page.locator('#ovPause')).not.toHaveClass(/show/); }
    expect(await page.evaluate(() => window.__game.state().choice?.phase)).toBe('show');
    expect(await page.evaluate(() => { const s = window.__game.stored(); return [s.over, s.cleared, s.well.open, s.endings]; }), 'saved at the last blow').toEqual([true, 11, true, [end]]);

    // its words: the title over each page, its own pages, then 世界记得的事 by the save (the fixture: twelve lit, three falls)
    await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 15_000 });
    expect(await page.evaluate(() => window.__game.stats().maxLock)).toBeLessThanOrEqual(8.05);
    expect(await page.evaluate(() => window.__game.state().backdrop)).toBe('sky');
    const read: string[][] = [];
    for (let i = 0; i < 12 && (await page.evaluate(() => window.__game.state().scene)) === 'ovStory'; i++) {
      await expect(page.locator('#sTitle')).toHaveText(ENDINGS[end].title); read.push(await lines(page)); await inside(page, '#ovStory .panel'); await noMoon();
      if (i === 0 || i === 2 || i === ENDINGS[end].pages.length + 1) await shot(page, `${tag}_167_words${i + 1}`);
      await page.waitForTimeout(450); await press(page, '#ovStory', mobile); // a page holds 0.4 s against mashing
    }
    expect(read.slice(0, ENDINGS[end].pages.length)).toEqual(ENDINGS[end].pages.map((p) => p.map((l) => (typeof l === 'string' ? l : l.say))));
    const world = read.slice(ENDINGS[end].pages.length).flat();
    expect(world).toContain('那一夜，落星镇亮起了十二盏灯。'); expect(world).toContain(WORLD[branch]);
    expect(world.slice(-2)).toEqual(['你一共陨落了 3 次，忘了 3 件小事。', '有一件没忘：你叫诺瓦。']);

    // the result: 继续, nothing else
    await expect(page.locator('#ovResult')).toHaveClass(/show/);
    await expect(page.locator('#rLine')).toContainText('进入天洞'); await expect(page.locator('#rRecap')).toContainText('影子用了你的'); await expect(page.locator('#rRecap')).toContainText('从出门到走到头，用了3 小时 12 分。');
    await expect(page.locator('#ovResult button')).toHaveCount(1); await expect(page.locator('#rNext')).toHaveText('继续');
    await inside(page, '#ovResult .panel'); await noMoon(); await shot(page, `${tag}_167_result`);
    await press(page, '#rNext', mobile);

    // the credits
    await expect(page.locator('#ovCredits')).toHaveClass(/show/); await expect(page.locator('#crTitle')).toHaveText('制作人员名单');
    await expect(page.locator('#crList')).toContainText('监制 Fors'); await expect(page.locator('#crList')).toContainText('设计、程序、美术、声音、测试 Claude');
    await expect(page.locator('#crLampsT')).toHaveText('举灯的人'); expect(await page.locator('#crNames span').allTextContents()).toEqual(LAMPS);
    expect(await page.locator('#crNames span canvas').evaluateAll((l) => l.map((c) => (c as HTMLElement).dataset.who)), 'their 对话头像 (BACKLOG 182)').toEqual((ENDINGS as unknown as { lamps: string[] }).lamps);
    await expect(page.locator('#crLast')).toHaveText('别让灯灭了。');
    // they come up from below; a real click hurries them; they stop with the last line and the button on screen
    const roll = () => page.locator('#ovCredits .panel').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f);
    expect(await roll()).toBeGreaterThan(50); await press(page, '#ovCredits', mobile);
    await expect.poll(roll, { timeout: 3_000 }).toBe(0);
    await inside(page, '#ovCredits .panel'); await noMoon(); await shot(page, `${tag}_167_credits`);
    if (tag === 'l') { // the shortest phones: the button still whole on screen (playtest 167)
      await page.setViewportSize({ width: 667, height: 320 }); await inside(page, '#ovCredits button'); await shot(page, 'l_167_credits_short'); await page.setViewportSize(vp);
    }
    await press(page, '#ovCredits button[data-act="title"]', mobile);

    // the title, the card, 落星镇: the lamps are still lit, 捞星 and 探底 open, the ending in the book
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await press(page, '#ovTitle button[data-act="new"]', mobile); await expect(page.locator('#rsCards [data-slot="0"]')).toContainText('已通关'); await noMoon();
    await press(page, '#ovRoster button[data-act="title"]', mobile);
    await press(page, '#tCont', mobile);
    await expect.poll(() => page.evaluate(() => window.__game.state().town?.guide.key ?? null)).toBe('town.over');
    await press(page, '#bWell', mobile);
    for (const m of ['rogue', 'dig', 'abyss']) await expect(page.locator(`#wlRows button[data-well="${m}"]`)).toBeEnabled();
    await expect(page.locator('#wlLine')).toContainText('冬至一过，井又深了一截。'); await noMoon();
    await press(page, '#ovWell button[data-act="town"]', mobile);
    await press(page, '#ovTown button[data-act="book"]', mobile);
    await expect(page.locator('#bkEndsT')).toHaveText('看过的结局');
    const sat = FIXTURE.flags.sat_down ? '《招牌》' : '——';
    expect(await page.locator('#bkEnds li').allTextContents()).toEqual([...(['star', 'cut', 'moon'] as const).map((e) => (e === end ? ENDINGS[e].title : '——')), sat, '影子碎片：5 块']);
    if (tag === 'p') expect(await page.locator('#ovBook .panel').evaluate((e) => e.scrollHeight - e.clientHeight), 'nothing to scroll with the play time in it (BACKLOG 190)').toBeLessThanOrEqual(1);
    await inside(page, '#ovBook .panel'); { const p = (await page.locator('#ovBook .panel').boundingBox())!, b = (await page.locator('#ovBook .panel button').boundingBox())!; expect(b.y + b.height, 'its button whole in the panel').toBeLessThanOrEqual(p.y + p.height); } await noMoon(); await shot(page, `${tag}_167_book`);
    await press(page, '#ovBook button[data-act="town"]', mobile);

    // the same ending again: the pause key (the real button on a phone) cuts the show, or the words, and the result is a plain one
    await go();
    const pause = async () => { if (!mobile) { await page.keyboard.press('Escape'); return; } if (tag === 'p') await page.tap('#bMenu'); await page.tap('#tools button[data-act="pause"]'); };
    if (mobile) await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 15_000 }); // on the phones the words, on the desktop the show
    await pause();
    await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 3_000 }); await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await expect(page.locator('#rRecap')).toContainText('影子用了你的'); await expect(page.locator('#rRecap')).not.toContainText('从出门'); expect(await page.evaluate(() => Math.floor(window.__game.save.timeEnd / 60))).toBe(192);
    await shot(page, `${tag}_167_again`);
    await press(page, '#rNext', mobile); await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect(await page.evaluate(() => { const s = window.__game.stored(); return [s.endings, s.cleared]; })).toEqual([[end], 11]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
