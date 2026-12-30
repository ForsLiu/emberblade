import { test, expect } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 43: after naming, 选一个职业 — five cards, 剑士, (BACKLOG 213) 枪手 and (258) 魔法师 can be picked; a 后续版本 card does nothing; the save keeps cls.
const CASES = [['d', VIEWPORTS.desktop, false], ['m_land', VIEWPORTS.landscape, true], ['m_port', VIEWPORTS.portrait, true]] as const;

for (const [tag, vp, tap] of CASES) {
  test(`${tag}: the class panel — closed cards do nothing, 剑士 leads to the opening lines`, async ({ browser }) => {
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    await openGame(page);
    await press('#ovTitle button[data-act="new"]');
    await press('#rsCards [data-new]');
    await press('#ovName button[data-act="nameOk"]');

    await expect(page.locator('#ovClass')).toHaveClass(/show/);
    await expect(page.locator('#clsTitle')).toHaveText('选一个职业');
    const cards = page.locator('#clsCards [data-cls]');
    await expect(cards).toHaveCount(5);
    await expect(cards.locator('b')).toHaveText(['剑士', '枪手', '魔法师', '刺客', '骑士']);
    await expect(page.locator('#clsCards .shut .lk')).toHaveText(['后续版本']);
    await expect(page.locator('#clsCards [data-cls="swordsman"] .lk')).toHaveCount(0);
    await expect(page.locator('#clsOk')).toHaveText('就选剑士');
    await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'swordsman');

    // every card and the button inside the screen, no two cards overlapping; portrait puts them in two rows
    const boxes = await cards.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
    const ok = (await page.locator('#clsOk').boundingBox())!;
    for (const b of [...boxes, { x: ok.x, y: ok.y, w: ok.width, h: ok.height }]) {
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(vp.width); expect(b.y + b.h).toBeLessThanOrEqual(vp.height);
    }
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const a = boxes[i], b = boxes[j];
      expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `cards ${i} and ${j} overlap`).toBe(true);
    }
    if (tag === 'm_port') expect(boxes[3].y).toBeGreaterThanOrEqual(boxes[0].y + boxes[0].h);
    else expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
    // the small line under each name is readable: at least 11 CSS px
    expect(await page.locator('#clsCards .ln').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(11);
    await page.screenshot({ path: `${SHOTS}/${tag}_class.png` });

    // a 后续版本 card: nothing changes and it cannot be confirmed (the card is aria-disabled, so Playwright needs force to
    // click it at all; the click is still a real one on the card)
    for (const id of ['knight']) {
      const card = page.locator(`#clsCards [data-cls="${id}"]`);
      await expect(card).toHaveAttribute('aria-disabled', 'true');
      if (tap) await card.tap({ force: true }); else await card.click({ force: true });
      await expect(page.locator('#ovClass')).toHaveClass(/show/);
      await expect(page.locator('#clsOk')).toHaveText('就选剑士');
      await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'swordsman');
    }
    // 枪手, 魔法师 and 刺客, open to all since BACKLOG 213, 258 and 293
    await press('#clsCards [data-cls="assassin"]'); await expect(page.locator('#clsOk')).toHaveText('就选刺客');
    await press('#clsCards [data-cls="mage"]'); await expect(page.locator('#clsOk')).toHaveText('就选魔法师');
    await press('#clsCards [data-cls="gunner"]'); await expect(page.locator('#clsOk')).toHaveText('就选枪手'); await press('#clsCards [data-cls="swordsman"]'); await expect(page.locator('#clsOk')).toHaveText('就选剑士');
    if (!tap) {
      // the keyboard: Right goes to 枪手 and picks it, once more to 魔法师, once more to 刺客, once more onto 骑士 (shut): the pick stays; back at 剑士 Enter confirms
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'gunner');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'mage');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'assassin');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#clsCards .focus')).toHaveAttribute('data-cls', 'knight');
      await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'assassin');
      await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
      await expect(page.locator('#clsCards .focus')).toHaveAttribute('data-cls', 'swordsman');
      await page.keyboard.press('Enter');
    } else {
      await press('#clsCards [data-cls="swordsman"]');
      await press('#clsOk');
    }
    await expect(page.locator('#ovStory')).toHaveClass(/show/);
    await expect(page.locator('#sLine')).toHaveText('天上的星星，一直替我们挡着长夜。');
    expect(await page.evaluate(() => window.__game.state().cls)).toBe('swordsman');
    for (let n = 0; n < 3; n++) await press('#ovStory');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const saved = await page.evaluate(() => window.__game.stored() as { cls?: string });
    expect(saved.cls).toBe('swordsman');
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
