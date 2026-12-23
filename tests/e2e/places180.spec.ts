import { test, expect } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// The first chapter's five places redrawn (BACKLOG 180, docs/ART.md 场景): every room of each on the three screens, no
// console errors, a picture of each looked at by hand (test-results/shots/*_180_*.png): the three layers, the hole in the
// sky outdoors, no moon, warnings and words readable. What they are painted from is checked in tests/unit/places180.test.ts.
for (const [tag, vp, mobile] of [['d', VIEWPORTS.desktop, false], ['l', VIEWPORTS.landscape, true], ['p', VIEWPORTS.portrait, true]] as const) {
  test(`${tag}: the first chapter's five places, three rooms each`, async ({ browser }) => {
    const { ctx, page } = mobile ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    await openGame(page);
    const looks = new Set<string>();
    for (let d = 0; d < 5; d++) for (let r = 0; r < 3; r++) {
      await page.evaluate(([dg, rm]) => { const G = window.__game; G.game.frozen = false; G.goto('play', dg); if (rm) G.room(rm); G.game.god = true; G.hero.x = 520; G.hero.y = 222; }, [d, r]);
      // the monsters are in (past their white spawn outline), then hold still
      await page.waitForFunction(() => { const G = window.__game; return G.game.time > 0.4 && G.ents.some((e: { kind: string }) => e.kind !== 'prop') && G.ents.every((e: { state: string }) => e.state !== 'spawn') && (G.game.frozen = true); }, null, { timeout: 10_000 });
      expect(await page.evaluate(() => { const s = window.__game.state(); return [s.dungeon, s.room]; })).toEqual([d, r]);
      await page.screenshot({ path: `${SHOTS}/${tag}_180_${d + 1}_${r + 1}.png` });
      // the average colour of the ground: no two dungeons have the same
      looks.add(`${d}:` + await page.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(() => done(0)));
        const cv = document.querySelector('canvas')!, h = cv.height, q = cv.getContext('2d')!.getImageData(0, Math.round(h * 0.93), cv.width, 4).data; let a = 0, b = 0;
        for (let i = 0; i < q.length; i += 4) { a += q[i]; b += q[i + 2]; } return a > b * 1.1 ? 'warm' : 'cold';
      }));
    }
    expect(looks.has('0:cold')).toBe(true); expect(looks.has('1:warm')).toBe(true); // 黑泥洼's mud, 旧矿坑's fire-lit earth
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
