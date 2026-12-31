import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, fastFights, newMobilePage, openGame, press, VIEWPORTS } from '../e2e/helpers';
import { END_TITLE, story } from '../e2e/storyRun';

// BACKLOG 199 (SPEC M7 验收·总测试): one character all the way to an ending, no save swapped in on the way: from a new game, and
// from the save the game stored at the end of M1. BACKLOG 230 (SPEC M8 验收·e2e 总测试): and a 枪手 from a new game. BACKLOG 277: and a 魔法师. BACKLOG 310: and a 刺客. How it is
// played: tests/e2e/storyRun.ts.

// the M1 save on the desktop too while the phones are paused (BACKLOG 233; before: VIEWPORTS.landscape, tap true)
const RUNS = [
  { tag: 'new', from: null, cls: 'swordsman', vp: VIEWPORTS.desktop, tap: false, branch: 'saint', cut: true, end: 'cut' },
  { tag: 'm1', from: 'M1', cls: 'swordsman', vp: VIEWPORTS.desktop, tap: false, branch: 'blood', cut: false, end: 'star' },
  { tag: 'gun', from: null, cls: 'gunner', vp: VIEWPORTS.desktop, tap: false, branch: 'clock', cut: false, end: 'cut' },
  { tag: 'mage', from: null, cls: 'mage', vp: VIEWPORTS.desktop, tap: false, branch: 'summon', cut: false, end: 'star' },
  { tag: 'knife', from: null, cls: 'assassin', vp: VIEWPORTS.desktop, tap: false, branch: 'hunter', cut: true, end: 'cut' },
] as const;
for (const r of RUNS) {
  test(`${r.from ? `the ${r.from} save` : `a new game, ${r.cls}`} → ${END_TITLE[r.end].title} (${r.branch})`, async ({ browser }) => {
    test.setTimeout(3_600_000);
    const { ctx, page } = r.tap ? await newMobilePage(browser, r.vp) : await (async () => { const c = await browser.newContext({ viewport: r.vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${r.tag} `);
    if (r.from) {
      const { storage } = JSON.parse(fs.readFileSync(`tests/fixtures/saves/${r.from}.json`, 'utf8')) as { storage: Record<string, string> };
      await page.goto('./'); await page.evaluate((a) => { localStorage.clear(); for (const k in a) localStorage.setItem(k, a[k]); }, storage);
    }
    await openGame(page); await fastFights(page); await page.evaluate(() => window.__game.seed(199));
    if (r.from) await press(page, '#tCont', r.tap);
    else {
      await press(page, '#ovTitle button[data-act="new"]', r.tap); await press(page, '#rsCards [data-new]', r.tap); await press(page, '#ovName button[data-act="nameOk"]', r.tap); if (r.cls !== 'swordsman') await press(page, `#clsCards [data-cls="${r.cls}"]`, r.tap); await press(page, '#ovClass button[data-act="classOk"]', r.tap);
      for (let n = 0; n < 3; n++) { await expect(page.locator('#ovStory')).toHaveClass(/show/); await press(page, '#ovStory', r.tap); }
      // the yard (玛格's, 温蒂's, 独眼凯's): straight out by the door (what is done there: fullrun8.spec.ts, fullrun9.spec.ts, fullrun10.spec.ts)
      if (r.cls !== 'swordsman') { await expect.poll(() => page.evaluate(() => !!window.__game.state().yard)).toBe(true); await page.keyboard.down('ArrowRight'); await expect(page.locator('#ovTown')).toHaveClass(/show/, { timeout: 30_000 }); await page.keyboard.up('ArrowRight'); }
    }
    await story(page, ctx, r.tap, r);
    const s = await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('ember-trial-roster')!); return o.slots[o.last]; }); // as it was stored
    expect(s.cls).toBe(r.cls); expect([s.finished, s.over, s.endings, s.branch, s.flags.invitation, s.flags.awakened, s.well.open]).toEqual([true, true, [r.end], r.branch, r.cut ? 'cut' : 'kept', true, true]);
    expect(errors).toEqual([]); await ctx.close();
  });
}
