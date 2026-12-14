import { test, expect } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 69: in the 修炼场 (dev mode) the post hits back and the hero's evade is raised very high, so its hits land
// only at the 60 % floor; a dodged one pops "闪避" over the hero (small ivory words outlined in deep indigo) and counts
// in stats().dodged. The game is frozen right after one so the words are on screen; the rules are in
// tests/unit/dodge.test.ts.

test('d: 修炼场 — a dodged hit pops 闪避 over the hero', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const E = window.__game; E.dojo.set({ sel: E.state().dojo.posts[0].id, post: { hitBack: true }, attrs: { evade: 1000 } }); });
  await page.evaluate(() => { const E = window.__game, h = E.hero, p = E.state().dojo.posts[0]; h.x = p.x - 40; h.y = p.y; h.face = 1; });
  await page.evaluate(() => { window.__game.nums.length = 0; });
  // a hit that lands knocks the hero back out of the post's reach: each poll puts them back in front of it. Each hit
  // is only a 40 % dodge, so the poll also clears the post's 2.5 s 还手 wait: a slow runner gets many tries in the
  // time, not a handful (a timeout on CI came from that)
  await page.waitForFunction(() => {
    const E = window.__game, h = E.hero, p = E.state().dojo.posts[0];
    if (E.nums.some((n: { kind: string; t: number }) => n.kind === 'dodge' && n.t > 0.08)) return true;
    if (h.state === 'idle') { h.x = p.x - 40; h.y = p.y; h.face = 1; }
    const post = E.ents.find((e: { kind: string }) => e.kind === 'post') as { state: string; cd: number } | undefined;
    if (post && post.state === 'idle') post.cd = 0;
    return false;
  }, null, { timeout: 30000, polling: 100 });
  await page.evaluate(() => { window.__game.game.frozen = true; });
  expect(await page.evaluate(() => window.__game.stats().dodged)).toBeGreaterThan(0);
  await page.screenshot({ path: `${SHOTS}/d_dodge.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; });
  expect(errors).toEqual([]);
  await ctx.close();
});
